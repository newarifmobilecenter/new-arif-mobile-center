import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { ensureRepairIndexes } from "@/lib/repairs";

export const runtime = "nodejs";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Repair ko kisi saved customer se jodna ya alag (walking) karna. Customer ka baqi sale/repair se hisaab hota hai,
    is liye repair ka customerId badalte hi hisaab khud sahi jagah chala jata hai. */
export async function POST(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({}));
    const id = String(b.id || ""); if (!ObjectId.isValid(id)) return fail("Repair sahi nahi.");
    const col = await ensureRepairIndexes(), d = await db(), _id = new ObjectId(id);
    const cur: any = await col.findOne({ _id, recordType: "REPAIR", deletedAt: null });
    if (!cur) return fail("Repair nahi mili.", 404);
    if (cur.billedSaleId) return fail("Is repair ka bill ban chuka hai — customer sale se badlein.", 409);
    const cid = String(b.customerId || "").trim();
    let set: Record<string, any>, label: string;
    if (cid) {
      if (!ObjectId.isValid(cid)) return fail("Customer sahi nahi.");
      const c: any = await d.collection("customers").findOne({ _id: new ObjectId(cid) });
      if (!c) return fail("Customer nahi mila.", 404);
      set = { customerId: cid, walkingId: null, customerName: String(b.name || c.name || "").trim() || c.name, customerPhone: String(b.phone ?? c.phone ?? "").trim() };
      label = `Saved customer: ${c.name}`;
    } else {
      const name = String(b.name || "").trim(); if (!name) return fail("Walking customer ka naam likhein.");
      set = { customerId: null, walkingId: null, customerName: name, customerPhone: String(b.phone || "").trim() };
      label = "Walking customer (saved customer se alag)";
    }
    const now = new Date();
    const hist = { at: now, by: user.u, from: { customerId: cur.customerId || null, name: cur.customerName, phone: cur.customerPhone || "" }, to: label };
    const fields = ["customer", ...(set.customerName !== cur.customerName ? ["customerName"] : []), ...(set.customerPhone !== (cur.customerPhone || "") ? ["customerPhone"] : [])];
    const r = await col.findOneAndUpdate({ _id }, {
      $set: { ...set, originalName: cur.originalName || cur.customerName, updatedAt: now, updatedBy: user.u, lastEdit: { at: now, by: user.u, fields, before: { customerName: cur.customerName, customerPhone: cur.customerPhone || "" } } },
      $push: { linkHistory: hist } as any,
    }, { returnDocument: "after" });
    // Repair ke advance payment ki transaction bhi naye customer par
    await d.collection("transactions").updateMany({ repairId: id }, set.customerId ? { $set: { customerId: set.customerId } } : { $unset: { customerId: "" } });
    return NextResponse.json({ ...r, _id: String(r!._id) });
  } catch (e: any) { return fail(e?.message || "Change nahi hua.", 500); }
}
