// Tests for the security-relevant pure parts of server/osaiSso/osaiSso.ts

jest.mock("@/server/collections/users/collection", () => ({ Users: {} }));
jest.mock("@/server/collections/users/mutations", () => ({}));
jest.mock("@/server/vulcan-lib/createContexts", () => ({}));
jest.mock("@/server/vulcan-lib/apollo-server/authentication", () => ({}));
jest.mock("@/server/sql/sqlClient", () => ({}));

import { newPendingSignIn, sealPending, unsealPending, validateReturnUrl } from "../server/osaiSso/osaiSso";
import { osaiChatSignInFromEnv } from "../server/osaiSso/chatSignInEnv";

const config = {
  clientId: "id",
  clientSecret: "test-secret",
  adminMmIds: ["admin"],
  chatUrl: "https://chat.example",
  chatBackendUrl: "http://127.0.0.1:8872",
  forumUrl: "https://forum.example",
  websiteUrl: "https://www.example:8443",
  rocketUrl: null as string | null,
};

describe("validateReturnUrl", () => {
  test("keeps same-site deep links, including query and hash", () => {
    expect(validateReturnUrl("/w/glossary?from=x#glossary", config)).toBe("https://forum.example/w/glossary?from=x#glossary");
    expect(validateReturnUrl("https://chat.example/team/channels/town", config)).toBe("https://chat.example/team/channels/town");
    expect(validateReturnUrl("https://www.example:8443/about", config)).toBe("https://www.example:8443/about");
  });
  test("falls back to the forum front page for anything else", () => {
    for (const bad of [
      undefined, "", "//evil.example/", "https://evil.example/", "https://forum.example.evil.example/",
      "https://user@forum.example/", "https://www.example/about", "http://forum.example/",
      "https://forum.example:443/", "/\\evil.example", "/x\ny", "javascript:alert(1)", "/" + "a".repeat(2050),
    ]) {
      expect(validateReturnUrl(bad, config)).toBe("https://forum.example/");
    }
  });
  test("accepts the optional fourth site only when configured", () => {
    expect(validateReturnUrl("https://rocket.example/home", config)).toBe("https://forum.example/");
    expect(validateReturnUrl("https://rocket.example/home", { ...config, rocketUrl: "https://rocket.example" })).toBe("https://rocket.example/home");
  });
});

describe("pending sign-in cookie", () => {
  test("round-trips and rejects tampering", () => {
    const { pending } = newPendingSignIn("https://forum.example/x");
    const sealed = sealPending(pending, config);
    expect(unsealPending(sealed, config)).toEqual(pending);
    const tampered = sealed.slice(0, -2) + (sealed.endsWith("A") ? "BB" : "AA");
    expect(unsealPending(tampered, config)).toBeNull();
    expect(unsealPending(sealed, { ...config, clientSecret: "other" })).toBeNull();
  });
});

describe("chat sign-in switch", () => {
  const names = ["OSAI_CHAT_URL", "OSAI_SSO_CLIENT_ID", "OSAI_SSO_CLIENT_SECRET", "OSAI_ROCKET_URL", "OSAI_ADMIN_MM_ID", "OSAI_FORUM_URL", "OSAI_WWW_URL", "OSAI_CHAT_BACKEND_URL"];
  const saved = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  const defaults = { forumUrl: "https://forum.example", websiteUrl: "https://www.example" };
  afterEach(() => {
    for (const name of names) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  });
  test("is off without its variables, on with all required ones, and refuses a partial set", () => {
    for (const name of names) delete process.env[name];
    expect(osaiChatSignInFromEnv(defaults)).toBeNull();
    process.env.OSAI_CHAT_URL = "https://chat.example/";
    expect(() => osaiChatSignInFromEnv(defaults)).toThrow(/OSAI_SSO_CLIENT_ID, OSAI_SSO_CLIENT_SECRET not set/);
    process.env.OSAI_SSO_CLIENT_ID = "id";
    process.env.OSAI_SSO_CLIENT_SECRET = "secret";
    process.env.OSAI_ROCKET_URL = "https://rocket.example";
    expect(osaiChatSignInFromEnv(defaults)).toEqual({
      chatUrl: "https://chat.example", forumUrl: "https://forum.example",
      websiteUrl: "https://www.example", rocketUrl: "https://rocket.example",
    });
    delete process.env.OSAI_CHAT_URL;
    delete process.env.OSAI_SSO_CLIENT_ID;
    delete process.env.OSAI_SSO_CLIENT_SECRET;
    expect(() => osaiChatSignInFromEnv(defaults)).toThrow(/OSAI_ROCKET_URL set without/);
  });
});
