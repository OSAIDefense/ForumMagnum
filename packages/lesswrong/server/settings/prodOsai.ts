// Public settings for the OSAI Defense deployment (ENV_NAME=prodOsai).
//
// Deliberately not merged with sharedSettings: those carry LessWrong's own
// service accounts (Sentry, Intercom, LogRocket, Stripe, Mapbox, Recombee,
// CKEditor Cloud), which must not receive this site's traffic.
//
// Elasticsearch is switched off by the private_elasticsearch_disableElastic
// environment variable, not by a public setting.
//
// SITE_URL is a bare host name, the same convention the mutations that read
// it use.
const siteHost = readSiteHost();

// `vercel env pull` writes the placeholder "[SENSITIVE]" for SITE_URL. Left
// unchecked, it makes the site URL invalid, and scripts that save text lose
// every link without an error (#74).
function readSiteHost(): string {
  const host = process.env.SITE_URL ?? "forum.osaidefense.org";
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
    throw new Error(`SITE_URL must be a bare host name such as forum.osaidefense.org, not "${host}". If it came from \`vercel env pull\`, pass SITE_URL=forum.osaidefense.org on the command line.`);
  }
  return host;
}

export const prodOsai = {
  forumType: "LessWrong",
  title: "OSAI Defense",
  tagline: "The community forum for keeping AI open, affordable and competitive. Follow the policy, debate the evidence and decide what to do next.",
  siteNameWithArticle: "OSAI Defense",
  siteUrl: `https://${siteHost}`,
  forumSettings: {
    headerTitle: "OSAI DEFENSE",
    shortForumTitle: "OSAI",
    tabTitle: "OSAI Defense",
  },
  analytics: {
    environment: siteHost,
  },
  // OSAI Defense's colours, fonts and tab icon, matching osaidefense.org.
  siteTheme: "osai",
  faviconUrl: "/osai-favicon.svg",
  debug: false,
  testServer: false,
  hasEvents: false,
  hasCuratedPosts: true,
  hasRejectedContentSection: true,
  recombee: {
    enabled: false,
  },
  mainSiteUrl: "https://osaidefense.org",
  welcomePostPath: "/posts/dqh27eYqBw7REdYfS/welcome-to-the-osai-defense-forum",
  homeIntro: {
    title: "Join the debate over open source models",
    text: "Anyone can read. Create a free account to post, reply and vote.",
    aboutLabel: "About OSAI Defense",
    aboutUrl: "https://osaidefense.org/about/",
  },
  // The main site's 1200x630 share image.
  siteImage: "https://osaidefense.org/og/home.png",
  annualReview: {
    enabled: false,
  },
  lessWrongCommunityContent: false,
  // Everyone starts near 0 karma here; keep only downvote-driven rate limits.
  newcomerRateLimits: false,
  // Email subscriptions start unticked: a pre-ticked box isn't consent everywhere.
  curatedSignupDefault: false,
  // No "Disable Admin Powers" in the user menu: too easy to click by accident.
  adminPowersToggle: false,
  // No ElevenLabs key: hide the narration voice settings and players.
  narrationEnabled: false,
  // Sign-up spam check. Off unless both keys are set.
  turnstileSiteKey: (process.env.TURNSTILE_SECRET_KEY && process.env.TURNSTILE_SITE_KEY) || null,
  // Every published post goes on the frontpage; moderators only pick Curated.
  frontpageEveryPost: true,
  // Posts whose authors opt out of the frontpage still show on the home page.
  personalBlogDefaultFilterMode: "Default",
  // One name for the wiki, matching "community wiki" on osaidefense.org.
  wikiLabels: {
    section: "Wiki",
    page: "Wiki page",
    pages: "Wiki pages",
    tag: "Tag",
    tags: "Tags",
    edits: "Wiki Edits and Discussion",
  },
  // The forum's own About and FAQ posts, by the OSAIDefense account, behind /about and /faq.
  aboutPostId: "FoCwmT5yWmnqGMjfh",
  faqPostId: "meMHPPb5yG85LZ5Rx",
  // The team account: sends moderation messages and system DMs, and the
  // moderation sidebar's auto-classified list needs it. The email is public.
  adminAccount: {
    _id: "vXCm7vgSf3GDaDWWT",
    username: "OSAIDefense",
    email: "info@osaidefense.org",
  },
  // The /contact, /terms and /privacy pages: posts by the OSAIDefense account.
  // Edit them in place. The privacy policy's 12-month retention is
  // server/osai/signInRecordRetention.ts.
  contactPostId: "cYEQxat2obAdbwE9m",
  termsPostId: "DaHS7tzGMKv5HMAZ6",
  privacyPostId: "bp26TwyFcZqgfs4JF",
  editorClaudeButtons: false,
  // No Anthropic key is configured, so the admins' AI chat would fail
  llmChat: { enabled: false },
  // Empty: the default is LessWrong's Intercom workspace, which would receive
  // our users' names and email addresses.
  intercomAppId: "",
  // Upstream posts a seasonal open thread with LessWrong's text as the user
  // with this slug. No user has an empty slug, so the cron skips.
  seasonalOpenThread: {
    authorSlug: "",
  },
  // Unsigned upload presets in the OSAI Cloudinary account (cloud name from
  // NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME), one folder per image type.
  cloudinary: {
    uploadPresetEditor: "osai_editor",
    uploadPresetProfile: "osai_profile",
    uploadPresetBanner: "osai_banner",
    uploadPresetSocialPreview: "osai_social_preview",
    uploadPresetGridImage: "osai_grid_image",
    uploadPresetSpotlight: "osai_spotlight",
    uploadPresetEventImage: "osai_event_image",
    uploadPresetDigest: "osai_digest",
  },
  // A provider's button shows once its OAuth app keys are set.
  oAuthLoginProviders: [
    ...(process.env.private_oAuth_google_clientId ? ["google" as const] : []),
    ...(process.env.private_oAuth_github_clientId ? ["github" as const] : []),
  ],
  // Only offered once the key that connects it to osaidefense.org is set.
  osaiUpdatesCheckbox: !!process.env.OSAI_FORMS_KEY,
  // The server discards analytics events without an analytics database.
  clientAnalyticsEvents: !!process.env.private_analytics_connectionString,
  // On once PASSKEY_RP_ID binds passkeys to a domain.
  passkeyLogin: !!process.env.PASSKEY_RP_ID,
  // No new-member review: members are approved at signup, so their posts and
  // comments show at once.
  memberReview: false,
  // Absolute links to this forum open in place with post, tag and user
  // previews. LessWrong's domains are ordinary external links here.
  linkDomains: {
    onsiteDomains: [siteHost],
    mirrorDomains: [],
  },
  // OSAI content for /debug/linkPreview: the OSAIDefense account's posts, its
  // sequence, a tag, a comment and a user.
  linkPreviewSamples: {
    paths: [
      "/posts/FoCwmT5yWmnqGMjfh",
      "/posts/FoCwmT5yWmnqGMjfh/about-this-forum",
      "/posts/slug/forum-faq",
      "/posts/BCLArcwPgxyRNnEgv/what-exactly-do-you-mean-by-open-source-llms?commentId=kZxFD5owSmY6AAitq",
      "/posts/BCLArcwPgxyRNnEgv/what-exactly-do-you-mean-by-open-source-llms/comment/kZxFD5owSmY6AAitq",
      "/posts/BCLArcwPgxyRNnEgv/what-exactly-do-you-mean-by-open-source-llms/comment",
      "/s/JxGZZpkSWwgQpKr4L",
      "/s/JxGZZpkSWwgQpKr4L/p/LvFdoJSymp9sRAj8A",
      "/sequences/JxGZZpkSWwgQpKr4L",
      "/w/frontier-act",
      "/w/frontier-act/discussion",
      "/users/osai-defense",
      "/user/osai-defense",
      "/u/osai-defense",
      "/inbox",
    ],
    // LessWrong-only pages (404 here), groups (no events here) and legacy
    // /lw/ IDs (LessWrong's 2009-era posts).
    unusedRoutes: [
      "/codex/[slug]",
      "/events/[_id]",
      "/events/[_id]/[slug]",
      "/g/[groupId]/p/[_id]",
      "/highlights/[slug]",
      "/hpmor/[slug]",
      "/lw/[id]",
      "/lw/[id]/[slug]",
      "/lw/[id]/[slug]/[commentId]",
      "/rationality/[slug]",
    ],
  },
};
