import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getSiteUrlFromReq } from '@/server/utils/getSiteUrl';
import { getForumTypeForRequest } from '@/server/utils/requestUtil';
import { isOsaiSsoV3Enabled } from "@/lib/auth/osaiSsoMode";
import { osaiAccountHref } from "@/lib/auth/osaiAccountLinks";
import { osaiChatSignInSetting } from '@/lib/instanceSettings';
import { hashLoginToken } from '@/server/loginTokens';
import { invalidateLoginToken } from '@/server/vulcan-lib/apollo-server/authentication';

const loginTokenCookieNames = ['meteor_login_token', 'loginToken'];

export async function GET(request: NextRequest) {
  // With chat sign-in on, signing out here signs out of every OSAI Defense
  // site: the chat ends its session, then visits each site's /auth/osai/logout.
  const chat = osaiChatSignInSetting.get(getForumTypeForRequest(request));
  if (chat && isOsaiSsoV3Enabled(process.env)) {
    return NextResponse.redirect(new URL(osaiAccountHref("signout", "/"), chat.forumUrl), {
      headers: { "Cache-Control": "no-store" },
    });
  }
  if (chat) {
    const response = NextResponse.redirect(`${chat.chatUrl}/sso/signout?return=${encodeURIComponent(`${chat.forumUrl}/`)}`);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
  const cookieStore = await cookies();
  const siteUrl = getSiteUrlFromReq(request);

  // Revoke login tokens server-side, so that they can't be reused even if
  // a copy of the cookie survives on the client
  for (const cookieName of loginTokenCookieNames) {
    const loginToken = cookieStore.get(cookieName)?.value;
    if (loginToken) {
      await invalidateLoginToken(hashLoginToken(loginToken));
    }
  }

  // Clear authentication cookies
  const cookiesToClear = [...loginTokenCookieNames, 'connect.sid'];

  cookiesToClear.forEach(cookieName => {
    // Check if cookie exists before trying to delete it
    if (cookieStore.has(cookieName)) {
      cookieStore.delete({
        name: cookieName,
        path: '/',
      });
    }
  });

  // Otherwise redirect to homepage
  return NextResponse.redirect(new URL('/', siteUrl));
}

// Support POST method as well for forms that might use it
export async function POST(request: NextRequest) {
  return GET(request);
}
