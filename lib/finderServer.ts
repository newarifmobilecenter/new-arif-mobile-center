import type { Db } from "mongodb";
import { ObjectId } from "mongodb";
import { cleanFSet, FGroup, FProd, FSettings, splitBuiltin } from "@/lib/finder";
import { infinixTools } from "@/app/tools/data/infinix";
import { vivoTools } from "@/app/tools/data/vivo";
import { oppoTools } from "@/app/tools/data/oppo";
import { samsungTools } from "@/app/tools/data/Samsung";

const BUILTIN: [string, string, { id: number; code: string }[]][] = [
  ["vivo", "Vivo / iQOO", vivoTools], ["infinix", "Infinix / Tecno / Itel", infinixTools], ["oppo", "Oppo / Realme / OnePlus", oppoTools], ["samsung", "Samsung", samsungTools],
];
export const col = (d: Db) => d.collection("finderGroups");
const toGroup = (r: any): FGroup => ({ id: String(r._id), kind: r.kind || "panel", brand: r.brand || "", models: Array.isArray(r.models) ? r.models : [], note: r.note || "", productIds: (r.productIds || []).map(String), source: r.source === "custom" ? "custom" : "builtin" });

/** Built-in groups jo abhi DB mein nahi, unhein jod deta hai (dobara chalane se duplicate nahi banta). */
export async function seedBuiltin(d: Db): Promise<number> {
  const c = col(d), have = new Set((await c.find({ builtinKey: { $exists: true } }).project({ builtinKey: 1 }).toArray()).map((x: any) => x.builtinKey));
  const now = new Date(), docs: any[] = [];
  for (const [k, brand, list] of BUILTIN) for (const it of list) {
    const key = `${k}-${it.id}`; if (have.has(key)) continue;
    const models = splitBuiltin(it.code); if (!models.length) continue;
    docs.push({ builtinKey: key, source: "builtin", kind: "panel", brand, models, productIds: [], note: "", createdAt: now, updatedAt: now });
  }
  if (docs.length) await c.insertMany(docs);
  return docs.length;
}
let seeded = false;
export async function loadGroups(d: Db): Promise<FGroup[]> {
  if (!seeded) { try { if ((await col(d).estimatedDocumentCount()) === 0) await seedBuiltin(d); seeded = true; } catch { /* ignore */ } }
  return (await col(d).find({ hidden: { $ne: true } }).limit(5000).toArray()).map(toGroup);
}

let cache: { at: number; rows: FProd[] } | null = null;
export const bustProducts = () => { cache = null; };
export async function loadProducts(d: Db): Promise<FProd[]> {
  if (cache && Date.now() - cache.at < 20000) return cache.rows;
  const rows = (await d.collection("products").find({}).project({ name: 1, category: 1, stock: 1, price: 1, wholesalePrice: 1, wholesale: 1, code: 1, sku: 1, barcode: 1, network: 1, battery: 1, shopImgUrl: 1 }).limit(20000).toArray()).map((p: any) => ({
    id: String(p._id), name: String(p.name || ""), category: String(p.category || ""), stock: Number(p.stock || 0), price: Number(p.price || 0),
    wholesale: Number(p.wholesalePrice ?? p.wholesale ?? 0), code: String(p.code || p.sku || p.barcode || ""), img: String(p.shopImgUrl || ""), tag: [p.network, p.battery].map((x: any) => String(x || "").trim()).filter(Boolean).join(" · "),
  })).filter((p) => p.name);
  cache = { at: Date.now(), rows }; return rows;
}
export async function loadFSettings(d: Db): Promise<FSettings> { const doc: any = await d.collection("settings").findOne({}); return cleanFSet(doc?.finder); }
export const oid = (v: unknown) => (ObjectId.isValid(String(v)) ? new ObjectId(String(v)) : null);
export { toGroup };
