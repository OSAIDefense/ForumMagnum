#!/bin/bash
set -euo pipefail

: "${OSAI_FORUM_URL:?OSAI_FORUM_URL is required}"
if [[ ! -s /app/public-origin || "$OSAI_FORUM_URL" != "$(< /app/public-origin)" ]]; then
  echo "OSAI_FORUM_URL does not match the origin baked into the image" >&2
  exit 1
fi

if [[ ${OSAI_SSO_V3:-} == true ]]; then
  : "${OSAI_AUTH_URL:?}" "${OSAI_WWW_URL:?}" "${OSAI_CHAT_URL:?}" "${OSAI_ROCKET_URL:?}"
  : "${OSAI_ADMIN_MM_ID:?}" "${OSAI_SSO_CLIENT_ID:?}" "${OSAI_SSO_CLIENT_SECRET:?}"
  if [[ ! -s /app/public-site-origins ||
      "$(printf '%s\n' "$OSAI_AUTH_URL" "$OSAI_WWW_URL" "$OSAI_CHAT_URL" "$OSAI_ROCKET_URL")" != "$(</app/public-site-origins)" ]]; then
    echo "Shared navigation origins do not match the v3 image" >&2
    exit 1
  fi
elif [[ -s /app/public-site-origins ]]; then
  echo "The image was built for v3 shared navigation" >&2
  exit 1
fi

: "${PG_URL:?PG_URL is required}" "${PGUSER:?PGUSER is required}" "${PGPASSWORD:?PGPASSWORD is required}"
node -e '
  try {
    const url = new URL(process.env.PG_URL);
    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:") process.exit(1);
    if (url.username || url.password || url.search || url.hash ||
        !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z](?:[a-z0-9-]*[a-z0-9])?$/i.test(url.hostname) ||
        url.pathname.length < 2) process.exit(1);
  } catch { process.exit(1); }
' || { echo "Invalid database configuration (use a credential-free PG_URL and a hostname for managed TLS)" >&2; exit 1; }
export PGSSLMODE=verify-full NODE_TLS_REJECT_UNAUTHORIZED=1

if ! node /app/wait-for-db.cjs; then
  echo "PostgreSQL readiness check failed" >&2
  exit 1
fi

exec node server.js
