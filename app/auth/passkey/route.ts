import { NextResponse } from "next/server";
import { listPasskeys, removePasskey, signedInPasskeyRoute } from "@/server/osai/passkeys";

export const GET = signedInPasskeyRoute(async (req, rpID, user) => {
  return NextResponse.json(await listPasskeys(user));
});

export const DELETE = signedInPasskeyRoute(async (req, rpID, user) => {
  const { passkeyId } = await req.json();
  if (typeof passkeyId !== "string") {
    return NextResponse.json({ error: "Expected passkeyId" }, { status: 400 });
  }
  await removePasskey(user, passkeyId);
  return NextResponse.json({ ok: true });
});
