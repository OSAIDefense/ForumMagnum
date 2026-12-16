import { NextResponse } from "next/server";
import { passkeyRoute, verifySignIn } from "@/server/osai/passkeys";
import { userIsBanned } from "@/server/loginTokens";
import { createAndSetToken } from "@/server/vulcan-lib/apollo-server/authentication";
import { getForumTypeForRequest } from "@/server/utils/requestUtil";

export const POST = passkeyRoute(async (req, rp) => {
  const user = await verifySignIn(rp, await req.json());
  if (userIsBanned(user)) {
    return NextResponse.json({ error: "This user is banned" }, { status: 403 });
  }
  await createAndSetToken(req.headers, user, getForumTypeForRequest(req));
  return NextResponse.json({ ok: true });
});
