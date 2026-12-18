import { ObjectId, type Db } from "mongodb";
import { SHOP } from "./shop";
import { isOurPhoto } from "./blobStore";

export type StoreCfg = { enabled: boolean; title: string; tagline: string; whatsapp: string; showStock: "label" | "count" | "hide"; hideOut: boolean; publicRates: boolean; note: string; logo: string; catPhotos: { cat: string; url: string }[] };

export const toIntl = (n: string) => { const d = String(n || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("92")) return d; if (d.startsWith("0")) return "92" + d.slice(1); return d.length === 10 ? "92" + d : d; };
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export const DEFAULT_STORE: StoreCfg = { enabled: true, title: "", tagline: "Mobile parts, accessories & repairing", whatsapp: "", showStock: "label", hideOut: false, publicRates: false, note: "", logo: "", catPhotos: [] };

export function cleanCfg(raw: any): StoreCfg {
  const r = raw || {};
  return {
    enabled: r.enabled !== false, title: str(r.title, 80), tagline: str(r.tagline, 140), whatsapp: str(r.whatsapp, 20),
    showStock: ["label", "count", "hide"].includes(r.showStock) ? r.showStock : "label", hideOut: !!r.hideOut, publicRates: !!r.publicRates, note: str(r.note, 300), catPhotos: (Array.isArray(r.catPhotos) ? r.catPhotos : []).map((x: any) => ({ cat: str(x?.cat, 80), url: str(x?.url, 400) })).filter((x: any) => x.cat && isOurPhoto(x.url)).slice(0, 300), logo: isOurPhoto(String(r.logo || "")) ? str(r.logo, 400) : "",
  };
}

export async function loadStoreCfg(d: Db): Promise<StoreCfg> {
  const doc: any = await d.collection("settings").findOne({});
  return cleanCfg(doc?.store);
}
export const catKey = (c: unknown) => String(c ?? "").trim().toLowerCase();
export const shopWhatsApp = (c: StoreCfg) => toIntl(c.whatsapp || SHOP.phones[0] || "");
export const shopTitle = (c: StoreCfg) => c.title || SHOP.name;

export const levelOf = (c: any) => (c && (/wholesale/i.test(String(c.type || "")) || String(c.priceLevel ?? "") === "1") ? "1" : "0");
export const priceOf = (p: any, level: string) => Number(level === "1" ? (p.wholesalePrice ?? p.wholesale ?? p.price ?? 0) : (p.price ?? 0));
export const stockOf = (p: any) => Number(p.stock ?? p.quantity ?? 0);
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const oid = (id: unknown) => (ObjectId.isValid(String(id || "")) ? new ObjectId(String(id)) : null);
