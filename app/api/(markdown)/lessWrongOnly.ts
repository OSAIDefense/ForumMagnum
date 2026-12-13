import type { NextRequest } from "next/server";
import { lessWrongCommunityContentSetting } from "@/lib/instanceSettings";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";

/**
 * For Markdown routes that mirror LessWrongOnlyLayout pages (its books and
 * meetups): a 404 when lessWrongCommunityContent is off, else null.
 */
export function lessWrongOnlyNotFound(req: NextRequest): Response | null {
  if (lessWrongCommunityContentSetting.get(getForumTypeForRequest(req))) {
    return null;
  }
  return new Response("Not found", {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
