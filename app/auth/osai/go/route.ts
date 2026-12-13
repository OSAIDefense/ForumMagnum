import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { validateReturnUrl } from "@/lib/auth/osaiReturn";
import { connection, NextRequest, NextResponse } from "next/server";
import { getOsaiSsoConfig, isOsaiSsoV3Enabled } from "@/server/osaiSso/osaiSso";

import { osaiAccountAction, sharedOsaiAccountUrl } from "@/lib/auth/osaiAccountLinks";

/**
 * The forum's own sign-in, create-account, sign-out and account links. The
 * chat owns all of these, so this only forwards to it with a checked return
 * URL (which may be a path on this forum).
 */
export async function GET(request: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const forumType = getForumTypeForRequest(request);
  const config = getOsaiSsoConfig(forumType);
  if (!config) return new Response("Not found", { status: 404 });
  const destination = osaiAccountAction(request.nextUrl.searchParams.get("to"));
  if (!destination) {
    return new Response("Unknown destination", { status: 400 });
  }
  const returnUrl = validateReturnUrl(request.nextUrl.searchParams.get("return"), config);
  return NextResponse.redirect(sharedOsaiAccountUrl(destination, returnUrl, config.authUrl ?? config.chatUrl, config, isOsaiSsoV3Enabled()), {
    headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
}
