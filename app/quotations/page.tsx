"use client";
import { searchProducts } from "@/lib/searchRank";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import NumInput from "../components/NumInput";
import { SHOP } from "@/lib/shop";

type Cfg = { validDays: number; terms: string; footer: string; showPhone: boolean };
const DEF: Cfg = { validDays: 7, terms: "Rates sirf mukarrara muddat tak valid hain.\nStock mojood hone par hi sale hogi.\nRates market ke hisab se badal sakte hain.", footer: "Shukriya — hamara intikhab karne ka!", showPhone: true };
const arr = (r: Response) => r.json().then((d: any) => (Array.isArray(d) ? d : []));
const day = (d: any) => (d ? new Date(d).toLocaleDateString("en-GB") : "-");
const money = (n: number) => `Rs. ${Math.round(Number(n) || 0).toLocaleString()}`;

export default function Quotations() {
  const [tab, setTab] = useState<"new" | "list" | "setup">("new");
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [list, setList] = useState<any[]>([]);
  const [cfg, setCfg] = useState<Cfg>(DEF);
  const [settingsId, setSettingsId] = useState("");
  const [lines, setLines] = useState<any[]>([]);
  const [custId, setCustId] = useState(""); const [custName, setCustName] = useState(""); const [custPhone, setCustPhone] = useState("");
  const [discount, setDiscount] = useState(0); const [notes, setNotes] = useState(""); const [validDays, setValidDays] = useState(7);
  const [search, setSearch] = useState(""); const [cq, setCq] = useState(""); const [lq, setLq] = useState("");
  const [editId, setEditId] = useState(""); const [editNo, setEditNo] = useState("");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const [view, setView] = useState<any>(null);

  async function loadList() { setList(await fetch("/api/data?collection=quotations&limit=3000", { cache: "no-store" }).then(arr)); }
  useEffect(() => {
    fetch("/api/data?collection=products").then(arr).then(setProducts);
    fetch("/api/data?collection=customers").then(arr).then(setCustomers);
    void loadList();
    fetch("/api/data?collection=settings&limit=10").then(arr).then((x) => { if (x[0]) { setSettingsId(String(x[0]._id)); if (x[0].quoteCfg) { const c = { ...DEF, ...x[0].quoteCfg }; setCfg(c); setValidDays(c.validDays); } } });
    try { if (new URLSearchParams(window.location.search).get("tab") === "list") setTab("list"); } catch {}
  }, []);

  const shown = searchProducts(products, search);
  const custHits = useMemo(() => { const q = cq.trim().toLowerCase(); return q ? customers.filter((c) => `${c.name} ${c.phone || ""}`.toLowerCase().includes(q)).slice(0, 6) : []; }, [cq, customers]);
  const sub = lines.reduce((s, x) => s + Number(x.qty) * Number(x.price), 0);
  const total = Math.max(0, sub - Number(discount || 0));

  function addLine(x: any) {
    setLines((cur) => { const i = cur.findIndex((l) => l.productId === x._id); if (i >= 0) return cur.map((l, j) => (j === i ? { ...l, qty: Number(l.qty) + 1 } : l)); return [...cur, { productId: x._id, name: x.name, qty: 1, price: Number(x.price || 0) }]; });
  }
  function addMisc() { const name = window.prompt("Item ka naam:"); if (!name) return; const price = Number(window.prompt("Rate:", "0") || 0); setLines((c) => [...c, { productId: null, name, qty: 1, price, isMisc: true }]); }
  function clearForm() { setLines([]); setCustId(""); setCustName(""); setCustPhone(""); setCq(""); setDiscount(0); setNotes(""); setValidDays(cfg.validDays); setEditId(""); setEditNo(""); setSearch(""); }

  async function save() {
    if (!lines.length) return setMsg("Pehle items select karein.");
    setBusy(true); setMsg("");
    try {
      const validUntil = new Date(Date.now() + validDays * 86400000).toISOString();
      const payload = { customerId: custId, customerName: custName, customerPhone: custPhone, items: lines, discount: Number(discount || 0), notes, validUntil };
      let doc: any;
      if (editId) {
        const body = { collection: "quotations", id: editId, ...payload, subTotal: sub, total, items: lines.map((l) => ({ ...l, qty: Number(l.qty), price: Number(l.price) })) };
        const r = await fetch("/api/data", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        doc = await r.json(); if (!r.ok) throw new Error(doc.error || "Update nahi hui.");
      } else {
        const r = await fetch("/api/quotations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        doc = await r.json(); if (!r.ok) throw new Error(doc.error || "Save nahi hui.");
      }
      setMsg(`${doc.quoteNo || editNo} save ho gayi. Stock mein koi tabdeeli nahi.`);
      await loadList(); clearForm(); setView({ ...doc, quoteNo: doc.quoteNo || editNo });
    } catch (e: any) { setMsg(e?.message || "Save nahi hui."); }
    setBusy(false);
  }

  function edit(q: any) {
    setEditId(String(q._id)); setEditNo(q.quoteNo || ""); setLines((q.items || []).map((i: any) => ({ ...i }))); setCustId(q.customerId || ""); setCustName(q.customerName || ""); setCustPhone(q.customerPhone || "");
    setDiscount(Number(q.discount || 0)); setNotes(q.notes || ""); setTab("new"); window.scrollTo(0, 0);
  }
  async function setStatus(q: any, status: string) {
    await fetch("/api/data", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collection: "quotations", id: q._id, status }) });
    await loadList();
  }
  async function del(q: any) {
    if (!window.confirm(`${q.quoteNo} hamesha ke liye delete karein? (Sirf Admin)`)) return;
    const r = await fetch(`/api/data?collection=quotations&id=${q._id}`, { method: "DELETE" });
    if (!r.ok) alert("Delete sirf Admin kar sakta hai."); await loadList();
  }
  async function saveCfg() {
    const body = { collection: "settings", quoteCfg: cfg, ...(settingsId ? { id: settingsId } : {}) };
    const r = await fetch("/api/data", { method: settingsId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({})); if (!settingsId && d._id) setSettingsId(String(d._id));
    setMsg(r.ok ? "Quotation setup save ho gaya." : "Setup save nahi hua."); setValidDays(cfg.validDays);
  }

  const status = (q: any) => (q.status === "open" && q.validUntil && new Date(q.validUntil).getTime() < Date.now() ? "expired" : q.status);
  const rows = list.filter((q) => { const s = lq.trim().toLowerCase(); return !s || `${q.quoteNo} ${q.customerName} ${q.customerPhone} ${q.quotationNo || ""}`.toLowerCase().includes(s); });
  const badge: any = { open: "#2563eb", converted: "#16a34a", cancelled: "#6b7280", expired: "#dc2626" };

  return (
    <main className="shell">
      <style>{`@media print{body *{visibility:hidden}#qprint,#qprint *{visibility:visible}#qprint{position:absolute;left:0;top:0;width:100%;background:#fff;color:#000;padding:14px}.qnoprint{display:none!important}}`}</style>
      <div className="nav qnoprint"><Link href="/">← Dashboard</Link><Link href="/pos">POS</Link></div>
      <h1 className="qnoprint">📄 Quotations</h1>
      <div className="qnoprint" style={{ display: "flex", gap: 8, margin: "8px 0", flexWrap: "wrap" }}>
        <button className={`btn ${tab === "new" ? "green" : ""}`} onClick={() => setTab("new")}>{editId ? `✎ Edit ${editNo}` : "➕ New Quotation"}</button>
        <button className={`btn ${tab === "list" ? "green" : ""}`} onClick={() => { setTab("list"); void loadList(); }}>📋 List ({list.length})</button>
        <button className={`btn ${tab === "setup" ? "green" : ""}`} onClick={() => setTab("setup")}>⚙ Setup</button>
      </div>
      {msg && <p className="qnoprint" style={{ margin: "6px 0" }}><b>{msg}</b></p>}

      {tab === "new" && <div className="qnoprint">
        <div className="panel">
          <div className="grid">
            <div style={{ position: "relative" }}>
              <input className="input" value={cq} onChange={(e) => { setCq(e.target.value); setCustName(e.target.value); setCustId(""); }} placeholder="Customer search / ya naam likhein (Cash Quote)" />
              {custHits.length > 0 && !custId && <div className="panel" style={{ position: "absolute", zIndex: 5, left: 0, right: 0, padding: 4 }}>
                {custHits.map((c) => <button key={c._id} className="card" style={{ display: "block", width: "100%", textAlign: "left" }} onClick={() => { setCustId(String(c._id)); setCustName(c.name); setCustPhone(c.phone || ""); setCq(c.name); }}>{c.name} {c.phone ? `• ${c.phone}` : ""}</button>)}
              </div>}
            </div>
            <input className="input" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone (optional)" />
            <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Item search: product / model / SKU" />
          </div>
          <div className="grid">
            {(search.trim() ? shown : products).slice(0, 24).map((x) => (
              <button className="card" key={x._id} onClick={() => addLine(x)}><b>{x.name}</b><p>{x.model} • Rs. {x.price}</p></button>
            ))}
          </div>
          <button className="btn" onClick={addMisc}>＋ Misc item</button>
        </div>
        <div className="panel">
          <h2 style={{ display: "block" }}>Items</h2>
          {lines.map((x, i) => (
            <div className="row" key={i}>
              <div className="col">{x.name}</div>
              <NumInput className="input" style={{ maxWidth: 90 }} min="1" value={x.qty} emptyValue={1} onValue={(v) => setLines((a) => a.map((z, j) => (j === i ? { ...z, qty: v } : z)))} />
              <NumInput className="input" style={{ maxWidth: 130 }} value={x.price} onValue={(v) => setLines((a) => a.map((z, j) => (j === i ? { ...z, price: v } : z)))} />
              <b style={{ minWidth: 90, textAlign: "right" }}>{money(x.qty * x.price)}</b>
              <button className="btn" onClick={() => setLines((a) => a.filter((_, j) => j !== i))} title="Line hatayen">✖</button>
            </div>
          ))}
          {!lines.length && <p>Upar se item chunein.</p>}
          <div className="grid" style={{ marginTop: 8 }}>
            <label>Discount (Rs.)<NumInput className="input" value={discount} onValue={(v) => setDiscount(v)} /></label>
            <label>Valid (din)<NumInput className="input" value={validDays} emptyValue={7} onValue={(v) => setValidDays(v)} /></label>
            <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Note (optional)" />
          </div>
          <h2 style={{ display: "block" }}>Total: {money(total)}</h2>
          <button className="btn green" disabled={busy} onClick={save}>{editId ? "✎ Edit Save" : "💾 Save Quotation"}</button>{" "}
          {(editId || lines.length > 0) && <button className="btn" onClick={clearForm}>✖ Clear</button>}
        </div>
      </div>}

      {tab === "list" && <div className="panel qnoprint">
        <input className="input" value={lq} onChange={(e) => setLq(e.target.value)} placeholder="Quote no / customer / phone search" />
        {rows.map((q) => { const st = status(q); return (
          <div className="row" key={q._id} style={{ alignItems: "center", flexWrap: "wrap", gap: 6, borderBottom: "1px solid #8884", padding: "6px 0" }}>
            <div className="col"><b>{q.quoteNo || q.quotationNo}</b> • {q.customerName || q.customer || "Cash Quote"}<br /><small>{day(q.createdAt)} • {money(q.total)} • valid: {day(q.validUntil)}</small></div>
            <span style={{ background: badge[st] || "#6b7280", color: "#fff", borderRadius: 10, padding: "2px 8px", fontSize: 12 }}>{st}</span>
            <button className="btn" onClick={() => setView(q)}>👁 View/Print</button>
            {q.status !== "converted" && <Link className="btn green" href={`/pos?quote=${q._id}`}>🛒 Sale mein badlo</Link>}
            {q.status !== "converted" && <button className="btn" onClick={() => edit(q)}>✎ Edit</button>}
            {q.status === "open" && <button className="btn" onClick={() => void setStatus(q, "cancelled")}>Cancel</button>}
            {q.status === "cancelled" && <button className="btn" onClick={() => void setStatus(q, "open")}>Dobara kholein</button>}
            <button className="btn" onClick={() => void del(q)}>🗑</button>
          </div>); })}
        {!rows.length && <p>Koi quotation nahi mili.</p>}
      </div>}

      {tab === "setup" && <div className="panel qnoprint">
        <h2 style={{ display: "block" }}>Quotation Setup</h2>
        <label>Default validity (din)<NumInput className="input" value={cfg.validDays} emptyValue={7} onValue={(v) => setCfg({ ...cfg, validDays: v })} /></label>
        <label>Terms &amp; Conditions (har line alag)<textarea className="input" rows={5} value={cfg.terms} onChange={(e) => setCfg({ ...cfg, terms: e.target.value })} /></label>
        <label>Neeche ka shukriya / footer line<input className="input" value={cfg.footer} onChange={(e) => setCfg({ ...cfg, footer: e.target.value })} /></label>
        <label style={{ display: "block", margin: "8px 0" }}><input type="checkbox" checked={cfg.showPhone} onChange={(e) => setCfg({ ...cfg, showPhone: e.target.checked })} /> Print par shop ke phone numbers dikhayen</label>
        <button className="btn green" onClick={saveCfg}>💾 Setup Save</button>
        <p style={{ opacity: .7 }}>Quotation number Q001, Q002… khud banta hai. Shop ka naam/address/phones env settings se aate hain.</p>
      </div>}

      {view && <div className="panel" style={{ position: "fixed", inset: 0, zIndex: 50, overflow: "auto", background: "#fff", color: "#000" }}>
        <div className="qnoprint" style={{ display: "flex", gap: 8, padding: 8 }}>
          <button className="btn green" onClick={() => window.print()}>🖨 Print</button>
          <button className="btn" onClick={() => { const t = `${SHOP.nameUpper}\nQuotation ${view.quoteNo}\n${(view.items || []).map((i: any) => `${i.name} x${i.qty} = ${money(i.qty * i.price)}`).join("\n")}\nTotal ${money(view.total)}\nValid till ${day(view.validUntil)}`; window.open(`https://wa.me/${String(view.customerPhone || "").replace(/\D/g, "").replace(/^0/, "92")}?text=${encodeURIComponent(t)}`, "_blank"); }}>📲 WhatsApp</button>
          <button className="btn" onClick={() => setView(null)}>✖ Close</button>
        </div>
        <div id="qprint" style={{ maxWidth: 760, margin: "0 auto", padding: 16, fontFamily: "system-ui, sans-serif" }}>
          <div style={{ textAlign: "center", borderBottom: "2px solid #000", paddingBottom: 8 }}>
            <h1 style={{ margin: 0 }}>{SHOP.nameUpper}</h1><div>{SHOP.address}</div>{cfg.showPhone && <div>{SHOP.phones.join(" • ")}</div>}
            <h2 style={{ margin: "8px 0 0", display: "block" }}>QUOTATION / ESTIMATE</h2>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", margin: "10px 0" }}>
            <div><b>To:</b> {view.customerName || "Cash Quote"}{view.customerPhone ? ` • ${view.customerPhone}` : ""}</div>
            <div style={{ textAlign: "right" }}><b>No:</b> {view.quoteNo}<br /><b>Date:</b> {day(view.createdAt)}<br /><b>Valid till:</b> {day(view.validUntil)}</div>
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr style={{ background: "#eee" }}>{["#", "Item", "Qty", "Rate", "Amount"].map((h) => <th key={h} style={{ border: "1px solid #000", padding: 4, textAlign: h === "Item" ? "left" : "right" }}>{h}</th>)}</tr></thead>
            <tbody>{(view.items || []).map((i: any, k: number) => <tr key={k}><td style={{ border: "1px solid #000", padding: 4 }}>{k + 1}</td><td style={{ border: "1px solid #000", padding: 4 }}>{i.name}</td><td style={{ border: "1px solid #000", padding: 4, textAlign: "right" }}>{i.qty}</td><td style={{ border: "1px solid #000", padding: 4, textAlign: "right" }}>{Math.round(i.price).toLocaleString()}</td><td style={{ border: "1px solid #000", padding: 4, textAlign: "right" }}>{Math.round(i.qty * i.price).toLocaleString()}</td></tr>)}</tbody>
          </table>
          <div style={{ textAlign: "right", margin: "8px 0" }}>{Number(view.discount) > 0 && <div>Discount: -{money(view.discount)}</div>}<b style={{ fontSize: 18 }}>Total: {money(view.total)}</b></div>
          {view.notes && <p><b>Note:</b> {view.notes}</p>}
          {cfg.terms.trim() && <div style={{ fontSize: 12 }}><b>Terms:</b><ol style={{ margin: "4px 0 0 18px" }}>{cfg.terms.split("\n").filter((l) => l.trim()).map((l, k) => <li key={k}>{l}</li>)}</ol></div>}
          <p style={{ textAlign: "center", marginTop: 14 }}>{cfg.footer}</p>
        </div>
      </div>}
    </main>
  );
}
