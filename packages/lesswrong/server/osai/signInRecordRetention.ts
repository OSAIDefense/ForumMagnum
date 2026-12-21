import { getSqlClientOrThrow } from "@/server/sql/sqlClient";
import { FAILED_LOGIN_EVENT } from "@/server/users/loginThrottle";

/**
 * The privacy policy (/privacy) promises this: sign-in records, with their IP
 * address and browser, are deleted 12 months after the sign-in, and a browser
 * ID 12 months after it was last seen. Runs from the midnight cron.
 */
export async function deleteOldSignInRecords(): Promise<void> {
  const db = getSqlClientOrThrow();
  await db.none(`
    -- deleteOldSignInRecords
    DELETE FROM "LWEvents"
    WHERE "name" IN ('login', $1) AND "createdAt" < NOW() - INTERVAL '12 months'
  `, [FAILED_LOGIN_EVENT]);
  await db.none(`
    -- deleteOldBrowserIds
    DELETE FROM "ClientIds"
    WHERE COALESCE("lastSeenAt", "createdAt") < NOW() - INTERVAL '12 months'
  `);
}
