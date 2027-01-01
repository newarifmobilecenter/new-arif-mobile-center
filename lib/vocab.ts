/** Shop ke apne products se alfaaz ki list: galat likhe alfaaz (jo kabhi nahi dekhe) red dikhane aur likhte waqt suggestion dene ke liye. */
export type Vocab = Map<string, { w: string; n: number }>;
export const tokens = (s: string) => String(s || "").split(/[^A-Za-z0-9+.]+/).filter(Boolean);

export function buildVocab(products: any[], extra: string[] = []): Vocab {
  const v: Vocab = new Map();
  const add = (w: string) => { const k = w.toLowerCase(); if (k.length < 2) return; const e = v.get(k); if (e) e.n++; else v.set(k, { w, n: 1 }); };
  for (const p of products) for (const t of tokens(`${p.name || ""} ${p.brand || ""} ${p.category || ""}`)) add(t);
  for (const x of extra) for (const t of tokens(x)) add(t);
  return v;
}
/** Naam ya code (digit wale, jaise X6812 / 13C) ko galat nahi maante. */
export const isKnown = (w: string, v: Vocab) => v.has(w.toLowerCase()) || /\d/.test(w) || w.length < 2 || /^[+/\-]+$/.test(w);

export function completions(prefix: string, v: Vocab, max = 6): string[] {
  const p = prefix.toLowerCase(); if (p.length < 2) return [];
  return [...v.entries()].filter(([k]) => k.startsWith(p) && k !== p).sort((a, b) => b[1].n - a[1].n).slice(0, max).map(([, e]) => e.w);
}
function dist(a: string, b: string, cap = 2) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
/** "Shayad ye likhna tha": sab se qareeb maujood alfaaz. */
export function nearest(word: string, v: Vocab, max = 3): string[] {
  const w = word.toLowerCase(), cap = w.length <= 4 ? 1 : 2, out: { w: string; d: number; n: number }[] = [];
  for (const [k, e] of v) { if (k[0] !== w[0] && k.length > 3 && w.length > 3 && k[1] !== w[1]) continue; const d = dist(w, k, cap); if (d <= cap) out.push({ w: e.w, d, n: e.n }); }
  return out.sort((a, b) => a.d - b.d || b.n - a.n).slice(0, max).map((x) => x.w);
}
