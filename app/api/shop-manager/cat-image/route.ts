import { NextRequest, NextResponse } from "next/server";
import { blobToken, savePhoto, removePhoto } from "@/lib/blobStore";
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
  // "INCELL" / "Incell" jaise farq wale naam ek hi category ginay jate hain
  const m = new Map<string, { cat: string; count: number; best: number; url: string }>();
  for (const r of rows as any[]) {
    const name = String(r._id || "").trim(); if (!name) continue; const k = catKey(name), n = Number(r.n), cur = m.get(k);
    if (!cur) m.set(k, { cat: name, count: n, best: n, url: photos.get(k) || "" }); else { cur.count += n; if (n > cur.best) { cur.best = n; cur.cat = name; } }
  }
  const cats = [...m.values()].map(({ cat, count, url }) => ({ cat, count, url })).sort((x, y) => x.cat.localeCompare(y.cat));
  return NextResponse.json({ cats });
}
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  if (!blobToken()) return NextResponse.json({ error: "Photo storage connect nahi hua: Vercel → Storage → Blob store → Projects mein is project ko Preview aur Production dono ke sath connect karein, phir naya deployment (Settings → Environment Variables mein ..._READ_WRITE_TOKEN dikhna chahiye)." }, { status: 503 });
  const b = await req.json().catch(() => ({})), cat = String(b.cat || "").trim().slice(0, 80), data = String(b.dataUrl || "");
  if (!cat || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 600_000) return NextResponse.json({ error: "Photo theek nahi ya bohat bari hai." }, { status: 400 });
  const d = await db(), cfg = await loadStoreCfg(d), old = cfg.catPhotos.find((x) => catKey(x.cat) === catKey(cat));
  try {
    const url = await savePhoto("shop/cat-x.jpg", Buffer.from(data.split(",")[1], "base64"), "image/jpeg");
    const next = [...cfg.catPhotos.filter((x) => catKey(x.cat) !== catKey(cat)), { cat, url }];
    await d.collection("settings").updateOne({}, { $set: { "store.catPhotos": next } }, { upsert: true });
    if (old) await removePhoto(old.url);
    return NextResponse.json({ ok: true, url });
  } catch (e: any) { return NextResponse.json({ error: "Photo upload nahi hui: " + String(e?.message || "").slice(0, 120) }, { status: 502 }); }
}
export async function DELETE(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const cat = String(req.nextUrl.searchParams.get("cat") || ""), d = await db(), cfg = await loadStoreCfg(d), old = cfg.catPhotos.find((x) => catKey(x.cat) === catKey(cat));
  if (old) { await d.collection("settings").updateOne({}, { $set: { "store.catPhotos": cfg.catPhotos.filter((x) => x !== old) } }); if (blobToken()) await removePhoto(old.url); }
  return NextResponse.json({ ok: true });
}
