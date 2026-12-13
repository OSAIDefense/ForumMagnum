import type { Metadata } from "next";
import { lessWrongCommunityContentSetting } from "@/lib/instanceSettings";
import { getForumTypeForPage } from "@/server/utils/pageUtil";
import { getPageTitleFields } from "./sharedMetadata";

/**
 * Title fields for a page under LessWrongOnlyLayout. With
 * lessWrongCommunityContent off the page answers 404, so it keeps the site's
 * default title, as any other missing page does.
 */
export async function getLessWrongOnlyPageTitleFields(title: string): Promise<Metadata> {
  const forumType = await getForumTypeForPage();
  return lessWrongCommunityContentSetting.get(forumType) ? getPageTitleFields(title) : {};
}
