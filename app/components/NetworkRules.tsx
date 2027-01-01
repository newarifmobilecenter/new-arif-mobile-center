"use client";
// Settings -> Network Variants: naam mein likha keyword (4g, 5g, 4g+5g ...) -> Network. Naya variant simply add karein.
import { useEffect, useState } from "react";
import { DEFAULT_NET_RULES, NETWORK_RULES_TYPE, NetRule } from "@/lib/networkRules";

export default function NetworkRules() {
  const [rules, setRules] = useState<NetRule[]>(DEFAULT_NET_RULES);
  const [id, setId] = useState("");
  const [kw, setKw] = useState(""), [nw, setNw] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    fetch("/api/data?collection=productOptions&limit=5000", { cache: "no-store" }).then((r) => r.json()).then((x) => {
      const d = (Array.isArray(x) ? x : x?.data || []).find((o: any) => o.type === NETWORK_RULES_TYPE);
      if (d) { setId(String(d._id)); if (Array.isArray(d.rules) && d.rules.length) setRules(d.rules); }
    }).catch(() => {});
  }, []);
  async function save(next: NetRule[]) {
    setRules(next); setMsg("Save ho raha hai…");
    const body = { collection: "productOptions", type: NETWORK_RULES_TYPE, name: "Network rules", rules: next };
    const r = await fetch("/api/data", { method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(id ? { ...body, id } : body) });
    if (!r.ok) { setMsg("❌ Save nahi hua."); return; }
    if (!id) { const d = await r.json().catch(() => null); if (d?._id || d?.insertedId) setId(String(d._id || d.insertedId)); }
    setMsg("✔ Save ho gaya.");
  }
  function add() {
    const k = kw.trim().toLowerCase(), n = nw.trim();
    if (!k || !n) { setMsg("Keyword aur Network dono likhein."); return; }
    if (rules.some((r) => r.keyword.toLowerCase() === k)) { setMsg("Ye keyword pehle se hai."); return; }
    void save([...rules, { keyword: k, network: n }]); setKw(""); setNw("");
  }
  return <div className="panel"><h2>📶 Network Variants</h2>
    <p style={{ color: "#94a3b8", fontSize: 13 }}>Product ka naam likhte waqt agar naam mein ye keyword aaye (jaise "redmi 13 <b>4g</b> oca glass") to Network khud chun liya jata hai aur naam se wo lafz hat jata hai ("Redmi 13 oca glass"). Jin ke saath 4G wagera naam mein nahi hota unka Network aap product form mein N button se bhi set kar sakte hain.</p>
    <table style={{ width: "100%", maxWidth: 520, borderCollapse: "collapse", marginBottom: 10 }}><thead><tr><th align="left">Keyword (naam mein)</th><th align="left">Network</th><th /></tr></thead>
      <tbody>{rules.map((r, i) => <tr key={r.keyword + i} style={{ borderTop: "1px solid rgba(128,128,128,.25)" }}><td>{r.keyword}</td><td><b>{r.network}</b></td><td><button type="button" className="btn" onClick={() => { if (window.confirm(`"${r.keyword}" rule hata dein?`)) void save(rules.filter((_, j) => j !== i)); }}>🗑</button></td></tr>)}</tbody></table>
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <input className="input" style={{ flex: "1 1 160px" }} placeholder="Keyword (jaise: 4g lte)" value={kw} onChange={(e) => setKw(e.target.value)} />
      <input className="input" style={{ flex: "1 1 160px" }} placeholder="Network (jaise: 4G LTE)" value={nw} onChange={(e) => setNw(e.target.value)} />
      <button type="button" className="btn green" onClick={add}>＋ Add</button>
      <button type="button" className="btn" onClick={() => { if (window.confirm("Rules default par wapas?")) void save(DEFAULT_NET_RULES); }}>Default par wapas</button>
    </div>
    {msg && <p role="status" style={{ fontWeight: 700 }}>{msg}</p>}
  </div>;
}
