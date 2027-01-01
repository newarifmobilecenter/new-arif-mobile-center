import { NextRequest, NextResponse } from "next/server";
import { internalToken } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { revokeMap } from "@/lib/revoke";

export const dynamic = "force-dynamic";

/** Sirf middleware (andar ke token ke saath) is se poochta hai kis user ko logout kiya gaya. */
export async function GET(req: NextRequest) {
  if (req.headers.get("x-rv") !== (await internalToken())) return NextResponse.json({ error: "no" }, { status: 403 });
  try { return NextResponse.json({ map: await revokeMap(await db()) }, { headers: { "Cache-Control": "no-store" } }); }
  catch { return NextResponse.json({ map: {} }); }
}
