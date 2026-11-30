import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession, hasRole } from "@/lib/auth";

export const dynamic = "force-dynamic";
const OLD = /^\s*cash\s*sales?\s*$/i;
const NEW = /^\s*cash\s*purchase\s*$/i;
const deny = (s: any) => !s || !hasRole(s, "ADMIN");

/** Purane "CASH SALE" supplier ki saari purchases / payments "CASH PURCHASE" mein le jao, phir CASH SALE hata do. */
async function scan(d: any) {
  const sups = await d.collection("suppliers").find({}).toArray();
  const old = sups.filter((x: any) => OLD.test(String(x.name || "")));
  const target = sups.find((x: any) => x.cashOnly === true || NEW.test(String(x.name || ""))) || null;
  const ids = old.map((x: any) => String(x._id));
  const purchases = ids.length ? await d.collection("purchases").find({ supplierId: { $in: ids } }).project({ remaining: 1, total: 1 }).toArray() : [];
  return { old, target, ids, purchases };
}

export async function GET() {
  const s = await getSession();
  if (deny(s)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const { old, purchases } = await scan(await db());
    return NextResponse.json({ found: old.length, purchases: purchases.length, total: purchases.reduce((t: number, p: any) => t + Number(p.total || 0), 0), remaining: purchases.reduce((t: number, p: any) => t + Number(p.remaining || 0), 0) });
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Check nahi hua." }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const s = await getSession();
  if (deny(s)) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  try {
    const body = await req.json().catch(() => ({}));
    if (body?.confirm !== true) return NextResponse.json({ error: "Confirm zaroori hai." }, { status: 400 });
    const d = await db();
    const { old, ids, target } = await scan(d);
    if (!old.length) return NextResponse.json({ ok: true, moved: 0, message: "CASH SALE supplier nahi mila." });
    let tid: string;
    if (target) tid = String(target._id);
    else { const r = await d.collection("suppliers").insertOne({ name: "CASH PURCHASE", cashOnly: true, phone: "", phoneNo: "", type: "Cash", remarks: "Naqad kharid (udhaar nahi)", createdAt: new Date(), updatedAt: new Date() }); tid = String(r.insertedId); }
    const set = { supplierId: tid, supplierName: "CASH PURCHASE" };
    const p = await d.collection("purchases").updateMany({ supplierId: { $in: ids } }, { $set: set });
    await d.collection("returns").updateMany({ supplierId: { $in: ids } }, { $set: set });
    await d.collection("transactions").updateMany({ supplierId: { $in: ids } }, { $set: { supplierId: tid, party: "CASH PURCHASE" } });
    await d.collection("suppliers").deleteMany({ _id: { $in: old.map((x: any) => x._id) } });
    return NextResponse.json({ ok: true, moved: p.modifiedCount, removed: old.length });
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Merge nahi hua." }, { status: 500 }); }
}
