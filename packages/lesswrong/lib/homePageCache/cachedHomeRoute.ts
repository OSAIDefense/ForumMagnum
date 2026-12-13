import type { NextRequest } from 'next/server';
import { HTML_CACHE_ALLOWED_COOKIES, isSlackLinkExpander } from '../postPageCache/cachedPostRoute';
import { STATUS_CODE_LOOPBACK_HEADER } from '../routeChecks/statusCodeLoopback';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/is-bot';

// OSAI: the logged-out homepage cache (app/cache/home), modeled on the post
// page cache. Imported by middleware.ts; keep free of heavy or node-only
// dependencies.

// Read with a literal env var name so that bundlers can inline it. Separate
// from the post page cache's switches, so the homepage can be turned off alone.
export const homePageCacheEnabled = process.env.HOME_PAGE_CACHE_ENABLED === 'true';

export const CACHED_HOME_ROUTE_PATH = '/cache/home';

// Carried by the cached homepage, beside FORUM_WIDE_CACHE_TAG.
export const HOME_PAGE_CACHE_TAG = 'home';

// The loopback's user agent. It must not match next.config.ts's
// htmlLimitedBots: that blocking render leaves the homepage's navigation out,
// and browsers then fail to hydrate it. So the cached page is the streamed one
// that browsers get, and link-preview crawlers, which need the blocking render
// for <head> metadata, are kept off the cache below.
export const CACHED_HOME_RENDERER_USER_AGENT = 'OsaiCachedHomeRenderer/1.0';

// Whether the cached homepage route can serve a request: the same rules as
// getCacheablePostPagePath, for `/`. A query string (such as `openCustomize`)
// or any cookie outside the allow-list (theme, timezone, login) changes the
// render, so those requests get the regular route.
export function isCacheableHomePageRequest(request: NextRequest): boolean {
  if (request.nextUrl.pathname !== '/') return false;
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (request.nextUrl.search) return false;
  if (request.headers.get(STATUS_CODE_LOOPBACK_HEADER)) return false;
  const userAgent = request.headers.get('user-agent');
  if (isSlackLinkExpander(userAgent)) return false;
  if (userAgent && HTML_LIMITED_BOT_UA_RE.test(userAgent)) return false;
  return request.cookies.getAll().every((cookie) => HTML_CACHE_ALLOWED_COOKIES.has(cookie.name));
}
