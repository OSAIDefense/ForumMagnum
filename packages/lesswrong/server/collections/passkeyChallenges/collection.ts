import { createCollection } from "@/lib/vulcan-lib/collections";
import schema from "@/lib/collections/passkeyChallenges/newSchema";
import { DatabaseIndexSet } from "@/lib/utils/databaseIndexSet";

/**
 * One-time challenges for adding a passkey or signing in with one. A row is
 * deleted when it is used, so a signed response can't be replayed. See
 * server/osai/passkeys.ts.
 */
export const PasskeyChallenges = createCollection({
  collectionName: "PasskeyChallenges",
  typeName: "PasskeyChallenge",
  schema,
  getIndexes: () => {
    const indexSet = new DatabaseIndexSet();
    indexSet.addIndex("PasskeyChallenges", {challenge: 1}, {unique: true});
    indexSet.addIndex("PasskeyChallenges", {createdAt: 1});
    return indexSet;
  },
});

export default PasskeyChallenges;
