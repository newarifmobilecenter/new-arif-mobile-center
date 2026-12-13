"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const money = (n: any) => Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const dstr = (v: any) => { const d = new Date(v); return isNaN(+d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" }); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shortName = (n: string) => { const p = String(n || "").split(/\s*\/\s*/).filter(Boolean); return p.length > 2 ? `${p[0]} / ${p[1]} ......` : String(n || ""); };
const WHO = ["Koi nahi / pata nahi", "Staff", "Customer", "Supplier (kharab maal)", "Transit / delivery"];

export default function DamagePage() {
  const [products, setProducts] = useState<any[]>([]); const [rows, setRows] = useState<any[]>([]);
  const [type, setType] = useState<"DAMAGE" | "MISSING">("DAMAGE");
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const [hl, setHl] = useState(0); const [prod, setProd] = useState<any>(null);
  const [qty, setQty] = useState("1"); const [cost, setCost] = useState(""); const [who, setWho] = useState(WHO[0]); const [whoName, setWhoName] = useState(""); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const now = new Date(); const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth(), 1))); const [to, setTo] = useState(iso(now)); const [ft, setFt] = useState("");

  const load = useCallback(() => Promise.all([
    fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then((r) => r.json()),
    fetch("/api/data?collection=damages&limit=5000", { cache: "no-store" }).then((r) => r.json()),
  ]).then(([p, d]) => { setProducts(Array.isArray(p) ? p : []); setRows(Array.isArray(d) ? d : []); }).catch(() => {}), []);
  useEffect(() => { void load(); }, [load]);

  const matches = useMemo(() => {
    const t = q.toLowerCase().split(/\s+/).filter(Boolean); if (!t.length) return [];
    return products.filter((p) => { const x = `${p.name || ""} ${p.code || ""} ${p.barcode || ""} ${p.model || ""}`.toLowerCase(); return t.every((w) => x.includes(w)); }).slice(0, 30);
  }, [products, q]);
  const pick = (p: any) => { setProd(p); setCost(String(Number(p.costPrice || 0))); setQ(""); setOpen(false); setHl(0); };

  const loss = Number(qty || 0) * Number(cost || 0);
  async function save() {
    if (busy) return; setMsg(null);
    if (!prod) return setMsg({ t: "Pehle item chunein.", ok: false });
    if (!Number.isInteger(Number(qty)) || Number(qty) <= 0) return setMsg({ t: "Qty poora number likhein.", ok: false });
    setBusy(true);
    try {
      const responsible = who === WHO[0] ? "" : `${who}${whoName.trim() ? `: ${whoName.trim()}` : ""}`;
      const r = await fetch("/api/stock/damage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, productId: String(prod._id), qty: Number(qty), unitCost: cost === "" ? undefined : Number(cost), responsible, note }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Save nahi hua.");
      setMsg({ t: `${d.damageNo} save: ${qty} piece stock se kam, nuksan Rs. ${money(d.loss)}`, ok: true });
      setProd(null); setQty("1"); setCost(""); setNote(""); setWhoName(""); await load();
    } catch (e: any) { setMsg({ t: e?.message || "Save nahi hua.", ok: false }); } finally { setBusy(false); }
  }
  async function restore(row: any) {
    const word = row.type === "MISSING" ? "Item mil gaya? Stock wapas barh jayega aur nuksan khatam ho jayega." : "Ye entry galat thi? Stock wapas barh jayega aur nuksan khatam ho jayega.";
    if (!confirm(`${row.damageNo}: ${word}`)) return;
    const r = await fetch("/api/stock/damage", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: String(row._id), action: "restore" }) }); const d = await r.json();
    setMsg(r.ok ? { t: `${row.damageNo} wapas ho gaya, stock barh gaya.`, ok: true } : { t: d.error || "Nahi hua.", ok: false }); await load();
  }

  const list = rows.filter((r) => { const day = iso(new Date(r.createdAt)); return day >= from && day <= to && (!ft || r.type === ft); }).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const act = list.filter((r) => r.status === "ACTIVE");
  const sum = (t: string) => act.filter((r) => r.type === t).reduce((a, r) => a + Number(r.loss || 0), 0);
  const inp: React.CSSProperties = { width: "100%", boxSizing: "border-box", minHeight: 40, padding: "6px 10px", border: "1px solid #236c9f", borderRadius: 6, background: "#04101f", color: "#e8f4ff", fontSize: 15 };
  const card: React.CSSProperties = { border: "1px solid #1b78bd", borderRadius: 8, background: "#06182d", padding: 12 };
  const lab: React.CSSProperties = { display: "grid", gap: 3, fontSize: 12, color: "#b9dfff" };
  const tb = (on: boolean, c: string): React.CSSProperties => ({ flex: 1, minHeight: 44, border: `1px solid ${c}`, background: on ? c : "#04101f", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer", borderRadius: 8 });

  return <main style={{ maxWidth: 1000, margin: "0 auto", padding: "12px 12px 40px", color: "#e8f4ff", display: "grid", gap: 12 }}>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}><Link href="/" style={{ color: "#67d4ff" }}>← Dashboard</Link><h1 style={{ margin: 0, fontSize: 22 }}>⚠ Damage / Missing Items</h1><Link href="/stock" style={{ color: "#67d4ff", marginLeft: "auto" }}>Stock Dashboard</Link></div>

    <section style={{ ...card, display: "grid", gap: 10 }}>
      <div style={{ display: "flex", gap: 8 }}><button type="button" style={tb(type === "DAMAGE", "#dc2626")} onClick={() => setType("DAMAGE")}>💥 Damage (toota / kharab)</button><button type="button" style={tb(type === "MISSING", "#d97706")} onClick={() => setType("MISSING")}>❓ Missing (gum / kam)</button></div>
      <label style={{ ...lab, position: "relative" }}>Item
        <input style={inp} autoComplete="off" value={prod && !open ? shortName(prod.name) : q} placeholder="Item ka naam / code / barcode likhein" onFocus={() => { setOpen(true); setQ(""); }} onBlur={() => setTimeout(() => setOpen(false), 160)}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setHl(0); }}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => Math.min(matches.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => Math.max(0, h - 1)); } else if (e.key === "Enter") { e.preventDefault(); if (matches[hl]) pick(matches[hl]); } }} />
        {open && matches.length > 0 && <div style={{ position: "absolute", left: 0, right: 0, top: "100%", zIndex: 40, maxHeight: 280, overflowY: "auto", background: "#0b1220", border: "1px solid #22d3ee", borderRadius: 6 }}>
          {matches.map((p, i) => <button type="button" key={String(p._id)} onMouseDown={(e) => { e.preventDefault(); pick(p); }} style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 11px", border: 0, borderBottom: "1px solid #1e293b", background: i === hl ? "#1d4ed8" : "transparent", color: "#e5e7eb", cursor: "pointer" }}>{shortName(p.name)}<small style={{ display: "block", color: "#94a3b8" }}>{p.code || ""} · Stock {Number(p.stock || 0)} · Cost Rs. {money(p.costPrice)}</small></button>)}</div>}
      </label>
      {prod && <div style={{ fontSize: 13, color: "#9fd6ff" }}>{prod.name} · Maujooda stock <b>{Number(prod.stock || 0)}</b></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        <label style={lab}>Kitne piece<input style={inp} inputMode="numeric" value={qty} onFocus={(e) => e.target.select()} onChange={(e) => setQty(e.target.value.replace(/\D/g, ""))} /></label>
        <label style={lab}>Cost (ek piece ki, nuksan isi se)<input style={inp} inputMode="decimal" value={cost} onFocus={(e) => e.target.select()} onChange={(e) => setCost(e.target.value.replace(/[^\d.]/g, ""))} /></label>
        <label style={lab}>Zimmedar kaun<select style={inp} value={who} onChange={(e) => setWho(e.target.value)}>{WHO.map((w) => <option key={w}>{w}</option>)}</select></label>
        {who !== WHO[0] && <label style={lab}>Naam<input style={inp} value={whoName} onChange={(e) => setWhoName(e.target.value)} /></label>}
      </div>
      <label style={lab}>Wajah / note<input style={inp} value={note} placeholder="jaise: delivery mein toota, counter se gum, test mein kharab" onChange={(e) => setNote(e.target.value)} /></label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
        <div>Nuksan: <b style={{ fontSize: 22, color: "#f87171" }}>Rs. {money(loss)}</b></div>
        <button type="button" disabled={busy || !prod} onClick={() => void save()} style={{ padding: "11px 24px", border: 0, borderRadius: 8, background: "#dc2626", color: "#fff", fontWeight: 800, fontSize: 15, cursor: "pointer", opacity: busy || !prod ? .5 : 1 }}>{busy ? "Saving…" : `Stock se kam karein (${type === "DAMAGE" ? "Damage" : "Missing"})`}</button></div>
      {msg && <div style={{ fontWeight: 700, color: msg.ok ? "#4ade80" : "#f87171" }}>{msg.t}</div>}
    </section>

    <section style={{ ...card, display: "grid", gap: 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
        <label style={lab}>Se<input type="date" style={inp} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label style={lab}>Tak<input type="date" style={inp} value={to} onChange={(e) => setTo(e.target.value)} /></label>
        <label style={lab}>Qism<select style={inp} value={ft} onChange={(e) => setFt(e.target.value)}><option value="">Sab</option><option value="DAMAGE">Damage</option><option value="MISSING">Missing</option></select></label></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
        {[["Damage nuksan", sum("DAMAGE"), "#f87171"], ["Missing nuksan", sum("MISSING"), "#fbbf24"], ["Kul nuksan", sum("DAMAGE") + sum("MISSING"), "#fff"]].map(([l, v, c]) => <div key={String(l)} style={{ background: "#071d34", borderRadius: 8, padding: 10 }}><div style={{ fontSize: 12, color: "#9fd6ff" }}>{l}</div><b style={{ fontSize: 20, color: String(c) }}>Rs. {money(v)}</b></div>)}</div>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ background: "#0a3a63", color: "#fff", textAlign: "left" }}>{["No", "Date", "Qism", "Item", "Qty", "Cost", "Nuksan", "Zimmedar / wajah", ""].map((h) => <th key={h} style={{ padding: "7px 8px", whiteSpace: "nowrap" }}>{h}</th>)}</tr></thead>
        <tbody>{list.map((r) => <tr key={String(r._id)} style={{ borderBottom: "1px solid #12385e", opacity: r.status === "ACTIVE" ? 1 : .55 }}>
          <td style={{ padding: "6px 8px" }}>{r.damageNo}</td><td>{dstr(r.createdAt)}</td><td><b style={{ color: r.type === "DAMAGE" ? "#f87171" : "#fbbf24" }}>{r.type === "DAMAGE" ? "Damage" : "Missing"}</b></td>
          <td title={r.productName}>{shortName(r.productName)}</td><td>{r.qty}</td><td>{money(r.unitCost)}</td><td><b>Rs. {money(r.loss)}</b></td>
          <td>{[r.responsible, r.note].filter(Boolean).join(" · ") || "-"}{r.status !== "ACTIVE" && <b style={{ color: "#4ade80" }}> · wapas ho gaya</b>}</td>
          <td>{r.status === "ACTIVE" && <button type="button" onClick={() => void restore(r)} style={{ border: "1px solid #3b82f6", background: "transparent", color: "#9fd6ff", borderRadius: 6, padding: "4px 10px", cursor: "pointer", whiteSpace: "nowrap" }}>{r.type === "MISSING" ? "Mil gaya" : "Galat entry"}</button>}</td></tr>)}
          {!list.length && <tr><td colSpan={9} style={{ padding: 20, textAlign: "center", color: "#7fa8c9" }}>Is muddat mein koi entry nahi.</td></tr>}</tbody></table></div>
    </section>
  </main>;
}
