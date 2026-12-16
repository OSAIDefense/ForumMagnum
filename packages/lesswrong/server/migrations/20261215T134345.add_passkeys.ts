import Passkeys from "../collections/passkeys/collection";
import PasskeyChallenges from "../collections/passkeyChallenges/collection";
import { createTable, dropTable } from "./meta/utils";

export const up = async ({db}: MigrationContext) => {
  await createTable(db, Passkeys);
  await createTable(db, PasskeyChallenges);
};

export const down = async ({db}: MigrationContext) => {
  await dropTable(db, PasskeyChallenges);
  await dropTable(db, Passkeys);
};
