import { NextResponse } from "next/server";
import { passkeyRoute, signInOptions } from "@/server/osai/passkeys";

export const POST = passkeyRoute(async (req, rp) => {
  return NextResponse.json(await signInOptions(rp));
});
