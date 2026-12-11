import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const st = String(req.nextUrl.searchParams.get("status") || "");
  const d = await db(), col = d.collection("shopOrders");
  const rows = await col.find(st ? { status: st } : { status: { $in: ["NEW", "CONFIRMED"] } }).sort({ createdAt: -1 }).limit(300).toArray();
  const newCount = await col.countDocuments({ status: "NEW" });
  return NextResponse.json({ newCount, orders: rows.map((r: any) => ({ ...r, _id: String(r._id) })) });
}
export async function PATCH(req: NextRequest) {
  const u = await getSession(); if (!u) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const b = await req.json().catch(() => ({})), _id = oid(b.id), status = String(b.status || "").toUpperCase();
  if (!_id || !["NEW", "CONFIRMED", "DONE", "CANCELLED"].includes(status)) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  await (await db()).collection("shopOrders").updateOne({ _id }, { $set: { status, updatedAt: new Date(), updatedBy: u.u } });
  return NextResponse.json({ ok: true });
}
