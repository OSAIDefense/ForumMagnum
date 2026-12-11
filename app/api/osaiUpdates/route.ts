import { NextResponse, type NextRequest } from "next/server";
import { getUserFromReq } from "@/server/vulcan-lib/apollo-server/getUserFromReq";
import { requestOsaiUpdates } from "@/server/osaiUpdates";

/** The sign-up form calls this when someone ticks the OSAI Defense updates box. */
export async function POST(req: NextRequest) {
  // Other websites can't send JSON here without the browser asking us first.
  if (!req.headers.get("content-type")?.startsWith("application/json")) {
    return NextResponse.json({ error: "Expected JSON" }, { status: 415 });
  }
  const currentUser = await getUserFromReq(req);
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await requestOsaiUpdates(currentUser);
  return NextResponse.json({ ok: true });
}
