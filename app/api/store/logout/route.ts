import { NextResponse } from "next/server";
import { STORE_COOKIE } from "@/lib/storeAuth";
export async function POST() { const r = NextResponse.json({ ok: true }); r.cookies.set(STORE_COOKIE, "", { path: "/", maxAge: 0 }); return r; }
