import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db, client } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { nextNumber } from "@/lib/counters";

export const dynamic = "force-dynamic";
const r2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100;
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const TYPES = ["DAMAGE", "MISSING"];

// Damage / Missing: stock kam hota hai, nuksan = qty x maujooda cost (sale rate nahi).
export async function POST(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({}));
    const type = String(b.type || "").toUpperCase(), pid = String(b.productId || ""), qty = Number(b.qty);
    if (!TYPES.includes(type)) return fail("Damage ya Missing chunein.");
    if (!ObjectId.isValid(pid) || !Number.isInteger(qty) || qty <= 0) return fail("Item aur Qty (poora number) sahi likhein.");
    const note = String(b.note || "").trim().slice(0, 300), who = String(b.responsible || "").trim().slice(0, 80);
    const d = await db(); const p: any = await d.collection("products").findOne({ _id: new ObjectId(pid) });
    if (!p) return fail("Item nahi mila.", 404);
    const unitCost = Number(b.unitCost) >= 0 && b.unitCost !== "" && b.unitCost != null ? Number(b.unitCost) : Number(p.costPrice || 0);
    const no = await nextNumber(d, "damage"), now = new Date(); let id = "";
    const s = client.startSession();
    try {
      await s.withTransaction(async () => {
        const up = await d.collection("products").updateOne({ _id: p._id, stock: { $gte: qty } }, { $inc: { stock: -qty }, $set: { updatedAt: now } }, { session: s });
        if (up.matchedCount !== 1) throw new Error(`${p.name}: stock sirf ${Number(p.stock || 0)} hai, ${qty} kam nahi ho sakta.`);
        const ins = await d.collection("damages").insertOne({ damageNo: no, type, status: "ACTIVE", productId: pid, productName: String(p.name || ""), qty, unitCost: r2(unitCost), loss: r2(unitCost * qty), note, responsible: who, user: user.u, createdAt: now }, { session: s });
        id = String(ins.insertedId);
        await d.collection("stockMovements").insertOne({ type: "OUT", productId: pid, qty, reason: `${type === "DAMAGE" ? "Damage" : "Missing"}: ${note || "-"}`, ref: no, user: user.u, createdAt: now }, { session: s });
      }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
    } finally { await s.endSession(); }
    return NextResponse.json({ ok: true, id, damageNo: no, loss: r2(unitCost * qty) });
  } catch (e: any) { return fail(e?.message || "Save nahi hua. Kuch nahi badla.", 409); }
}

/** { id, action: "restore" }: item mil gaya / entry galat thi, stock wapas aur nuksan khatam. */
export async function PATCH(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({})), id = String(b.id || "");
    if (!ObjectId.isValid(id) || b.action !== "restore") return fail("Invalid request.");
    const d = await db(), row: any = await d.collection("damages").findOne({ _id: new ObjectId(id) });
    if (!row) return fail("Entry nahi mili.", 404);
    if (row.status !== "ACTIVE") return fail("Ye entry pehle hi wapas ho chuki hai.", 409);
    const now = new Date(), s = client.startSession();
    try {
      await s.withTransaction(async () => {
        const f = await d.collection("damages").updateOne({ _id: row._id, status: "ACTIVE" }, { $set: { status: "RESTORED", restoredAt: now, restoredBy: user.u, restoreNote: String(b.note || "").trim().slice(0, 200) } }, { session: s });
        if (f.matchedCount !== 1) throw new Error("Ye entry pehle hi wapas ho chuki hai.");
        await d.collection("products").updateOne({ _id: new ObjectId(row.productId) }, { $inc: { stock: Number(row.qty) }, $set: { updatedAt: now } }, { session: s });
        await d.collection("stockMovements").insertOne({ type: "IN", productId: row.productId, qty: Number(row.qty), reason: `${row.type === "MISSING" ? "Missing mil gaya" : "Damage entry wapas"}`, ref: row.damageNo, user: user.u, createdAt: now }, { session: s });
      }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
    } finally { await s.endSession(); }
    return NextResponse.json({ ok: true });
  } catch (e: any) { return fail(e?.message || "Nahi hua.", 409); }
}
