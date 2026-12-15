import { NextResponse } from "next/server";
import { addPasskey, signedInPasskeyRoute } from "@/server/osai/passkeys";

export const POST = signedInPasskeyRoute(async (req, rp, user) => {
  await addPasskey(user, rp, await req.json());
  return NextResponse.json({ ok: true });
});
