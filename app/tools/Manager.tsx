"use client";
import { useCallback, useEffect, useState } from "react";
import { KINDS } from "@/lib/finder";

const post = async (url: string, body: any) => { const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || "Nahi hua."); return d; };
const B = "/api/finder/manager";
const chip = (on: boolean): React.CSSProperties => ({ border: "1px solid " + (on ? "#22d3ee" : "rgba(148,163,184,.45)"), background: on ? "rgba(34,211,238,.18)" : "transparent", color: "inherit", borderRadius: 999, padding: "5px 11px", fontWeight: 700, fontSize: 13, cursor: "pointer" });
const box: React.CSSProperties = { border: "1px solid rgba(148,163,184,.35)", borderRadius: 14, padding: 12, display: "grid", gap: 8 };

type G = { id: string; kind: string; brand: string; models: string[]; note?: string; source: string; family: string; products: { id: string; name: string; stock: number }[]; productCount: number; linked: { id: string; name: string }[] };

function Form({ init, onSave, onCancel }: { init?: Partial<G>; onSave: (v: any) => void; onCancel: () => void }) {
  const [kind, setKind] = useState(init?.kind || "panel"), [brand, setBrand] = useState(init?.brand || ""), [models, setModels] = useState((init?.models || []).join("\n")), [note, setNote] = useState(init?.note || "");
  return <div style={box}>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <select className="input" style={{ maxWidth: 230 }} value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select>
      <input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Brand (jaise Vivo / iQOO)" value={brand} onChange={(e) => setBrand(e.target.value)} />
    </div>
    <textarea className="input" rows={6} placeholder={"Compatible models — har line mein ek, ya / se alag:\nVivo Y20\nVivo Y22 / Vivo Y17"} value={models} onChange={(e) => setModels(e.target.value)} />
    <input className="input" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
    <div style={{ display: "flex", gap: 8 }}><button type="button" className="btn green" onClick={() => onSave({ kind, brand, models, note })}>💾 Save</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
  </div>;
}

function Groups({ flash }: { flash: (m: string) => void }) {
  const [list, setList] = useState<G[]>([]), [total, setTotal] = useState(0), [q, setQ] = useState(""), [kind, setKind] = useState("all"), [edit, setEdit] = useState<string>(""), [sel, setSel] = useState<string[]>([]), [adding, setAdding] = useState(false), [loading, setLoading] = useState(true);
  const [linkFor, setLinkFor] = useState(""), [lq, setLq] = useState(""), [lres, setLres] = useState<any[]>([]);
  const load = useCallback(async () => { setLoading(true); try { const r = await fetch(`${B}?q=${encodeURIComponent(q)}&kind=${kind}`, { cache: "no-store" }); const d = await r.json(); if (r.ok) { setList(d.groups); setTotal(d.total); } } finally { setLoading(false); } }, [q, kind]);
  useEffect(() => { const id = setTimeout(() => void load(), 250); return () => clearTimeout(id); }, [load]);
  useEffect(() => { if (lq.trim().length < 2) { setLres([]); return; } const id = setTimeout(() => fetch(`/api/finder?q=${encodeURIComponent(lq)}&kind=all`).then((r) => r.json()).then((d) => setLres([...(d.results?.direct || []), ...(d.results?.compat || [])].slice(0, 8))).catch(() => {}), 250); return () => clearTimeout(id); }, [lq]);
  const act = async (body: any, ok = "✅ Ho gaya.") => { try { await post(B, body); flash(ok); await load(); } catch (e: any) { flash("⚠️ " + e.message); } };
  return <div style={{ display: "grid", gap: 10 }}>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <input className="input" style={{ flex: 1, minWidth: 160 }} placeholder="Model / brand dhoondein…" value={q} onChange={(e) => setQ(e.target.value)} />
      <select className="input" style={{ maxWidth: 220 }} value={kind} onChange={(e) => setKind(e.target.value)}><option value="all">Sab qisam</option>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select>
      <button type="button" className="btn green" onClick={() => setAdding(!adding)}>➕ Naya group</button>
      <button type="button" className="btn" disabled={sel.length < 2} onClick={() => { if (confirm(`${sel.length} groups ko ek bana dein? (pehla group rahega, baqi mit jayenge)`)) { void act({ action: "merge", ids: sel }, "✅ Merge ho gaye."); setSel([]); } }}>🧩 Merge ({sel.length})</button>
    </div>
    {adding && <Form onCancel={() => setAdding(false)} onSave={async (v) => { await act({ action: "create", ...v }, "✅ Naya group ban gaya."); setAdding(false); }} />}
    <small style={{ opacity: .7 }}>{total} groups{total > 150 ? " (pehle 150 dikhaye, search karein)" : ""}</small>
    {loading && !list.length && <p>Loading…</p>}
    {list.map((g) => edit === g.id ? <Form key={g.id} init={g} onCancel={() => setEdit("")} onSave={async (v) => { await act({ action: "update", id: g.id, ...v }, "✅ Save ho gaya."); setEdit(""); }} /> :
      <div key={g.id} style={{ ...box, borderLeft: `5px solid ${g.productCount ? "#3b82f6" : "#f59e0b"}` }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <input type="checkbox" checked={sel.includes(g.id)} onChange={(e) => setSel(e.target.checked ? [...sel, g.id] : sel.filter((x) => x !== g.id))} />
          <b style={{ flex: "1 1 100%" }}>{KINDS.find((k) => k.id === g.kind)?.icon} {g.brand || "Group"} <small style={{ opacity: .6 }}>· {g.source === "custom" ? "meri list" : "built-in"} · {g.productCount ? `${g.productCount} product` : "product nahi"}</small></b>
          <button type="button" className="btn" onClick={() => setEdit(g.id)}>✏️ Edit</button>
          <button type="button" className="btn" onClick={() => { setLinkFor(linkFor === g.id ? "" : g.id); setLq(""); }}>🔗 Product jorein</button>
          <button type="button" className="btn" onClick={() => { if (confirm("Ye group hata dein?")) void act({ action: "delete", id: g.id }, "🗑 Hata diya."); }}>🗑</button>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{g.models.map((m, i) => <span key={i} style={{ padding: "2px 8px", borderRadius: 8, fontSize: 13, background: "rgba(148,163,184,.18)" }}>{m}</span>)}</div>
        {g.note && <small style={{ opacity: .7 }}>{g.note}</small>}
        {g.products.length > 0 && <small style={{ opacity: .85 }}>🛒 Aap ke products: {g.products.map((p) => `${p.name} (${p.stock})`).join(" · ")}{g.productCount > g.products.length ? " …" : ""}</small>}
        {g.linked.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{g.linked.map((p) => <button key={p.id} type="button" style={chip(true)} title="Link hatayein" onClick={() => void act({ action: "unlink", id: g.id, productId: p.id }, "Link hata diya.")}>🔗 {p.name} ✕</button>)}</div>}
        {linkFor === g.id && <div style={{ display: "grid", gap: 6 }}>
          <input className="input" autoFocus placeholder="Product ka naam likhein…" value={lq} onChange={(e) => setLq(e.target.value)} />
          {lres.map((p) => <button key={p.id} type="button" className="btn" style={{ textAlign: "left" }} onClick={() => void act({ action: "link", id: g.id, productId: p.id }, "🔗 Jud gaya.")}>➕ {p.name} <small>(stock {p.stock})</small></button>)}
        </div>}
      </div>)}
  </div>;
}

function Tools({ flash }: { flash: (m: string) => void }) {
  const [text, setText] = useState(""), [kind, setKind] = useState("panel"), [brand, setBrand] = useState(""), [prev, setPrev] = useState<any>(null), [sug, setSug] = useState<any[]>([]), [skind, setSkind] = useState("panel");
  const run = async (body: any, ok?: (d: any) => string) => { try { const d = await post(B, body); if (ok) flash(ok(d)); return d; } catch (e: any) { flash("⚠️ " + e.message); } };
  return <div style={{ display: "grid", gap: 14 }}>
    <div style={box}><b>📥 Bulk import (paste karein)</b><small style={{ opacity: .7 }}>Har line = ek compatible group. Models ko / , ya | se alag karein. Jaise: <code>Vivo Y20 / Vivo Y20g / Vivo Y12g</code></small>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><select className="input" style={{ maxWidth: 230 }} value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select><input className="input" style={{ flex: 1, minWidth: 150 }} placeholder="Brand (optional)" value={brand} onChange={(e) => setBrand(e.target.value)} /></div>
      <textarea className="input" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Vivo Y20 / Vivo Y20g / Vivo Y12g\nVivo Y22 / Vivo Y17s"} />
      <div><button type="button" className="btn green" disabled={!text.trim()} onClick={async () => { const d = await run({ action: "import", text, kind, brand }, (x) => `✅ ${x.added} groups jud gaye.`); if (d) setText(""); }}>📥 Import</button></div></div>
    <div style={box}><b>🤖 Products ke naam se groups banayein</b><small style={{ opacity: .7 }}>Jin products ke naam mein "A / B / C" likha hai aur wo models kisi group mein nahi, unse naye groups ban jayenge.</small>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" className="btn" onClick={async () => { const d = await run({ action: "auto", dryRun: true }); if (d) setPrev(d); }}>👀 Pehle dekhein</button>
        {prev && <button type="button" className="btn green" disabled={!prev.would} onClick={async () => { await run({ action: "auto" }, (x) => `✅ ${x.added} groups ban gaye.`); setPrev(null); }}>✅ {prev.would} groups banayein</button>}</div>
      {prev && <small>{prev.would} naye groups banenge{prev.sample?.length ? ": " + prev.sample.map((m: string[]) => m.join(" / ")).join("  ·  ") : ""}</small>}</div>
    <div style={box}><b>🔄 Built-in list</b><small style={{ opacity: .7 }}>Agar koi built-in group ghalti se hat gaya ho to dobara jorne ke liye (jo maujood hain unka duplicate nahi banta).</small><div><button type="button" className="btn" onClick={() => void run({ action: "seed" }, (x) => `✅ ${x.added} built-in groups wapas aaye.`)}>🔄 Dobara jorein</button></div></div>
    <div style={box}><b>🔍 Jin products ka koi group nahi</b>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><select className="input" style={{ maxWidth: 230 }} value={skind} onChange={(e) => setSkind(e.target.value)}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.icon} {k.label}</option>)}</select><button type="button" className="btn" onClick={async () => { const d = await run({ action: "suggest", kind: skind }); if (d) setSug(d.rows); }}>Dekhein</button></div>
      {sug.map((p) => <div key={p.id} style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ flex: 1 }}>{p.name} <small style={{ opacity: .6 }}>(stock {p.stock})</small></span>
        <button type="button" className="btn" onClick={async () => { const d = await run({ action: "create", kind: skind, brand: "Meri dukaan", models: p.name.split(/\s*\/\s*/) }, () => "✅ Group ban gaya."); if (d?.id) { await run({ action: "link", id: d.id, productId: p.id }); setSug(sug.filter((x) => x.id !== p.id)); } }}>➕ Group</button></div>)}
    </div>
  </div>;
}

function Wishlist({ flash }: { flash: (m: string) => void }) {
  const [rows, setRows] = useState<any[]>([]), [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const r = await fetch("/api/finder/demand", { cache: "no-store" }); const d = await r.json(); setRows(d.items || []); } finally { setLoading(false); } }, []);
  useEffect(() => { void load(); }, [load]);
  const act = async (action: string, id: string) => { try { await post("/api/finder/demand", { action, id }); await load(); } catch (e: any) { flash("⚠️ " + e.message); } };
  return <div style={{ display: "grid", gap: 8 }}>
    <p style={{ opacity: .75 }}>Jo models customers ne maange aur aap ke paas nahi mile. Sab se zyada maange gaye upar — purchase inhi par karein.</p>
    {loading ? <p>Loading…</p> : !rows.length ? <p>Abhi koi maang nahi likhi gayi.</p> : rows.map((r) => <div key={r.id} style={{ ...box, opacity: r.status === "DONE" ? .55 : 1, gridTemplateColumns: "1fr auto", alignItems: "center" }}>
      <div><b>{r.q}</b> <span style={{ background: "#ef4444", color: "#fff", borderRadius: 999, padding: "1px 8px", fontSize: 12, fontWeight: 800 }}>{r.count}x</span><br /><small style={{ opacity: .65 }}>{(r.users || []).join(", ")} · {new Date(r.last).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} {r.status === "DONE" ? "· ✔ purchase ho gaya" : ""}</small></div>
      <div style={{ display: "flex", gap: 6 }}><button type="button" className="btn" onClick={() => void act(r.status === "DONE" ? "open" : "done", r.id)}>{r.status === "DONE" ? "↩" : "✔ Mil gaya"}</button><button type="button" className="btn" onClick={() => void act("delete", r.id)}>🗑</button></div>
    </div>)}
  </div>;
}

export default function Manager() {
  const [sub, setSub] = useState<"groups" | "tools" | "wish">("groups"), [msg, setMsg] = useState("");
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };
  const T = (id: typeof sub, l: string) => <button type="button" style={chip(sub === id)} onClick={() => setSub(id)}>{l}</button>;
  return <div style={{ display: "grid", gap: 12 }}>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{T("groups", "📚 Groups")}{T("tools", "🧰 Import / Auto")}{T("wish", "📝 Maang ki list")}</div>
    {msg && <p style={{ fontWeight: 700 }}>{msg}</p>}
    {sub === "groups" && <Groups flash={flash} />}{sub === "tools" && <Tools flash={flash} />}{sub === "wish" && <Wishlist flash={flash} />}
  </div>;
}
