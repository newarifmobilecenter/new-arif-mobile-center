"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import styles from "./saleReturn.module.css";
import { printReturn, shareReturn, returnDocs, type ReturnMeta } from "@/lib/returnSlip";
import { SHOP } from "@/lib/shop";

const money = (n: any) => Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const day = (v: any) => { const d = new Date(v); return isNaN(+d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }); };
const toIntl = (p: string) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("92") ? d : d.startsWith("0") ? "92" + d.slice(1) : d; };
// Lambe "A / B / C / D" naam ko chhota dikhata hai: pehle do naam + ......
const shortName = (n: string) => { const p = String(n || "").split(/\s*\/\s*/).filter(Boolean); return p.length > 2 ? `${p[0]} / ${p[1]} ......` : String(n || ""); };
const wsPrice = (p: any) => Number(p?.wholesalePrice ?? p?.wholesale ?? p?.price ?? 0);
type Line = { key: string; productId: string; name: string; qty: string; rate: string; invoiceNo: string };
type Hist = { date: any; createdAt: any; invoiceNo: string; qty: number; rate: number };
type Last = { no: string; meta: ReturnMeta; text: string; phone: string };

export default function SaleReturns() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [custQ, setCustQ] = useState(""); const [custOpen, setCustOpen] = useState(false);
  const [balance, setBalance] = useState<number | null>(null);
  const [level, setLevel] = useState<"0" | "1">("0");
  const [q, setQ] = useState(""); const [qOpen, setQOpen] = useState(false); const [hl, setHl] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [full, setFull] = useState<Record<string, boolean>>({});
  const [mode, setMode] = useState("BALANCE"); const [account, setAccount] = useState("Cash");
  const [reason, setReason] = useState("Customer Return");
  const [busy, setBusy] = useState(false);
  const [lastRet, setLastRet] = useState<Last | null>(null);
  const slipBusy = useRef(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const qRef = useRef<HTMLInputElement>(null);

  const arr = (r: Response) => r.json().then((d) => (Array.isArray(d) ? d : []));
  const load = () => Promise.all([
    fetch("/api/data?collection=customers&limit=20000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=sales&limit=5000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=returns&limit=5000", { cache: "no-store" }).then(arr),
  ]).then(([c, p, s, r]) => { setCustomers(c); setProducts(p); setSales(s); setReturns(r.filter((x: any) => x.type === "SALE_RETURN")); }).catch(() => {});
  useEffect(() => { void load(); }, []);
  useEffect(() => {
    let last = 0;
    const refresh = () => { if (document.visibilityState === "hidden" || Date.now() - last < 1500) return; last = Date.now(); void load(); };
    window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", refresh);
    return () => { window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);

  const customer = customers.find((c) => String(c._id) === customerId);
  const priceOf = (p: any, lv = level) => (lv === "1" ? wsPrice(p) : Number(p?.price || 0));
  async function loadBalance(id: string) {
    setBalance(null);
    if (!id) return;
    try { const r = await fetch(`/api/customers/${id}/summary`, { cache: "no-store" }); const d = await r.json(); if (r.ok) setBalance(Number(d.balance || 0)); } catch {}
  }
  function pickCustomer(id: string) {
    setCustomerId(id); setCustOpen(false); setCustQ(""); setLines([]); setMode(id ? "BALANCE" : "CASH"); void loadBalance(id);
    const c = customers.find((x) => String(x._id) === id);
    setLevel(c && (String(c.priceLevel) === "1" || /wholesale/i.test(String(c.type || ""))) ? "1" : "0");
    setTimeout(() => qRef.current?.focus(), 50);
  }
  function changeLevel(lv: "0" | "1") {
    setLevel(lv);
    // jin items ka rate kisi purani invoice se nahi chuna, un par naye level ka rate lagta hai
    setLines((cur) => cur.map((l) => { if (l.invoiceNo) return l; const p = products.find((x) => String(x._id) === l.productId); return p ? { ...l, rate: String(priceOf(p, lv)) } : l; }));
  }

  const custMatches = useMemo(() => {
    const t = custQ.toLowerCase().split(/\s+/).filter(Boolean);
    return (t.length ? customers.filter((c) => { const x = `${c.name || ""} ${c.phone || ""} ${c.code || ""} ${c.city || ""}`.toLowerCase(); return t.every((w) => x.includes(w)); }) : customers).slice(0, 50);
  }, [customers, custQ]);

  // Pehle becha gaya maal (is customer ko, ya CASH ho to walking/cash sales mein): product -> har sale alag
  const sold = useMemo(() => {
    const m = new Map<string, Hist[]>();
    for (const s of sales) {
      if (s.status === "cancelled" || String(s.customerId || "") !== customerId) continue;
      for (const it of s.items || []) if (it.productId) {
        const k = String(it.productId);
        const net = Number(it.price || 0) * (1 - Number(it.discountPct || 0) / 100);
        m.set(k, [...(m.get(k) || []), { date: s.date || s.createdAt, createdAt: s.createdAt, invoiceNo: String(s.invoiceNo || ""), qty: Number(it.qty || 0), rate: Math.round(net * 100) / 100 }]);
      }
    }
    for (const v of m.values()) v.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return m;
  }, [sales, customerId]);
  const returnedQty = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of returns) if (String(r.customerId || "") === customerId || (r.saleId && sales.find((s) => String(s._id) === String(r.saleId) && String(s.customerId || "") === customerId))) m.set(String(r.productId), (m.get(String(r.productId)) || 0) + Number(r.qty || 0));
    return m;
  }, [returns, sales, customerId]);
  const soldQty = (pid: string) => (sold.get(pid) || []).reduce((a, x) => a + x.qty, 0);
  const leftQty = (pid: string) => Math.max(0, soldQty(pid) - (returnedQty.get(pid) || 0));

  const matches = useMemo(() => {
    const t = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!t.length) return [];
    return products.filter((p) => { const x = `${p.name || ""} ${p.code || ""} ${p.barcode || ""} ${p.model || ""}`.toLowerCase(); return t.every((w) => x.includes(w)); }).slice(0, 40);
  }, [products, q]);

  function addProduct(p: any) {
    const pid = String(p._id);
    const last = (sold.get(pid) || [])[0];
    setLines((cur) => {
      const ex = cur.find((l) => l.productId === pid);
      if (ex) return cur.map((l) => (l.productId === pid ? { ...l, qty: String(Number(l.qty || 0) + 1) } : l));
      return [...cur, { key: `${pid}-${Date.now()}`, productId: pid, name: String(p.name || ""), qty: "1", rate: String(last ? last.rate : priceOf(p)), invoiceNo: last ? last.invoiceNo : "" }];
    });
    setQ(""); setQOpen(false); setHl(0); setMsg(null);
    setTimeout(() => qRef.current?.focus(), 30);
  }
  const setLine = (key: string, patch: Partial<Line>) => setLines((c) => c.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const total = lines.reduce((a, l) => a + Number(l.qty || 0) * Number(l.rate || 0), 0);
  const newBalance = balance === null ? null : balance - total;
  const who = customerId ? (customer?.name || "Customer") : "CASH";

  async function save() {
    if (busy) return;
    if (!lines.length) return setMsg({ t: "Pehle item add karein.", ok: false });
    for (const l of lines) {
      const qn = Number(l.qty);
      if (!Number.isInteger(qn) || qn <= 0 || !(Number(l.rate) >= 0)) return setMsg({ t: `${shortName(l.name)}: Qty aur Rate sahi likhein.`, ok: false });
      if (customerId && qn > leftQty(l.productId)) return setMsg({ t: `${shortName(l.name)}: is customer ko sirf ${leftQty(l.productId)} piece wapas ho sakte hain.`, ok: false });
    }
    setBusy(true); setMsg(null);
    const snapshot = lines;
    try {
      const r = await fetch("/api/sales/return-customer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerId: customerId || null, mode, account, reason, items: lines.map((l) => ({ productId: l.productId, qty: Number(l.qty), rate: Number(l.rate), invoiceNo: l.invoiceNo })) }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Return save nahi hui.");
      setMsg({ t: `Return ${d.returnNo} save: Rs. ${money(d.total)}${d.adjusted > 0 ? ` balance se less hue` : ""}${d.refund > 0 ? ` · Rs. ${money(d.refund)} cash wapas` : ""}${d.newBalance !== null ? ` · naya balance Rs. ${money(d.newBalance)}` : ""}`, ok: true });
      const text = [`Assalam o Alaikum ${who === "CASH" ? "" : who},`, `${SHOP.name}`, `Sale Return ${d.returnNo} · ${new Date().toLocaleDateString("en-GB")}`, "",
        ...snapshot.map((l, i) => `${i + 1}. ${l.name} × ${l.qty} @ Rs. ${money(l.rate)}${l.invoiceNo ? ` (Inv ${l.invoiceNo})` : ""} = Rs. ${money(Number(l.qty) * Number(l.rate))}`), "",
        `Total Return: Rs. ${money(d.total)}`,
        ...(d.adjusted > 0 ? [`Balance se less: Rs. ${money(d.adjusted)}`] : []), ...(d.refund > 0 ? [`Cash wapas: Rs. ${money(d.refund)}`] : []),
        ...(d.newBalance !== null && d.newBalance !== undefined ? [`Aap ka naya balance: Rs. ${money(d.newBalance)}`] : []), "", "Shukriya!"].join("\n");
      setLastRet({ no: String(d.returnNo), text, phone: String(customer?.phone || customer?.mobile || ""), meta: d.newBalance !== null && d.newBalance !== undefined ? { newBalance: Number(d.newBalance), prevBalance: Number(d.newBalance) + Number(d.adjusted || 0) } : {} });
      setLines([]); await load(); void loadBalance(customerId);
    } catch (e: any) { setMsg({ t: e?.message || "Return save nahi hui.", ok: false }); } finally { setBusy(false); }
  }

  const prodName = (r: any) => r.productName || products.find((p) => String(p._id) === String(r.productId))?.name || "(deleted)";
  const slip = async (no: string, id: string | undefined, act: "print" | "png" | "whatsapp", meta: ReturnMeta = {}) => {
    const docs = returnDocs(returns, no, id);
    if (docs.length && docs[0].customerId && (docs[0].prevBalance == null || docs[0].newBalance == null) && meta.newBalance == null) {
      try {
        const r = await fetch(`/api/customers/${docs[0].customerId}/summary`, { cache: "no-store" }); const d = await r.json();
        if (r.ok) { const cur = Number(d.balance || 0); const adj = docs.reduce((n: number, x: any) => n + Number(x.unpaidReduction || 0), 0); meta = { newBalance: cur, prevBalance: cur + adj, live: true }; }
      } catch {}
    }
    if (!docs.length) { setMsg({ t: "Return slip nahi mili, page refresh karein.", ok: false }); return; }
    if (slipBusy.current) return; slipBusy.current = true;
    try { if (act === "print") printReturn(docs, meta); else await shareReturn(docs, act, meta); }
    catch (e: any) { setMsg({ t: e?.message || "Slip nahi ban saki.", ok: false }); } finally { slipBusy.current = false; }
  };
  const recent = [...returns].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 30);

  return <main className={styles.page}><div className={styles.win}>
    <header className={styles.top}><Link href="/">← Dashboard</Link><h1>↩ Sale Return</h1><nav><Link href="/pos">New Sale</Link><Link href="/sales">Sales History</Link><Link href="/purchases/returns">Purchase Return</Link><Link href="/stock/damage">Damage / Missing</Link></nav></header>

    <section className={styles.sec}>
      <div className={styles.secHead}><i>1</i>Customer aur rate</div>
      <div className={styles.head}>
        <label className={styles.wide}>Customer
          <input autoComplete="off" value={custOpen ? custQ : (customer ? `${customer.name}${customer.phone ? ` — ${customer.phone}` : ""}` : "CASH (walking customer)")} placeholder="Customer ka naam / phone likhein"
            onFocus={(e) => { setCustQ(""); setCustOpen(true); e.currentTarget.select(); }} onBlur={() => setTimeout(() => setCustOpen(false), 160)} onChange={(e) => { setCustQ(e.target.value); setCustOpen(true); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); pickCustomer(custMatches[0] ? String(custMatches[0]._id) : ""); } }} />
          {custOpen && <div className={styles.custList}>
            <button type="button" className={styles.opt} onMouseDown={(e) => { e.preventDefault(); pickCustomer(""); }}>CASH (walking customer)</button>
            {custMatches.map((c) => <button type="button" key={c._id} className={styles.opt} onMouseDown={(e) => { e.preventDefault(); pickCustomer(String(c._id)); }}>{c.name}{c.phone ? ` — ${c.phone}` : ""}{c.city ? ` · ${c.city}` : ""}</button>)}
            {!custMatches.length && custQ.trim() && <div className={styles.none}>Koi customer nahi mila</div>}
          </div>}
        </label>
        <div className={styles.field}>Rate level
          <div className={styles.lvl}><button type="button" className={level === "0" ? styles.on : ""} onClick={() => changeLevel("0")}>Retail</button><button type="button" className={level === "1" ? styles.on : ""} onClick={() => changeLevel("1")}>Wholesale</button></div>
        </div>
        <label>Return ka tareeqa
          <select value={customerId ? mode : "CASH"} disabled={!customerId} onChange={(e) => setMode(e.target.value)}><option value="BALANCE">Customer ke balance se less</option><option value="CASH">Cash / Bank wapas</option></select>
        </label>
        {(mode === "CASH" || !customerId) ? <label>Account<select value={account} onChange={(e) => setAccount(e.target.value)}><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></label> : <label>Reason<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
        {(mode === "CASH" || !customerId) && <label className={styles.wide}>Reason<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      </div>
      {customerId && <div className={styles.balBox}>
        <span>Customer balance: <b className={(balance ?? 0) > 0 ? styles.pos : styles.neg}>{balance === null ? "…" : `Rs. ${money(balance)}`}</b></span>
        {balance !== null && lines.length > 0 && <span>Return ke baad: <b>{`Rs. ${money(newBalance)}`}</b></span>}
      </div>}
    </section>

    <section className={styles.sec}>
      <div className={styles.secHead}><i>2</i>Wapas aane wale items</div>
      <div className={styles.entryRow}>
        <input ref={qRef} className={styles.entry} autoComplete="off" value={q} placeholder="Item ka naam / code / barcode likh kar Enter dabayein"
          onChange={(e) => { setQ(e.target.value); setQOpen(true); setHl(0); }} onFocus={() => setQOpen(true)} onBlur={() => setTimeout(() => setQOpen(false), 160)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => Math.min(matches.length - 1, h + 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => Math.max(0, h - 1)); }
            else if (e.key === "Enter") { e.preventDefault(); const exact = products.find((p) => q.trim() && String(p.barcode || "").toLowerCase() === q.trim().toLowerCase()); const p = exact || matches[hl]; if (p) addProduct(p); }
            else if (e.key === "Escape") setQOpen(false);
          }} />
        {qOpen && matches.length > 0 && <div className={styles.prodList} style={{ left: 14, right: 14 }}>
          {matches.map((p, i) => { const pid = String(p._id); const s = soldQty(pid); return <button type="button" key={pid} className={`${styles.opt} ${i === hl ? styles.optOn : ""}`} onMouseDown={(e) => { e.preventDefault(); addProduct(p); }}>{shortName(p.name)}<small>{p.code || ""}{p.code ? " · " : ""}{level === "1" ? "Wholesale" : "Retail"} Rs. {money(priceOf(p))} · {s > 0 ? `${customerId ? "isko" : "cash mein"} becha: ${s}` : `${customerId ? "isko" : "cash mein"} nahi becha`}</small></button>; })}
        </div>}
      </div>

      {customerId && sold.size > 0 && <div className={styles.chips}>
        <span style={{ color: "#7fa8c9", fontSize: 12, alignSelf: "center" }}>Is customer ke items:</span>
        {[...sold.entries()].slice(0, 40).map(([pid, list]) => { const p = products.find((x) => String(x._id) === pid); if (!p || leftQty(pid) <= 0) return null; return <button type="button" key={pid} className={styles.chip} onClick={() => addProduct(p)}>{shortName(p.name)} · Rs. {money(list[0].rate)}</button>; })}
      </div>}

      <div className={styles.lines}>
        {lines.map((l, i) => { const hist = sold.get(l.productId) || []; const rn = Number(l.rate);
          return <div key={l.key} className={styles.card}>
            <div className={styles.cardTop}><span className={styles.no}>{i + 1}</span>
              <div className={styles.nm} title={l.name} onClick={() => setFull((f) => ({ ...f, [l.key]: !f[l.key] }))}>{shortName(l.name)}{(full[l.key] && shortName(l.name) !== l.name) ? <small>{l.name}</small> : shortName(l.name) !== l.name ? <small>(poora naam dekhne ke liye dabayein)</small> : null}</div>
              <button type="button" className={styles.x} onClick={() => setLines((c) => c.filter((x) => x.key !== l.key))}>✕</button></div>
            <div>
              <div className={styles.soldLbl}>{customerId ? `${customer?.name || "Customer"} ko pehle kitne mein becha` : "Cash sale mein pehle kitne mein becha"} (rate dabane se lag jayega):</div>
              {hist.length ? <div className={styles.soldRow}>{hist.slice(0, 10).map((h, k) => <button type="button" key={k} className={`${styles.sold} ${l.invoiceNo === h.invoiceNo && rn === h.rate ? styles.pick : ""}`} onClick={() => setLine(l.key, { rate: String(h.rate), invoiceNo: h.invoiceNo })}>
                <b>Rs. {money(h.rate)}</b><span>Invoice {h.invoiceNo || "-"}</span><span>{day(h.date)} · {h.qty} pc</span></button>)}
                {hist.length > 10 && <span className={styles.noSold}>+{hist.length - 10} aur purani sales</span>}</div>
                : <div className={styles.noSold}>{customerId ? "Ye item is customer ko kabhi nahi becha gaya." : "Cash sales mein ye item nahi mila."} Rate haath se likhein.</div>}
              {customerId && hist.length > 0 && <div className={styles.soldLbl} style={{ marginTop: 4 }}>Kul becha {soldQty(l.productId)} · pehle wapas {returnedQty.get(l.productId) || 0} · ab wapas ho sakte <b>{leftQty(l.productId)}</b></div>}
            </div>
            <div className={styles.inputs}>
              <label>Qty<input inputMode="numeric" value={l.qty} onFocus={(e) => e.target.select()} onChange={(e) => setLine(l.key, { qty: e.target.value.replace(/\D/g, "") })} /></label>
              <label>Rate<input inputMode="decimal" value={l.rate} onFocus={(e) => e.target.select()} onChange={(e) => setLine(l.key, { rate: e.target.value.replace(/[^\d.]/g, ""), invoiceNo: "" })} /></label>
              <div className={styles.lineTot}>Total<b>Rs. {money(Number(l.qty || 0) * Number(l.rate || 0))}</b></div>
            </div>
          </div>; })}
        {!lines.length && <div className={styles.empty}>Customer chunein, phir wapas aane wala item likhein.</div>}
      </div>
    </section>

    <div className={styles.foot}>
      <div className={styles.sums}>
        <div>Total Return<b>Rs. {money(total)}</b></div>
        {mode === "BALANCE" && customerId && balance !== null && <div>{total > Math.max(0, balance) ? "Balance se less / baqi cash wapas" : "Balance se less"}<b>{`Rs. ${money(Math.min(total, Math.max(0, balance)))}${total > Math.max(0, balance) ? ` / Rs. ${money(total - Math.max(0, balance))}` : ""}`}</b></div>}
      </div>
      <button type="button" className={styles.save} disabled={busy || !lines.length} onClick={() => void save()}>{busy ? "Saving…" : "💾 Process Sale Return"}</button>
    </div>
    {msg && <div className={`${styles.msg} ${msg.ok ? styles.ok : styles.err}`}>{msg.t}</div>}
    {lastRet && <div className={styles.after}>
      <button type="button" className={`${styles.save} ${styles.wa}`} onClick={() => window.open(`https://wa.me/${toIntl(lastRet.phone)}?text=${encodeURIComponent(lastRet.text)}`, "_blank")}>💬 WhatsApp Message</button>
      <button type="button" className={`${styles.save} ${styles.alt}`} onClick={() => void slip(lastRet.no, undefined, "whatsapp", lastRet.meta)}>📲 WhatsApp (PNG slip)</button>
      <button type="button" className={`${styles.save} ${styles.alt}`} onClick={() => void slip(lastRet.no, undefined, "print", lastRet.meta)}>🖨 Print {lastRet.no}</button>
      <button type="button" className={`${styles.save} ${styles.alt}`} onClick={() => void slip(lastRet.no, undefined, "png", lastRet.meta)}>🖼 PNG Save</button>
    </div>}
  </div>

  <div className={`${styles.win} ${styles.sub}`}>
    <header className={styles.top}><h1 style={{ fontSize: 16 }}>Recent Sale Returns</h1></header>
    <div className={styles.tableWrap}><table className={styles.tbl}><thead><tr><th>No</th><th>Customer</th><th>Item</th><th>Invoice</th><th className={styles.num}>Qty</th><th className={styles.num}>Rate</th><th className={styles.num}>Amount</th><th>Date</th><th>Slip</th></tr></thead>
      <tbody>{recent.map((r, i) => <tr key={i}><td>{r.returnNo || "-"}</td><td>{r.customerName || sales.find((s) => String(s._id) === String(r.saleId))?.customerName || "-"}</td><td title={prodName(r)}>{shortName(prodName(r))}</td><td>{r.soldInvoice || r.invoiceNo || "-"}</td><td className={styles.num}>{r.qty}</td><td className={styles.num}>{money(r.rate)}</td><td className={styles.num}>Rs. {money(r.amount)}</td><td>{day(r.createdAt)}</td><td style={{ whiteSpace: "nowrap" }}><button type="button" title="Print" onClick={() => void slip(String(r.returnNo || ""), String(r._id), "print")}>🖨</button> <button type="button" title="WhatsApp PNG" onClick={() => void slip(String(r.returnNo || ""), String(r._id), "whatsapp")}>📲</button></td></tr>)}
        {!recent.length && <tr><td colSpan={9} className={styles.empty}>Abhi koi return nahi.</td></tr>}</tbody></table></div>
  </div></main>;
}
