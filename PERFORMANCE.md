# Performance on Vercel

What we know about the forum's speed and capacity, how we measured it, and what is still open. Read it before you investigate a slowdown, prepare for a traffic peak, or change caching. Measurements are from 2026-12-13 and 2026-12-14, on master at `518f908` to `e754c32`. Paths starting with `server/` or `lib/` are under `packages/lesswrong/`.

## Summary

- Capacity is not the problem. A preview handled 400 page loads per minute with no errors and flat response times. The expected peak is 150 to 200.
- The problem is the first request on a new Vercel instance. It needs about 6 s of CPU, and the visitor sees a blank page for 6 to 12 s. Deploys and scale-outs start new instances.
- Since 2026-12-14, signed-out visitors without personal cookies get post pages and the homepage from the CDN in about 0.3 s, with no function and no cold start. Since #110's cookie fix, that includes returning visitors with the default theme. Visitors with another theme or a chosen frontpage tab, and signed-in users, still get a per-request render. See [Page caches](#page-caches).
- Before a traffic peak, do not deploy. See [Before a traffic peak](#before-a-traffic-peak).
- What is left to do, and in what order: [Future work](#future-work).

## Warm and cold requests

On a warm instance, pages answer fast. Server time to first byte (TTFB) medians in production: post pages 40 ms, wiki pages 43 ms, homepage 75 ms.

The first request on a new instance (start type `cold` or `prewarmed` in the function-invocations log) is slow:

| Route | TTFB median, cold | TTFB median, warm |
|---|---|---|
| `/` | 8.8 s | 75 ms |
| `/posts/[_id]/[slug]` | 8.7 s | 40 ms |

Vercel's prewarming starts Node but not the app. Next.js loads the app on the first request, so prewarmed instances pay the full cost. Next.js `preloadEntriesOnStart` would load pages at startup, but `next-server.js` skips it in minimal mode, which Vercel uses.

### Where the 6 s goes

Measured on previews with timers and a CPU profile (method in [Profile a cold start](#profile-a-cold-start)):

| Phase | Time |
|---|---|
| Before `instrumentation.js` loads: network, preview auth, Next.js start | about 1.9 s, not split further |
| Loading the page's modules; `server/pageMetadata/sharedMetadata.ts` accounts for 1.6 s, mostly its imports | about 3.8 s |
| `getExecutableSchema()` builds the GraphQL schema, twice per request | about 0.7 s, then 0.4 s |
| Database queries and render | the rest |

The schema is built twice because the server code loads as two module copies, probably one per Next.js server layer (seen in 28 of 30 new instances). Caching the schema on `globalThis` would let one layer run the other layer's resolvers and module state, so it was not done. See #111.

A second profile (2026-12-21, 26 cold homepage requests on a preview, medians of self time in the 20 s after `register()`) shows that loading code, not running it, takes most of the CPU:

| Where the CPU goes | Time |
|---|---|
| Turbopack runtime, `instantiateModule` | 780 ms |
| Node compiling chunk source, `wrapSafe` | 705 ms |
| Reading chunk files, `readFileUtf8` and `readFileSync` | about 360 ms |
| Garbage collection | 258 ms |
| Self time inside the `graphql` package's chunks (not the whole schema build, which also runs code in other chunks) | about 165 ms |
| Next.js page runtime | 164 ms |

Native `require` of external packages goes through Vercel's file-system layer (`/opt/rust/nodejs.js`); its share is not quantified, because the profile's inclusive totals count recursive module loading more than once. Source maps (`process.setSourceMapsEnabled(true)` in `instrumentation.js`) don't show up: no `internal/source_map` frames among the top files.

Tried and not worth it: importing `ssrApolloClient` in `sharedMetadata.ts` and `runQuery` in `server/spotlights/currentSpotlightCache.ts` only where used. In the build, the homepage entry then loads 31 server chunks (1.4 MB, 19 server files) up front instead of 41 (4.7 MB, 248 server files). But three A/B bursts of 30 cold requests showed no clear change in server CPU or TTFB (5455 vs 5475 ms CPU; 5290 vs 5320 ms; 5377 vs 5177 ms with the spotlight cache fresh). Why is not established: the profile above ran on master, not on this change. To find out, log at module evaluation of `createContexts.ts` and `initGraphQL.ts` on a preview of the change.

#103 removed Sentry's share. Production has no `NEXT_PUBLIC_SENTRY_DSN`, but importing `@sentry/node` installs a module compile hook (`@sentry/node/build/cjs/index.js` requires `@sentry/server-runtime-injection/register`). Without a DSN the build now leaves Sentry out. CPU median of a cold homepage request fell from 7.2 s to 5.8 s. Setting a DSN (#20) brings the cost back.

## Page caches

Without the caches below, every route is Partial Prerender (◐ in the build output), but the prerendered shell holds no content. The homepage shell's only visible text is "OSAI Defense". Vercel reports `pprState` "resuming" for `/` and post pages: the function renders the body on every visit.

Two things read per-request data:

1. `app/layout.tsx` wraps every page body in a `<Suspense>` whose `ClientAppGeneratorWithRequestId` reads forum type and request ID. It also read the `timezone` cookie until #119 (2026-12-14), which made the server render dates in UTC.
2. `createResolverContextForSSR` in `server/rendering/ssrApolloClient.ts` reads the `loginToken` cookie and runs every server-rendered query as the visitor. Moving the three layout values does not fix this. Pages would need a signed-out server render with the signed-in parts added in the browser.

The `searchParams` read in `app/page.tsx` is not the cause: a preview without it still ran a function on 6 of 6 homepage loads.

The caches work around both by rendering one shared signed-out copy. Upstream built the post page cache: For a cookieless signed-out GET of `/posts/:id[/:slug]`, `middleware.ts` rewrites to `app/cache/posts/[postId]/[[...slug]]/route.ts`, which renders the page once and caches it at the CDN for a day. `invalidatePostPageCache` refreshes an entry when its post or comments change. It is on in production since 2026-12-13: `POST_PAGE_CACHE_HTML_ENABLED` and `POST_PAGE_CACHE_ANONYMOUS_QUERY_CACHE_ENABLED` are `true` (#108). A real edit was checked to refresh the cached page.

Limit: the first page load sets `theme`, `cookie_preferences`, `last_visited_frontpage` and `admin_recombee_settings`. None of them changes the server render while the theme is the default, so `isCacheNeutralCookie` (`lib/postPageCache/cachedPostRoute.ts`) lets them through (#110). Another theme, a chosen frontpage tab (`selected_frontpage_tab`) or any other cookie sends the visitor to the regular route. Cached copies also belong to one deployment, so each deploy starts with an empty cache. The homepage has its own short-lived cache, `app/cache/home`, on in production since 2026-12-14 (`HOME_PAGE_CACHE_ENABLED`, #109, #117). A copy is fresh for 60 s, then refreshed in the background while the old one is served, so new posts reach signed-out visitors about a minute late. Its loopback uses its own user agent: the post cache's user agent is in `htmlLimitedBots` in `next.config.ts`, and that blocking render leaves out the homepage navigation, which breaks hydration. Link-preview crawlers skip the homepage cache and keep the blocking render.

To turn a cache off, remove its variable in production and redeploy the newest production deploy (`vercel ls --prod`). Redeploying the one that is live can roll back a change merged minutes earlier.

## Things that look slow but are not

- Functions that run about 5 s after their response. TTFB median in that group is 44 ms. `attachDatabasePool` (#64) keeps the instance alive until the pool's 5 s idle timeout closes its connections. It costs billed time, not visitor time.
- Functions that run about 30 s after their response on `/graphql` and `/api/streamGraphql`. Most likely the 30 s trailing purge in `server/postPageCache/invalidatePostPageCache.ts` after an edit. Not confirmed.
- "Slow Postgres query" warnings of about 3 s, paired with `SELECT oid FROM pg_type WHERE typname = 'vector'`. Most came from cold starts: the boot blocks the event loop. A reconnect after the 5 s idle timeout is cheap (warm TTFB stayed under 80 ms at 50 loads per minute).
- "Slow queries" of 127 to 549 s. No invocation ran longer than 38 s. These are timers that spanned a frozen instance.
- `functionDurationMs` in the invocation log includes the work after the response. Use `ttfbMs` for what visitors wait.

## Database

- Neon compute is 0.5 to 4 CU as of 2026-12-21. The minimum was 2 CU from 2026-12-13 and 0.25 CU before that.
- Neon sets `max_connections = 450 × min(max_CU, 8 × min_CU)`, between 100 and 4,000. 0.5 to 4 CU gives about 1,800. The app opens up to 25 connections per instance (`PG_MAX_CONNECTIONS`, default in `server/sqlConnection.ts`), so the limit is far off. The 2 CU minimum was set on an overstated risk.
- The minimum is billed all day: the every-minute cron keeps the compute awake. At Neon Launch's $0.106 per CU-hour, 0.5 CU is about $39 a month against about $155 at 2 CU. In the load test the database was not the bottleneck.
- `PG_URL` is the direct (unpooled) URL because the app takes session advisory locks, which Neon's transaction-mode pooler does not support.
- Lowering `PG_MAX_CONNECTIONS` was considered and rejected: there is headroom, and a smaller pool makes requests on a busy instance wait for a connection.

## Before a traffic peak

1. Merge the last change well before the peak, then do not deploy. After a fresh deploy, 8% of homepage loads took 4 to 12 s; with no deploy, about 1.5% during scale-outs.
2. After the last deploy, load the homepage and a few post pages. This only warms the instances that exist; instances added later still pay the cold start.

## Future work

In rough order of value. Each item has an issue with the details.

1. Shorten the cold start (#111). It still hits signed-in users, visitors with a non-default theme and every first render after a deploy. Most of the CPU is loading and compiling code (see [Where the 6 s goes](#where-the-6-s-goes)), so the lever is loading less code per layer. Keep-warm pings don't pay: the cold-start rate stays flat as idle gaps grow, up to about 1 h, with the per-minute cron running. Cold starts come from scale-out, instance turnover and deploys.
2. Move forum type and request ID out of the root layout (#110), so the prerendered shell holds page content on routes without a cache. Forum type can come from `FORUM_TYPE`, since OSAI runs one forum.
3. Replace moment and moment-timezone with built-in `Intl` across the site (#118). Gains bundle size only if moment leaves completely; 137 files, mostly upstream.
4. Identify the `OSAI-public-forum-sync/1` client that made 1,765 uncached requests in 15 h (#124).
5. Decide on Sentry (#20). Setting a DSN brings back about 1.4 s of cold-start CPU.

Open questions, not yet worth an issue:

- The 30 s post-response holds on `/graphql` and `/api/streamGraphql` are probably the trailing cache purge. Confirm from the logs after an edit.
- The load test covered signed-out page loads only. Signed-in traffic and the browser's GraphQL calls after load are untested at peak rates.

## How to measure

Commands assume a directory linked to the Vercel project (`.vercel/project.json`) and `vercel` 69.1.0 (`npx -y vercel@69.1.0`).

### Read production logs

```bash
vercel logs function-invocations -e production --since 24h -n 10000 --json > inv.jsonl
vercel logs requests -e production --since 24h -n 10000 --json > req.jsonl
vercel logs -e production --since 24h -n 10000 --json > runtime.jsonl
```

- Each query stops at 10,000 records, so a busy day covers less than 24 h. Check the oldest timestamp.
- Logs arrive minutes late. Wait before you conclude that a request ran no function.
- Rank by `ttfbMs`, split by `functionStartType` (`cold`, `prewarmed`, `hot`), and leave out the `vercel-cron` user agent.
- PPR state per route, which `x-vercel-cache` does not show:

  ```bash
  vercel metrics vercel.request.count -S osaidefense -p osaidefense --environment production \
    --group-by route --group-by pprState --since 6h --json
  ```

### Load test

Run it against a preview on a Neon branch, never production. Previews share the production database unless you override `PG_URL`.

1. Copy the database at production size:
   ```bash
   neon branches create --project-id lingering-sun-21024023 --name loadtest-$(date +%F) --parent main --cu 2-8
   ```
2. Deploy master to a preview that uses the branch, from a worktree of `origin/master` with `.vercel/project.json` copied in:
   ```bash
   URL=$(neon connection-string loadtest-$(date +%F) --project-id lingering-sun-21024023 --database-name neondb --role-name neondb_owner)
   vercel deploy --yes --env "PG_URL=$URL" --build-env "PG_URL=$URL"
   ```
3. Prove the preview uses the branch: suspend the branch's compute (Neon console, or the API's endpoint suspend call), load one page, and check that the compute is active again (`neon api /projects/lingering-sun-21024023/endpoints/<endpoint>`, field `current_state`). If it stays idle, stop.
4. Run the ramp, and a surge against a fresh deployment:
   ```bash
   vercel env run -- node scripts/osaiLoadTest.mjs <previewUrl> 50:3,100:3,200:3,400:3 ramp.jsonl
   vercel env run -- node scripts/osaiLoadTest.mjs <freshPreviewUrl> 200:3 surge.jsonl
   ```
5. Read the preview's function-invocations log for server TTFB, CPU and start types.
6. Clean up: `neon branches delete`, then `vercel remove <url> --confirm-name <url>` for each preview. The CLI refuses deletes from an agent until a person approves them.

What the script does not cover:
- Signed-in visitors, and the GraphQL calls a browser makes after load.
- Load from more than one machine.
- Post pages: in the test they ran no function, apparently because the middleware's loopback fetch was served from cache. In production they resume a function on every visit, so the test undercounts function load.
- Client times include the distance to iad1 and preview auth; compare server `ttfbMs` instead.
- Watch for 403 and 429: one source IP can trigger Vercel's DDoS mitigation.

The branch copies production's role passwords, so the preview's stored `PG_URL` holds the production password with the branch host. Delete the previews when done.

### Profile a cold start

Deploy a preview with temporary code that is never merged:

- In `instrumentation.js` `register()`, when `STARTUP_PROFILE=1` (pass it with `vercel deploy --env`), start `node:inspector` `Profiler` with a 1 ms sampling interval. Stop it after 25 s, sum self and inclusive time per function and per file, and `console.log` the top entries. Also log `performance.now()` at module evaluation and in `register()`, to see how long after process start the app loads.
- Time `getTypeDefs()`, `getResolvers()` and `makeExecutableSchema()` in `getExecutableSchema()`, and the dynamic `import()` of `initGraphQL` in `server/rendering/ssrApolloClient.ts`.
- Send 30 concurrent homepage requests: each lands on a new instance, which gives 30 cold samples per build. Compare builds by CPU median of the cold requests.
- Read the output with `vercel logs --deployment <url> -q "startup-profile"`.

### Measure the database connection limit

```sql
SHOW max_connections;
```

Run it in the Neon SQL editor. Agent sessions may not be allowed to connect to production.
