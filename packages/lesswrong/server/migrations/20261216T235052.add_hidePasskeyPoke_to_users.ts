import Users from "../collections/users/collection";
import { addField, dropField } from "./meta/utils";

export const up = async ({db}: MigrationContext) => {
  await addField(db, Users, "hidePasskeyPoke");
  // Members who already have a passkey never see the card.
  await db.none(`
    UPDATE "Users" SET "hidePasskeyPoke" = TRUE
    WHERE "_id" IN (SELECT "userId" FROM "Passkeys")
  `);
};

export const down = async ({db}: MigrationContext) => {
  await dropField(db, Users, "hidePasskeyPoke");
};
