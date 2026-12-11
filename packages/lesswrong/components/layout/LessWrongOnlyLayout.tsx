import React from "react";
import { notFound } from "next/navigation";
import { lessWrongCommunityContentSetting } from "@/lib/instanceSettings";
import { getForumTypeForPage } from "@/server/utils/pageUtil";

/**
 * Layout for routes that only make sense on LessWrong itself (its sequences,
 * Annual Review, meetups, Petrov Day, donations). With
 * lessWrongCommunityContent off they answer 404 instead.
 */
export default async function LessWrongOnlyLayout({ children }: { children: React.ReactNode }) {
  const forumType = await getForumTypeForPage();
  if (!lessWrongCommunityContentSetting.get(forumType)) {
    notFound();
  }
  return <>{children}</>;
}
