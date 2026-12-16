import "./integrationTestSetup";
import { createDummyUser } from "./utils";
import { randomId } from "../lib/random";
import Passkeys from "../server/collections/passkeys/collection";
import PasskeyChallenges from "../server/collections/passkeyChallenges/collection";
import PasskeyChallengesRepo from "../server/repos/PasskeyChallengesRepo";
import { emailTokenTypesByName } from "../server/emails/emailTokens";
import { runQuery } from "../server/vulcan-lib/query";
import { createAnonymousContext } from "../server/vulcan-lib/createContexts";

const minutesAgo = (minutes: number) => new Date(Date.now() - (minutes * 60 * 1000));

const issueChallenge = async (userId: string | null, createdAt = new Date()) => {
  const challenge = randomId();
  await PasskeyChallenges.rawInsert({ challenge, userId, createdAt });
  return challenge;
};

const addPasskey = (userId: string) => Passkeys.rawInsert({
  userId,
  credentialId: randomId(),
  publicKey: "publicKey",
  counter: 0,
  createdAt: new Date(),
  lastUsedAt: null,
});

describe("PasskeyChallengesRepo.consume", () => {
  it("accepts a challenge only once", async () => {
    const challenge = await issueChallenge("member1");
    const repo = new PasskeyChallengesRepo();
    expect(await repo.consume(challenge, "member1", minutesAgo(5))).toBe(true);
    expect(await repo.consume(challenge, "member1", minutesAgo(5))).toBe(false);
  });

  it("refuses a challenge issued to another member or to sign-in", async () => {
    const challenge = await issueChallenge("member1");
    const repo = new PasskeyChallengesRepo();
    expect(await repo.consume(challenge, "member2", minutesAgo(5))).toBe(false);
    expect(await repo.consume(challenge, null, minutesAgo(5))).toBe(false);
  });

  it("refuses a sign-in challenge for adding a passkey", async () => {
    const challenge = await issueChallenge(null);
    expect(await new PasskeyChallengesRepo().consume(challenge, "member1", minutesAgo(5))).toBe(false);
  });

  it("refuses an expired challenge", async () => {
    const challenge = await issueChallenge(null, minutesAgo(10));
    expect(await new PasskeyChallengesRepo().consume(challenge, null, minutesAgo(5))).toBe(false);
  });
});

describe("taking away a member's sign-in", () => {
  it("removes their passkeys when an admin soft-deletes them", async () => {
    const admin = await createDummyUser({ isAdmin: true });
    const member = await createDummyUser();
    await addPasskey(member._id);
    await runQuery(`mutation { SoftDeleteUser(userId: "${member._id}") }`, {}, { currentUser: admin });
    expect(await Passkeys.find({ userId: member._id }).fetch()).toEqual([]);
  });

  it("removes their passkeys when they reset their password", async () => {
    const member = await createDummyUser();
    await addPasskey(member._id);
    await emailTokenTypesByName.resetPassword.onUseAction(member, {}, { password: "a new password" }, createAnonymousContext());
    expect(await Passkeys.find({ userId: member._id }).fetch()).toEqual([]);
  });
});
