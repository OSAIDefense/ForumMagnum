// Public settings for the OSAI Defense deployment (ENV_NAME=prodOsai).
//
// Deliberately not merged with sharedSettings: those carry LessWrong's own
// service accounts (Sentry, Intercom, LogRocket, Stripe, Mapbox, Recombee,
// CKEditor Cloud), which must not receive this site's traffic.
//
// SITE_URL is a bare host name, the same convention the mutations that read
// it use.
const siteHost = process.env.SITE_URL ?? "osaidefense.org";

export const prodOsai = {
  forumType: "LessWrong",
  title: "OSAI Defense",
  tagline: "OSAI Defense",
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
  debug: false,
  testServer: false,
  disallowCrawlers: true,
  disableElastic: true,
  hasEvents: false,
  hasCuratedPosts: true,
  hasRejectedContentSection: true,
  googleVertex: {
    enabled: false,
  },
  recombee: {
    enabled: false,
  },
};
