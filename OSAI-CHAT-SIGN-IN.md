# Chat sign-in (optional)

The forum can hand sign-in to OSAI Defense's chat, a Mattermost server. One
account then works on the main site, this forum, the chat and, if you run it,
Rocket.Chat. It is **off by default**: with its variables unset the forum keeps
its own accounts, login form, Turnstile check and Google/GitHub sign-in exactly
as before.

## External pieces

Until their pull requests to the OSAIDefense repositories are merged, these
live in forks:

- Mattermost with the OSAI sign-in plugin (`org.osaidefense.sso`) and its
  operator guide:
  https://github.com/csaftoiu/mattermost/blob/osai/upstream-integration/osai/README.md
  ("One origin per role", "A. Connect a site to an existing provider",
  "B. Run your own provider").
  The contract this forum implements is pinned at
  https://github.com/csaftoiu/mattermost/blob/6c8b75e0c9b2322a60923538d856e4097f706692/osai/SSO-CONTRACT.md
  (endpoints, the profiles feed, the sign-out trip, the return-URL rules).
  Rocket.Chat is §4a there. §0 still says "the three sites, no port"; this
  forum also accepts the Rocket.Chat site and origins with ports.
- Optional Rocket.Chat:
  https://github.com/csaftoiu/Rocket.Chat/blob/osai/upstream-integration/osai/README.md.
- The main site (osaidefense.org) implements the same `/auth/osai/*`
  endpoints; the chat's sign-in trip passes through it (below). Its guide:
  https://github.com/csaftoiu/www/blob/osai/upstream-integration/docs/community-sso.md
  (pull request https://github.com/OSAIDefense/www/pull/8).

## The existing chat: https://osai-defense-chat.zapto.org

A chat that already provides this sign-in runs at
**https://osai-defense-chat.zapto.org**. Today its sign-in trip serves the
demonstration sites https://osai-defenders.zapto.org (forum) and
https://osai-defense.zapto.org (main site). Two people are involved:

- the **chat operator**, who administers that Mattermost server, and
- the **forum owner**, who controls this forum's Vercel project and database.

### One site per role (current limit)

The chat's sign-in plugin knows exactly **one forum origin, one main-site
origin and, optionally, one Rocket.Chat origin** (its `ForumOrigin`,
`WWWOrigin` and `RocketOrigin` settings). Every sign-in and sign-out walks
through all of them in that order: chat → forum `/auth/osai/login` → main
site `/auth/osai/login` → [Rocket.Chat] → the page the person started on. So:

- Pointing the chat at https://forum.osaidefense.org **replaces** the
  demonstration forum in the trip; the two cannot both be served. Either the
  chat operator and both forum owners agree a switch-over time, and the
  demonstration forum turns its chat sign-in off at that moment, or the chat
  operator runs a **separate copy** of the chat for the new sites. The
  operator must never repoint the existing chat without that agreement: people
  signed in to the demonstration sites would silently land on other sites.
- The main site is part of every trip. The forum cannot join on its own: the
  main site named in `WWWOrigin` must serve `/auth/osai/login` and
  `/auth/osai/logout`, and this forum's `OSAI_WWW_URL` must be that same
  origin. In practice osaidefense.org and forum.osaidefense.org switch
  together.

### Steps (example: forum.osaidefense.org)

Do them in this order. Secrets go from the chat operator to the forum owner
privately (a password manager share or another end-to-end encrypted channel),
never in email, chat, tickets, git or pull requests.

1. **Agree the switch-over** between the chat operator and the owners of this
   forum, the main site and the demonstration sites (or decide on a separate
   copy of the chat, which then takes the place of osai-defense-chat.zapto.org
   below).
2. **Chat operator:** in the System Console, under Integrations → OAuth 2.0
   Applications → Add (with "Enable OAuth 2.0 Service Provider" on), create
   the forum's application. A system admin must do this, because only a
   system admin can set "Is Trusted":
   - Is Trusted: yes (no consent screen)
   - Homepage: `https://forum.osaidefense.org`
   - Callback URL, exactly: `https://forum.osaidefense.org/auth/osai/callback`
   Then, under Plugins → "OSAI Defense sign-in", add its client id to "OAuth
   app ids allowed to read profiles" (`ProfileClientIDs`, comma-separated), so
   the forum may read the profiles feed. Do this before the forum goes live:
   until then its name sync is refused. The demonstration host's own
   provisioning script hardcodes the zapto origins; do not use it here.
   Hand the forum owner, privately: the client id, the client secret, and the
   chat user ids of the people who should be forum admins.
3. **Forum owner:** bind existing accounts and admins (below, "Turn it on",
   step 2), then set in Vercel (Production):
   ```
   OSAI_CHAT_URL=https://osai-defense-chat.zapto.org
   OSAI_SSO_CLIENT_ID=<from the operator>
   OSAI_SSO_CLIENT_SECRET=<from the operator, Sensitive>
   OSAI_ADMIN_MM_ID=<chat user ids, comma-separated>
   OSAI_WWW_URL=https://osaidefense.org
   ```
   `OSAI_FORUM_URL` is not needed when `SITE_URL` is `forum.osaidefense.org`.
   The main site does the same on its side with its own client, callback
   `https://osaidefense.org/auth/osai/callback` (its guide).
   Redeploy both at the agreed time. Until step 4 the chat does not know the
   new origins yet, so a sign-in started there ends on the chat's front page;
   do step 4 right after, at a quiet hour.
4. **Chat operator, straight after:** in the System Console, Plugins → "OSAI
   Defense sign-in", set "Forum origin" (`ForumOrigin`) to
   `https://forum.osaidefense.org` and "Website origin" (`WWWOrigin`) to
   `https://osaidefense.org`.
   The chat now accepts these origins as return targets and walks them in its
   sign-in and sign-out trips. The demonstration forum and main site turn their
   chat sign-in off at the same time.
5. **Test** as in "Turn it on", step 4, starting once from the forum, once from
   the main site and once from the chat.
6. **Rocket.Chat** (optional, later): Rocket.Chat serves its `/auth/osai/*`
   endpoints first; then forum and main site set `OSAI_ROCKET_URL`; the chat
   operator sets `RocketOrigin` last (its guide above).

**Rollback** is the reverse order: the chat operator restores `ForumOrigin`
and `WWWOrigin` (or `RocketOrigin` to empty) first, so no trip is sent to a
site that is turning sign-in off; then the forum and the main site both go
back to their previous matching releases and settings (for the forum: remove
the `OSAI_*` variables and redeploy, or Instant Rollback; see "Turn it off");
last, the chat operator deletes the forum's OAuth application and removes its
id from `ProfileClientIDs`.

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
| `OSAI_CHAT_URL` | required | The chat's public origin, e.g. `https://osai-defense-chat.zapto.org`. Browsers are sent to its `/sso/signin`, `/sso/signup`, `/sso/signout` and `/sso/account`, which its reverse proxy provides (operator guide) |
| `OSAI_SSO_CLIENT_ID` | required | This forum's OAuth client id at the chat |
| `OSAI_SSO_CLIENT_SECRET` | required, secret | Its client secret. Also keys the short sign-in cookie |
| `OSAI_ADMIN_MM_ID` | optional | Chat user ids, comma-separated, made forum admins when they sign in. Never removes admin rights |
| `OSAI_ROCKET_URL` | optional | Rocket.Chat's public URL: menu link and allowed return target |
| `OSAI_CHAT_BACKEND_URL` | optional | Where the server calls the chat (token exchange, profiles feed at `/plugins/org.osaidefense.sso/api/v1/profiles`), if not `OSAI_CHAT_URL`; only for a forum on the chat's own host. On Vercel leave it unset |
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

1. **At the chat:** register this forum as a trusted, confidential OAuth
   client with callback `https://<forum>/auth/osai/callback`, allow it to read
   profiles, and set the forum's origin in the chat's sign-in plugin. With
   the existing chat, follow "Steps" above for the order.
2. **Bind existing accounts you want to keep, admins first.** Once it is on,
   nobody can use a forum password. A person's first chat sign-in creates a new
   forum account unless their existing one is bound to their chat user id; if
   their chat username is already a forum username, sign-in fails until that
   account is bound or renamed. Bind at least one admin before enabling.

   Before binding:
   - **Back up the database**, e.g. take a Neon branch or `pg_dump` of
     production, so a wrong binding can be undone.
   - **Verify each identity.** Confirm that the chat user and the forum account
     belong to the same person, for example: send them a one-time phrase as a
     forum private message to the forum account, and have them send it back to
     the chat operator as a chat direct message from their chat account; or use
     another channel you already trust. Do not bind because the emails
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
   `SELECT _id FROM "Users" WHERE username = '...'`; the chat operator looks up
   a chat id in the Mattermost System Console (Users) or with
   `mmctl user search <name> --json` and passes it on.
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
