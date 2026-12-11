import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

// Photo browser mein chhoti (480px JPEG) ho kar aati hai; yahan sirf check karke save hoti hai.
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const b = await req.json().catch(() => ({})); const _id = oid(b.id), data = String(b.dataUrl || "");
  if (!_id || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 400_000) return NextResponse.json({ error: "Photo theek nahi ya bohat bari hai." }, { status: 400 });
  const d = await db(), v = Date.now();
  if (!(await d.collection("products").findOne({ _id }, { projection: { _id: 1 } }))) return NextResponse.json({ error: "Product nahi mila." }, { status: 404 });
  await d.collection("productImages").updateOne({ _id }, { $set: { data, updatedAt: new Date() } }, { upsert: true });
  await d.collection("products").updateOne({ _id }, { $set: { shopImg: v } });
  return NextResponse.json({ ok: true, v });
}

export async function DELETE(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const _id = oid(req.nextUrl.searchParams.get("id")); if (!_id) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const d = await db();
  await d.collection("productImages").deleteOne({ _id }); await d.collection("products").updateOne({ _id }, { $set: { shopImg: 0 } });
  return NextResponse.json({ ok: true });
}
