import { EmailTokens } from "@/server/collections/emailTokens/collection";
import { randomSecret } from "@/lib/random";

/**
 * Adds forum members to the OSAI Defense mailing list (the one behind the
 * sign-up forms on osaidefense.org) if they ticked the box at sign-up.
 *
 * Nobody is added until they've confirmed their email address, so one person
 * can't sign up another. Until then the request is kept as a verifyEmail token
 * that is already used and never sent to anyone, with the address in params.
 *
 * Needs OSAI_FORMS_KEY, the same value as FORUM_KEY in the forms service
 * (OSAIDefense/www, services/forms). Without it the box isn't shown.
 */
const FORMS_URL = "https://forms.osaidefense.org/forum-signup";

async function addToMailingList(email: string) {
  const key = process.env.OSAI_FORMS_KEY;
  if (!key) throw new Error("OSAI_FORMS_KEY is not set");
  const response = await fetch(FORMS_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${key}` },
    body: JSON.stringify({ email }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`The forms service answered ${response.status}`);
}

/** Whether the user's current address is the one they've confirmed, not an older one. */
const currentEmailIsConfirmed = (user: DbUser) =>
  !!user.emails?.some((entry) => entry?.verified && entry.address === user.email);

/** Someone asked for updates: add them now if their email is confirmed, or remember it. */
export async function requestOsaiUpdates(user: DbUser) {
  if (!user.email) return;
  if (currentEmailIsConfirmed(user)) {
    await addToMailingList(user.email);
    return;
  }
  await EmailTokens.rawInsert({
    token: randomSecret(),
    tokenType: "verifyEmail",
    userId: user._id,
    usedAt: new Date(),
    params: { osaiUpdatesEmail: user.email },
  });
}

/**
 * Call once a user has confirmed their email (the first in user.emails, which
 * is the one UsersRepo.verifyEmail marks). Never throws, so a problem with
 * the mailing list can't stop someone confirming their account.
 */
export async function sendRequestedOsaiUpdates(user: DbUser) {
  try {
    const email = user.email;
    if (!email || user.emails?.[0]?.address !== email) return;
    const tokens = await EmailTokens.find({ userId: user._id, tokenType: "verifyEmail" }).fetch();
    // Only the address they asked with, in case they've changed it since.
    if (tokens.some((token) => token.params?.osaiUpdatesEmail === email)) await addToMailingList(email);
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(`Could not add user ${user._id} to the OSAI mailing list:`, e);
  }
}
