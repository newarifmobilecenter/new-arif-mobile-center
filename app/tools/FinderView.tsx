"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FAMILIES, KINDS, type FGroupHit, type FHit, type FSettings } from "@/lib/finder";

export const rs = (n: number) => (n > 0 ? "Rs. " + Math.round(n).toLocaleString("en-US") : "—");
const LS = (k: string, d: any) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const wa = (h: FHit, wholesale: boolean) => `https://wa.me/?text=${encodeURIComponent(`${h.parts.join(" / ")}\nRate: ${rs(wholesale && h.wholesale > 0 ? h.wholesale : h.price)}\n${h.stock > 0 ? "Stock available ✅" : "Abhi stock nahi ❌"}`)}`;
const chip = (on: boolean): React.CSSProperties => ({ border: "1px solid " + (on ? "#22d3ee" : "rgba(148,163,184,.45)"), background: on ? "rgba(34,211,238,.18)" : "transparent", color: "inherit", borderRadius: 999, padding: "6px 12px", fontWeight: 700, fontSize: 14, cursor: "pointer", whiteSpace: "nowrap" });
const box: React.CSSProperties = { border: "1px solid rgba(148,163,184,.35)", borderRadius: 14, padding: 12, display: "grid", gap: 8 };

export function ProductCard({ h, set, pick, wholesale }: { h: FHit; set: FSettings; pick?: (h: FHit) => void; wholesale?: boolean }) {
  const hit = new Set((h.matched || []).map((x) => x));
  return <div style={{ ...box, borderLeft: `5px solid ${h.stock > 0 ? "#22c55e" : "#ef4444"}` }}>
    <div style={{ display: "flex", gap: 10 }}>
      {h.img && <img src={h.img} alt="" width={52} height={52} style={{ objectFit: "cover", borderRadius: 10, flex: "none" }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{h.parts.map((p, i) => <span key={i} style={{ padding: "2px 8px", borderRadius: 8, fontWeight: hit.has(p) ? 800 : 500, background: hit.has(p) ? "rgba(34,211,238,.25)" : "rgba(148,163,184,.18)", fontSize: 14 }}>{p}</span>)}{h.tag && <span style={{ padding: "2px 8px", borderRadius: 8, fontWeight: 800, background: "rgba(14,165,233,.22)", fontSize: 14 }}>{h.tag}</span>}</div>
        <div style={{ marginTop: 6, display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", fontSize: 14 }}>
          <b style={{ color: h.stock > 0 ? "#22c55e" : "#ef4444" }}>{h.stock > 0 ? `Stock: ${h.stock}` : h.stock < 0 ? `Stock: ${h.stock}` : "Stock nahi"}</b>
          {set.showPrice !== false && <span>Retail <b>{rs(h.price)}</b></span>}
          {set.showWholesale !== false && h.wholesale > 0 && <span>Wholesale <b>{rs(h.wholesale)}</b></span>}
          {h.code && <small style={{ opacity: .6 }}>#{h.code}</small>}
        </div>
      </div>
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <a className="btn" href={wa(h, !!wholesale)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
      {pick && <button type="button" className="btn green" onClick={() => pick(h)}>➕ Bill mein</button>}
    </div>
  </div>;
}

export function GroupCard({ g, q, onDemand }: { g: FGroupHit; q: string; onDemand: (q: string) => void }) {
  const hit = new Set(g.hit);
  return <div style={{ ...box, borderLeft: `5px solid ${g.productCount ? "#3b82f6" : "#f59e0b"}` }}>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{g.brand || "Group"}{g.source === "custom" ? " · meri list" : ""}</b><small style={{ opacity: .75 }}>{g.productCount ? `✅ aap ke paas ${g.productCount} product` : "❌ aap ke paas nahi"}</small></div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{g.models.map((m, i) => <span key={i} style={{ padding: "2px 8px", borderRadius: 8, fontSize: 13, fontWeight: hit.has(m) ? 800 : 500, background: hit.has(m) ? "rgba(34,211,238,.25)" : "rgba(148,163,184,.18)" }}>{m}</span>)}</div>
    {g.note && <small style={{ opacity: .7 }}>{g.note}</small>}
    {!g.productCount && <div><button type="button" className="btn" onClick={() => onDemand(q)}>📝 Maang likhein (wishlist)</button></div>}
  </div>;
}

type Res = { direct: FHit[]; compat: FHit[]; groups: FGroupHit[]; totals: { direct: number; compat: number; groups: number } };
export default function FinderView({ pick, compact }: { pick?: (h: FHit) => void; compact?: boolean }) {
  const [set, setSet] = useState<FSettings | null>(null), [kind, setKind] = useState("panel"), [family, setFamily] = useState(""), [q, setQ] = useState("");
  const [res, setRes] = useState<Res | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [msg, setMsg] = useState(""), [wh, setWh] = useState(false);
  const [recent, setRecent] = useState<string[]>([]), [stars, setStars] = useState<string[]>([]);
  const seq = useRef(0);
  useEffect(() => { setRecent(LS("na-finder-recent", [])); setStars(LS("na-finder-stars", [])); fetch("/api/finder/settings").then((r) => r.json()).then((s) => { if (!s.error) { setSet(s); setKind(s.defaultKind || "panel"); setFamily(s.defaultBrand || ""); } else setSet({ defaultKind: "panel", defaultBrand: "", inStockFirst: true, limit: 60, showPrice: true, showWholesale: true, compat: true }); }).catch(() => {}); }, []);
  const run = useCallback(async (text: string, k: string, f: string) => {
    const my = ++seq.current; if (text.trim().length < 2) { setRes(null); setBusy(false); return; }
    setBusy(true); setErr("");
    try { const r = await fetch(`/api/finder?q=${encodeURIComponent(text)}&kind=${k}&family=${encodeURIComponent(f)}`, { cache: "no-store" }); const d = await r.json(); if (my !== seq.current) return; if (!r.ok) throw new Error(d.error); setRes(d.results); } catch (e: any) { if (my === seq.current) setErr(e.message || "Search nahi ho saki."); } finally { if (my === seq.current) setBusy(false); }
  }, []);
  useEffect(() => { if (!set) return; const id = setTimeout(() => void run(q, kind, family), 250); return () => clearTimeout(id); }, [q, kind, family, set, run]);
  const remember = (t: string) => { const v = t.trim(); if (v.length < 2) return; const n = [v, ...recent.filter((x) => x.toLowerCase() !== v.toLowerCase())].slice(0, 8); setRecent(n); try { localStorage.setItem("na-finder-recent", JSON.stringify(n)); } catch {} };
  const star = () => { const v = q.trim(); if (v.length < 2) return; const n = stars.some((x) => x.toLowerCase() === v.toLowerCase()) ? stars.filter((x) => x.toLowerCase() !== v.toLowerCase()) : [v, ...stars].slice(0, 12); setStars(n); try { localStorage.setItem("na-finder-stars", JSON.stringify(n)); } catch {} };
  async function demand(text: string) {
    try { const r = await fetch("/api/finder/demand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: text, kind }) }); const d = await r.json(); setMsg(r.ok ? `✅ "${text}" maang ki list mein likh liya.` : d.error || "Nahi hua."); } catch { setMsg("Nahi hua."); }
  }
  if (!set) return <p>Loading…</p>;
  const total = res ? res.totals.direct + res.totals.compat + res.totals.groups : 0;
  return <div style={{ display: "grid", gap: 12 }}>
    <div style={{ display: "flex", gap: 8 }}>
      <input className="input" style={{ flex: 1, fontSize: 18 }} autoFocus placeholder="Model likhein: Y20, Redmi 9, A10s, KD6 ..." value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => remember(q)} onKeyDown={(e) => { if (e.key === "Enter") remember(q); }} />
      <button type="button" className="btn" title="Is search ko ⭐ mein rakhein" onClick={star}>{stars.some((x) => x.toLowerCase() === q.trim().toLowerCase()) ? "⭐" : "☆"}</button>
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
      <button type="button" style={chip(kind === "all")} onClick={() => setKind("all")}>🔎 Sab</button>
      {KINDS.map((k) => <button key={k.id} type="button" style={chip(kind === k.id)} onClick={() => setKind(k.id)}>{k.icon} {k.label}</button>)}
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, alignItems: "center" }}>
      <button type="button" style={chip(!family)} onClick={() => setFamily("")}>Sab brand</button>
      {FAMILIES.map((f) => <button key={f} type="button" style={chip(family === f)} onClick={() => setFamily(family === f ? "" : f)}>{f}</button>)}
      {set.showWholesale !== false && <label style={{ marginLeft: "auto", fontSize: 13, whiteSpace: "nowrap", display: "flex", gap: 5, alignItems: "center" }}><input type="checkbox" checked={wh} onChange={(e) => setWh(e.target.checked)} /> WhatsApp mein wholesale rate</label>}
    </div>
    {!q && (stars.length > 0 || recent.length > 0) && <div style={{ display: "grid", gap: 6 }}>
      {stars.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><small style={{ opacity: .7 }}>⭐</small>{stars.map((s) => <button key={s} type="button" style={chip(false)} onClick={() => setQ(s)}>{s}</button>)}</div>}
      {recent.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><small style={{ opacity: .7 }}>🕘 Aakhri</small>{recent.map((s) => <button key={s} type="button" style={chip(false)} onClick={() => setQ(s)}>{s}</button>)}</div>}
    </div>}
    {err && <p style={{ color: "#f87171" }}>{err}</p>}
    {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}
    {!q && !compact && <p style={{ opacity: .7 }}>Model ka naam ya code likhein. Aap ke products mein jis naam mein wo model likha hai (jaise "Vivo Y20 Panel / Vivo Y22 Panel / Vivo Y17") wo stock aur rate ke saath aayega, aur jo dusre models mein compatible hai wo bhi.</p>}
    {busy && <p style={{ opacity: .7 }}>Dhoond raha hoon…</p>}
    {res && !busy && total === 0 && <div style={box}><b>Kuch nahi mila: "{q}"</b><small style={{ opacity: .75 }}>Spelling badal kar dekhein (jaise Y 20 / Y20 dono chalte hain), ya category / brand ka filter hata dein.</small><div><button type="button" className="btn" onClick={() => demand(q)}>📝 Customer ne maanga — wishlist mein likhein</button></div></div>}
    {res && res.direct.length > 0 && <section style={{ display: "grid", gap: 8 }}><h3 style={{ margin: "4px 0" }}>✅ Aap ke products ({res.totals.direct})</h3>{res.direct.map((h) => <ProductCard key={h.id} h={h} set={set} pick={pick} wholesale={wh} />)}</section>}
    {res && res.compat.length > 0 && <section style={{ display: "grid", gap: 8 }}><h3 style={{ margin: "4px 0" }}>🔁 Compatible (dusre naam se, jo lag sakta hai) ({res.totals.compat})</h3>{res.compat.map((h) => <ProductCard key={h.id} h={h} set={set} pick={pick} wholesale={wh} />)}</section>}
    {res && res.direct.length + res.compat.length === 0 && res.groups.length > 0 && <div style={{ ...box, borderColor: "#f59e0b" }}><b>⚠️ Is model ka product aap ke stock mein nahi hai.</b><div><button type="button" className="btn" onClick={() => demand(q)}>📝 Maang likhein (wishlist)</button></div></div>}
    {res && res.groups.length > 0 && !compact && <section style={{ display: "grid", gap: 8 }}><h3 style={{ margin: "4px 0" }}>📚 Compatible list (reference) ({res.totals.groups})</h3>{res.groups.map((g) => <GroupCard key={g.id} g={g} q={q} onDemand={demand} />)}</section>}
  </div>;
}
