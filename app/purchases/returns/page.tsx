"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import styles from "../../sales/returns/saleReturn.module.css";
import { SHOP } from "@/lib/shop";

const money = (n: any) => Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const day = (v: any) => { const d = new Date(v); return isNaN(+d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }); };
const toIntl = (p: string) => { const d = String(p || "").replace(/\D/g, ""); return d.startsWith("92") ? d : d.startsWith("0") ? "92" + d.slice(1) : d; };
const shortName = (n: string) => { const p = String(n || "").split(/\s*\/\s*/).filter(Boolean); return p.length > 2 ? `${p[0]} / ${p[1]} ......` : String(n || ""); };
type Line = { key: string; productId: string; name: string; qty: string; purchaseId: string };
type Opt = { purchase: any; item: any; left: number };
type Done = { text: string; phone: string };

export default function PurchaseReturns() {
  const [suppliers, setSuppliers] = useState<any[]>([]); const [products, setProducts] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]); const [returns, setReturns] = useState<any[]>([]);
  const [supplierId, setSupplierId] = useState(""); const [sq, setSq] = useState(""); const [sOpen, setSOpen] = useState(false);
  const [q, setQ] = useState(""); const [qOpen, setQOpen] = useState(false); const [hl, setHl] = useState(0);
  const [lines, setLines] = useState<Line[]>([]); const [full, setFull] = useState<Record<string, boolean>>({});
  const [reason, setReason] = useState("Supplier Return"); const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null); const [done, setDone] = useState<Done | null>(null);
  const qRef = useRef<HTMLInputElement>(null);

  const arr = (r: Response) => r.json().then((d) => (Array.isArray(d) ? d : []));
  const load = () => Promise.all([
    fetch("/api/data?collection=suppliers&limit=20000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=purchases&limit=5000", { cache: "no-store" }).then(arr),
    fetch("/api/data?collection=returns&limit=5000", { cache: "no-store" }).then(arr),
  ]).then(([s, p, pu, r]) => { setSuppliers(s); setProducts(p); setPurchases(pu); setReturns(r.filter((x: any) => x.type === "PURCHASE_RETURN")); }).catch(() => {});
  useEffect(() => { void load(); }, []);

  const supplier = suppliers.find((s) => String(s._id) === supplierId);
  const supMatches = useMemo(() => { const t = sq.toLowerCase().split(/\s+/).filter(Boolean); return (t.length ? suppliers.filter((s) => { const x = `${s.name || ""} ${s.phone || ""} ${s.city || ""}`.toLowerCase(); return t.every((w) => x.includes(w)); }) : suppliers).slice(0, 50); }, [suppliers, sq]);
  const retBy = useMemo(() => { const m = new Map<string, number>(); for (const r of returns) { const k = `${r.purchaseId}|${r.productId}`; m.set(k, (m.get(k) || 0) + Number(r.qty || 0)); } return m; }, [returns]);

  // Is item ki saari purchases (chune hue supplier ki, ya sab ki): har purchase alag, naya pehle
  const optsOf = (pid: string): Opt[] => {
    const out: Opt[] = [];
    for (const p of purchases) {
      if (p.status === "cancelled" || (supplierId && String(p.supplierId || "") !== supplierId)) continue;
      const item = (p.items || []).find((it: any) => String(it.productId) === pid); if (!item) continue;
      out.push({ purchase: p, item, left: Math.max(0, Number(item.qty || 0) - (retBy.get(`${p._id}|${pid}`) || 0)) });
    }
    return out.sort((a, b) => String(b.purchase.createdAt || "").localeCompare(String(a.purchase.createdAt || "")));
  };
  const matches = useMemo(() => { const t = q.toLowerCase().split(/\s+/).filter(Boolean); if (!t.length) return []; return products.filter((p) => { const x = `${p.name || ""} ${p.code || ""} ${p.barcode || ""} ${p.model || ""}`.toLowerCase(); return t.every((w) => x.includes(w)); }).slice(0, 40); }, [products, q]);

  function pickSupplier(id: string) { setSupplierId(id); setSOpen(false); setSq(""); setLines([]); setDone(null); setTimeout(() => qRef.current?.focus(), 50); }
  function addProduct(p: any) {
    const pid = String(p._id), o = optsOf(pid), best = o.find((x) => x.left > 0);
    if (!best) { setMsg({ t: `${shortName(p.name)}: ${supplierId ? "is supplier se" : ""} koi purchase nahi mili jis mein return ho sake.`, ok: false }); return; }
    setLines((cur) => cur.some((l) => l.productId === pid) ? cur.map((l) => (l.productId === pid ? { ...l, qty: String(Number(l.qty || 0) + 1) } : l)) : [...cur, { key: `${pid}-${Date.now()}`, productId: pid, name: String(p.name || ""), qty: "1", purchaseId: String(best.purchase._id) }]);
    setQ(""); setQOpen(false); setHl(0); setMsg(null); setDone(null); setTimeout(() => qRef.current?.focus(), 30);
  }
  const setLine = (key: string, patch: Partial<Line>) => setLines((c) => c.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const sel = (l: Line) => optsOf(l.productId).find((o) => String(o.purchase._id) === l.purchaseId);
  const total = lines.reduce((a, l) => a + Number(l.qty || 0) * Number(sel(l)?.item.costPrice || 0), 0);

  async function save() {
    if (busy) return; if (!lines.length) return setMsg({ t: "Pehle item add karein.", ok: false });
    for (const l of lines) { const o = sel(l), qn = Number(l.qty); if (!o) return setMsg({ t: `${shortName(l.name)}: purchase chunein.`, ok: false }); if (!Number.isInteger(qn) || qn < 1 || qn > o.left) return setMsg({ t: `${shortName(l.name)}: ${o.purchase.invoiceNo} mein sirf ${o.left} piece wapas ho sakte hain.`, ok: false }); }
    setBusy(true); setMsg(null);
    const okLines: { l: Line; o: Opt; d: any }[] = [];
    try {
      for (const l of lines) {
        const o = sel(l)!;
        const r = await fetch("/api/purchases/return", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ purchaseId: String(o.purchase._id), productId: l.productId, qty: Number(l.qty), reason }) });
        const d = await r.json(); if (!r.ok) throw new Error(`${shortName(l.name)}: ${d.error || "return nahi hua."}`);
        okLines.push({ l, o, d });
      }
      const sum = okLines.reduce((a, x) => a + Number(x.d.amount || 0), 0);
      const sup = supplier?.name || okLines[0]?.o.purchase.supplierName || "";
      const text = [`Assalam o Alaikum ${sup},`, SHOP.name, `Purchase Return · ${new Date().toLocaleDateString("en-GB")}`, "",
        ...okLines.map((x, i) => `${i + 1}. ${x.l.name} × ${x.l.qty} @ Rs. ${money(x.o.item.costPrice)} (Inv ${x.o.purchase.invoiceNo}) = Rs. ${money(x.d.amount)}  [${x.d.returnNo}]`), "",
        `Total Return: Rs. ${money(sum)}`, `Reason: ${reason}`, "", "Meherbani karke apne hisaab mein adjust kar lein. Shukriya!"].join("\n");
      const ph = String(supplier?.phone || suppliers.find((s) => String(s._id) === String(okLines[0]?.o.purchase.supplierId))?.phone || "");
      setDone({ text, phone: ph });
      setMsg({ t: `Return save: Rs. ${money(sum)}. ${okLines.map((x) => `${x.d.invoiceNo}: ${Number(x.d.supplierCredit || 0) > 0 ? `supplier credit Rs. ${money(x.d.supplierCredit)}` : `baqi due Rs. ${money(x.d.remaining)}`}`).join(" · ")}`, ok: true });
      setLines([]); await load();
    } catch (e: any) {
      setMsg({ t: `${okLines.length ? `${okLines.length} item return ho chuke hain, baqi nahi hue. ` : ""}${e?.message || "Return save nahi hua."}`, ok: false });
      if (okLines.length) { setLines((c) => c.filter((x) => !okLines.some((k) => k.l.key === x.key))); await load(); }
    } finally { setBusy(false); }
  }
  const recent = [...returns].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 30);
  const nameOf = (r: any) => r.productName || products.find((p) => String(p._id) === String(r.productId))?.name || "(deleted)";
  const supOf = (r: any) => suppliers.find((s) => String(s._id) === String(r.supplierId))?.name || "-";

  return <main className={styles.page}><div className={styles.win}>
    <header className={styles.top}><Link href="/">← Dashboard</Link><h1>↪ Purchase Return</h1><nav><Link href="/purchases">New Purchase</Link><Link href="/purchases/history">Purchase History</Link><Link href="/sales/returns">Sale Return</Link><Link href="/stock/damage">Damage / Missing</Link></nav></header>

    <section className={styles.sec}>
      <div className={styles.secHead}><i>1</i>Supplier aur wajah</div>
      <div className={styles.head}>
        <label className={styles.wide}>Supplier
          <input autoComplete="off" value={sOpen ? sq : (supplier ? `${supplier.name}${supplier.phone ? ` — ${supplier.phone}` : ""}` : "Sab suppliers")} placeholder="Supplier ka naam / phone likhein"
            onFocus={(e) => { setSq(""); setSOpen(true); e.currentTarget.select(); }} onBlur={() => setTimeout(() => setSOpen(false), 160)} onChange={(e) => { setSq(e.target.value); setSOpen(true); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); pickSupplier(supMatches[0] ? String(supMatches[0]._id) : ""); } }} />
          {sOpen && <div className={styles.custList}>
            <button type="button" className={styles.opt} onMouseDown={(e) => { e.preventDefault(); pickSupplier(""); }}>Sab suppliers</button>
            {supMatches.map((s) => <button type="button" key={s._id} className={styles.opt} onMouseDown={(e) => { e.preventDefault(); pickSupplier(String(s._id)); }}>{s.name}{s.phone ? ` — ${s.phone}` : ""}{s.city ? ` · ${s.city}` : ""}</button>)}
            {!supMatches.length && sq.trim() && <div className={styles.none}>Koi supplier nahi mila</div>}
          </div>}
        </label>
        <label className={styles.wide}>Reason<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      </div>
    </section>

    <section className={styles.sec}>
      <div className={styles.secHead}><i>2</i>Wapas jaane wale items</div>
      <div className={styles.entryRow}>
        <input ref={qRef} className={styles.entry} autoComplete="off" value={q} placeholder="Item ka naam / code / barcode likh kar Enter dabayein"
          onChange={(e) => { setQ(e.target.value); setQOpen(true); setHl(0); }} onFocus={() => setQOpen(true)} onBlur={() => setTimeout(() => setQOpen(false), 160)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => Math.min(matches.length - 1, h + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => Math.max(0, h - 1)); } else if (e.key === "Enter") { e.preventDefault(); const exact = products.find((p) => q.trim() && String(p.barcode || "").toLowerCase() === q.trim().toLowerCase()); const p = exact || matches[hl]; if (p) addProduct(p); } else if (e.key === "Escape") setQOpen(false); }} />
        {qOpen && matches.length > 0 && <div className={styles.prodList} style={{ left: 14, right: 14 }}>
          {matches.map((p, i) => { const o = optsOf(String(p._id)), left = o.reduce((a, x) => a + x.left, 0); return <button type="button" key={String(p._id)} className={`${styles.opt} ${i === hl ? styles.optOn : ""}`} onMouseDown={(e) => { e.preventDefault(); addProduct(p); }}>{shortName(p.name)}<small>{p.code || ""}{p.code ? " · " : ""}Stock {Number(p.stock || 0)} · {o.length ? `${o.length} purchase, wapas ho sakte: ${left}` : "purchase nahi mili"}</small></button>; })}
        </div>}
      </div>

      <div className={styles.lines}>
        {lines.map((l, i) => { const opts = optsOf(l.productId), cur = sel(l), qn = Number(l.qty || 0);
          return <div key={l.key} className={styles.card}>
            <div className={styles.cardTop}><span className={styles.no}>{i + 1}</span>
              <div className={styles.nm} title={l.name} onClick={() => setFull((f) => ({ ...f, [l.key]: !f[l.key] }))}>{shortName(l.name)}{(full[l.key] && shortName(l.name) !== l.name) ? <small>{l.name}</small> : shortName(l.name) !== l.name ? <small>(poora naam dekhne ke liye dabayein)</small> : null}</div>
              <button type="button" className={styles.x} onClick={() => setLines((c) => c.filter((x) => x.key !== l.key))}>✕</button></div>
            <div>
              <div className={styles.soldLbl}>Kis purchase se wapas karna hai (rate aur invoice dabayein):</div>
              <div className={styles.soldRow}>{opts.slice(0, 12).map((o) => { const id = String(o.purchase._id), pick = id === l.purchaseId; return <button type="button" key={id} disabled={o.left <= 0} style={o.left <= 0 ? { opacity: .45, cursor: "not-allowed" } : undefined} className={`${styles.sold} ${pick ? styles.pick : ""}`} onClick={() => setLine(l.key, { purchaseId: id })}>
                <b>Rs. {money(o.item.costPrice)}</b><span>Invoice {o.purchase.invoiceNo || "-"} · {day(o.purchase.createdAt || o.purchase.date)}</span><span>{o.purchase.supplierName || "-"}</span><span>{o.left > 0 ? `Wapas ho sakte: ${o.left}` : "Pehle hi wapas ho chuka"}</span></button>; })}
                {opts.length > 12 && <span className={styles.noSold}>+{opts.length - 12} aur purani purchases</span>}</div>
            </div>
            <div className={styles.inputs}>
              <label>Qty<input inputMode="numeric" value={l.qty} onFocus={(e) => e.target.select()} onChange={(e) => setLine(l.key, { qty: e.target.value.replace(/\D/g, "") })} /></label>
              <label>Cost rate<input value={cur ? money(cur.item.costPrice) : "-"} readOnly /></label>
              <div className={styles.lineTot}>Total<b>Rs. {money(qn * Number(cur?.item.costPrice || 0))}</b></div>
            </div>
          </div>; })}
        {!lines.length && <div className={styles.empty}>Supplier chunein (ya sab rehne dein), phir wapas jaane wala item likhein.</div>}
      </div>
    </section>

    <div className={styles.foot}>
      <div className={styles.sums}><div>Total Return<b>Rs. {money(total)}</b></div><div>Asar<b style={{ fontSize: 13 }}>Pehle supplier ke due se less, baqi supplier credit</b></div></div>
      <button type="button" className={styles.save} disabled={busy || !lines.length} onClick={() => void save()}>{busy ? "Saving…" : "💾 Process Purchase Return"}</button>
    </div>
    {msg && <div className={`${styles.msg} ${msg.ok ? styles.ok : styles.err}`}>{msg.t}</div>}
    {done && <div className={styles.after}><button type="button" className={`${styles.save} ${styles.wa}`} onClick={() => window.open(`https://wa.me/${toIntl(done.phone)}?text=${encodeURIComponent(done.text)}`, "_blank")}>💬 Supplier ko WhatsApp</button></div>}
  </div>

  <div className={`${styles.win} ${styles.sub}`}>
    <header className={styles.top}><h1 style={{ fontSize: 16 }}>Recent Purchase Returns</h1></header>
    <div className={styles.tableWrap}><table className={styles.tbl}><thead><tr><th>No</th><th>Supplier</th><th>Item</th><th>Invoice</th><th className={styles.num}>Qty</th><th className={styles.num}>Amount</th><th>Reason</th><th>Date</th></tr></thead>
      <tbody>{recent.map((r, i) => <tr key={i}><td>{r.returnNo || "-"}</td><td>{supOf(r)}</td><td title={nameOf(r)}>{shortName(nameOf(r))}</td><td>{r.invoiceNo || "-"}</td><td className={styles.num}>{r.qty}</td><td className={styles.num}>Rs. {money(r.amount)}</td><td>{r.reason || "-"}</td><td>{day(r.createdAt)}</td></tr>)}
        {!recent.length && <tr><td colSpan={8} className={styles.empty}>Abhi koi return nahi.</td></tr>}</tbody></table></div>
  </div></main>;
}
