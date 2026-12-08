"use client";
// Repair page se seedha sale invoice (New Sale par jaye baghair). New Sale ka apna raasta bilkul wesa hi hai.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import styles from "./notebook.module.css";
import SaleReceipt from "../components/SaleReceipt";
import ShareBtns from "../components/ShareBtns";
import { useThermalFit } from "@/lib/thermalFit";
import { notify } from "@/lib/toast";
import { billText } from "@/lib/billText";

const money = (n: unknown) => Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 });
type Line = { name: string; qty: number; cost: number; price: number; productId?: string; misc?: boolean };

export default function RepairSale({ repair, onSaved }: { repair: any; onSaved: () => void | Promise<void> }) {
  const [products, setProducts] = useState<any[]>([]);
  const [payMode, setPayMode] = useState<"paid" | "credit" | "partial">("paid");
  const [partial, setPartial] = useState("");
  const [method, setMethod] = useState("Cash");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const [savedNo, setSavedNo] = useState("");
  const [mode, setMode] = useState<"view" | "share">("view");
  const [dlg, setDlg] = useState<null | { resolve: (i: number) => void }>(null);
  useThermalFit(".receipt", "saleReceiptPage", 72, !!done);

  useEffect(() => { fetch("/api/data?collection=products&limit=20000").then((r) => r.json()).then((d) => setProducts(Array.isArray(d) ? d : [])).catch(() => {}); }, [repair._id]);
  // Print ke waqt sirf bill chhapay
  useEffect(() => {
    const on = () => document.body.classList.add("rsPrinting"), off = () => document.body.classList.remove("rsPrinting");
    window.addEventListener("beforeprint", on); window.addEventListener("afterprint", off);
    return () => { window.removeEventListener("beforeprint", on); window.removeEventListener("afterprint", off); off(); };
  }, []);

  const lines: Line[] = [
    ...(Array.isArray(repair.parts) ? repair.parts : []).filter((x: any) => x && x.name).map((x: any) => {
      const prod = products.find((p) => String(p._id) === String(x.productId));
      const price = x.price !== undefined && x.price !== null && Number.isFinite(Number(x.price)) ? Number(x.price) : Number(prod?.price ?? prod?.salePrice ?? prod?.retailPrice ?? 0);
      return { name: String(x.name), qty: Math.max(1, Number(x.qty || 1)), cost: Number(prod?.costPrice || 0), price, ...(prod ? { productId: String(prod._id) } : {}) };
    }),
    ...(Array.isArray(repair.miscParts) ? repair.miscParts : []).map((m: any) => ({ name: String(m.name), qty: Math.max(1, Number(m.qty || 1)), cost: Number(m.cost || 0), price: Number(m.price || 0), misc: true })),
  ];
  const itemsTotal = lines.reduce((a, l) => a + l.price * l.qty, 0), itemsCost = lines.reduce((a, l) => a + l.cost * l.qty, 0);
  const advance = Number(repair.paid || 0), baqi = Math.max(0, Number(repair.totalBill || 0) - advance);
  const paidNow = payMode === "paid" ? baqi : payMode === "credit" ? 0 : Math.min(baqi, Math.max(0, Number(partial || 0)));

  const ask = () => new Promise<number>((resolve) => setDlg({ resolve: (i) => { setDlg(null); resolve(i); } }));

  async function save() {
    if (busy || savedNo) return;
    if (baqi <= 0) return notify("Is repair ka koi baqi bill nahi (Total Bill − Advance = 0). Pehle Total Bill theek karein.", { kind: "warning" });
    if (payMode !== "paid" && !repair.customerId && !window.confirm("Walking customer: baqi sirf Notebook > Repair Khata mein dikhega. Jari rakhein?")) return;
    setBusy(true);
    try {
      let invoiceNo = ""; try { const r = await fetch("/api/counters?type=sale", { cache: "no-store" }); const d = await r.json(); invoiceNo = r.ok && d.next ? String(d.next) : ""; } catch {}
      const sum0 = itemsTotal;
      const base = baqi < sum0 ? { price: baqi, itemPrice: baqi, repairFee: 0 } : { price: baqi, itemPrice: sum0, repairFee: baqi - sum0 };
      const parts = lines.map((l) => ({ name: l.name, qty: l.qty, cost: l.cost, price: l.price, ...(l.productId ? { productId: l.productId } : {}), ...(l.misc ? { misc: true } : {}) }));
      const items = [{ productId: null, name: `Repair ${repair.tokenNo} · ${repair.model}`, parts, ...base, repairName: String(repair.customerName || ""), repairPhone: String(repair.customerPhone || ""), qty: 1, category: "Repair", isMisc: true, barcode: repair.tokenNo, remarks: [repair.fault, repair.remarks].filter(Boolean).join(" · ").slice(0, 120), repairId: String(repair._id) }];
      const remainingNow = Math.max(0, baqi - paidNow), custId = repair.customerId ? String(repair.customerId) : "";
      const sale = {
        invoiceNo, saleType: custId ? "customer" : "cash", priceLevel: "0", type: remainingNow > 0 ? "CREDIT" : "CASH",
        customerId: custId || null, cashRef: custId ? null : "WALKING CUSTOMER", custRef: null, remarks: null, salesman: "admin",
        date: new Date().toISOString().slice(0, 10), items, subtotal: baqi, freight: 0, discountPct: 0, discountAmount: 0, lineDiscountAmount: 0,
        salesTaxPct: 0, salesTaxValue: 0, grandTotal: baqi, total: baqi, netTotal: baqi, paid: paidNow, remaining: remainingNow,
        paymentMethod: method, status: remainingNow > 0 ? "credit" : "paid", createdAt: new Date().toISOString(),
      };
      const res = await fetch("/api/sales/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sale) });
      const saved = await res.json();
      if (!res.ok) throw new Error(saved.error || "Sale save nahi hui.");
      const obj = { ...sale, ...saved, customerName: String(repair.customerName || "") };
      setSavedNo(String(obj.invoiceNo || "saved")); // repair page reload tab karte hain jab aap bill band karein (warna ye panel beech mein ghayab ho jata)
      const c = await ask(); // 0 print, 1 whatsapp png, 2 view bill, 3 no
      if (c >= 0 && c <= 2) { setMode(c === 1 ? "share" : "view"); setDone(obj); if (c === 0) window.setTimeout(() => window.print(), 500); }
      else { notify(`Sale ${obj.invoiceNo || ""} save ho gayi.`, { kind: "success" }); await onSaved(); }
    } catch (e: any) { notify(e?.message || "Sale save nahi hui.", { kind: "danger" }); } finally { setBusy(false); }
  }

  const btn: React.CSSProperties = { padding: "10px 16px", borderRadius: 8, border: "1px solid #475569", background: "#1e293b", color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 15 };
  return <>
    <style>{`@media print{body.rsPrinting>*:not(.rsOverlay){display:none!important}.rsOverlay{position:static!important;overflow:visible!important;background:#fff!important}}`}</style>
    <section className={`${styles.panel} ${styles.noPrint}`}>
      <h2>🧾 Sale Invoice (yahin se)</h2>
      <p className={styles.muted}>New Sale par jaye baghair yahin bill banayein. Cost aur rate niche nazar aate hain (rate Parts / Stock ke upar wale box se badlein). New Sale ka raasta pehle jaisa maujood hai.</p>
      <div style={{ overflowX: "auto" }}><table style={{ width: "100%", fontSize: 13 }}><thead><tr><th align="left">Item</th><th>Qty</th><th align="right">Cost</th><th align="right">Rate</th><th align="right">Total</th></tr></thead><tbody>
        {lines.map((l, i) => <tr key={i}><td>{l.misc ? "🧩 " : ""}{l.name}</td><td align="center">{l.qty}</td><td align="right">{money(l.cost)}</td><td align="right">{money(l.price)}</td><td align="right">{money(l.price * l.qty)}</td></tr>)}
        {!lines.length && <tr><td colSpan={5} className={styles.muted}>Koi part nahi: bill sirf repair ke Total Bill ka banega.</td></tr>}
      </tbody></table></div>
      <p style={{ margin: "8px 0" }}>Items Total Rs. <b>{money(itemsTotal)}</b> · Cost Rs. {money(itemsCost)} · Munafa Rs. {money(itemsTotal - itemsCost)}<br />
        Repair Total Bill Rs. {money(repair.totalBill)} − Advance Rs. {money(advance)} = <b>Bill Rs. {money(baqi)}</b></p>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", margin: "8px 0" }}>
        <label><input type="radio" checked={payMode === "paid"} onChange={() => setPayMode("paid")} /> ✅ Payment mil gayi (Paid)</label>
        <label><input type="radio" checked={payMode === "credit"} onChange={() => setPayMode("credit")} /> ⏳ Remaining / Baqi</label>
        <label><input type="radio" checked={payMode === "partial"} onChange={() => setPayMode("partial")} /> Kuch mila</label>
        {payMode === "partial" && <input type="number" min="0" max={baqi} placeholder="Mili raqam" value={partial} onChange={(e) => setPartial(e.target.value)} style={{ width: 120 }} data-no-nav="1" />}
        {payMode !== "credit" && <select value={method} onChange={(e) => setMethod(e.target.value)}>{["Cash", "JazzCash", "Easypaisa", "Raast", "NayaPay", "Bank", "Other"].map((m) => <option key={m}>{m}</option>)}</select>}
        <span className={styles.muted}>Mile: Rs. {money(paidNow)} · Baqi: Rs. {money(Math.max(0, baqi - paidNow))}</span>
      </div>
      <button type="button" className={styles.button} disabled={busy || !!savedNo} onClick={() => void save()}>{busy ? "Saving…" : savedNo ? `✔ Saved ${savedNo}` : "💾 Save Sale Invoice"}</button>{" "}
      <a className={styles.buttonSecondary} href={`/pos?repair=${encodeURIComponent(String(repair._id))}`}>New Sale mein kholein</a>
    </section>

    {dlg && createPortal(<div className="no-print" style={{ position: "fixed", inset: 0, zIndex: 10000, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div style={{ background: "#0f172a", color: "#fff", border: "1px solid #22d3ee", borderRadius: 12, padding: 18, maxWidth: 420, width: "100%", textAlign: "center" }}>
        <h3 style={{ margin: "0 0 12px" }}>Do You Want To Print Invoice?</h3>
        <div style={{ display: "grid", gap: 8 }}>
          <button style={{ ...btn, background: "#15803d" }} onClick={() => dlg.resolve(0)}>🖨 Yes (Print)</button>
          <button style={btn} onClick={() => dlg.resolve(1)}>📲 WhatsApp PNG Share</button>
          <button style={btn} onClick={() => dlg.resolve(2)}>🧾 View Bill</button>
          <button style={btn} onClick={() => dlg.resolve(3)}>No</button>
        </div>
      </div></div>, document.body)}

    {done && createPortal(<div className="rsOverlay" style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#0b1220", overflow: "auto", padding: 10 }}>
      <div className="no-print" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10 }}>
        <button style={btn} onClick={() => { setDone(null); void onSaved(); }}>← Back to Repair</button>
        <button style={{ ...btn, background: "#15803d" }} onClick={() => window.print()}>🖨 Print</button>
        <Link href="/pos" style={{ ...btn, textDecoration: "none" }}>➕ New Sale</Link>
        <Link href="/" style={{ ...btn, textDecoration: "none" }}>Dashboard</Link>
      </div>
      <div className="no-print" style={{ margin: "0 auto 10px", padding: 12, maxWidth: 420, textAlign: "center", border: "1px solid #22d3ee", borderRadius: 12, color: "#fff" }}>
        <h2 style={{ margin: "0 0 6px" }}>{mode === "share" ? "📲 Bill share karein" : "Bill"}</h2>
        <p style={{ margin: "0 0 8px", opacity: .8, fontSize: 13 }}>Invoice {done.invoiceNo} · Rs. {money(done.total ?? done.netTotal)}</p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}><ShareBtns target=".receipt" name={`Invoice-${done.invoiceNo || "sale"}`} text={billText(done)} className="btn green" white={false} /></div>
      </div>
      <SaleReceipt sale={done} customerName={repair.customerName} customerPhone={repair.customerPhone} thermal />
    </div>, document.body)}
  </>;
}
