# OSAI Defense fork

This repository runs https://forum.osaidefense.org. It is a fork of
[ForumMagnum](https://github.com/ForumMagnum/ForumMagnum), the software behind
LessWrong. This page is for whoever changes the fork or merges upstream into it.

## Where the fork differs

- Settings: `packages/lesswrong/server/settings/prodOsai.ts`, chosen by
  `ENV_NAME=prodOsai` on Vercel. Fork-only switches live in
  `packages/lesswrong/lib/instanceSettings.ts` and default to LessWrong's
  behaviour, so LessWrong code paths stay unchanged.
- LessWrong-only pages return 404 through
  `packages/lesswrong/components/layout/LessWrongOnlyLayout.tsx`, wrapped by an
  `app/<route>/layout.tsx` per route. Render `Error404` inside
  `RouteRoot delayedStatusCode`. `notFound()` in a layout leaves the status
  at 200.
- Links: `linkDomains` in `prodOsai.ts` makes `forum.osaidefense.org` the
  only on-site domain, so LessWrong links are ordinary external links.
  `linkPreviewSamples` lists OSAI content on `/debug/linkPreview`, and the
  preview routes the forum doesn't serve.
- Email goes through Resend when `RESEND_API_KEY` is set
  (`packages/lesswrong/server/emails/sendEmail.ts` and
  `packages/lesswrong/server/mailgun/mailgunSend.ts`).
- Post collaboration is off when `HOCUSPOCUS_URL` is unset at build time.
  The post editor is then Lexical without collaboration
  (`packages/lesswrong/lib/editor/postCollaboration.ts`).
- Logged-out homepage cache: `app/cache/home/route.ts` and
  `packages/lesswrong/lib/homePageCache/cachedHomeRoute.ts`, modeled on the
  post page cache and switched by `HOME_PAGE_CACHE_ENABLED`. Hooked into
  `middleware.ts` beside the post page cache rewrite.
- Dates render in UTC on the server, and the browser switches to its own
  timezone after hydration (`packages/lesswrong/components/common/withTimezone.tsx`).
  Upstream's `timezone` cookie is gone, so pages stay cacheable for every
  visitor.
- Passkey sign-in: `packages/lesswrong/server/osai/passkeys.ts` and the
  routes in `app/auth/passkey/`, on when `PASSKEY_RP_ID` is set. Passkeys
  are bound to that domain (`osaidefense.org`), so www and chat can accept
  the same passkeys later. The `Passkeys` and `PasskeyChallenges` tables have
  no GraphQL type. A card on the home page
  (`packages/lesswrong/components/osai/PasskeyPoke.tsx`) asks signed-in
  members to add a passkey until they add one or dismiss it, which sets
  `hidePasskeyPoke` on the user.
- Rate limit on `/auth/`: a Vercel WAF rule, "Rate limit /auth", allows 10
  requests per IP per minute and answers 429 after that. Passkey options
  write a database row on every request, so keep the rule while passkeys are
  on. It lives in Vercel, not in this repo:
  `npx vercel firewall rules inspect "Rate limit /auth"`.
- No new-member review: `memberReview: false` in `prodOsai.ts` approves each
  member at signup as the admin team account
  (`approveNewUserWhenReviewIsOff` in
  `packages/lesswrong/server/callbacks/userCallbackFunctions.tsx`), so
  posts and comments show at once. The manual migration `approveAllMembers`
  approved the members who joined before.
- Search with Elasticsearch off:
  `packages/lesswrong/server/search/postgres/PostgresSearchService.ts`
  answers `/api/search` from Postgres, with the same requests and results
  as `ElasticService`, so the search page and the tag and user pickers work.
  It searches the repos' search-document queries, so a word match scans the
  tables; past a few thousand posts, add full-text indexes.
- Terms and privacy: `/terms` and `/privacy` are posts by the OSAIDefense
  account (`termsPostId`, `privacyPostId` in `prodOsai.ts`). The privacy
  policy promises that sign-in records and browser IDs are deleted after 12
  months; `server/osai/signInRecordRetention.ts`, run from the midnight cron,
  keeps that promise. Change both together.
- CI: `.github/workflows/osaiChecks.yaml` runs lint and typecheck. Upstream's
  three workflows are disabled in the repository's Actions settings, because
  they need LessWrong's secrets and one deploys LessWrong.

Keep edits to upstream files to one or two lines, and put new code in new
files. That keeps upstream merges small.

## Performance

`PERFORMANCE.md` covers speed and capacity on Vercel: cold starts, the page
caches, what to do before a traffic peak, the future work, and how to run the
load test and profiler. Read it before you investigate a slowdown or
change caching.

## Dependencies

`DEPENDENCIES.md` lists every library, its role, the duplicates and the known
problems. Read it before you change a dependency or bring in code from
another project, such as `OSAIDefense/www`. Update it in the same pull
request as the dependency change.

## Scripts against production

`vercel env pull` writes `"[SENSITIVE]"` for every sensitive variable,
including `PG_URL` and `SITE_URL`. Pass both on the command line; real
environment variables override `.env`:

```
url=$(rg -N '^DATABASE_URL_UNPOOLED=' .env | sed -E 's/^DATABASE_URL_UNPOOLED="?([^"]*)"?$/\1/')
SITE_URL=forum.osaidefense.org PG_URL="$url" SKIP_VERCEL_CODE_PULL=1 npm run repl -- prod lw <file>
```

Without `SITE_URL`, the site URL is `https://[SENSITIVE]/`: every link in
saved text fails to parse, so no pingbacks are made, and the script still
exits 0. Edits made from the repl don't purge Vercel's page cache either;
afterwards, run `vercel cache invalidate --tag post:<postId>`, or
`--tag lwcache:all` for many pages.

## Merge upstream

Merge about once a month, or sooner for a security fix.

1. Fetch and branch:
   ```
   git fetch upstream
   git checkout -b merge-upstream-$(date +%F) origin/master
   git merge upstream/master
   ```
2. Resolve conflicts. They are most likely in `prodOsai.ts`,
   `instanceSettings.ts`, `vercel.json`, `next.config.ts`, the email senders
   and the files listed above. Keep both sides where you can.
3. Look for new LessWrong-only routes and new hard-coded LessWrong text:
   ```
   git diff --stat origin/master...upstream/master -- app
   git diff origin/master...upstream/master | rg '^\+.*(LessWrong|lesswrong\.com)'
   ```
4. Push and open a pull request. Wait for the checks and the Vercel preview.
5. Check for new database migrations:
   ```
   git diff --name-only origin/master...upstream/master -- packages/lesswrong/server/migrations
   ```
   If there are any, run them against production before you merge. The
   database credential is kept out of GitHub, so this step runs by hand:
   ```
   vercel env pull .env --environment production
   # In .env, set PG_URL to the value of DATABASE_URL_UNPOOLED.
   SKIP_VERCEL_CODE_PULL=1 npm run migrate -- pending prod lw
   SKIP_VERCEL_CODE_PULL=1 npm run migrate -- up prod lw
   trash .env
   ```
   Upstream migrations are written to run before the new code, so the old
   code keeps working against the new schema.
6. Merge the pull request. Vercel deploys master to production.
