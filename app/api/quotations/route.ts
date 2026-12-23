import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { nextNumber } from "@/lib/counters";

export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Nayi quotation: number (Q001...) server se milta hai. Stock/ledger ko koi asar nahi. */
export async function POST(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({}));
    const items = (Array.isArray(b.items) ? b.items : []).map((i: any) => ({
      productId: i.productId || null, name: String(i.name || "").slice(0, 200), qty: Math.max(0, Number(i.qty) || 0), price: Math.max(0, Number(i.price) || 0), isMisc: !!i.isMisc,
    })).filter((i: any) => i.name && i.qty > 0);
    if (!items.length) return fail("Kam az kam ek item likhein.");
    const discount = Math.max(0, Number(b.discount) || 0);
    const sub = items.reduce((s: number, i: any) => s + i.qty * i.price, 0);
    const d = await db(), now = new Date();
    const quoteNo = await nextNumber(d, "quotation");
    const doc = {
      quoteNo, customerId: b.customerId ? String(b.customerId) : "", customerName: String(b.customerName || "").slice(0, 120), customerPhone: String(b.customerPhone || "").slice(0, 30),
      items, subTotal: sub, discount, total: Math.max(0, sub - discount), validUntil: b.validUntil ? new Date(b.validUntil) : null, notes: String(b.notes || "").slice(0, 500),
      status: "open", by: user.u, createdAt: now, updatedAt: now,
    };
    const r = await d.collection("quotations").insertOne(doc);
    return NextResponse.json({ ...doc, _id: r.insertedId.toString() }, { status: 201 });
  } catch (e: any) { return fail(e?.message || "Save nahi hui.", 500); }
}
