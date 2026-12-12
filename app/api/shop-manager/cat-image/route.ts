import { NextRequest, NextResponse } from "next/server";
import { put, del } from "@vercel/blob";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { catKey, loadStoreCfg } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

/** Category ki photo: us category ke jin items ki apni photo nahi, un sab par yehi dikhti hai. */
export async function GET() {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const d = await db(), cfg = await loadStoreCfg(d);
  const rows = await d.collection("products").aggregate([{ $group: { _id: "$category", n: { $sum: 1 } } }]).toArray();
  const photos = new Map(cfg.catPhotos.map((x) => [catKey(x.cat), x.url]));
  const cats = rows.filter((r: any) => String(r._id || "").trim()).map((r: any) => ({ cat: String(r._id).trim(), count: Number(r.n), url: photos.get(catKey(r._id)) || "" })).sort((a, b) => a.cat.localeCompare(b.cat));
  return NextResponse.json({ cats });
}
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: "Photo storage abhi setup nahi: Vercel → Storage → Blob banayein aur project se connect karein, phir redeploy." }, { status: 503 });
  const b = await req.json().catch(() => ({})), cat = String(b.cat || "").trim().slice(0, 80), data = String(b.dataUrl || "");
  if (!cat || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 600_000) return NextResponse.json({ error: "Photo theek nahi ya bohat bari hai." }, { status: 400 });
  const d = await db(), cfg = await loadStoreCfg(d), old = cfg.catPhotos.find((x) => catKey(x.cat) === catKey(cat));
  try {
    const r = await put(`shop/cat-${Date.now()}.jpg`, Buffer.from(data.split(",")[1], "base64"), { access: "public", contentType: "image/jpeg", addRandomSuffix: true });
    const next = [...cfg.catPhotos.filter((x) => catKey(x.cat) !== catKey(cat)), { cat, url: r.url }];
    await d.collection("settings").updateOne({}, { $set: { "store.catPhotos": next } }, { upsert: true });
    if (old) await del(old.url).catch(() => {});
    return NextResponse.json({ ok: true, url: r.url });
  } catch (e: any) { return NextResponse.json({ error: "Photo upload nahi hui: " + String(e?.message || "").slice(0, 120) }, { status: 502 }); }
}
export async function DELETE(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const cat = String(req.nextUrl.searchParams.get("cat") || ""), d = await db(), cfg = await loadStoreCfg(d), old = cfg.catPhotos.find((x) => catKey(x.cat) === catKey(cat));
  if (old) { await d.collection("settings").updateOne({}, { $set: { "store.catPhotos": cfg.catPhotos.filter((x) => x !== old) } }); if (process.env.BLOB_READ_WRITE_TOKEN) await del(old.url).catch(() => {}); }
  return NextResponse.json({ ok: true });
}
