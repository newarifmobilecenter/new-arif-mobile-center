"use client";
// Merge Products: do products ko aik karna (Settings).
import { useEffect, useMemo, useState } from "react";
import { joinNames } from "@/lib/mergeName";

type P = { _id: string; name: string; code?: string; barcode?: string; stock?: number; category?: string };

function Pick({ label, list, value, onChange, exclude }: { label: string; list: P[]; value: string; onChange: (id: string) => void; exclude: string }) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => {
    const t = q.toLowerCase().split(/\s+/).filter(Boolean);
    return list.filter((p) => p._id !== exclude && t.every((w) => `${p.name} ${p.code || ""} ${p.barcode || ""}`.toLowerCase().includes(w))).slice(0, 60);
  }, [list, q, exclude]);
  const cur = list.find((p) => p._id === value);
  return <div style={{ flex: "1 1 320px", minWidth: 280 }}>
    <b>{label}</b>
    {cur ? <div style={{ margin: "6px 0", padding: 8, border: "1px solid #22d3ee", borderRadius: 8 }}>{cur.name} <span style={{ opacity: .7 }}>· Stock {cur.stock ?? 0}{cur.code ? ` · ${cur.code}` : ""}</span> <button type="button" onClick={() => onChange("")}>✕</button></div>
      : <><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Naam / code likhein" style={{ width: "100%", margin: "6px 0" }} />
        <div style={{ maxHeight: 190, overflow: "auto", border: "1px solid rgba(128,128,128,.4)", borderRadius: 8 }}>
          {shown.map((p) => <button key={p._id} type="button" onClick={() => onChange(p._id)} style={{ display: "flex", justifyContent: "space-between", gap: 8, width: "100%", textAlign: "left", padding: "5px 8px", background: "transparent", color: "inherit", border: 0, borderBottom: "1px solid rgba(128,128,128,.2)", cursor: "pointer" }}><span>{p.name}</span><span style={{ opacity: .7 }}>Stock {p.stock ?? 0}</span></button>)}
          {!shown.length && <div style={{ padding: 8, opacity: .7 }}>Koi product nahi mila.</div>}
        </div></>}
  </div>;
}

export default function ProductMerge() {
  const [list, setList] = useState<P[]>([]);
  const [keep, setKeep] = useState(""); const [dup, setDup] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [joinOn, setJoinOn] = useState(true); const [finalName, setFinalName] = useState(""); const [edited, setEdited] = useState(false);
  const load = () => fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then((r) => r.json()).then((d) => setList(Array.isArray(d) ? d : [])).catch(() => {});
  useEffect(() => { void load(); }, []);
  const k = list.find((p) => p._id === keep), d = list.find((p) => p._id === dup);
  useEffect(() => { if (k && d && !edited) setFinalName(joinNames(k.name, d.name)); }, [keep, dup, list]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setEdited(false); }, [keep, dup]);
  async function run() {
    if (!k || !d) return;
    if (!window.confirm(`"${d.name}" ko "${k.name}" mein mila dein?\n\n• Stock ${d.stock ?? 0} + ${k.stock ?? 0} = ${(Number(d.stock) || 0) + (Number(k.stock) || 0)}\n• "${d.name}" ki purchase / sale / repair history "${k.name}" par aa jayegi\n• "${d.name}" hat jayega\n\nYeh wapas nahi ho sakta. Pakka?`)) return;
    setBusy(true);
    const r = await fetch("/api/products/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keepId: keep, dupId: dup, confirm: true, ...(joinOn && finalName.trim() ? { newName: finalName.trim() } : {}) }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    setMsg(r.ok ? `✔ "${j.dupName}" ko "${j.keepName}" mein mila diya (stock ${j.stockAdded} add hua).` : `❌ ${j.error || "Merge nahi hua."}`);
    if (r.ok) { setKeep(""); setDup(""); void load(); }
  }
  return <div className="panel"><h2>⚡ Merge Products</h2>
    <p style={{ fontSize: 13 }}>Do products (jaise ITEL aur ITEL ka dusra naam) ko <b>aik</b> karein. Jo product <b>rakhna</b> hai wo upar chunein, jo <b>hatana</b> hai wo dusre mein. Hatane wale ka stock aur poori history rakhne wale par aa jati hai.</p>
    <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
      <Pick label="✅ Yeh rakhna hai" list={list} value={keep} onChange={setKeep} exclude={dup} />
      <Pick label="🗑 Yeh hatana hai (is mein mil jayega)" list={list} value={dup} onChange={setDup} exclude={keep} />
    </div>
    {k && d && <div style={{ margin: "10px 0" }}>
      <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={joinOn} onChange={(e) => setJoinOn(e.target.checked)} /> Dono naam jodein (model compatibility: dono ke naam nazar aayen)</label>
      {joinOn && <input value={finalName} onChange={(e) => { setFinalName(e.target.value); setEdited(true); }} placeholder="Final naam" style={{ width: "100%", maxWidth: 640, marginTop: 6, padding: 8 }} />}
      <small style={{ display: "block", opacity: .7 }}>Hatane wale product ka code/barcode bhi rakhne wale mein save rahega, search aur barcode scan dono se mil jayega.</small>
    </div>}
    {k && d && <p>Nateeja: <b>{joinOn && finalName.trim() ? finalName.trim() : k.name}</b> — stock <b>{(Number(k.stock) || 0) + (Number(d.stock) || 0)}</b></p>}
    <button type="button" className="btn" disabled={!k || !d || busy} onClick={() => void run()}>{busy ? "Ho raha hai…" : "⚡ Dono ko aik karein"}</button>
    {msg && <p role="status" style={{ fontWeight: 700 }}>{msg}</p>}
  </div>;
}
