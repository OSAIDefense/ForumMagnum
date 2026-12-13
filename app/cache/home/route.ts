import { NextRequest, NextResponse } from 'next/server';
import { FORUM_WIDE_CACHE_TAG } from '@/lib/postPageCache/config';
import { CACHED_HOME_RENDERER_USER_AGENT, HOME_PAGE_CACHE_TAG, homePageCacheEnabled } from '@/lib/homePageCache/cachedHomeRoute';
import { STATUS_CODE_LOOPBACK_HEADER, findStatusCodeInStream, fixLoopbackUrl } from '@/lib/routeChecks/statusCodeLoopback';

// OSAI: renders the homepage for logged-out visitors in a form that Vercel's
// CDN caches, through a loopback to the regular / route. Reached via the
// rewrite in middleware.ts. Modeled on app/cache/posts.
//
// The homepage changes with every new post, comment and vote, so no tag tracks
// it. Instead a cached copy is fresh for a minute; after that the CDN serves it
// once more while it renders a new one in the background, so visitors never
// wait on a render. The first visitor after a quiet period sees the old copy.

const CDN_MAX_AGE_SECONDS = 60;
const CDN_STALE_WHILE_REVALIDATE_SECONDS = 6 * 60 * 60;
const STATUS_MARKER_SCAN_LIMIT_BYTES = 4 * 1024 * 1024;

export async function GET(request: NextRequest) {
  if (!homePageCacheEnabled) {
    return new NextResponse('Not found', { status: 404 });
  }
  const startedAt = Date.now();
  const loopbackResponse = await fetch(fixLoopbackUrl(new URL('/', request.nextUrl.origin).href), {
    method: 'GET',
    headers: getLoopbackHeaders(),
    redirect: 'manual',
  });
  if (!loopbackResponse.body) {
    return new NextResponse(null, { status: loopbackResponse.status });
  }

  const [scannerBranch, bodyBranch] = loopbackResponse.body.tee();
  const statusMetadata = await findStatusCodeInStream(scannerBranch, STATUS_MARKER_SCAN_LIMIT_BYTES);
  const status = statusMetadata?.status ?? loopbackResponse.status;
  // Without the marker the render didn't reach the point that determines the
  // status, so its output must not be stored.
  const cacheable = !!statusMetadata && status === 200 && loopbackResponse.status === 200;
  const outcome = cacheable ? 'render' : 'uncached-render';
  const renderMs = Date.now() - startedAt;
  // eslint-disable-next-line no-console
  console.log(JSON.stringify({ osaiHomePageCache: outcome, status, renderMs }));

  const headers = new Headers({
    'content-type': loopbackResponse.headers.get('content-type') ?? 'text/html; charset=utf-8',
    'x-lw-home-cache': outcome,
    'x-lw-home-cache-render-ms': String(renderMs),
  });
  if (cacheable) {
    // Only Vercel's CDN stores the page; browsers and other shared caches get
    // no lifetime.
    headers.set('cache-control', 'private, max-age=0, must-revalidate');
    headers.set('vercel-cdn-cache-control', `max-age=${CDN_MAX_AGE_SECONDS}, stale-while-revalidate=${CDN_STALE_WHILE_REVALIDATE_SECONDS}`);
    headers.set('vercel-cache-tag', `${HOME_PAGE_CACHE_TAG},${FORUM_WIDE_CACHE_TAG}`);
  }
  // Left uncompressed for the CDN to encode, as in app/cache/posts.
  return new NextResponse(bodyBranch, { status, headers });
}

// A fixed header set, so that nothing the visitor sent (cookies, user agent,
// language, client hints) can shape the shared page.
function getLoopbackHeaders(): Headers {
  const headers = new Headers({
    [STATUS_CODE_LOOPBACK_HEADER]: 'true',
    'accept': 'text/html',
    'accept-encoding': 'gzip, br',
    'accept-language': 'en-US,en',
    'user-agent': CACHED_HOME_RENDERER_USER_AGENT,
  });
  // Preview deployments sit behind deployment protection, which the loopback
  // must pass too.
  const protectionBypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  if (protectionBypassSecret) {
    headers.set('x-vercel-protection-bypass', protectionBypassSecret);
  }
  return headers;
}
