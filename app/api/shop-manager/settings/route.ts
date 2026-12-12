import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { cleanCfg, loadStoreCfg } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  return NextResponse.json(await loadStoreCfg(await db()));
}
export async function PUT(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const d0 = await db(), old = await loadStoreCfg(d0), cfg = cleanCfg({ ...(await req.json().catch(() => ({}))), logo: old.logo, catPhotos: old.catPhotos });
  await (await db()).collection("settings").updateOne({}, { $set: { store: cfg } }, { upsert: true });
  return NextResponse.json(cfg);
}
