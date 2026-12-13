# Optional Mattermost sign-in for ForumMagnum

The upstream default branch is `master`. The usual ForumMagnum installation
keeps local signup, password and social login, email confirmation, Turnstile
and moderation settings when shared sign-in is unconfigured.

For `forum.osaid.io`, follow the [Cloudflare deployment guide](osai/cloudflare/README.md).
Mattermost at `https://mm.osaid.io` owns the account. Browser entry links use
`https://auth.osaid.io`, which redirects to that provider. Shared mode needs
origins under the same parent domain. Registering a callback under
`osaidefense.org` alone does not make it part of the `osaid.io` session.

1. With the [Mattermost operator](https://github.com/OSAIDefense/mattermost/pull/1),
   configure `https://forum.osaid.io` as the exact shared Forum origin and
   register a dedicated trusted confidential client with callback
   `https://forum.osaid.io/auth/osai/callback`. Append its client ID to the
   provider's existing `ProfileClientIDs` list for profile and grant access.
2. Back up the Forum database, apply
   [the grant and profile state schema](osai/cloudflare/db/forum-grants.sql)
   and bind existing accounts, starting with an administrator. Verify the
   immutable Mattermost ID of each account before setting `Users.services.osai.id`.
   No account is linked by email or username. Resolve name collisions before
   users sign in. The shared deployment uses the verified
   `OSAI_ADMIN_MM_ID` allowlist for administrator rights.
3. Enable shared mode only with the complete configuration. The Forum
   exchanges a silent OAuth code and accepts a session only after verifying
   the provider's matching grant. The profile feed updates names and
   invalidates ended sessions. The Cloudflare image polls through loopback.
   On an existing non-container installation, keep the every-minute cron.
4. Verify anonymous reads and exact returns, plus sign-in, sign-out and
   account revocation. Keep the grant verifier active when rolling back a
   shared release. To intentionally return to local authentication, revoke
   old forum tokens before switching modes and arrange password recovery for
   accounts created without email.

See the [shared sign-in contract](https://github.com/csaftoiu/mattermost/blob/522560a9bd5889480f7b0a207a6ee6561d985599/osai/SSO-CONTRACT.md#7-shared-authentication-on-osaidio-v3).
