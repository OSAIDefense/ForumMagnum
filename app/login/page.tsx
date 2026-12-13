import { redirect } from "next/navigation";
import { forumLoginReturnTo, osaiAccountHref } from "@/lib/auth/osaiAccountLinks";
import { isOsaiSsoV3Enabled } from "@/lib/auth/osaiSsoMode";
import { osaiChatSignInSetting } from "@/lib/instanceSettings";
import { getForumTypeForPage } from "@/server/utils/pageUtil";
import React from "react";
import LoginPage from '@/components/users/LoginPage';
import { getDefaultMetadata, getPageTitleFields } from "@/server/pageMetadata/sharedMetadata";
import type { Metadata } from "next";
import merge from "lodash/merge";
import RouteRoot from "@/components/layout/RouteRoot";
import { assertRouteAttributes } from "@/lib/routeChecks/assertRouteAttributes";

export async function generateMetadata(): Promise<Metadata> {
  return merge({}, await getDefaultMetadata(), await getPageTitleFields('Login'));
}

assertRouteAttributes("/login", {
  whiteBackground: true,
  hasLinkPreview: false,
  hasPingbacks: false,
  hasLeftNavigationColumn: false,
  hasMarkdownVersion: false,
});

export default async function Page({ searchParams }: {
  searchParams: Promise<{ returnTo?: string, signup?: string }>
}) {
  const { returnTo, signup } = await searchParams;
  const sites = isOsaiSsoV3Enabled(process.env) && osaiChatSignInSetting.get(await getForumTypeForPage());
  if (sites) {
    redirect(osaiAccountHref(signup ? "signup" : "signin", forumLoginReturnTo(returnTo)));
  }
  return <RouteRoot>
    <LoginPage returnTo={returnTo} signup={!!signup} />
  </RouteRoot>;
}
