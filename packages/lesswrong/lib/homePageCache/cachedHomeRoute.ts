import type { NextRequest } from 'next/server';
import { HTML_CACHE_ALLOWED_COOKIES, isSlackLinkExpander } from '../postPageCache/cachedPostRoute';
import { STATUS_CODE_LOOPBACK_HEADER } from '../routeChecks/statusCodeLoopback';

// OSAI: the logged-out homepage cache (app/cache/home), modeled on the post
// page cache. Imported by middleware.ts; keep free of heavy or node-only
// dependencies.

// Read with a literal env var name so that bundlers can inline it. Separate
// from the post page cache's switches, so the homepage can be turned off alone.
export const homePageCacheEnabled = process.env.HOME_PAGE_CACHE_ENABLED === 'true';

export const CACHED_HOME_ROUTE_PATH = '/cache/home';

// Carried by the cached homepage, beside FORUM_WIDE_CACHE_TAG.
export const HOME_PAGE_CACHE_TAG = 'home';

// Whether the cached homepage route can serve a request: the same rules as
// getCacheablePostPagePath, for `/`. A query string (such as `openCustomize`)
// or any cookie outside the allow-list (theme, timezone, login) changes the
// render, so those requests get the regular route.
export function isCacheableHomePageRequest(request: NextRequest): boolean {
  if (request.nextUrl.pathname !== '/') return false;
  if (request.method !== 'GET' && request.method !== 'HEAD') return false;
  if (request.nextUrl.search) return false;
  if (request.headers.get(STATUS_CODE_LOOPBACK_HEADER)) return false;
  if (isSlackLinkExpander(request.headers.get('user-agent'))) return false;
  return request.cookies.getAll().every((cookie) => HTML_CACHE_ALLOWED_COOKIES.has(cookie.name));
}
