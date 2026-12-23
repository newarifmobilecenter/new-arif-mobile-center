"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { searchProducts } from "@/lib/searchRank";

const arr = (r: Response) => r.json().then((d: any) => (Array.isArray(d) ? d : []));
const money = (n: number) => Math.round(Number(n) || 0).toLocaleString();
const fmt = (d: any) => (d ? new Date(d).toLocaleDateString("en-GB") : "-");
const TYPES = ["Purchase", "Local Purchase", "Sale", "Sale Return", "Purchase Return"] as const;
const COLOR: Record<string, string> = { Purchase: "#2563eb", "Local Purchase": "#7c3aed", Sale: "#16a34a", "Sale Return": "#ea580c", "Purchase Return": "#dc2626" };

type Row = { date: any; type: string; party: string; invoice: string; qty: number; rate: number; amount: number; dir: 1 | -1; status?: string };

export default function ItemHistory() {
  const [products, setProducts] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [sales, setSales] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [walking, setWalking] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [pid, setPid] = useState("");
  const [only, setOnly] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const g = (c: string) => fetch(`/api/data?collection=${c}&limit=20000`, { cache: "no-store" }).then(arr).catch(() => []);
    Promise.all([g("products"), g("purchases"), g("sales"), g("returns"), g("customers"), fetch("/api/walking").then(arr).catch(() => [])]).then(([p, pu, s, r, c, w]) => {
      setProducts(p); setPurchases(pu); setSales(s); setReturns(r); setCustomers(c); setWalking(w); setLoading(false);
    });
    try { const x = new URLSearchParams(window.location.search).get("product"); if (x) setPid(x); } catch {}
  }, []);

  const hits = useMemo(() => (q.trim() ? searchProducts(products, q).slice(0, 12) : []), [q, products]);
  const prod = products.find((p) => String(p._id) === pid);

  const rows = useMemo<Row[]>(() => {
    if (!prod) return [];
    const id = String(prod._id), nm = String(prod.name || "").trim().toLowerCase();
    const same = (it: any) => String(it.productId || "") === id || (!it.productId && nm && String(it.name || "").trim().toLowerCase() === nm);
    const cName = (cid: any) => customers.find((c) => String(c._id) === String(cid))?.name || "";
    const wName = (wid: any) => { const w = walking.find((x) => String(x._id) === String(wid)); return w ? `${w.name} (walking)` : ""; };
    const out: Row[] = [];
    for (const p of purchases) {
      if (p.status === "cancelled") continue;
      for (const it of p.items || []) if (same(it)) {
        const qty = Number(it.qty) || 0, rate = Number(it.costPrice ?? it.cost ?? it.price ?? 0);
        const local = p.kind === "LOCAL";
        out.push({ date: p.createdAt, type: local ? "Local Purchase" : "Purchase", party: p.supplierName || (local ? cName(p.customerId) : "") || "-", invoice: p.invoiceNo || p.suppRef || "-", qty, rate, amount: qty * rate, dir: 1 });
      }
    }
    for (const s of sales) {
      if (s.status === "cancelled") continue;
      for (const it of s.items || []) if (same(it)) {
        const qty = Number(it.qty) || 0, rate = Number(it.price) || 0;
        out.push({ date: s.createdAt, type: "Sale", party: s.customerName || cName(s.customerId) || wName(s.walkingId) || "Walking / Cash", invoice: s.invoiceNo || "-", qty, rate, amount: qty * rate, dir: -1 });
      }
    }
    for (const r of returns) {
      if (String(r.productId || "") !== id) continue;
      const qty = Number(r.qty) || 0, amount = Number(r.amount) || 0;
      if (r.type === "SALE_RETURN") {
        const sale = sales.find((s) => String(s._id) === String(r.saleId));
        out.push({ date: r.createdAt, type: "Sale Return", party: (sale && (sale.customerName || cName(sale.customerId) || wName(sale.walkingId))) || "Walking / Cash", invoice: `${r.returnNo || ""} (${r.invoiceNo || ""})`, qty, rate: qty ? amount / qty : 0, amount, dir: 1 });
      } else if (r.type === "PURCHASE_RETURN") {
        const pu = purchases.find((x) => String(x._id) === String(r.purchaseId));
        out.push({ date: r.createdAt, type: "Purchase Return", party: (pu && pu.supplierName) || "-", invoice: `${r.returnNo || ""} (${r.invoiceNo || ""})`, qty, rate: qty ? amount / qty : 0, amount, dir: -1 });
      }
    }
    return out.sort((a, b) => +new Date(a.date) - +new Date(b.date));
  }, [prod, purchases, sales, returns, customers, walking]);

  // Running stock (shuru se) — purane se naye tak
  const withBal = useMemo(() => { let bal = Number(prod?.openingQty || 0); return rows.map((r) => ({ ...r, bal: (bal += r.dir * r.qty) })); }, [rows, prod]);
  const shown = withBal.filter((r) => !only || r.type === only).reverse();
  const sum = (t: string[], f: (r: Row) => number) => rows.filter((r) => t.includes(r.type)).reduce((a, r) => a + f(r), 0);

  const parties = useMemo(() => {
    const m = new Map<string, { type: string; qty: number; amount: number; last: any }>();
    for (const r of rows.filter((x) => x.type === "Purchase" || x.type === "Local Purchase" || x.type === "Sale")) {
      const k = `${r.type === "Sale" ? "Sale" : "Purchase"}|${r.party}`; const o = m.get(k) || { type: r.type === "Sale" ? "Sale" : "Purchase", qty: 0, amount: 0, last: r.date };
      o.qty += r.qty; o.amount += r.amount; if (+new Date(r.date) > +new Date(o.last)) o.last = r.date; m.set(k, o);
    }
    return [...m.entries()].map(([k, v]) => ({ party: k.split("|").slice(1).join("|"), ...v })).sort((a, b) => b.qty - a.qty);
  }, [rows]);

  const th: React.CSSProperties = { textAlign: "left", padding: "6px 8px", borderBottom: "2px solid #8886", whiteSpace: "nowrap" };
  const td: React.CSSProperties = { padding: "5px 8px", borderBottom: "1px solid #8883", whiteSpace: "nowrap" };

  return (
    <main className="shell">
      <div className="nav"><Link href="/">← Dashboard</Link><Link href="/stock">Stock</Link><Link href="/ledger">Ledger</Link></div>
      <h1>🔎 Item History</h1>
      <p style={{ opacity: .75 }}>Ek item ki poori detail: kis supplier se kab kitna liya, kis customer ko kab kitna becha — invoice, date aur ledger type ke saath.</p>
      <div className="panel" style={{ position: "relative" }}>
        <input className="input" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={loading ? "Data load ho raha hai..." : "Item ka naam / model / SKU likhein"} />
        {hits.length > 0 && <div className="panel" style={{ padding: 4, marginTop: 4 }}>
          {hits.map((p) => <button key={p._id} className="card" style={{ display: "block", width: "100%", textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} onClick={() => { setPid(String(p._id)); setQ(""); setOnly(""); }}>{p.name} <small style={{ opacity: .7 }}>• stock {p.stock ?? 0}</small></button>)}
        </div>}
      </div>

      {prod && <>
        <div className="panel">
          <h2 style={{ display: "block", margin: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={prod.name}>{prod.name}</h2>
          <p style={{ margin: "4px 0", opacity: .75 }}>{[prod.brand, prod.model, prod.category, prod.sku].filter(Boolean).join(" • ")}</p>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <span>Maujooda stock: <b>{prod.stock ?? 0}</b></span>
            <span>Opening: <b>{prod.openingQty ?? 0}</b></span>
            <span>Total kharida: <b>{sum(["Purchase", "Local Purchase"], (r) => r.qty)}</b> (Rs. {money(sum(["Purchase", "Local Purchase"], (r) => r.amount))})</span>
            <span>Total becha: <b>{sum(["Sale"], (r) => r.qty)}</b> (Rs. {money(sum(["Sale"], (r) => r.amount))})</span>
          </div>
        </div>

        {parties.length > 0 && <div className="panel" style={{ overflowX: "auto" }}>
          <h2 style={{ display: "block" }}>Kis se liya / Kis ko becha (khulasa)</h2>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>Type</th><th style={th}>Supplier / Customer</th><th style={{ ...th, textAlign: "right" }}>Qty</th><th style={{ ...th, textAlign: "right" }}>Amount</th><th style={th}>Akhri date</th></tr></thead>
            <tbody>{parties.map((p, i) => <tr key={i}><td style={td}><span style={{ color: p.type === "Sale" ? COLOR.Sale : COLOR.Purchase, fontWeight: 700 }}>{p.type === "Sale" ? "Sale" : "Purchase"}</span></td><td style={td}>{p.party}</td><td style={{ ...td, textAlign: "right" }}>{p.qty}</td><td style={{ ...td, textAlign: "right" }}>{money(p.amount)}</td><td style={td}>{fmt(p.last)}</td></tr>)}</tbody>
          </table>
        </div>}

        <div className="panel" style={{ overflowX: "auto" }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
            <button className={`btn ${!only ? "green" : ""}`} onClick={() => setOnly("")}>Sab ({rows.length})</button>
            {TYPES.map((t) => <button key={t} className={`btn ${only === t ? "green" : ""}`} onClick={() => setOnly(only === t ? "" : t)}>{t} ({rows.filter((r) => r.type === t).length})</button>)}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead><tr><th style={th}>Date</th><th style={th}>Ledger Type</th><th style={th}>Supplier / Customer</th><th style={th}>Invoice</th><th style={{ ...th, textAlign: "right" }}>Qty</th><th style={{ ...th, textAlign: "right" }}>Rate</th><th style={{ ...th, textAlign: "right" }}>Amount</th><th style={{ ...th, textAlign: "right" }}>Stock baad</th></tr></thead>
            <tbody>{shown.map((r, i) => <tr key={i}>
              <td style={td}>{fmt(r.date)}</td>
              <td style={td}><span style={{ background: COLOR[r.type], color: "#fff", borderRadius: 10, padding: "1px 8px", fontSize: 12 }}>{r.type}</span></td>
              <td style={td}>{r.party}</td><td style={td}>{r.invoice}</td>
              <td style={{ ...td, textAlign: "right", color: r.dir > 0 ? "#16a34a" : "#dc2626", fontWeight: 700 }}>{r.dir > 0 ? "+" : "−"}{r.qty}</td>
              <td style={{ ...td, textAlign: "right" }}>{money(r.rate)}</td><td style={{ ...td, textAlign: "right" }}>{money(r.amount)}</td><td style={{ ...td, textAlign: "right" }}>{(r as any).bal}</td>
            </tr>)}</tbody>
          </table>
          {!shown.length && <p>Is item ki koi entry nahi mili.</p>}
          <p style={{ opacity: .6, fontSize: 12 }}>&quot;Stock baad&quot; opening se shuru ho kar in entries se bana hai; damage/adjustment ki wajah se maujooda stock se farq ho sakta hai.</p>
        </div>
      </>}
    </main>
  );
}
