export function isOsaiSsoV3Enabled(env: Readonly<Record<string, string | undefined>>) {
  return env.OSAI_SSO_V3 === "true" && !!env.OSAI_AUTH_URL;
}
