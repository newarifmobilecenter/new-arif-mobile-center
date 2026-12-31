import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "@/lib/mongodb";
import { getSession, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** GODMODE: do products ko aik karna. keepId rehta hai, dupId ka stock + saari history keepId par aa jati hai, phir dupId hat jata hai. */
export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s || !hasRole(s, "ADMIN")) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const b = await req.json().catch(() => ({}));
    const keepId = String(b?.keepId || ""), dupId = String(b?.dupId || "");
    if (!ObjectId.isValid(keepId) || !ObjectId.isValid(dupId)) return NextResponse.json({ error: "Dono products chunein." }, { status: 400 });
    if (keepId === dupId) return NextResponse.json({ error: "Dono products ek hi hain." }, { status: 400 });
    if (b?.confirm !== true) return NextResponse.json({ error: "Confirm zaroori hai." }, { status: 400 });
    const d = await db();
    const keep: any = await d.collection("products").findOne({ _id: new ObjectId(keepId) });
    const dup: any = await d.collection("products").findOne({ _id: new ObjectId(dupId) });
    if (!keep || !dup) return NextResponse.json({ error: "Product nahi mila." }, { status: 404 });
    const newName = String(b?.newName || "").trim().slice(0, 300);
    const moved: Record<string, number> = {};
    const arr = async (col: string, field: string) => {
      const r = await d.collection(col).updateMany({ [`${field}.productId`]: dupId }, { $set: { [`${field}.$[e].productId`]: keepId } }, { arrayFilters: [{ "e.productId": dupId }] });
      moved[col] = (moved[col] || 0) + r.modifiedCount;
    };
    for (const [col, field] of [["sales", "items"], ["purchases", "items"], ["returns", "items"], ["orders", "items"], ["repairs", "parts"]] as const) await arr(col, field);
    const mv = await d.collection("stockMovements").updateMany({ productId: dupId }, { $set: { productId: keepId } });
    moved.stockMovements = mv.modifiedCount;
    const addStock = Number(dup.stock || 0);
    await d.collection("products").updateOne({ _id: keep._id }, {
      $inc: { stock: addStock },
      $push: { mergedFrom: { name: dup.name || "", code: dup.code || "", barcode: dup.barcode || "", stock: addStock, at: new Date(), by: s.u } } as any,
      $set: { updatedAt: new Date(), ...(newName ? { name: newName } : {}) },
      $addToSet: { altCodes: { $each: [dup.code, dup.sku, dup.barcode].map((x: any) => String(x ?? "").trim()).filter((x: string) => x && x !== String(keep.code ?? "") && x !== String(keep.barcode ?? "")) } } as any,
    });
    if (addStock) await d.collection("stockMovements").insertOne({ type: addStock > 0 ? "IN" : "OUT", productId: keepId, qty: Math.abs(addStock), ref: "MERGE", reason: `Merged: ${dup.name || ""}`, user: s.u, createdAt: new Date() });
    await d.collection("products").deleteOne({ _id: dup._id });
    return NextResponse.json({ ok: true, stockAdded: addStock, moved, keepName: keep.name, dupName: dup.name });
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Merge nahi hua." }, { status: 500 }); }
}
