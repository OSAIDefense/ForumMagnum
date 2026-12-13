-- Apply using the database owner before enabling Forum's v3 session bindings.
CREATE UNIQUE INDEX IF NOT EXISTS "idx_Users_services_osai_id"
  ON "Users" ((services->'osai'->>'id'))
  WHERE services->'osai'->>'id' IS NOT NULL;
CREATE TABLE IF NOT EXISTS "OsaiForumGrants" (
  "grantId" TEXT PRIMARY KEY,
  "mmUserId" TEXT NOT NULL,
  "tokenHashes" TEXT[] NOT NULL DEFAULT '{}',
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "endedAt" TIMESTAMPTZ
);
ALTER TABLE "OsaiForumGrants" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_osai_forum_grants_token_hashes
  ON "OsaiForumGrants" USING gin ("tokenHashes");
CREATE TABLE IF NOT EXISTS "OsaiProfileSyncState" (
  singleton BOOLEAN PRIMARY KEY CHECK (singleton),
  cursor BIGINT NOT NULL,
  "lastPolledAt" TIMESTAMPTZ NOT NULL
);
INSERT INTO "OsaiProfileSyncState" VALUES (TRUE, 0, '-infinity')
  ON CONFLICT (singleton) DO NOTHING;
