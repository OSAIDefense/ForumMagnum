import { connection, type NextRequest } from "next/server";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";
import { getSiteUrlFromReq } from "@/server/utils/getSiteUrl";
import { lessWrongCommunityContentSetting } from "@/lib/instanceSettings";
import { getAllTagsPath } from "@/lib/pathConstants";
import { postGetPageUrl } from "@/lib/collections/posts/helpers";
import { tagGetUrl } from "@/lib/collections/tags/helpers";
import { postStatuses } from "@/lib/collections/posts/constants";
import { Posts } from "@/server/collections/posts/collection";
import { Tags } from "@/server/collections/tags/collection";

// A sitemap for search engines: the site's own pages, every visible post and
// every wiki page. LessWrong has none, so with lessWrongCommunityContent on
// this route answers 404.

const staticPaths = ["/", "/about", "/faq", "/library", "/contact", "/terms", "/privacy"];

function escapeXml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function urlEntry(loc: string, lastmod?: Date | null) {
  const lastmodTag = lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : "";
  return `<url><loc>${escapeXml(loc)}</loc>${lastmodTag}</url>`;
}

export async function GET(req: NextRequest) {
  await connection(); // per-request only: never prerendered at build time
  const forumType = getForumTypeForRequest(req);
  if (lessWrongCommunityContentSetting.get(forumType)) {
    return new Response("Not found", { status: 404 });
  }
  const siteUrl = getSiteUrlFromReq(req).replace(/\/+$/, "");

  const posts = await Posts.find({
    status: postStatuses.STATUS_APPROVED,
    draft: false,
    deletedDraft: false,
    isFuture: false,
    unlisted: false,
    shortform: false,
    authorIsUnreviewed: false,
    rejected: { $ne: true },
  }, { projection: { _id: 1, slug: 1, isEvent: 1, groupId: 1, modifiedAt: 1, postedAt: 1 } }).fetch();
  const tags = await Tags.find({ deleted: false, adminOnly: false }, { projection: { slug: 1 } }).fetch();

  const entries = [
    ...[...staticPaths, getAllTagsPath()].map(path => urlEntry(`${siteUrl}${path}`)),
    ...posts.map(post => urlEntry(`${siteUrl}${postGetPageUrl(post)}`, post.modifiedAt ?? post.postedAt)),
    ...tags.map(tag => urlEntry(`${siteUrl}${tagGetUrl(tag)}`)),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
  return new Response(xml, {
    status: 200,
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
