import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const [publicOrigin, destination] = process.argv.slice(2);
if (!publicOrigin || !destination || process.argv.length !== 4) {
  throw new Error("Usage: node write-config.mjs PUBLIC_ORIGIN DESTINATION");
}

const url = new URL(publicOrigin);
if (url.origin !== publicOrigin || url.protocol !== "https:" || url.port ||
    !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?$/i.test(url.hostname)) {
  throw new Error("Specify an exact HTTPS origin with a DNS hostname and default port");
}

const config = JSON.parse(readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8"));
const resolvePath = (path) => fileURLToPath(new URL(path, import.meta.url));
config.main = resolvePath(config.main);
config.vars.OSAI_FORUM_URL = url.origin;
const sharedImageVars = {};
if (process.env.OSAI_SSO_V3 === "true") {
  config.vars.OSAI_SSO_V3 = "true";
  sharedImageVars.OSAI_SSO_V3 = "true";
  for (const name of ["OSAI_AUTH_URL", "OSAI_WWW_URL", "OSAI_CHAT_URL", "OSAI_ROCKET_URL"]) {
    const value = process.env[name];
    const site = URL.canParse(value) && new URL(value);
    if (!site || site.protocol !== "https:" || site.origin !== value) {
      throw new Error(`${name} must be an explicit HTTPS origin for the v3 image`);
    }
    sharedImageVars[name] = value;
    config.vars[name] = value;
  }
}
if (process.env.OSAI_GUEST_ONLY === "true") {
  if (config.vars.OSAI_SSO_V3 !== "true") throw new Error("Guest-only mode requires the v3 verifier");
  config.vars.OSAI_GUEST_ONLY = "true";
}
config.routes = [{ pattern: url.hostname, custom_domain: true }];
for (const container of config.containers) {
  container.image = resolvePath(container.image);
  container.image_build_context = resolvePath(container.image_build_context);
  container.image_vars = { OSAI_FORUM_URL: url.origin, ...sharedImageVars };
}

writeFileSync(destination, JSON.stringify(config, null, 2) + "\n", { flag: "wx" });
