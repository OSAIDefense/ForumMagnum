import { DEFAULT_ID_FIELD } from "../helpers/sharedFieldConstants";

const schema = {
  _id: DEFAULT_ID_FIELD,
  challenge: {
    database: {
      type: "TEXT",
      nullable: false,
    },
  },
  // The member adding a passkey. Null for a sign-in challenge.
  userId: {
    database: {
      type: "TEXT",
      nullable: true,
    },
  },
  createdAt: {
    database: {
      type: "TIMESTAMPTZ",
      nullable: false,
    },
  },
} satisfies Record<string, CollectionFieldSpecification<"PasskeyChallenges">>;

export default schema;
