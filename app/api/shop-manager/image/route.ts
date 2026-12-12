import { NextRequest, NextResponse } from "next/server";
import { blobToken, savePhoto, removePhoto } from "@/lib/blobStore";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
const NOSETUP = "Photo storage connect nahi hua: Vercel → Storage → Blob store → Projects mein is project ko Preview aur Production dono ke sath connect karein, phir naya deployment (Settings → Environment Variables mein ..._READ_WRITE_TOKEN dikhna chahiye).";

// Photo browser mein chhoti (480px JPEG) ho kar aati hai, Vercel Blob mein jati hai (MongoDB mein nahi), DB mein sirf link save hota hai.
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  if (!blobToken()) return NextResponse.json({ error: NOSETUP }, { status: 503 });
  const b = await req.json().catch(() => ({})); const _id = oid(b.id), data = String(b.dataUrl || "");
  if (!_id || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 400_000) return NextResponse.json({ error: "Photo theek nahi ya bohat bari hai." }, { status: 400 });
  const col = (await db()).collection("products"), p: any = await col.findOne({ _id }, { projection: { shopImgUrl: 1 } });
  if (!p) return NextResponse.json({ error: "Product nahi mila." }, { status: 404 });
  try {
    const url = await savePhoto(`shop/p-${String(_id)}.jpg`, Buffer.from(data.split(",")[1], "base64"), "image/jpeg");
    await col.updateOne({ _id }, { $set: { shopImgUrl: url } });
    if (p.shopImgUrl) await removePhoto(p.shopImgUrl);
    return NextResponse.json({ ok: true, url });
  } catch (e: any) { return NextResponse.json({ error: "Photo upload nahi hui: " + String(e?.message || "").slice(0, 120) }, { status: 502 }); }
}

export async function DELETE(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const _id = oid(req.nextUrl.searchParams.get("id")); if (!_id) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const col = (await db()).collection("products"), p: any = await col.findOne({ _id }, { projection: { shopImgUrl: 1 } });
  if (p?.shopImgUrl && blobToken()) await removePhoto(p.shopImgUrl);
  await col.updateOne({ _id }, { $set: { shopImgUrl: "" } });
  return NextResponse.json({ ok: true });
}
