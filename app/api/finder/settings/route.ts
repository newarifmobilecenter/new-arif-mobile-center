import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { cleanFSet } from "@/lib/finder";
import { loadFSettings } from "@/lib/finderServer";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  return NextResponse.json(await loadFSettings(await db()));
}
export async function PUT(req: NextRequest) {
  const s = await getSession(); if (!s || s.r !== "ADMIN") return NextResponse.json({ error: "Sirf admin." }, { status: 403 });
  const cfg = cleanFSet(await req.json().catch(() => ({})));
  await (await db()).collection("settings").updateOne({}, { $set: { finder: cfg } }, { upsert: true });
  return NextResponse.json(cfg);
}
