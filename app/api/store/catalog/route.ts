import { runSearch } from "@/lib/finder";
import { loadGroups, loadProducts, oid } from "@/lib/finderServer";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { SHOP } from "@/lib/shop";
import { storeCustomer } from "@/lib/storeAuth";
import { catKey, esc, levelOf, loadStoreCfg, priceOf, shopTitle, shopWhatsApp, stockOf } from "@/lib/storeServer";

// Display / LCD / Incell / TFT categories ke liye default photo (Shop Manager mein category photo lagayen to wo is par fauqiyat rakhti hai).
function defaultCatImg(c: unknown): string {
  const t = String(c || "").trim();
  return /display|incell|tft/i.test(t) || /^lcd$/i.test(t) ? "/store/display.jpg" : "";
}
export const dynamic = "force-dynamic";
const PAGE = 48;
let catCache: { at: number; key: string; v: string[] } | null = null;

export async function GET(req: NextRequest) {
  try {
    const d = await db(); const cfg = await loadStoreCfg(d);
    if (!cfg.enabled) return NextResponse.json({ closed: true, shop: { title: shopTitle(cfg) } });
    const sp = req.nextUrl.searchParams;
    const cust = await storeCustomer(d, req);
    const isPublic = !cust && cfg.publicRates;
    if (!cust && !isPublic) return NextResponse.json({ login: true, error: "Login karein." }, { status: 401 });
    const level = isPublic ? "0" : levelOf(cust); // public = sirf retail rate
    const q = String(sp.get("q") || "").trim().slice(0, 60), cat = String(sp.get("cat") || "").trim().slice(0, 80);
    const page = Math.max(1, Math.min(500, Number(sp.get("page")) || 1));
    const and: any[] = [{ shopHidden: { $ne: true } }, { $or: [{ price: { $gt: 0 } }, { wholesalePrice: { $gt: 0 } }, { wholesale: { $gt: 0 } }] }];
    if (cfg.hideOut) and.push({ stock: { $gt: 0 } });
    if (cat) and.push({ category: cat });
    const textAnd: any[] = [];
    for (const w of q.split(/\s+/).filter(Boolean).slice(0, 5)) { const re = new RegExp(esc(w), "i"); textAnd.push({ $or: [{ name: re }, { model: re }, { brand: re }, { network: re }, { battery: re }, { category: re }] }); }
    if (textAnd.length) {
      // Model search samajhdar: "Y 20" / "y20" bhi milay, aur compatible (dusre naam wale) products bhi
      let ids: any[] = [];
      if (q.length >= 2) { try { const [prods, groups] = await Promise.all([loadProducts(d), loadGroups(d)]); const r = runSearch(q, prods, groups, { kind: "all", compat: true, limit: 60 }); ids = [...r.direct, ...r.compat].map((h) => oid(h.id)).filter(Boolean); } catch { ids = []; } }
      and.push(ids.length ? { $or: [{ $and: textAnd }, { _id: { $in: ids } }] } : { $and: textAnd });
    }
    const filter = { $and: and };
    const col = d.collection("products");
    const [rows, total] = await Promise.all([
      col.find(filter, { projection: { name: 1, model: 1, brand: 1, network: 1, battery: 1, category: 1, price: 1, wholesalePrice: 1, wholesale: 1, stock: 1, shopImgUrl: 1 } }).sort({ category: 1, name: 1 }).skip((page - 1) * PAGE).limit(PAGE).toArray(),
      col.countDocuments(filter),
    ]);
    const base = { shopHidden: { $ne: true }, ...(cfg.hideOut ? { stock: { $gt: 0 } } : {}) };
    const key = JSON.stringify(base);
    if (!catCache || Date.now() - catCache.at > 60000 || catCache.key !== key) catCache = { at: Date.now(), key, v: ((await col.distinct("category", base)) as string[]).filter(Boolean).sort() };
    const cp = new Map(cfg.catPhotos.map((x) => [catKey(x.cat), x.url]));
    const items = rows.map((p: any) => {
      const st = stockOf(p);
      return { id: String(p._id), name: String(p.name || p.model || ""), category: String(p.category || ""), brand: String(p.brand || ""), network: String(p.network || ""), battery: String(p.battery || ""), price: priceOf(p, level), stock: cfg.showStock === "hide" ? (st > 0 ? 1 : 0) : st, img: (typeof p.shopImgUrl === "string" && p.shopImgUrl) || cp.get(catKey(p.category)) || defaultCatImg(p.category) };
    }).filter((x) => x.price > 0);
    return NextResponse.json({
      shop: { title: shopTitle(cfg), tagline: cfg.tagline, whatsapp: shopWhatsApp(cfg), note: cfg.note, logo: cfg.logo, showStock: cfg.showStock, phone: SHOP.phones[0] || "" },
      customer: cust ? { name: String(cust.name || "") } : null, public: isPublic, level, cats: catCache.v, items, total, page, pages: Math.ceil(total / PAGE),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (e: any) { return NextResponse.json({ error: "Catalog abhi nahi khul saka. Thori der baad try karein." }, { status: 500 }); }
}
