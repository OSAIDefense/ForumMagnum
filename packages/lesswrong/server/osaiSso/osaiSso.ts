/**
 * OSAI Defense chat sign-in (OSAI-CHAT-SIGN-IN.md). When the osaiChatSignIn
 * setting is on, the chat (Mattermost) is the only identity provider and this
 * forum is a confidential OAuth client of it. Accounts are keyed by the
 * immutable Mattermost user id (services.osai.id), never by email.
 * Contract: https://github.com/csaftoiu/mattermost/blob/6c8b75e0c9b2322a60923538d856e4097f706692/osai/SSO-CONTRACT.md
 */
import crypto from "crypto";
import { Users } from "@/server/collections/users/collection";
import { createUser, updateUser } from "@/server/collections/users/mutations";
import { createAdminContext, createAnonymousContext } from "@/server/vulcan-lib/createContexts";
import { invalidateLoginTokensFor } from "@/server/vulcan-lib/apollo-server/authentication";
import { getSqlClientOrThrow } from "@/server/sql/sqlClient";
import { osaiChatSignInSetting, type ForumTypeString } from "@/lib/instanceSettings";

/**
 * The full sign-in configuration: public origins from the setting, secrets
 * from the environment. Null when chat sign-in is off.
 */
export function getOsaiSsoConfig(forumType: ForumTypeString) {
  const sites = osaiChatSignInSetting.get(forumType);
  if (!sites) return null;
  const clientId = process.env.OSAI_SSO_CLIENT_ID;
  const clientSecret = process.env.OSAI_SSO_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("OSAI SSO: OSAI_SSO_CLIENT_ID and OSAI_SSO_CLIENT_SECRET must be set");
  }
  return {
    ...sites,
    clientId,
    clientSecret,
    // Chat user ids made forum admins when they sign in (comma-separated).
    adminMmIds: (process.env.OSAI_ADMIN_MM_ID ?? "").split(",").map((id) => id.trim()).filter(Boolean),
    // Where this server reaches the chat; defaults to its public URL.
    chatBackendUrl: (process.env.OSAI_CHAT_BACKEND_URL || sites.chatUrl).replace(/\/+$/, ""),
  };
}
export type OsaiSsoConfig = NonNullable<ReturnType<typeof getOsaiSsoConfig>>;

/**
 * A return URL must be an absolute URL on exactly one of the site origins
 * (scheme, host and port), with no credentials, control characters or
 * backslashes, at most 2048 characters. A relative path ("/x", not "//x") is
 * taken as on this forum. Anything else becomes this forum's front page.
 */
export function validateReturnUrl(raw: string | null | undefined, config: OsaiSsoConfig): string {
  const fallback = `${config.forumUrl}/`;
  // eslint-disable-next-line no-control-regex -- rejecting control characters is the point
  if (!raw || raw.length > 2048 || /[\u0000-\u001f\u007f\\]/.test(raw)) {
    return fallback;
  }
  const absolute = raw.startsWith("/") && !raw.startsWith("//") ? `${config.forumUrl}${raw}` : raw;
  let parsed: URL;
  try {
    parsed = new URL(absolute);
  } catch {
    return fallback;
  }
  const allowed = [config.forumUrl, config.websiteUrl, config.chatUrl, config.rocketUrl].filter(Boolean);
  if (parsed.username || parsed.password || !allowed.includes(parsed.origin)) {
    return fallback;
  }
  if (!absolute.toLowerCase().startsWith(`${parsed.origin}/`) && absolute.toLowerCase() !== parsed.origin) {
    // e.g. a default port written out, or other non-canonical spellings
    return fallback;
  }
  return parsed.href;
}

// The pending sign-in ({state, PKCE verifier, return URL}) lives in a short
// encrypted cookie, so no server-side store is needed.
export const PENDING_COOKIE = "osai_sso_pending";
export const PENDING_COOKIE_PATH = "/auth/osai";
export const PENDING_MAX_AGE_SECONDS = 600;

interface PendingSignIn {
  state: string;
  verifier: string;
  returnUrl: string;
  createdAt: number;
}

function cookieKey(config: OsaiSsoConfig): Buffer {
  return Buffer.from(crypto.hkdfSync("sha256", config.clientSecret, "osai-forum", "pending-sign-in-cookie", 32));
}

export function sealPending(pending: PendingSignIn, config: OsaiSsoConfig): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", cookieKey(config), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(pending), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

export function unsealPending(sealed: string | undefined, config: OsaiSsoConfig): PendingSignIn | null {
  if (!sealed) return null;
  try {
    const raw = Buffer.from(sealed, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", cookieKey(config), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const pending = JSON.parse(json) as PendingSignIn;
    if (Date.now() - pending.createdAt > PENDING_MAX_AGE_SECONDS * 1000) return null;
    return pending;
  } catch {
    return null;
  }
}

export function newPendingSignIn(returnUrl: string) {
  const state = crypto.randomBytes(32).toString("base64url");
  const verifier = crypto.randomBytes(48).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { pending: { state, verifier, returnUrl, createdAt: Date.now() }, challenge };
}

export function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function callbackUrl(config: OsaiSsoConfig): string {
  return `${config.forumUrl}/auth/osai/callback`;
}

export function authorizeUrl(config: OsaiSsoConfig, state: string, challenge: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: callbackUrl(config),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  });
  return `${config.chatUrl}/oauth/authorize?${params.toString()}`;
}

export interface OsaiProfile {
  mmUserId: string;
  username: string;
  displayName: string;
  active: boolean;
}

interface MattermostMe {
  id: string;
  username: string;
  nickname?: string;
  delete_at: number;
}

/** The chat nickname, else the username (the same rule on every site). */
function displayNameOf(me: MattermostMe): string {
  return (me.nickname ?? "").trim() || me.username;
}

/**
 * Exchange the code, read who signed in, then revoke the chat token at once:
 * Mattermost tokens are not scoped, so the forum must not keep one.
 */
export async function fetchProfileWithCode(code: string, verifier: string, config: OsaiSsoConfig): Promise<OsaiProfile> {
  const tokenResponse = await fetch(`${config.chatBackendUrl}/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: callbackUrl(config),
      client_id: config.clientId,
      client_secret: config.clientSecret,
      code_verifier: verifier,
    }),
  });
  if (!tokenResponse.ok) {
    throw new Error(`OSAI SSO: token exchange failed with HTTP ${tokenResponse.status}`);
  }
  const { access_token: accessToken } = await tokenResponse.json() as { access_token?: string };
  if (!accessToken) {
    throw new Error("OSAI SSO: token response had no access token");
  }
  const auth = { Authorization: `Bearer ${accessToken}` };
  try {
    const meResponse = await fetch(`${config.chatBackendUrl}/api/v4/users/me`, { headers: auth });
    if (!meResponse.ok) {
      throw new Error(`OSAI SSO: /users/me failed with HTTP ${meResponse.status}`);
    }
    const me = await meResponse.json() as MattermostMe;
    if (!me.id || !me.username) {
      throw new Error("OSAI SSO: /users/me returned no id or username");
    }
    return { mmUserId: me.id, username: me.username, displayName: displayNameOf(me), active: me.delete_at === 0 };
  } finally {
    const logout = await fetch(`${config.chatBackendUrl}/api/v4/users/logout`, { method: "POST", headers: auth })
      .catch((e) => e as Error);
    if (logout instanceof Error || !logout.ok) {
      // eslint-disable-next-line no-console
      console.error("OSAI SSO: could not revoke the chat token after sign-in");
    }
  }
}

let bindingIndexReady = false;

/** One forum account per chat user id, enforced by the database. */
async function ensureBindingIndex() {
  if (bindingIndexReady) return;
  await getSqlClientOrThrow("write").none(`
    CREATE UNIQUE INDEX IF NOT EXISTS "idx_Users_services_osai_id"
    ON "Users" ((services->'osai'->>'id'))
    WHERE services->'osai'->>'id' IS NOT NULL
  `);
  bindingIndexReady = true;
}

async function findByMmId(mmUserId: string): Promise<DbUser | null> {
  return await Users.findOne({ "services.osai.id": mmUserId });
}

async function assertUsernameFree(username: string, exceptUserId: string | null) {
  const holder = await Users.findOne({ username });
  if (holder && holder._id !== exceptUserId) {
    throw new Error(`OSAI SSO: username "${username}" already belongs to forum user ${holder._id}`);
  }
}

/**
 * Overwrite the local username and display name from the chat, and make the
 * configured chat admins forum admins. Never removes admin rights: those stay
 * managed on the forum.
 */
async function syncUser(user: DbUser, profile: OsaiProfile, config: OsaiSsoConfig, forumType: ForumTypeString): Promise<DbUser> {
  const data: Partial<DbUser> = {};
  if (user.username !== profile.username) {
    await assertUsernameFree(profile.username, user._id);
    data.username = profile.username;
  }
  if (user.displayName !== profile.displayName) data.displayName = profile.displayName;
  if (!user.isAdmin && config.adminMmIds.includes(profile.mmUserId)) data.isAdmin = true;
  if (Object.keys(data).length === 0) return user;
  // Server-side write on the chat's authority: users cannot rename themselves
  // here, so the self-service rename checks do not apply.
  return await updateUser({ selector: { _id: user._id }, data }, createAdminContext({ forumType }));
}

/**
 * Find the forum account bound to this chat id, or create one. Existing forum
 * accounts are bound only by an explicit admin step that writes
 * services.osai.id; nothing here matches on email or username.
 */
export async function upsertUserFromProfile(profile: OsaiProfile, config: OsaiSsoConfig, forumType: ForumTypeString): Promise<DbUser> {
  await ensureBindingIndex();
  const existing = await findByMmId(profile.mmUserId);
  if (existing) {
    return await syncUser(existing, profile, config, forumType);
  }
  await assertUsernameFree(profile.username, null);
  return await createUser({
    data: {
      username: profile.username,
      displayName: profile.displayName,
      isAdmin: config.adminMmIds.includes(profile.mmUserId),
      services: { osai: { id: profile.mmUserId } },
    } as AnyBecauseTodo,
  }, createAnonymousContext({ forumType }));
}

// Changes are read from where this instance last stopped; a fresh instance
// starts from 0, which re-reads every profile once (harmless, idempotent).
let profileCursor = 0;

/**
 * Pull name and active-state changes from the chat and apply them to bound
 * accounts. Run every minute by app/api/cron/every-minute; a failure is logged
 * and does not fail the other cron tasks.
 */
export async function syncProfilesFromChat(forumType: ForumTypeString): Promise<void> {
  try {
    await pullProfiles(forumType);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`OSAI SSO: profile sync failed: ${(e as Error).message}`);
  }
}

async function pullProfiles(forumType: ForumTypeString): Promise<void> {
  const config = getOsaiSsoConfig(forumType);
  if (!config) return;
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const response = await fetch(
    `${config.chatBackendUrl}/plugins/org.osaidefense.sso/api/v1/profiles?since=${profileCursor}`,
    { headers: { Authorization: `Basic ${basic}`, Accept: "application/json" } },
  );
  if (!response.ok) {
    throw new Error(`OSAI SSO: profile sync failed with HTTP ${response.status}`);
  }
  const body = await response.json() as {
    cursor: number,
    users: Array<{ mm_user_id: string, username: string, display_name: string, active: boolean }>,
  };
  for (const entry of body.users) {
    const user = await findByMmId(entry.mm_user_id);
    if (!user) continue;
    const profile: OsaiProfile = {
      mmUserId: entry.mm_user_id,
      username: entry.username,
      displayName: entry.display_name,
      active: entry.active,
    };
    if (!profile.active) {
      await invalidateLoginTokensFor(user._id);
    }
    try {
      await syncUser(user, profile, config, forumType);
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error(`OSAI SSO: profile sync skipped forum user ${user._id}: ${(e as Error).message}`);
    }
  }
  profileCursor = body.cursor;
}
