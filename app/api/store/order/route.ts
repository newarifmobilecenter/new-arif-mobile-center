import { addNotice } from "@/lib/notify";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { nextNumber } from "@/lib/counters";
import { storeCustomer } from "@/lib/storeAuth";
import { levelOf, loadStoreCfg, oid, priceOf, shopTitle, shopWhatsApp, stockOf } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
const hits = new Map<string, number[]>();
const clean = (v: unknown, n: number) => String(v ?? "").replace(/[<>]/g, "").trim().slice(0, n);

export async function POST(req: NextRequest) {
  const ip = (req.headers.get("x-forwarded-for") || "x").split(",")[0].trim();
  const now = Date.now(), recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60000);
  if (recent.length >= 6) return NextResponse.json({ error: "Bohat zyada orders. Thori der baad try karein." }, { status: 429 });
  try {
    const b = await req.json().catch(() => ({}));
    const d = await db(); const cfg = await loadStoreCfg(d);
    if (!cfg.enabled) return NextResponse.json({ error: "Shop abhi band hai." }, { status: 403 });
    const cust = await storeCustomer(d, req);
    if (!cust) return NextResponse.json({ error: "Pehle login karein." }, { status: 401 });
    const level = levelOf(cust);
    const name = String(cust.name || ""), phone = String(cust.mobile || cust.phone || cust.phoneNo || "");
    const want = (Array.isArray(b.items) ? b.items : []).slice(0, 60).map((x: any) => ({ id: oid(x?.id), qty: Math.max(1, Math.min(999, Math.floor(Number(x?.qty) || 1))) })).filter((x: any) => x.id);
    if (!want.length) return NextResponse.json({ error: "Cart khali hai." }, { status: 400 });
    const prods = await d.collection("products").find({ _id: { $in: want.map((x: any) => x.id) }, shopHidden: { $ne: true } }).toArray();
    const items = want.map((w: any) => { const p: any = prods.find((x: any) => String(x._id) === String(w.id)); if (!p) return null; const rate = priceOf(p, level); return rate > 0 ? { productId: String(p._id), name: String(p.name || p.model || ""), qty: w.qty, rate, total: rate * w.qty, inStock: stockOf(p) >= w.qty } : null; }).filter(Boolean) as any[];
    if (!items.length) return NextResponse.json({ error: "Ye items ab available nahi hain." }, { status: 400 });
    const total = items.reduce((a, i) => a + i.total, 0), orderNo = await nextNumber(d, "shopOrder");
    const note = clean(b.note, 300);
    await d.collection("shopOrders").insertOne({ orderNo, status: "NEW", customerId: String(cust._id), customerName: name, phone, level, items, total, note, source: "LOGIN", createdAt: new Date() });
    hits.set(ip, [...recent, now]);
    await addNotice(d, { kind: "order", level: "warn", title: `Naya online order ${orderNo}`, body: `${name} · Rs. ${total.toLocaleString("en-US")}`, href: "/shop-orders" });
    const lines = [`*New Order ${orderNo}*`, `${name}${phone ? ` (${phone})` : ""}${level === "1" ? " - Wholesale" : ""}`, "", ...items.map((i, n) => `${n + 1}. ${i.name} x${i.qty} = Rs. ${i.total.toLocaleString("en-US")}`), "", `*Total: Rs. ${total.toLocaleString("en-US")}*`, ...(note ? [`Note: ${note}`] : [])];
    const text = lines.join("\n"), wa = shopWhatsApp(cfg);
    return NextResponse.json({ ok: true, orderNo, total, shop: shopTitle(cfg), waLink: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : "", text });
  } catch { return NextResponse.json({ error: "Order save nahi hua. Dobara try karein ya WhatsApp karein." }, { status: 500 }); }
}
