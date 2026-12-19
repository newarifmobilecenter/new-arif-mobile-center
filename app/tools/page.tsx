"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import FinderView, { GroupCard } from "./FinderView";
import Manager from "./Manager";
import { FAMILIES, KINDS } from "@/lib/finder";

function Missing() {
  const [rows, setRows] = useState<any[]>([]), [kind, setKind] = useState("panel"), [fam, setFam] = useState(""), [loading, setLoading] = useState(true), [msg, setMsg] = useState(""), [f, setF] = useState("");
  useEffect(() => { setLoading(true); fetch(`/api/finder?mode=missing&kind=${kind}&family=${encodeURIComponent(fam)}`, { cache: "no-store" }).then((r) => r.json()).then((d) => setRows(d.missing || [])).catch(() => {}).finally(() => setLoading(false)); }, [kind, fam]);
  async function demand(q: string) { const r = await fetch("/api/finder/demand", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q, kind }) }); setMsg(r.ok ? `✅ "${q}" wishlist mein likh liya.` : "Nahi hua."); }
  const shown = rows.filter((g) => !f || (g.brand + " " + g.models.join(" ")).toLowerCase().includes(f.toLowerCase()));
  return <div style={{ display: "grid", gap: 10 }}>
    <p style={{ opacity: .75 }}>Ye wo compatible groups hain jin ka koi product abhi aap ke paas nahi. Purchase karte waqt yaad ke liye.</p>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <select className="input" style={{ maxWidth: 220 }} value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select>
      <select className="input" style={{ maxWidth: 220 }} value={fam} onChange={(e) => setFam(e.target.value)}><option value="">Sab brand</option>{FAMILIES.map((x) => <option key={x}>{x}</option>)}</select>
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Filter: model..." value={f} onChange={(e) => setF(e.target.value)} />
    </div>
    {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}
    {loading ? <p>Loading…</p> : <><b>{shown.length} groups aap ke paas nahi</b>{shown.slice(0, 120).map((g) => <GroupCard key={g.id} g={{ ...g, hit: [], productCount: 0, score: 0 }} q={g.models[0] || ""} onDemand={demand} />)}{shown.length > 120 && <small>Pehle 120 dikhaye — filter lagayein.</small>}</>}
  </div>;
}

export default function Tools() {
  const [tab, setTab] = useState<"find" | "missing" | "manager">("find"), [admin, setAdmin] = useState(false);
  useEffect(() => { fetch("/api/auth/session").then((r) => r.json()).then((d) => setAdmin(d?.role === "ADMIN")).catch(() => {}); }, []);
  const T = (id: typeof tab, label: string) => <button type="button" className={"btn" + (tab === id ? " green" : "")} onClick={() => setTab(id)}>{label}</button>;
  return <main className="shell">
    <div className="nav"><Link href="/">← Dashboard</Link>{admin && <Link href="/settings">⚙️ Finder Settings</Link>}</div>
    <section className="hero"><div><div className="eyebrow">FINDER TOOLS</div><h1>Finder — model se part dhoondein</h1><p className="muted">Model likhein → aap ke stock mein kaun sa product hai, rate, aur kaun sa compatible.</p></div><div className="icon">🔧</div></section>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "0 0 12px" }}>{T("find", "🔎 Finder")}{T("missing", "📋 Jo mere paas nahi")}{admin && T("manager", "🛠 Compat Manager")}</div>
    <div className="panel">{tab === "find" && <FinderView />}{tab === "missing" && <Missing />}{tab === "manager" && admin && <Manager />}</div>
  </main>;
}
