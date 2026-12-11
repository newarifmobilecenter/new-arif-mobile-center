import { ObjectId, type Db } from "mongodb";
import { SHOP } from "./shop";

export type StoreCfg = { enabled: boolean; title: string; tagline: string; whatsapp: string; showStock: "label" | "count" | "hide"; hideOut: boolean; note: string };

export const toIntl = (n: string) => { const d = String(n || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("92")) return d; if (d.startsWith("0")) return "92" + d.slice(1); return d.length === 10 ? "92" + d : d; };
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export const DEFAULT_STORE: StoreCfg = { enabled: true, title: "", tagline: "Mobile parts, accessories & repairing", whatsapp: "", showStock: "label", hideOut: false, note: "" };

export function cleanCfg(raw: any): StoreCfg {
  const r = raw || {};
  return {
    enabled: r.enabled !== false, title: str(r.title, 80), tagline: str(r.tagline, 140), whatsapp: str(r.whatsapp, 20),
    showStock: ["label", "count", "hide"].includes(r.showStock) ? r.showStock : "label", hideOut: !!r.hideOut, note: str(r.note, 300),
  };
}

export async function loadStoreCfg(d: Db): Promise<StoreCfg> {
  const doc: any = await d.collection("settings").findOne({});
  return cleanCfg(doc?.store);
}
export const shopWhatsApp = (c: StoreCfg) => toIntl(c.whatsapp || SHOP.phones[0] || "");
export const shopTitle = (c: StoreCfg) => c.title || SHOP.name;

/** Customer ka private link token se; token na ho ya galat ho to null (public retail). */
export async function customerByToken(d: Db, token: string) {
  const t = str(token, 60); if (t.length < 12) return null;
  return (await d.collection("customers").findOne({ shopToken: t })) as any;
}
export const levelOf = (c: any) => (c && (/wholesale/i.test(String(c.type || "")) || String(c.priceLevel ?? "") === "1") ? "1" : "0");
export const priceOf = (p: any, level: string) => Number(level === "1" ? (p.wholesalePrice ?? p.wholesale ?? p.price ?? 0) : (p.price ?? 0));
export const stockOf = (p: any) => Number(p.stock ?? p.quantity ?? 0);
export const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const oid = (id: unknown) => (ObjectId.isValid(String(id || "")) ? new ObjectId(String(id)) : null);
