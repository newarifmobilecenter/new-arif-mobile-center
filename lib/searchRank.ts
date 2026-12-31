/** Item search ka common dimaagh: sab lafz match hon (jaise pehle), lekin jo naam sab se zyada milta ho wo UPAR aaye.
    Jaise "spark 20 power flex" likhne par "TECNO SPARK 20 POWER FLEX" pehle, "SPARK 20 PRO PLUS POWER FLEX" baad mein. */
type P = Record<string, any>;
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
const hay = (p: P) => `${p.name || ""} ${p.model || ""} ${p.code || ""} ${p.sku || ""} ${p.barcode || ""} ${p.brand || ""} ${p.category || ""} ${p.network || ""} ${p.battery || ""} ${Array.isArray((p as any).altCodes) ? (p as any).altCodes.join(" ") : ""}`.toLowerCase();

export function scoreProduct(p: P, tokens: string[], q: string): number {
  if (!tokens.length) return 0;
  const h = hay(p);
  if (!tokens.every((t) => h.includes(t))) return -1;
  const name = String(p.name || p.model || "").toLowerCase(), nw = words(name), qn = tokens.join(" ");
  let s = 0;
  const ids = [p.barcode, p.code, p.sku].map((x) => String(x ?? "").toLowerCase()).filter(Boolean);
  if (ids.includes(q)) s += 2000;
  const joined = nw.join(" ");
  if (joined === qn) s += 1200;                                   // naam bilkul wahi
  else if (` ${joined} `.includes(` ${qn} `)) s += 600 + (joined.startsWith(qn) ? 80 : 0); // poora jumla ek saath
  else if (joined.includes(qn)) s += 300;
  for (const t of tokens) {                                       // har lafz poora lafz ho (20 != 2024)
    if (nw.includes(t)) s += 40; else if (nw.some((w) => w.startsWith(t))) s += 20; else if (name.includes(t)) s += 8;
  }
  const idx = tokens.map((t) => nw.findIndex((w) => w.startsWith(t)));      // lafz usi tarteeb mein
  if (idx.every((i) => i >= 0) && idx.every((v, i) => i === 0 || v > idx[i - 1])) s += 60;
  s -= Math.max(0, nw.length - tokens.length) * 4;                // faltu lafz = kam match
  return s;
}

/** products ko query se filter + best-match-pehle sort. Query khali ho to list jaisi hai waisi. */
export function searchProducts<T extends P>(products: T[], query: string, limit = 0): T[] {
  const q = String(query || "").trim().toLowerCase(), tokens = q.split(/\s+/).filter(Boolean);
  if (!tokens.length) return limit ? products.slice(0, limit) : products;
  const out: { p: T; s: number }[] = [];
  for (const p of products) { const s = scoreProduct(p, tokens, q); if (s >= 0) out.push({ p, s }); }
  out.sort((a, b) => b.s - a.s || String(a.p.name || "").length - String(b.p.name || "").length || String(a.p.name || "").localeCompare(String(b.p.name || "")));
  const r = out.map((x) => x.p);
  return limit ? r.slice(0, limit) : r;
}
