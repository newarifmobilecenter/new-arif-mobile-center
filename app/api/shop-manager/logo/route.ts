import { NextRequest, NextResponse } from "next/server";
import { blobToken, savePhoto, removePhoto } from "@/lib/blobStore";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { loadStoreCfg } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

/** Shop ka logo (photo na wale items par bhi yehi dikhta hai). POST {dataUrl png/jpeg} ; DELETE = default "AML STORE" logo par wapas. */
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  if (!blobToken()) return NextResponse.json({ error: "Photo storage connect nahi hua: Vercel → Storage → Blob store → Projects mein is project ko Preview aur Production dono ke sath connect karein, phir naya deployment (Settings → Environment Variables mein ..._READ_WRITE_TOKEN dikhna chahiye)." }, { status: 503 });
  const b = await req.json().catch(() => ({})), data = String(b.dataUrl || ""), m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!m || data.length > 600_000) return NextResponse.json({ error: "Logo theek nahi ya bohat bara hai." }, { status: 400 });
  const d = await db(), old = await loadStoreCfg(d);
  try {
    const url = await savePhoto(`shop/logo-x.${m[1] === "png" ? "png" : "jpg"}`, Buffer.from(m[2], "base64"), `image/${m[1]}`);
    await d.collection("settings").updateOne({}, { $set: { "store.logo": url } }, { upsert: true });
    if (old.logo) await removePhoto(old.logo);
    return NextResponse.json({ ok: true, logo: url });
  } catch (e: any) { return NextResponse.json({ error: "Logo upload nahi hua: " + String(e?.message || "").slice(0, 120) }, { status: 502 }); }
}
export async function DELETE() {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const d = await db(), old = await loadStoreCfg(d);
  if (old.logo && blobToken()) await removePhoto(old.logo);
  await d.collection("settings").updateOne({}, { $set: { "store.logo": "" } }, { upsert: true });
  return NextResponse.json({ ok: true });
}
