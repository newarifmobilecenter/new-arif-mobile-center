import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { familyOfGroup, kindOf, KINDS, keysOf, partsOf, sameModel } from "@/lib/finder";
import { col, loadGroups, loadProducts, oid, seedBuiltin, toGroup } from "@/lib/finderServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const bad = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });
const kindOk = (k: unknown) => (KINDS.some((x) => x.id === k) ? String(k) : "panel");
const cleanModels = (m: unknown): string[] => {
  const a = Array.isArray(m) ? m : String(m || "").split(/\n|\/|,|\|/);
  const out: string[] = [], seen = new Set<string>();
  for (const x of a) { const t = String(x).trim().replace(/\s+/g, " ").slice(0, 60); const k = t.toLowerCase(); if (t && !seen.has(k)) { seen.add(k); out.push(t); } }
  return out.slice(0, 120);
};

/** Compat Manager — sirf admin. Groups banana/badalna/merge/link/import. */
export async function GET(req: NextRequest) {
  const s = await getSession(); if (!s || s.r !== "ADMIN") return bad("Sirf admin.", 403);
  const d = await db(), q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase(), kind = req.nextUrl.searchParams.get("kind") || "all";
  const [groups, products] = await Promise.all([loadGroups(d), loadProducts(d)]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const partsAll = products.map((p) => ({ p, k: kindOf(p.name, p.category), keys: partsOf(p.name).flatMap(keysOf) }));
  let list = groups.filter((g) => (kind === "all" || g.kind === kind) && (!q || (g.brand + " " + g.models.join(" ") + " " + (g.note || "")).toLowerCase().includes(q)));
  const total = list.length;
  list = list.slice(0, 150);
  const out = list.map((g) => {
    const gk = new Set(g.models.flatMap(keysOf));
    const matched = partsAll.filter(({ p, k, keys }) => (g.productIds || []).includes(p.id) || (k === g.kind && keys.some((x) => gk.has(x)))).map(({ p }) => ({ id: p.id, name: p.name, stock: p.stock }));
    return { ...g, family: familyOfGroup(g), products: matched.slice(0, 12), productCount: matched.length, linked: (g.productIds || []).map((id) => byId.get(id)).filter(Boolean).map((p: any) => ({ id: p.id, name: p.name })) };
  });
  return NextResponse.json({ groups: out, total, all: groups.length });
}

export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s || s.r !== "ADMIN") return bad("Sirf admin.", 403);
  try {
    const b = await req.json(), d = await db(), c = col(d), now = new Date();
    switch (b.action) {
      case "create": {
        const models = cleanModels(b.models); if (models.length < 1) return bad("Kam az kam ek model likhein.");
        const r = await c.insertOne({ source: "custom", kind: kindOk(b.kind), brand: String(b.brand || "").slice(0, 60), models, note: String(b.note || "").slice(0, 200), productIds: [], createdAt: now, updatedAt: now });
        return NextResponse.json({ ok: true, id: String(r.insertedId) });
      }
      case "update": {
        const _id = oid(b.id); if (!_id) return bad("Ghalat id.");
        const models = cleanModels(b.models); if (models.length < 1) return bad("Kam az kam ek model likhein.");
        await c.updateOne({ _id }, { $set: { kind: kindOk(b.kind), brand: String(b.brand || "").slice(0, 60), models, note: String(b.note || "").slice(0, 200), updatedAt: now } });
        return NextResponse.json({ ok: true });
      }
      case "delete": { const _id = oid(b.id); if (!_id) return bad("Ghalat id."); await c.deleteOne({ _id }); return NextResponse.json({ ok: true }); }
      case "merge": { // ids[1..] ke models/products ids[0] mein, baqi groups hata do
        const ids = (Array.isArray(b.ids) ? b.ids : []).map(oid).filter(Boolean) as any[]; if (ids.length < 2) return bad("Kam az kam 2 groups chunein.");
        const docs = await c.find({ _id: { $in: ids } }).toArray(); if (docs.length < 2) return bad("Groups nahi mile.");
        const base = docs.find((x: any) => String(x._id) === String(ids[0])) || docs[0];
        const models = cleanModels(docs.flatMap((x: any) => x.models || [])), productIds = Array.from(new Set(docs.flatMap((x: any) => (x.productIds || []).map(String))));
        await c.updateOne({ _id: base._id }, { $set: { models, productIds, updatedAt: now, kind: base.kind || "panel" } });
        await c.deleteMany({ _id: { $in: docs.filter((x: any) => String(x._id) !== String(base._id)).map((x: any) => x._id) } });
        return NextResponse.json({ ok: true, models: models.length });
      }
      case "link": case "unlink": {
        const _id = oid(b.id), pid = String(b.productId || ""); if (!_id || !pid) return bad("Ghalat data.");
        await c.updateOne({ _id }, b.action === "link" ? { $addToSet: { productIds: pid }, $set: { updatedAt: now } } : { $pull: { productIds: pid } as any, $set: { updatedAt: now } });
        return NextResponse.json({ ok: true });
      }
      case "import": { // har line = ek group; models "/" "," ya "|" se alag
        const lines = String(b.text || "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 2000), docs: any[] = [];
        for (const l of lines) { const models = cleanModels(l); if (models.length >= 1) docs.push({ source: "custom", kind: kindOk(b.kind), brand: String(b.brand || "").slice(0, 60), models, note: "", productIds: [], createdAt: now, updatedAt: now }); }
        if (!docs.length) return bad("Koi line nahi mili.");
        await c.insertMany(docs); return NextResponse.json({ ok: true, added: docs.length });
      }
      case "auto": { // products ke "A / B / C" naam se groups banao (jo pehle se kisi group mein nahi)
        const [groups, products] = await Promise.all([loadGroups(d), loadProducts(d)]);
        const have = new Set(groups.flatMap((g) => g.models.flatMap(keysOf))), seen = new Set<string>(), docs: any[] = [];
        for (const p of products) {
          const parts = partsOf(p.name); if (parts.length < 2) continue;
          const fresh = parts.filter((x) => !keysOf(x).some((k) => have.has(k)));
          if (fresh.length < 1) continue; // sab pehle se maujood
          const key = parts.flatMap(keysOf).sort().join("|"); if (seen.has(key)) continue; seen.add(key);
          docs.push({ source: "custom", kind: kindOf(p.name, p.category), brand: "Meri dukaan (naam se)", models: cleanModels(parts), note: "Product ke naam se banaya", productIds: [p.id], createdAt: now, updatedAt: now });
        }
        if (b.dryRun) return NextResponse.json({ ok: true, would: docs.length, sample: docs.slice(0, 5).map((x) => x.models) });
        if (docs.length) await c.insertMany(docs);
        return NextResponse.json({ ok: true, added: docs.length });
      }
      case "seed": return NextResponse.json({ ok: true, added: await seedBuiltin(d) });
      case "suggest": { // products jin ke naam mein "/" nahi aur kisi group mein bhi nahi
        const [groups, products] = await Promise.all([loadGroups(d), loadProducts(d)]);
        const have = new Set(groups.flatMap((g) => g.models.flatMap(keysOf)));
        const rows = products.filter((p) => kindOf(p.name, p.category) === (KINDS.some((k) => k.id === b.kind) ? b.kind : "panel") && !partsOf(p.name).flatMap(keysOf).some((k) => have.has(k))).slice(0, 80).map((p) => ({ id: p.id, name: p.name, stock: p.stock }));
        return NextResponse.json({ ok: true, rows });
      }
      default: return bad("Ghalat action.");
    }
  } catch (e: any) { return bad(e?.message || "Invalid request."); }
}
