import { NextResponse } from "next/server";
import { registrationOptions, signedInPasskeyRoute } from "@/server/osai/passkeys";

export const POST = signedInPasskeyRoute(async (req, rp, user) => {
  return NextResponse.json(await registrationOptions(user, rp));
});
