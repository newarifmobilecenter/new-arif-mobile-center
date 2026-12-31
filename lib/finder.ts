/* Finder Tool ka dimaagh: model-naam samajhna, "/" wale product naam todna, compatible dhoondna.
   Client aur server dono istemal karte hain (koi server import nahi). */

export const BRAND_WORDS = ["vivo", "iqoo", "oppo", "realme", "oneplus", "samsung", "infinix", "tecno", "itel", "xiaomi", "redmi", "poco", "huawei", "honor", "nokia", "lenovo", "motorola", "tcl", "zte", "google", "sony", "lg", "htc", "asus"];
const NOISE = new Set(["panel", "panels", "display", "displays", "lcd", "oled", "tft", "incell", "touch", "combo", "screen", "folder", "original", "orig", "og", "new", "old", "battery", "board", "ic", "flex", "cable", "camera", "speaker", "mic", "charging", "connector", "mobile", "phone", "pcs", "pc", "finder", "for", "ka", "ki", "ke", "with", "and", "wala", "wali", "5g", "4g"]);
const FAMILY: [string, string[]][] = [
  ["Vivo / iQOO", ["vivo", "iqoo"]], ["Oppo / Realme / OnePlus", ["oppo", "realme", "oneplus"]], ["Samsung", ["samsung"]],
  ["Infinix / Tecno / Itel", ["infinix", "tecno", "itel"]], ["Xiaomi / Redmi / Poco", ["xiaomi", "redmi", "poco"]],
];
export const FAMILIES = [...FAMILY.map((f) => f[0]), "Other"];
export const familyOfWord = (w: string) => FAMILY.find((f) => f[1].includes(w))?.[0] || "";
export function familyOf(text: string): string {
  const ws = String(text || "").toLowerCase().split(/[^a-z0-9]+/);
  let best = "", at = 1e9;
  for (const w of ws) { const i = ws.indexOf(w); const f = familyOfWord(w); if (f && i < at) { best = f; at = i; } }
  return best || "Other";
}

export const KINDS: { id: string; label: string; icon: string }[] = [
  { id: "panel", label: "Panel / Display / LCD", icon: "📱" }, { id: "battery", label: "Battery", icon: "🔋" }, { id: "charging", label: "Charging Board", icon: "🔌" },
  { id: "ic", label: "IC / Chip", icon: "🧠" }, { id: "connector", label: "Connector", icon: "🔗" }, { id: "flex", label: "Flex / Cable", icon: "🎗️" },
  { id: "camera", label: "Camera", icon: "📷" }, { id: "speaker", label: "Speaker / Mic", icon: "🔊" }, { id: "other", label: "Dusra", icon: "🧩" },
];
export function kindOf(name: string, category = ""): string {
  const t = `${name} ${category}`.toLowerCase();
  if (/\bic\b|\bpmic\b|emmc|\bcpu\b|\bchip\b/.test(t)) return "ic";
  if (/batter/.test(t)) return "battery";
  if (/camera|\blens\b/.test(t)) return "camera";
  if (/speaker|\bmic\b|microphone|ringer|buzzer|earpiece/.test(t)) return "speaker";
  if (/connector|socket|\bfpc\b|\bplug\b|\bjack\b/.test(t)) return "connector";
  if (/flex|ribbon|\bcable\b/.test(t)) return "flex";
  if (/charg|\bboard\b|\bpcb\b|\bsub\b/.test(t)) return "charging";
  if (/panel|display|\blcd\b|oled|\btft\b|incell|touch|combo|screen|folder/.test(t)) return "panel";
  return "other";
}

export const norm = (s: unknown) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
/** Lafz-level: shor wale lafz (panel, lcd...) hata kar baqi jora hua. */
export function coreOf(text: string): string {
  return String(text || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !NOISE.has(w)).join("");
}
const stripBrands = (text: string) => String(text || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && !NOISE.has(w) && !BRAND_WORDS.includes(w)).join("");
/** Ek naam ki pehchan: brand ke saath aur brand ke baghair (jaise "vivoy22" aur "y22"). */
export const keysOf = (text: string) => { const a = coreOf(text), b = stripBrands(text); return b && b !== a ? [a, b] : [a]; };

export const partsOf = (name: string) => String(name || "").split(/\s*\/\s*|\s*\|\s*/).map((s) => s.trim()).filter(Boolean);

export function splitBuiltin(code: string): string[] {
  const toks = String(code || "").trim().split(/\s+/).filter(Boolean), out: string[] = [];
  const isBrand = (t: string) => BRAND_WORDS.includes(t.toLowerCase());
  const codeLike = (t: string) => /^[A-Za-z]{1,3}\d{1,5}[A-Za-z]{0,2}$/.test(t);
  let cur: string[] = [];
  const flush = () => { if (cur.length) out.push(cur.join(" ")); cur = []; };
  let seenBrand = false;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (isBrand(t)) { if (!(cur.length && isBrand(cur[cur.length - 1]))) flush(); seenBrand = true; cur.push(t); continue; }
    if (!seenBrand && codeLike(t)) { flush(); out.push(t); continue; }
    cur.push(t);
  }
  flush();
  return out.filter((x) => x && x.toLowerCase() !== "soon");
}

/** Sawal ko mumkina shaklon mein badalna: "Vivo Y 20 panel" -> ["vivoy20","y20"]. */
export function variants(q: string): string[] {
  const a = coreOf(q), b = stripBrands(q), out = [a, b].filter((x) => x.length >= 2);
  return Array.from(new Set(out));
}
/** Haystack (normalized, jora hua) mein variant aise mile ke woh kisi doosre model ka hissa na ho (y2 != y20, y20 != y200). */
export function hasKey(hay: string, v: string): number {
  if (!hay || !v) return 0;
  if (hay === v) return 100;
  let from = 0;
  while (true) {
    const i = hay.indexOf(v, from); if (i < 0) return 0;
    const prev = hay[i - 1] || "", next = hay[i + v.length] || "";
    const lastD = /\d/.test(v[v.length - 1]), firstD = /\d/.test(v[0]);
    if (!((lastD && /\d/.test(next)) || (firstD && /\d/.test(prev)))) return i === 0 ? 80 : 60;
    from = i + 1;
  }
}
/** Ek tukre (model/product ka hissa) ka score sawal ke muqable mein. */
export function scoreText(text: string, vs: string[]): number {
  if (!vs.length) return 0;
  let best = 0;
  for (const k of keysOf(text)) for (const v of vs) { const s = hasKey(k, v); if (s > best) best = s; }
  return best;
}
/** Do naam ek hi model hain? (brand ho ya na ho) */
export const sameModel = (a: string, b: string) => { const kb = keysOf(b); return keysOf(a).some((x) => x && kb.includes(x)); };

export type FGroup = { id: string; kind: string; brand: string; models: string[]; note?: string; productIds?: string[]; source: "builtin" | "custom" };
export type FProd = { id: string; name: string; category: string; stock: number; price: number; wholesale: number; code: string; img: string; tag?: string };
export type FHit = FProd & { parts: string[]; kind: string; family: string; match: "direct" | "compat"; score: number; via?: string; matched?: string[] };
export type FGroupHit = FGroup & { hit: string[]; productCount: number; score: number };

export type FSettings = { defaultKind: string; defaultBrand: string; inStockFirst: boolean; limit: number; showPrice: boolean; showWholesale: boolean; compat: boolean };
export const DEFAULT_FSET: FSettings = { defaultKind: "panel", defaultBrand: "", inStockFirst: true, limit: 60, showPrice: true, showWholesale: true, compat: true };
export function cleanFSet(r: any): FSettings {
  const D = DEFAULT_FSET, o = r && typeof r === "object" ? r : {};
  return {
    defaultKind: ["all", ...KINDS.map((k) => k.id)].includes(String(o.defaultKind)) ? String(o.defaultKind) : D.defaultKind,
    defaultBrand: FAMILIES.includes(String(o.defaultBrand)) ? String(o.defaultBrand) : "",
    inStockFirst: o.inStockFirst !== false, limit: Math.min(200, Math.max(10, Math.round(Number(o.limit)) || D.limit)),
    showPrice: o.showPrice !== false, showWholesale: o.showWholesale !== false, compat: o.compat !== false,
  };
}

/** Asli search. Products + groups do, nateeja teen hisson mein: direct, compat, groups. */
export function runSearch(q: string, products: FProd[], groups: FGroup[], opt: { kind?: string; family?: string; compat?: boolean; inStockFirst?: boolean; limit?: number }) {
  const vs = variants(q), kind = opt.kind && opt.kind !== "all" ? opt.kind : "", fam = opt.family || "";
  const pre = products.map((p) => ({ p, parts: partsOf(p.name), kind: kindOf(p.name, p.category) }));
  const inKind = (k: string) => !kind || k === kind;
  const directs: FHit[] = [], seen = new Set<string>();
  for (const { p, parts, kind: k } of pre) {
    if (!inKind(k)) continue;
    const family = familyOf(p.name + " " + (p.category || ""));
    if (fam && family !== fam) continue;
    let sc = 0; const matched: string[] = [];
    for (const part of parts.length ? parts : [p.name]) { const s = scoreText(part, vs); if (s) { matched.push(part); sc = Math.max(sc, s); } }
    if (!sc && vs.some((v) => v.length >= 3 && norm(p.name).includes(v) && hasKey(norm(p.name), v))) sc = 50; // naam mein kahin bhi
    if (!sc && p.code && vs.some((v) => norm(p.code) === v)) sc = 90;
    if (sc) { directs.push({ ...p, parts: parts.length ? parts : [p.name], kind: k, family, match: "direct", score: sc, matched }); seen.add(p.id); }
  }
  const gHits: FGroupHit[] = [];
  for (const g of groups) {
    if (kind && g.kind !== kind) continue;
    if (fam && familyOfGroup(g) !== fam) continue;
    const hit = g.models.filter((m) => scoreText(m, vs) > 0);
    if (hit.length) gHits.push({ ...g, hit, productCount: 0, score: Math.max(...hit.map((m) => scoreText(m, vs))) });
  }
  const compat: FHit[] = [];
  if (opt.compat !== false) {
    for (const g of gHits) {
      const linked = new Set(g.productIds || []);
      for (const { p, parts, kind: k } of pre) {
        if (seen.has(p.id) || !inKind(k)) continue;
        const family = familyOf(p.name + " " + (p.category || ""));
        if (fam && family !== fam) continue;
        const ok = linked.has(p.id) || (g.kind === k && g.models.some((m) => parts.some((part) => sameModel(m, part))));
        if (ok) { compat.push({ ...p, parts, kind: k, family, match: "compat", score: 40, via: g.id }); seen.add(p.id); }
      }
    }
  }
  // har group mein kitne products aate hain (sirf dikhane ke liye)
  for (const g of gHits) {
    const linked = new Set(g.productIds || []);
    g.productCount = pre.filter(({ p, parts, kind: k }) => linked.has(p.id) || (g.kind === k && g.models.some((m) => parts.some((part) => sameModel(m, part))))).length;
  }
  const order = (a: FHit, b: FHit) => (opt.inStockFirst !== false ? Number(b.stock > 0) - Number(a.stock > 0) : 0) || b.score - a.score || a.name.localeCompare(b.name);
  directs.sort(order); compat.sort(order); gHits.sort((a, b) => b.score - a.score || a.brand.localeCompare(b.brand));
  const lim = opt.limit || 60;
  return { direct: directs.slice(0, lim), compat: compat.slice(0, lim), groups: gHits.slice(0, lim), totals: { direct: directs.length, compat: compat.length, groups: gHits.length } };
}
export const familyOfGroup = (g: FGroup) => familyOf(g.brand + " " + g.models.slice(0, 3).join(" "));

/** Wo groups jin ka dukaan mein koi product nahi (khareedne ki list). */
export function missingGroups(products: FProd[], groups: FGroup[], kind?: string): (FGroup & { family: string })[] {
  const keysByKind = new Map<string, Set<string>>();
  for (const p of products) { const k = kindOf(p.name, p.category); let set = keysByKind.get(k); if (!set) keysByKind.set(k, (set = new Set())); for (const part of partsOf(p.name)) for (const key of keysOf(part)) set.add(key); }
  const linked = new Set(products.map((p) => p.id));
  return groups.filter((g) => (!kind || kind === "all" || g.kind === kind) && !(g.productIds || []).some((id) => linked.has(id)) && !g.models.some((m) => keysOf(m).some((k) => keysByKind.get(g.kind)?.has(k)))).map((g) => ({ ...g, family: familyOfGroup(g) }));
}
