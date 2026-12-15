import { DEFAULT_ID_FIELD } from "../helpers/sharedFieldConstants";

const schema = {
  _id: DEFAULT_ID_FIELD,
  userId: {
    database: {
      type: "TEXT",
      nullable: false,
    },
  },
  // Base64url, as the browser reports it.
  credentialId: {
    database: {
      type: "TEXT",
      nullable: false,
    },
  },
  // Base64url COSE public key.
  publicKey: {
    database: {
      type: "TEXT",
      nullable: false,
    },
  },
  // The authenticator's signature counter: a uint32, too big for INTEGER.
  counter: {
    database: {
      type: "DOUBLE PRECISION",
      nullable: false,
    },
  },
  createdAt: {
    database: {
      type: "TIMESTAMPTZ",
      nullable: false,
    },
  },
  lastUsedAt: {
    database: {
      type: "TIMESTAMPTZ",
      nullable: true,
    },
  },
} satisfies Record<string, CollectionFieldSpecification<"Passkeys">>;

export default schema;
