import { NextResponse } from "next/server";
import { getSession, SESSION_SECONDS } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { isRevoked, revokeMap } from "@/lib/revoke";
import { DEFAULT_STAFF_PERMS } from "@/lib/perms";

export async function GET() {
  let session = await getSession();
  if (session) { try { if (isRevoked(await revokeMap(await db()), session, SESSION_SECONDS)) session = null; } catch { /* DB na mile to login band na karein */ } }
  return NextResponse.json(
    session ? { authenticated: true, username: session.u, role: session.r, perms: session.r === "ADMIN" ? "all" : (session.p ?? DEFAULT_STAFF_PERMS) } : { authenticated: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}