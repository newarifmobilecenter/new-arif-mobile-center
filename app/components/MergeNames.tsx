"use client";
// Settings → Merge: Category, Brand, Type, Bin, Group, UOM, Branch, Network, Battery ke do naam aik karna.
// Product ki tarah "dono naam jodein" option bhi hai. Stock / rates / history ko koi asar nahi.
import { useEffect, useMemo, useState } from "react";
import SearchSelect from "@/app/components/SearchSelect";

const TYPES: [string, string][] = [["category", "Category"], ["brand", "Brand"], ["brandType", "Brand Type"], ["itemType", "Item Type"], ["productGroup", "Group"], ["bin", "Bin"], ["uom", "UOM"], ["branch", "Branch"], ["network", "Network"], ["battery", "Battery"]];
const arr = (r: Response) => r.json().then((x) => (Array.isArray(x) ? x : x?.data || []));

export default function MergeNames() {
  const [type, setType] = useState("category");
  const [opts, setOpts] = useState<any[]>([]);
  const [prods, setProds] = useState<any[]>([]);
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [join, setJoin] = useState(false); const [final, setFinal] = useState(""); const [edited, setEdited] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/data?collection=productOptions&limit=5000", { cache: "no-store" }).then(arr).then(setOpts).catch(() => {});
    fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then(arr).then(setProds).catch(() => {});
  }, []);
  const names = useMemo(() => {
    const s = new Set<string>();
    for (const o of opts) if (o.type === type && o.name) s.add(String(o.name).trim());
    for (const p of prods) if (p[type]) s.add(String(p[type]).trim());
    return Array.from(s).filter(Boolean).sort((a, b) => a.localeCompare(b));
  }, [opts, prods, type]);
  const count = (n: string) => prods.filter((p) => String(p[type] || "").trim() === n).length;
  useEffect(() => { setFrom(""); setTo(""); setEdited(false); setMsg(null); }, [type]);
  useEffect(() => { if (from && to && !edited) setFinal(`${to} / ${from}`); }, [from, to]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = TYPES.find((t) => t[0] === type)![1];
  async function run() {
    if (!from || !to || from === to) { setMsg({ text: "Dono alag naam chunein.", ok: false }); return; }
    const fin = join && final.trim() ? final.trim() : to;
    if (!window.confirm(`${label}: "${from}" (${count(from)} products) aur "${to}" (${count(to)} products) dono "${fin}" ban jayenge. Sirf naam badlega, stock / rate / history nahi. Theek hai?`)) return;
    setBusy(true);
    try {
      const r = await fetch("/api/categories/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, from, to, ...(join && final.trim() ? { newName: final.trim() } : {}) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Merge nahi hui");
      setMsg({ text: `Ho gaya: ${d.products} products "${fin}" mein aa gaye. Page refresh ho raha hai…`, ok: true });
      setTimeout(() => window.location.reload(), 1800);
    } catch (e: any) { setMsg({ text: e?.message || "Merge nahi hui.", ok: false }); setBusy(false); }
  }
  return <div className="panel"><h2>🧩 Do Naam ko Aik Karein</h2>
    <p style={{ color: "#94a3b8", fontSize: 13 }}>Agar aik hi cheez do naam se ban gayi ho (jaise "Displays OLED" aur "Displays / OLED"), to pehle naam ki qism chunein, phir pehla (jo khatam karna hai) aur doosra (jo rakhna hai). Koi product delete nahi hota, stock waisa hi rehta hai.</p>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
      {TYPES.map(([k, l]) => <button key={k} type="button" className={`btn ${type === k ? "green" : ""}`} onClick={() => setType(k)}>{l}</button>)}
    </div>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <SearchSelect className="input" style={{ flex: "1 1 220px" }} value={from} onChange={setFrom} emptyLabel="— Khatam karna hai —" options={names} />
      <SearchSelect className="input" style={{ flex: "1 1 220px" }} value={to} onChange={setTo} emptyLabel="— Rakhna hai —" options={names} />
      <button className="btn green" type="button" disabled={busy} onClick={() => void run()}>Aik Karein</button>
    </div>
    <label style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 10 }}><input type="checkbox" checked={join} onChange={(e) => setJoin(e.target.checked)} /> Dono naam jodein (jaise "A / B")</label>
    {join && <input className="input" style={{ width: "100%", maxWidth: 560, marginTop: 6 }} value={final} onChange={(e) => { setFinal(e.target.value); setEdited(true); }} placeholder="Final naam" />}
    {from && to && <p style={{ color: "#94a3b8", fontSize: 13 }}>{from}: {count(from)} products · {to}: {count(to)} products</p>}
    {msg && <p role="status" style={{ color: msg.ok ? "#4ade80" : "#f87171", fontWeight: 700 }}>{msg.text}</p>}
  </div>;
}
