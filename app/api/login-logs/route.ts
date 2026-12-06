import { NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Admin: login history (kaun, kis device, kahan se). */
export async function GET() {
  const s = await getSession();
  if (!s || !hasRole(s, "ADMIN")) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const rows = await (await db()).collection("loginLogs").find({}).sort({ at: -1 }).limit(600).toArray();
    return NextResponse.json(rows.map((r: any) => ({ id: String(r._id), username: r.username, ok: r.ok, role: r.role, ip: r.ip, city: r.city, region: r.region, country: r.country, device: r.device, os: r.os, browser: r.browser, model: r.model, at: r.at })));
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Load nahi hua." }, { status: 500 }); }
}
