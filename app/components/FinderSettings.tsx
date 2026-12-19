"use client";
import { useEffect, useState } from "react";
import { FAMILIES, KINDS, type FSettings } from "@/lib/finder";

/** Settings → Finder Tools. */
export default function FinderSettings() {
  const [s, setS] = useState<FSettings | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { fetch("/api/finder/settings").then((r) => r.json()).then((d) => { if (!d.error) setS(d); }).catch(() => {}); }, []);
  if (!s) return <div className="panel"><p>Loading…</p></div>;
  const up = (p: Partial<FSettings>) => setS({ ...s, ...p });
  async function save() {
    setBusy(true); setMsg("");
    try { const r = await fetch("/api/finder/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setS(d); setMsg("✅ Save ho gaya."); } catch (e: any) { setMsg("⚠️ " + (e.message || "Save nahi hua.")); } finally { setBusy(false); }
  }
  const row: React.CSSProperties = { display: "flex", gap: 8, alignItems: "center", margin: "8px 0" };
  return <div className="panel"><h2 style={{ display: "block", fontSize: 19 }}>🔧 Finder Tools Settings</h2>
    <p style={{ opacity: .75, fontSize: 14 }}>Compatible list (groups) ko badalne ke liye <a href="/tools" style={{ textDecoration: "underline" }}>Finder → 🛠 Compat Manager</a> kholein.</p>
    <label style={row}>Pehle konsi category khule: <select className="input" style={{ maxWidth: 240 }} value={s.defaultKind} onChange={(e) => up({ defaultKind: e.target.value })}><option value="all">Sab</option>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select></label>
    <label style={row}>Pehle konsa brand: <select className="input" style={{ maxWidth: 240 }} value={s.defaultBrand} onChange={(e) => up({ defaultBrand: e.target.value })}><option value="">Sab brand</option>{FAMILIES.map((f) => <option key={f}>{f}</option>)}</select></label>
    <label style={row}>Zyada se zyada nateeje: <input className="input" type="number" style={{ maxWidth: 110 }} min={10} max={200} value={s.limit} onChange={(e) => up({ limit: Number(e.target.value) })} /></label>
    <label style={row}><input type="checkbox" checked={s.inStockFirst} onChange={(e) => up({ inStockFirst: e.target.checked })} /> Jo stock mein hain wo pehle dikhayein</label>
    <label style={row}><input type="checkbox" checked={s.compat} onChange={(e) => up({ compat: e.target.checked })} /> Compatible (dusre naam wale) products bhi dikhayein</label>
    <label style={row}><input type="checkbox" checked={s.showPrice} onChange={(e) => up({ showPrice: e.target.checked })} /> Staff ko rate dikhayein (band karne par sirf admin dekhega)</label>
    <label style={row}><input type="checkbox" checked={s.showWholesale} onChange={(e) => up({ showWholesale: e.target.checked })} /> Wholesale rate bhi dikhayein</label>
    <button type="button" className="btn green" disabled={busy} onClick={() => void save()}>💾 Save</button>{msg && <p style={{ fontWeight: 700 }}>{msg}</p>}
  </div>;
}
