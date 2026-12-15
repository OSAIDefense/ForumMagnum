import { NextResponse } from "next/server";
import { addPasskey, signedInPasskeyRoute } from "@/server/osai/passkeys";

export const POST = signedInPasskeyRoute(async (req, rpID, user) => {
  await addPasskey(user, rpID, await req.json());
  return NextResponse.json({ ok: true });
});
