import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { missingGroups, runSearch } from "@/lib/finder";
import { loadFSettings, loadGroups, loadProducts } from "@/lib/finderServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Finder search: model likho -> aap ke products (stock/rate ke saath), compatible, aur reference groups. */
export async function GET(req: NextRequest) {
  const s = await getSession(); if (!s) return NextResponse.json({ error: "Login required." }, { status: 401 });
  try {
    const sp = req.nextUrl.searchParams, q = (sp.get("q") || "").trim().slice(0, 80), kind = sp.get("kind") || "all", family = sp.get("family") || "", mode = sp.get("mode") || "search";
    const d = await db(), [set, groups, products] = await Promise.all([loadFSettings(d), loadGroups(d), loadProducts(d)]);
    const hide = !set.showPrice && s.r !== "ADMIN", hideW = hide || (!set.showWholesale && s.r !== "ADMIN");
    const clean = <T extends { price: number; wholesale: number }>(x: T): T => ({ ...x, price: hide ? 0 : x.price, wholesale: hideW ? 0 : x.wholesale });
    if (mode === "missing") {
      const miss = missingGroups(products, groups, kind).filter((g) => !family || g.family === family);
      return NextResponse.json({ settings: set, missing: miss.slice(0, 400), total: miss.length });
    }
    if (q.length < 2) return NextResponse.json({ settings: set, results: { direct: [], compat: [], groups: [], totals: { direct: 0, compat: 0, groups: 0 } } });
    const r = runSearch(q, products, groups, { kind, family, compat: set.compat, inStockFirst: set.inStockFirst, limit: set.limit });
    return NextResponse.json({ settings: set, results: { ...r, direct: r.direct.map(clean), compat: r.compat.map(clean) } });
  } catch (e: any) { return NextResponse.json({ error: e?.message || "Search nahi ho saki." }, { status: 500 }); }
}
