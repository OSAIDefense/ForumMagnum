import { NextResponse, type NextRequest } from "next/server";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { decodeClientDataJSON, isoBase64URL, isoUint8Array } from "@simplewebauthn/server/helpers";
import { forumTitleSetting, siteUrlSetting } from "@/lib/instanceSettings";
import { Passkeys } from "@/server/collections/passkeys/collection";
import { PasskeyChallenges } from "@/server/collections/passkeyChallenges/collection";
import { Users } from "@/server/collections/users/collection";
import PasskeyChallengesRepo from "@/server/repos/PasskeyChallengesRepo";
import { getUserFromReq } from "@/server/vulcan-lib/apollo-server/getUserFromReq";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { isPostgresUniqueViolation } from "@/server/utils/postgresErrors";

// Passkey sign-in (WebAuthn). The only module that loads @simplewebauthn/server,
// and only the routes in app/auth/passkey import it.
//
// PASSKEY_RP_ID is the domain passkeys are bound to (osaidefense.org in
// production). Unset, passkeys are off and every route returns 404.

const CHALLENGE_LIFETIME_MS = 5 * 60 * 1000;

class PasskeyError extends Error {}

interface RelyingParty {
  id: string;
  origin: string;
  name: string;
}

type PasskeyHandler = (req: NextRequest, rp: RelyingParty) => Promise<Response>;
type SignedInPasskeyHandler = (req: NextRequest, rp: RelyingParty, user: DbUser) => Promise<Response>;

/**
 * Wraps a passkey route: 404 while passkeys are off, JSON bodies only (so
 * another site can't post here without a CORS preflight), and a 400 for a
 * failed verification.
 */
export function passkeyRoute(handler: PasskeyHandler) {
  return async (req: NextRequest): Promise<Response> => {
    const rpID = process.env.PASSKEY_RP_ID;
    if (!rpID) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    // SITE_URL, not the request's forwarded host, which a client can set.
    const forumType = getForumTypeForRequest(req);
    const rp: RelyingParty = {
      id: rpID,
      origin: new URL(siteUrlSetting.get(forumType)).origin,
      name: forumTitleSetting.get(forumType),
    };
    if (req.method !== "GET" && !req.headers.get("content-type")?.startsWith("application/json")) {
      return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
    }
    try {
      return await handler(req, rp);
    } catch (error) {
      if (error instanceof PasskeyError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  };
}

export function signedInPasskeyRoute(handler: SignedInPasskeyHandler) {
  return passkeyRoute(async (req, rp) => {
    const user = await getUserFromReq(req);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handler(req, rp, user);
  });
}

async function issueChallenge(challenge: string, userId: string | null) {
  await PasskeyChallenges.rawRemove({ createdAt: { $lt: new Date(Date.now() - CHALLENGE_LIFETIME_MS) } });
  await PasskeyChallenges.rawInsert({ challenge, userId, createdAt: new Date() });
}

const REFUSED = "That passkey didn't work. Try again.";

/** Runs a library call, answering with a 400 if it throws: the library throws a plain Error for any response it refuses. */
async function refuseOnError<T>(check: () => T | Promise<T>): Promise<T> {
  try {
    return await check();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.warn("Passkey response refused:", error);
    throw new PasskeyError(REFUSED);
  }
}

/**
 * Uses up the challenge a response signed and returns it for the library to
 * check. It must be unexpired and issued to `userId` (null for sign-in). Each
 * challenge works once, so a signed response can't be replayed.
 */
async function consumeChallenge(response: RegistrationResponseJSON | AuthenticationResponseJSON, userId: string | null): Promise<string> {
  const { challenge } = await refuseOnError(() => decodeClientDataJSON(response.response.clientDataJSON));
  const issuedAfter = new Date(Date.now() - CHALLENGE_LIFETIME_MS);
  if (!await new PasskeyChallengesRepo().consume(challenge, userId, issuedAfter)) {
    throw new PasskeyError(REFUSED);
  }
  return challenge;
}

export async function registrationOptions(user: DbUser, rp: RelyingParty) {
  const existing = await Passkeys.find({ userId: user._id }).fetch();
  const options = await generateRegistrationOptions({
    rpName: rp.name,
    rpID: rp.id,
    userName: user.username ?? user.email ?? user._id,
    userDisplayName: user.displayName,
    userID: isoUint8Array.fromUTF8String(user._id),
    attestationType: "none",
    excludeCredentials: existing.map(passkey => ({ id: passkey.credentialId })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await issueChallenge(options.challenge, user._id);
  return options;
}

export async function addPasskey(user: DbUser, rp: RelyingParty, response: RegistrationResponseJSON) {
  const expectedChallenge = await consumeChallenge(response, user._id);
  const { verified, registrationInfo } = await refuseOnError(() => verifyRegistrationResponse({
    response,
    expectedChallenge,
    expectedOrigin: rp.origin,
    expectedRPID: rp.id,
    requireUserVerification: true,
  }));
  if (!verified) {
    throw new PasskeyError("Passkey not verified");
  }
  const { credential } = registrationInfo;
  try {
    await Passkeys.rawInsert({
      userId: user._id,
      credentialId: credential.id,
      publicKey: isoBase64URL.fromBuffer(credential.publicKey),
      counter: credential.counter,
      createdAt: new Date(),
      lastUsedAt: null,
    });
  } catch (error) {
    if (isPostgresUniqueViolation(error)) {
      throw new PasskeyError("This passkey is already added");
    }
    throw error;
  }
  await Users.rawUpdateOne({ _id: user._id }, { $set: { hidePasskeyPoke: true } });
}

export async function signInOptions(rp: RelyingParty) {
  const options = await generateAuthenticationOptions({ rpID: rp.id, userVerification: "required" });
  await issueChallenge(options.challenge, null);
  return options;
}

/** The member the passkey belongs to. The caller checks for a ban. */
export async function verifySignIn(rp: RelyingParty, response: AuthenticationResponseJSON): Promise<DbUser> {
  if (typeof response?.id !== "string") {
    throw new PasskeyError("Missing passkey id");
  }
  const passkey = await Passkeys.findOne({ credentialId: response.id });
  if (!passkey) {
    throw new PasskeyError("That passkey isn't on any account here.");
  }
  const expectedChallenge = await consumeChallenge(response, null);
  const { verified, authenticationInfo } = await refuseOnError(() => verifyAuthenticationResponse({
    response,
    expectedChallenge,
    expectedOrigin: rp.origin,
    expectedRPID: rp.id,
    credential: {
      id: passkey.credentialId,
      publicKey: isoBase64URL.toBuffer(passkey.publicKey),
      counter: passkey.counter,
    },
    requireUserVerification: true,
  }));
  if (!verified) {
    throw new PasskeyError("Passkey not verified");
  }
  await Passkeys.rawUpdateOne(
    { _id: passkey._id },
    { $set: { counter: authenticationInfo.newCounter, lastUsedAt: new Date() } },
  );
  const user = await Users.findOne({ _id: passkey.userId });
  if (!user) {
    throw new Error(`Passkey ${passkey._id} belongs to missing user ${passkey.userId}`);
  }
  return user;
}

export async function listPasskeys(user: DbUser) {
  const passkeys = await Passkeys.find({ userId: user._id }, { sort: { createdAt: 1 } }).fetch();
  return passkeys.map(({ _id, createdAt, lastUsedAt }) => ({ _id, createdAt, lastUsedAt }));
}

export async function removePasskey(user: DbUser, passkeyId: string) {
  await Passkeys.rawRemove({ _id: passkeyId, userId: user._id });
}
