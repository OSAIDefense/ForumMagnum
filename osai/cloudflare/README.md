# ForumMagnum on Cloudflare Containers

The optional container deployment uses the OSAI Forum instance settings and a
direct, hostname-verified TLS connection to managed PostgreSQL. Build from
a clean reviewed ForumMagnum checkout. The upstream default branch is `master`.
The GitHub workflow and Vercel deployment remain independent.

1. Prepare the Forum database with its usual schema and content. Follow the
   [shared sign-in guide](../../OSAI-CHAT-SIGN-IN.md) for trusted client
   registration, account binding and the grant schema. If the application
   role differs from the schema owner, grant it SELECT, INSERT, UPDATE and
   DELETE on `OsaiForumGrants` and SELECT and UPDATE on
   `OsaiProfileSyncState`. Keep the Forum's original identity and user
   records. The container pool uses three connections per replica; allow
   room for up to three replicas and for operator work.
2. Prepare a private Worker secrets JSON outside the checkout with mode
   0600. Set `PG_URL` to a credential-free
   `postgresql://<direct-dns-host>:5432/<database>`, and supply `PGUSER` and
   `PGPASSWORD` separately. The managed database certificate must verify
   against the container trust store. Supply the trusted client's
   `OSAI_SSO_CLIENT_ID` and `OSAI_SSO_CLIENT_SECRET`, the verified
   `OSAI_ADMIN_MM_ID`, and `OSAI_CHAT_BACKEND_URL=https://mm.osaid.io`.
3. Generate matching Worker and image settings with Node 24. Use a new
   config path outside the checkout. The public values are built into the
   image and the launcher checks them against the runtime configuration.

   ```sh
   cd osai/cloudflare
   npm ci
   export OSAI_SSO_V3=true
   export OSAI_AUTH_URL=https://auth.osaid.io
   export OSAI_CHAT_URL=https://mm.osaid.io
   export OSAI_WWW_URL=https://osaid.io
   export OSAI_ROCKET_URL=https://chat.osaid.io
   node write-config.mjs https://forum.osaid.io "$PRIVATE_CONFIG_PATH"
   npm run deploy -- --dry-run --config "$PRIVATE_CONFIG_PATH"
   ```

   The generated config defines the exact custom domain and disables
   workers.dev. Publish through the authorized Wrangler profile only when
   the operator and deployment owner are ready. Run `npm run deploy --
   --config "$PRIVATE_CONFIG_PATH" --secrets-file "$PRIVATE_SECRETS_PATH"`.
4. Check the Forum's health endpoint, public topic and wiki reads, local
   OAuth callback, exact returns and profile poll. Test an ended grant by
   signing out at Mattermost and checking that the Forum session ends.
   Keep the grant verifier and durable profile cursor when rolling back a
   shared release. A legacy verifier can accept tokens without their
   provider grants.

`OSAI_GUEST_ONLY=true` is a shared-mode Worker setting for a provider pause.
It blocks new authenticated requests and strips session credentials from
public reads. It does not terminate an already accepted WebSocket or
stream. Keep polling and the grant verifier active, confirm existing
connections have drained, and verify provider grants before restoring
member traffic.
