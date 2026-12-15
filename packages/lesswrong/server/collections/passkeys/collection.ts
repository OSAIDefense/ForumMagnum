import { createCollection } from "@/lib/vulcan-lib/collections";
import schema from "@/lib/collections/passkeys/newSchema";
import { DatabaseIndexSet } from "@/lib/utils/databaseIndexSet";

/**
 * Members' passkeys (WebAuthn credentials), for signing in without a
 * password. Server-only: it has no GraphQL type. See server/osai/passkeys.ts.
 */
export const Passkeys = createCollection({
  collectionName: "Passkeys",
  typeName: "Passkey",
  schema,
  getIndexes: () => {
    const indexSet = new DatabaseIndexSet();
    indexSet.addIndex("Passkeys", {credentialId: 1}, {unique: true});
    indexSet.addIndex("Passkeys", {userId: 1});
    return indexSet;
  },
});

export default Passkeys;
