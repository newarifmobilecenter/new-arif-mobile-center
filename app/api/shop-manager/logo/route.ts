import { NextRequest, NextResponse } from "next/server";
import { put, del } from "@vercel/blob";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { loadStoreCfg } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

/** Shop ka logo (photo na wale items par bhi yehi dikhta hai). POST {dataUrl png/jpeg} ; DELETE = default "AML STORE" logo par wapas. */
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "Photo storage abhi setup nahi: Vercel → Storage → Blob banayein aur project se connect karein, phir redeploy." }, { status: 503 });
  const b = await req.json().catch(() => ({})), data = String(b.dataUrl || ""), m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m || data.length > 600_000) return NextResponse.json({ error: "Logo theek nahi ya bohat bara hai." }, { status: 400 });
  const d = await db(), old = await loadStoreCfg(d);
  try {
    const r = await put(`shop/logo-${Date.now()}.${m[1] === "png" ? "png" : "jpg"}`, Buffer.from(m[2], "base64"), { access: "public", contentType: `image/${m[1]}`, addRandomSuffix: false });
    await d.collection("settings").updateOne({}, { $set: { "store.logo": r.url } }, { upsert: true });
    if (old.logo) await del(old.logo).catch(() => {});
    return NextResponse.json({ ok: true, logo: r.url });
  } catch (e: any) { return NextResponse.json({ error: "Logo upload nahi hua: " + String(e?.message || "").slice(0, 120) }, { status: 502 }); }
}
export async function DELETE() {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const d = await db(), old = await loadStoreCfg(d);
  if (old.logo && process.env.BLOB_READ_WRITE_TOKEN) await del(old.logo).catch(() => {});
  await d.collection("settings").updateOne({}, { $set: { "store.logo": "" } }, { upsert: true });
  return NextResponse.json({ ok: true });
}
