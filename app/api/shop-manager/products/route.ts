import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { esc, oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
const PAGE = 40;

export async function GET(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const sp = req.nextUrl.searchParams, q = String(sp.get("q") || "").trim().slice(0, 60), cat = String(sp.get("cat") || ""), only = String(sp.get("only") || "");
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const and: any[] = [];
  if (cat) and.push({ category: cat });
  if (only === "hidden") and.push({ shopHidden: true });
  if (only === "noimg") and.push({ shopImgUrl: { $in: [null, ""] } });
  if (only === "img") and.push({ shopImgUrl: { $gt: "" } });
  for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) { const re = new RegExp(esc(w), "i"); and.push({ $or: [{ name: re }, { model: re }, { brand: re }, { category: re }, { code: re }] }); }
  const f = and.length ? { $and: and } : {}, d = await db(), col = d.collection("products");
  const [rows, total, cats] = await Promise.all([
    col.find(f, { projection: { name: 1, category: 1, price: 1, wholesalePrice: 1, wholesale: 1, stock: 1, shopHidden: 1, shopImgUrl: 1 } }).sort({ name: 1 }).skip((page - 1) * PAGE).limit(PAGE).toArray(),
    col.countDocuments(f), col.distinct("category"),
  ]);
  return NextResponse.json({ items: rows.map((p: any) => ({ id: String(p._id), name: String(p.name || ""), category: String(p.category || ""), price: Number(p.price || 0), wholesale: Number(p.wholesalePrice ?? p.wholesale ?? 0), stock: Number(p.stock || 0), hidden: !!p.shopHidden, img: typeof p.shopImgUrl === "string" ? p.shopImgUrl : "" })), total, pages: Math.ceil(total / PAGE), cats: (cats as string[]).filter(Boolean).sort() });
}

/** { ids:[...], hidden:true|false } : ek ya kai products shop par chhupana / dikhana */
export async function PATCH(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(oid).filter(Boolean).slice(0, 500);
  if (!ids.length) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const r = await (await db()).collection("products").updateMany({ _id: { $in: ids as any[] } }, { $set: { shopHidden: !!b.hidden } });
  return NextResponse.json({ ok: true, changed: r.modifiedCount });
}
