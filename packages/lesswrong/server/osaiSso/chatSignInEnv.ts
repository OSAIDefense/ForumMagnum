// The osaiChatSignIn public setting, read from the environment
// (OSAI-CHAT-SIGN-IN.md). Chat sign-in is on only when all three required
// variables are set; a partial set stops the server rather than leaving a
// broken sign-in behind.

import { isOsaiSsoV3Enabled } from "@/lib/auth/osaiSsoMode";

const required = ["OSAI_CHAT_URL", "OSAI_SSO_CLIENT_ID", "OSAI_SSO_CLIENT_SECRET"] as const;
// Only meaningful with the required ones. (OSAI_FORUM_URL and OSAI_WWW_URL are
// optional overrides; OSAI_WWW_URL also moves the header's main-site links.)
const optional = ["OSAI_CHAT_BACKEND_URL", "OSAI_ADMIN_MM_ID", "OSAI_ROCKET_URL"] as const;

function origin(name: string, url: string): string {
  try {
    return new URL(url).origin;
  } catch {
    throw new Error(`Chat sign-in: ${name} is not a URL`);
  }
}

export function osaiChatSignInFromEnv(defaults: { forumUrl: string, websiteUrl: string }) {
  const env = process.env;
  if (env.OSAI_SSO_V3 === "true" && !isOsaiSsoV3Enabled(env)) {
    throw new Error("Chat sign-in: OSAI_AUTH_URL is required in shared mode");
  }
  if (isOsaiSsoV3Enabled(env)) {
    const shared = ["OSAI_FORUM_URL", "OSAI_WWW_URL", "OSAI_CHAT_URL", "OSAI_AUTH_URL"] as const;
    for (const name of shared) {
      const value = env[name];
      if (!value || !URL.canParse(value) || new URL(value).origin !== value || !value.startsWith("https://")) {
        throw new Error(`Chat sign-in: ${name} must be an exact HTTPS origin`);
      }
    }
    return {
      chatUrl: env.OSAI_CHAT_URL!,
      forumUrl: env.OSAI_FORUM_URL!,
      websiteUrl: env.OSAI_WWW_URL!,
      rocketUrl: env.OSAI_ROCKET_URL ? origin("OSAI_ROCKET_URL", env.OSAI_ROCKET_URL) : null,
    };
  }
  const present = required.filter((name) => !!env[name]);
  if (present.length === 0) {
    const stray = optional.filter((name) => !!env[name]);
    if (stray.length) {
      throw new Error(`Chat sign-in: ${stray.join(", ")} set without ${required.join(", ")}`);
    }
    return null;
  }
  if (present.length < required.length) {
    const missing = required.filter((name) => !env[name]);
    throw new Error(`Chat sign-in is half configured: ${missing.join(", ")} not set`);
  }
  return {
    chatUrl: origin("OSAI_CHAT_URL", env.OSAI_CHAT_URL!),
    forumUrl: origin("OSAI_FORUM_URL", env.OSAI_FORUM_URL || defaults.forumUrl),
    websiteUrl: origin("OSAI_WWW_URL", env.OSAI_WWW_URL || defaults.websiteUrl),
    rocketUrl: env.OSAI_ROCKET_URL ? origin("OSAI_ROCKET_URL", env.OSAI_ROCKET_URL) : null,
  };
}
