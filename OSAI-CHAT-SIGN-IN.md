# Chat sign-in (optional)

The forum can hand sign-in to OSAI Defense's chat, a Mattermost server. One
account then works on the main site, this forum, the chat and, if you run it,
Rocket.Chat. It is **off by default**: with its variables unset the forum keeps
its own accounts, login form, Turnstile check and Google/GitHub sign-in exactly
as before.

## External pieces

Until these move into OSAIDefense repositories they live in forks:

- Mattermost with the OSAI SSO plugin and sign-in pages:
  https://github.com/csaftoiu/mattermost/tree/main/osai. The contract this
  forum implements is pinned at
  https://github.com/csaftoiu/mattermost/blob/6c8b75e0c9b2322a60923538d856e4097f706692/osai/SSO-CONTRACT.md
  (endpoints, the profiles feed, the sign-out trip, the return-URL rules).
  Rocket.Chat is §4a there. §0 still says "the three sites, no port"; this
  forum also accepts the Rocket.Chat site and origins with ports.
- Optional Rocket.Chat: https://github.com/csaftoiu/Rocket.Chat/tree/main/osai.

## What changes when it is on

- `/login`, the header's Login popup and Join, and every other place that shows
  the login form show **Sign in** and **Create account** buttons instead. Both
  go to the chat and come back to the same page.
- The server refuses password login, sign-up, password-reset emails, Google and
  GitHub sign-in (`/auth/google/callback`, `/auth/github/callback` return 404),
  GraphQL `createUser`, and any GraphQL change to `username` or `displayName`,
  admins included.
- Usernames and display names come from the chat: the chat username, and the
  chat nickname as display name (the username if the nickname is empty).
  They are copied on every sign-in and, every minute, by
  `/api/cron/every-minute`. Account settings show the name read-only, with no
  password section. A deactivated chat user's forum sessions end at the next
  sync.
- `/logout` signs out of every site: the chat ends its session and visits each
  site's `/auth/osai/logout`.
- The header and the side menu link to the chat ("Mattermost") and, if set,
  "Rocket.Chat". The user menu gets "Name & OSAI account", the chat's account
  page.
- Accounts are tied to the immutable chat user id (`services.osai.id`, unique
  index `idx_Users_services_osai_id`), never to an email or a name. Accounts
  made through the chat have no email address on the forum, so they get no
  forum emails.

Code: `packages/lesswrong/server/osaiSso/`, `app/auth/osai/`,
`packages/lesswrong/components/osai/OsaiChatSignIn.tsx`; the switch is the
`osaiChatSignIn` setting in `instanceSettings.ts`, filled from the environment
in `prodOsai.ts`. The other files carry one- or two-line checks of that
setting.

## Settings

Vercel environment variables (Production). Mark the secret ones Sensitive.

| Variable | | Meaning |
|---|---|---|
| `OSAI_CHAT_URL` | required | The chat's public URL, e.g. `https://chat.osaidefense.org` |
| `OSAI_SSO_CLIENT_ID` | required | This forum's OAuth client id at the chat |
| `OSAI_SSO_CLIENT_SECRET` | required, secret | Its client secret. Also keys the short sign-in cookie |
| `OSAI_ADMIN_MM_ID` | optional | Chat user ids, comma-separated, made forum admins when they sign in. Never removes admin rights |
| `OSAI_ROCKET_URL` | optional | Rocket.Chat's public URL: menu link and allowed return target |
| `OSAI_CHAT_BACKEND_URL` | optional | Where the server reaches the chat, if not `OSAI_CHAT_URL` |
| `OSAI_FORUM_URL` | optional | This forum's public URL, if not `https://$SITE_URL` |
| `OSAI_WWW_URL` | optional | The main site's URL, if not `https://osaidefense.org`. Also moves the header's main-site links (for staging) |
| `CRON_SECRET` | required for name sync | Already needed by upstream's crons |

All three required variables turn it on. Setting only some of them, or an
optional one without them, makes every page of that deployment fail with HTTP
500, and the logs say `Chat sign-in is half configured: … not set` (or
`… set without …`), naming the variables. A half-configured sign-in never goes
live; open the deployment once after changing these variables, and roll back if
it shows that error.

Name sync rides on the existing `/api/cron/every-minute` entry in
`vercel.json`. Vercel runs per-minute crons only on paid plans; on Hobby,
crons run at most once a day, and names then update on each sign-in only. Check
**Settings → Cron Jobs** in Vercel after deploying. Elsewhere, have a scheduler
call `GET https://<forum>/api/cron/every-minute` every minute with the header
`Authorization: Bearer <CRON_SECRET>`, taking the secret from its own secret
store (not from a command line, where other processes can read it).

## Turn it on

1. **At the chat:** register this forum as a confidential OAuth client with
   callback `https://<forum>/auth/osai/callback`, and add the forum's origin to
   the chat's allowed return targets and sign-out trip (SSO-CONTRACT.md).
2. **Bind existing accounts you want to keep, admins first.** Once it is on,
   nobody can use a forum password. A person's first chat sign-in creates a new
   forum account unless their existing one is bound to their chat user id; if
   their chat username is already a forum username, sign-in fails until that
   account is bound or renamed. Bind at least one admin before enabling.

   Before binding:
   - **Back up the database**, e.g. take a Neon branch or `pg_dump` of
     production, so a wrong binding can be undone.
   - **Verify each identity.** Confirm that the chat user and the forum account
     belong to the same person, for example by having them tell you their chat
     user id from the chat's profile while signed in to the forum account, or
     through another channel you already trust. Do not bind because the emails
     or names match: either can belong to someone else.

   Then run this against the production database (connect as in `OSAI.md`,
   step 5 of "Merge upstream"), once per person:
   ```sql
   \set forum_id 'the forum user _id (17 characters)'
   \set chat_id 'the Mattermost user id (26 characters)'
   BEGIN;
   CREATE UNIQUE INDEX IF NOT EXISTS "idx_Users_services_osai_id"
     ON "Users" ((services->'osai'->>'id')) WHERE services->'osai'->>'id' IS NOT NULL;
   UPDATE "Users"
     SET services = jsonb_set(coalesce(services, '{}'::jsonb), '{osai}', jsonb_build_object('id', :'chat_id'))
     WHERE _id = :'forum_id' AND services->'osai'->>'id' IS NULL;
   SELECT _id, username, services->'osai'->>'id' AS chat_id FROM "Users" WHERE _id = :'forum_id';
   COMMIT;
   ```
   Expect `UPDATE 1`; the index refuses a chat id that is already bound to
   someone else. The unique index is required, also on a fresh install: the
   forum creates it itself (`CREATE UNIQUE INDEX IF NOT EXISTS`) at the first
   chat sign-in, before it looks up or creates the account; no migration does. The line above
   creates it early because you bind before the forum has run with sign-in on. Find a forum id with
   `SELECT _id FROM "Users" WHERE username = '...'`, and a chat id in the
   Mattermost System Console (Users) or with `mmctl user search <name> --json`.
   At their next sign-in the account takes the chat's username and display name.
   Existing forum admins stay admins once bound.
3. **Set the variables** above in Vercel and redeploy (environment changes take
   effect on the next deployment).
4. **Check** on the deployment:
   - `/login` shows only Sign in / Create account.
   - Signing in returns you to the page you started on, signed in as your
     chat name.
   - The header shows Mattermost (and Rocket.Chat).
   - Account settings show the name read-only.
   - Log out ends the chat session too.
   - The Vercel logs show no `OSAI SSO:` errors from the minute cron.

## If a sign-in fails

The person is sent back to the page they started on, still signed out, with
no message. The reason is only in the logs, as `OSAI SSO: sign-in failed: …`:

- `username "…" already belongs to forum user …`: the chat user is not bound
  to a forum account, and a forum account already has their chat username. The
  forum never binds by name or email, so it refuses to create a second account.
  This also happens if a forum database was copied from another site (staging,
  a restored backup) and its accounts are bound to that site's chat ids.
  Remedy: confirm the forum account belongs to this chat user, then bind it
  with the SQL in "Turn it on", step 2. If an account is bound to the wrong
  chat id, change the id the same way: back up, verify the identity, then
  run the `UPDATE` without the `AND services->'osai'->>'id' IS NULL` guard.
  If it is someone else's account, rename one of the two.
- `chat account is deactivated`, `forum user … is deleted or banned`: as
  intended.
- `no pending sign-in`, `missing code or state mismatch`: the sign-in took
  over ten minutes, or cookies are blocked. The person tries again.
- `the chat refused the sign-in`, or an HTTP error from the chat: check the
  client id, secret, callback URL and `OSAI_CHAT_BACKEND_URL`.

## Turn it off (rollback)

Remove the `OSAI_*` variables and redeploy, or use Vercel's Instant Rollback to
the previous deployment. The forum goes back to its own accounts at once.

- Chat-made accounts have no forum password or email. To sign in locally again,
  an admin must give them an email, and they then use "Forgot password".
- Bound accounts keep their passwords and work as before.
- The `services.osai.id` values and the index stay. They are harmless while it
  is off, and they bind the same accounts again if you turn it back on.

To remove the code instead, revert this pull request's merge commit.

## Tests

`npx jest --config jest.unit.config.ts packages/lesswrong/unitTests/osaiSso.tests.ts`
covers the return-URL rules, the sealed sign-in cookie and the on/off/partial
switch.
