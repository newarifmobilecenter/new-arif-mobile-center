import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getSession, can } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { ensureRepairIndexes } from "@/lib/repairs";
import { addNotice } from "@/lib/notify";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const NO = { "Cache-Control": "no-store" };

/** Task / Notification box: (1) halat par mabni alerts (khud hat jate hain jab masla hal ho), (2) khabrein (order, naya device, error) jo parh kar mark hoti hain. */
export async function GET() {
  const s = await getSession(); if (!s) return NextResponse.json({ error: "Login required." }, { status: 401 });
  try {
    const d = await db(), admin = s.r === "ADMIN", ok = (...k: any[]) => admin || can(s, ...k);
    const alerts: { id: string; kind: string; level: string; title: string; body: string; href: string; count: number }[] = [];
    const jobs: Promise<void>[] = [];
    if (admin) jobs.push(d.collection("shopOrders").countDocuments({ status: "NEW" }).then((n) => { if (n) alerts.push({ id: "a-orders", kind: "order", level: "warn", title: `${n} naya online order`, body: "Store se customers ke orders confirm karne baqi hain.", href: "/shop-orders", count: n }); }));
    if (ok("products", "purchases")) jobs.push(d.collection("products").countDocuments({ stock: { $lt: 0 } }).then((n) => { if (n) alerts.push({ id: "a-neg", kind: "stock", level: "error", title: `${n} product minus stock par`, body: "Zero stock par sale hui. Purchase add karke theek karein.", href: "/stock", count: n }); }));
    if (ok("repair_view", "customers")) jobs.push((async () => {
      const col = await ensureRepairIndexes(), end = new Date(); end.setUTCHours(23, 59, 59, 999);
      const rows = await col.find({ recordType: "REPAIR", deletedAt: null, status: { $ne: "CANCELLED" } }).project({ status: 1, remaining: 1, paymentReminderAt: 1, receivedAt: 1, billedSaleId: 1 }).limit(1000).toArray();
      const ready = rows.filter((r: any) => r.status === "READY").length;
      const due = rows.filter((r: any) => !r.billedSaleId && Number(r.remaining || 0) > 0 && new Date(r.paymentReminderAt || r.receivedAt) <= end).length;
      if (ready) alerts.push({ id: "a-ready", kind: "reminder", level: "info", title: `${ready} repair tayyar (READY)`, body: "Customer ko bulane ya deliver karne ke liye.", href: "/reminders", count: ready });
      if (due) alerts.push({ id: "a-due", kind: "reminder", level: "warn", title: `${due} repair ki payment ka reminder`, body: "Aaj ya pehle ka payment reminder baqi hai.", href: "/reminders", count: due });
    })());
    await Promise.all(jobs.map((j) => j.catch(() => {})));
    const rows = admin ? await d.collection("notices").find({}).sort({ createdAt: -1 }).limit(60).toArray() : await d.collection("notices").find({ kind: { $in: ["message", "error", "reminder"] } }).sort({ createdAt: -1 }).limit(60).toArray();
    const events = rows.map((r: any) => ({ id: String(r._id), kind: r.kind, level: r.level, title: r.title, body: r.body, href: r.href, at: r.createdAt, read: Array.isArray(r.readBy) && r.readBy.includes(s.u) }));
    const unread = events.filter((e) => !e.read).length;
    return NextResponse.json({ alerts: alerts.sort((a, b) => a.id.localeCompare(b.id)), events, unread, badge: unread + alerts.length }, { headers: NO });
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Load nahi hua." }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return NextResponse.json({ error: "Login required." }, { status: 401 });
  try {
    const b = await req.json(), d = await db(), col = d.collection("notices");
    if (b.action === "read" && ObjectId.isValid(String(b.id))) await col.updateOne({ _id: new ObjectId(String(b.id)) }, { $addToSet: { readBy: s.u } });
    else if (b.action === "readAll") await col.updateMany({ readBy: { $ne: s.u } }, { $addToSet: { readBy: s.u } });
    else if (b.action === "clear" && s.r === "ADMIN") await col.deleteMany({});
    else if (b.action === "error") await addNotice(d, { kind: "error", level: "error", title: String(b.title || "Error").slice(0, 100), body: `${s.u}: ${String(b.body || "").slice(0, 240)}`, href: String(b.href || "").startsWith("/") ? String(b.href) : "" });
    else return NextResponse.json({ error: "Ghalat action." }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Save nahi hua." }, { status: 500 }); }
}
