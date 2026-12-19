import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { norm } from "@/lib/finder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const col = async () => (await db()).collection("finderDemand");

/** "Customer ne maanga par nahi mila" ki list (wishlist) — kis model ka maal sab se zyada maanga gaya. */
export async function GET() {
  const s = await getSession(); if (!s || s.r !== "ADMIN") return NextResponse.json({ error: "Sirf admin." }, { status: 403 });
  const rows = await (await col()).find({}).sort({ status: -1, count: -1, last: -1 }).limit(300).toArray();
  return NextResponse.json({ items: rows.map((r: any) => ({ id: String(r._id), q: r.q, kind: r.kind, count: r.count, last: r.last, status: r.status, users: r.users || [], note: r.note || "" })) });
}
export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return NextResponse.json({ error: "Login required." }, { status: 401 });
  try {
    const b = await req.json(), c = await col();
    if (b.action === "done" || b.action === "open" || b.action === "delete") {
      if (s.r !== "ADMIN" || !ObjectId.isValid(String(b.id))) return NextResponse.json({ error: "Sirf admin." }, { status: 403 });
      const _id = new ObjectId(String(b.id));
      if (b.action === "delete") await c.deleteOne({ _id }); else await c.updateOne({ _id }, { $set: { status: b.action === "done" ? "DONE" : "OPEN" } });
      return NextResponse.json({ ok: true });
    }
    const q = String(b.q || "").trim().slice(0, 80), key = norm(q); if (key.length < 2) return NextResponse.json({ error: "Model likhein." }, { status: 400 });
    await c.updateOne({ key }, { $inc: { count: 1 }, $set: { q, kind: String(b.kind || "all").slice(0, 20), last: new Date(), status: "OPEN" }, $addToSet: { users: s.u }, $setOnInsert: { key, note: "", createdAt: new Date() } }, { upsert: true });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Save nahi hua." }, { status: 500 }); }
}
