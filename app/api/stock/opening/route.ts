import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Opening qty = shuru ka record, sale se KAM NAHI hota. { productId, openingQty, adjustStock }:
    adjustStock=true ho to maujooda stock mein sirf farq (naya - purana opening) jodta/ghatata hai, sale ka asar bacha rehta hai. */
export async function POST(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({}));
    const pid = String(b.productId || ""), q = Number(b.openingQty);
    if (!ObjectId.isValid(pid) || !Number.isFinite(q) || q < 0) return fail("Product aur Opening qty sahi likhein.");
    const d = await db(), _id = new ObjectId(pid), p: any = await d.collection("products").findOne({ _id });
    if (!p) return fail("Item nahi mila.", 404);
    const old = Number(p.openingQty ?? 0), delta = b.adjustStock ? q - old : 0, now = new Date();
    await d.collection("products").updateOne({ _id }, { $set: { openingQty: q, updatedAt: now }, ...(delta ? { $inc: { stock: delta } } : {}) });
    if (delta) await d.collection("stockMovements").insertOne({ type: delta > 0 ? "IN" : "OUT", productId: pid, qty: Math.abs(delta), reason: `Opening stock ${old} se ${q}`, user: user.u, createdAt: now });
    return NextResponse.json({ ok: true, openingQty: q, stock: Number(p.stock || 0) + delta });
  } catch (e: any) { return fail(e?.message || "Save nahi hua.", 500); }
}
