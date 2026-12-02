"use client";

import { useEffect, useState } from "react";
import styles from "./notebook.module.css";
import { suggestParts } from "@/lib/partMatch";
import { notify } from "@/lib/toast";
import { useBill } from "@/lib/useBill";
import { calcRates } from "@/lib/billSettings";

type Part = { productId: string; name: string; qty: number; price?: number };

// Parts promised to one repair: shows reserved / fitted state and lets staff add or remove parts.
export default function RepairParts({ repair, onSaved }: { repair: any; onSaved: () => void | Promise<void> }) {
  const [products, setProducts] = useState<any[]>([]);
  const [holds, setHolds] = useState<Record<string, any[]>>({});
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const bill = useBill();
  const [mStep, setMStep] = useState(0); // 0 band, 1 naam, 2 cost, 3 rate
  const [mVal, setMVal] = useState({ name: "", cost: "", price: "" });
  const misc: { name: string; qty: number; cost: number; price: number }[] = Array.isArray(repair.miscParts) ? repair.miscParts : [];
  async function saveMisc(next: any[]) {
    setBusy(true);
    try {
      const r = await fetch("/api/repairs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: repair._id, miscParts: next }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Misc item save nahi hua.");
      await onSaved();
    } catch (e: any) { notify(e?.message || "Misc item save nahi hua.", { kind: "danger" }); } finally { setBusy(false); }
  }
  async function patchTotal(v: number) {
    setBusy(true);
    try {
      const r = await fetch("/api/repairs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: repair._id, totalBill: v }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Total Bill save nahi hua.");
      await onSaved();
    } catch (e: any) { notify(e?.message || "Total Bill save nahi hua.", { kind: "danger" }); } finally { setBusy(false); }
  }
  function miscNext() {
    if (mStep === 1 && !mVal.name.trim()) return;
    if (mStep < 3) { setMStep(mStep + 1); return; }
    void saveMisc([...misc, { name: mVal.name.trim(), qty: 1, cost: Number(mVal.cost) || 0, price: Number(mVal.price) || 0 }]);
    setMVal({ name: "", cost: "", price: "" }); setMStep(0);
  }
  const parts: Part[] = Array.isArray(repair.parts) ? repair.parts : [];
  const billed = Boolean(repair.billedSaleId);
  const locked = repair.status === "READY" || repair.status === "DELIVERED";
  const editable = !billed && ["RECEIVED", "IN_REPAIR", "READY", "DELIVERED"].includes(repair.status); // Delivered (bill se pehle) mein bhi galat part badal sakte hain

  useEffect(() => {
    fetch("/api/data?collection=products&limit=20000").then((r) => r.json()).then((d) => setProducts(Array.isArray(d) ? d : [])).catch(() => {});
    fetch(`/api/reservations?exclude=${encodeURIComponent(repair._id)}`).then((r) => r.json()).then((d) => setHolds(d && !d.error ? d : {})).catch(() => {});
  }, [repair._id, repair.parts]);

  const stockOf = (id: string) => Number(products.find((p) => String(p._id) === id)?.stock || 0);
  const othersOf = (id: string) => (holds[id] || []).reduce((n, h) => n + Number(h.qty || 0), 0);
  const have = new Set(parts.map((p) => p.productId));
  const suggestions = suggestParts(products, repair.model || "", repair.fault || "").filter((p) => !have.has(String(p._id)));
  const matches = q.trim().length >= 2 ? products.filter((p) => !have.has(String(p._id)) && `${p.name || ""} ${p.code || ""} ${p.barcode || ""}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];

  async function save(next: Part[]) {
    setBusy(true);
    try {
      const r = await fetch("/api/repairs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: repair._id, parts: next }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Parts save nahi hue.");
      await onSaved();
    } catch (e: any) { notify(e?.message || "Parts save nahi hue.", { kind: "danger" }); } finally { setBusy(false); }
  }
  function add(p: any) {
    const av = Number(p.stock || 0) - othersOf(String(p._id));
    if (av < 1) notify(`${p.name}: available 0 hai${(holds[String(p._id)] || []).length ? `, ${(holds[String(p._id)] || []).map((h) => h.token).join(", ")} ke liye reserved` : ""}.`, { title: "Part available nahi", kind: "warning" });
    setQ("");
    void save([...parts, { productId: String(p._id), name: String(p.name || ""), qty: 1 }]);
  }

  return <section className={`${styles.panel} ${styles.noPrint}`}>
    <h2>Parts / Stock</h2>
    {billed && <p style={{ color: "#4ade80" }}>✔ Bill ho chuki hai{repair.billedInvoiceNo ? `: ${repair.billedInvoiceNo}` : ""} — parts stock se kat chuke hain.</p>}
    {!billed && repair.status === "DELIVERED" && <p style={{ color: "#fbbf24" }}>Mobile deliver ho chuka hai magar bill nahi bana — galat part yahan se badal sakte hain.</p>}
    {!billed && locked && repair.status !== "DELIVERED" && <p style={{ color: "#fbbf24" }}>🔒 Parts is mobile par lag chuke hain ({repair.status}). New Sale mein bill karte hi stock se katenge; tab tak koi aur sale nahi kar sakta.</p>}
    {!billed && !locked && parts.length > 0 && <p className={styles.muted}>Parts reserve hain. Mark Ready karte hi ye lock ho jayenge.</p>}
    {parts.length === 0 && <p className={styles.muted}>Is repair ke liye koi part reserve nahi.</p>}
    {parts.map((p) => { const left = stockOf(p.productId) - othersOf(p.productId); return <div key={p.productId} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "4px 0" }}>
      <b>{p.name}</b><span className={styles.muted}>× {p.qty}</span>
      <span style={{ color: left >= p.qty ? "#4ade80" : "#f87171" }}>Stock {stockOf(p.productId)}{othersOf(p.productId) ? ` (doosri repairs: ${othersOf(p.productId)})` : ""}</span>
      {(() => { const pr = products.find((x) => String(x._id) === p.productId); const cost = Number(pr?.costPrice || 0), rate = p.price ?? Number(pr?.price ?? pr?.salePrice ?? pr?.retailPrice ?? 0); const auto = calcRates(cost, String(pr?.category || ""), bill).retail;
        return <><span className={styles.muted}>Cost Rs. {cost}</span>
          {editable ? <label className={styles.muted}>Rate Rs. <input key={`${p.productId}-${rate}`} type="number" min="0" defaultValue={rate} style={{ width: 90 }} data-no-nav="1" disabled={busy} onFocus={(e) => e.target.select()} onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0 && v !== rate) void save(parts.map((x) => x.productId === p.productId ? { ...x, price: v } : x)); }} /></label> : <span className={styles.muted}>Rate Rs. {rate}</span>}
          {editable && auto && Number(auto) !== rate && <button type="button" className={styles.buttonSecondary} disabled={busy} title="Settings ke Auto Rate se" onClick={() => void save(parts.map((x) => x.productId === p.productId ? { ...x, price: Number(auto) } : x))}>Auto {auto}</button>}</>; })()}
      {editable && <button type="button" className={styles.buttonSecondary} disabled={busy} onClick={() => void save(parts.filter((x) => x.productId !== p.productId))}>Hatayen</button>}
    </div>; })}

    {(() => {
      const rateOf = (p: Part) => p.price ?? Number(products.find((x) => String(x._id) === p.productId)?.price ?? 0);
      const costOf = (p: Part) => Number(products.find((x) => String(x._id) === p.productId)?.costPrice || 0);
      const total = parts.reduce((a, p) => a + rateOf(p) * p.qty, 0) + misc.reduce((a, m) => a + Number(m.price || 0) * Number(m.qty || 1), 0);
      const cost = parts.reduce((a, p) => a + costOf(p) * p.qty, 0) + misc.reduce((a, m) => a + Number(m.cost || 0) * Number(m.qty || 1), 0);
      if (!parts.length && !misc.length) return null;
      const bt = Number(repair.totalBill ?? repair.agreedRate ?? 0);
      return <div style={{ margin: "8px 0", padding: "8px 10px", border: "1px solid #4b5d8a", borderRadius: 8, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
        <span>🧮 <b>Items Total (rates): Rs. {Math.round(total)}</b></span>
        <span className={styles.muted}>Cost Rs. {Math.round(cost)} · Munafa Rs. {Math.round(total - cost)}</span>
        <span className={styles.muted}>Repair Total Bill: Rs. {bt}</span>
        {!billed && Math.round(total) > 0 && Math.round(total) !== bt && <button type="button" className={styles.button} disabled={busy} onClick={() => { if (window.confirm(`Repair ka Total Bill Rs. ${bt} se badal kar Rs. ${Math.round(total)} kar dein?${Number(repair.paid || 0) > 0 ? `\n(Advance Rs. ${repair.paid} pehle se jama hai, baqi khud hisab ho jayega.)` : ""}`)) void patchTotal(Math.round(total)); }}>Total Bill = Rs. {Math.round(total)} karein</button>}
      </div>;
    })()}
    {editable && suggestions.length > 0 && <div style={{ marginTop: 6 }}><span className={styles.muted}>Suggestions: </span>{suggestions.map((p) => <button type="button" key={p._id} className={styles.buttonSecondary} style={{ margin: "2px 4px 2px 0" }} disabled={busy} onClick={() => add(p)}>＋ {p.name} ({Number(p.stock || 0) - othersOf(String(p._id))})</button>)}</div>}
    {editable && <div style={{ marginTop: 6, marginRight: 14, display: "inline-block", verticalAlign: "top" }}><input data-no-nav="1" placeholder="Part dhoondein (naam / code)…" value={q} onChange={(e) => setQ(e.target.value)} />
      {matches.map((p) => <button type="button" key={p._id} className={styles.buttonSecondary} style={{ display: "block", margin: "2px 0" }} onClick={() => add(p)}>＋ {p.name} · Stock {Number(p.stock || 0)}</button>)}</div>}
    {misc.map((m, i) => <div key={i} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "4px 0" }}><b>🧩 {m.name}</b><span className={styles.muted}>Cost Rs. {m.cost} · Rate Rs. {m.price}</span>{editable && <button type="button" className={styles.buttonSecondary} disabled={busy} onClick={() => void saveMisc(misc.filter((_, k) => k !== i))}>Hatayen</button>}</div>)}
    {editable && <div style={{ marginTop: 6, display: "inline-flex", verticalAlign: "top", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      {mStep === 0 ? <button type="button" className={styles.buttonSecondary} onClick={() => setMStep(1)}>🧩 Misc Item</button> : <>
        <b>{mStep === 1 ? "Item name" : mStep === 2 ? "Item cost" : "Item rate"}:</b>
        <input autoFocus key={mStep} data-no-nav="1" style={{ width: mStep === 1 ? 220 : 110 }} inputMode={mStep === 1 ? "text" : "decimal"} value={mStep === 1 ? mVal.name : mStep === 2 ? mVal.cost : mVal.price} onChange={(e) => setMVal({ ...mVal, [mStep === 1 ? "name" : mStep === 2 ? "cost" : "price"]: mStep === 1 ? e.target.value : e.target.value.replace(/[^\d.]/g, "") })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); miscNext(); } else if (e.key === "Escape") setMStep(0); }} />
        <button type="button" className={styles.button} disabled={busy} onClick={miscNext}>{mStep < 3 ? "Agla ➜" : "✔ Add"}</button>
        <button type="button" className={styles.buttonSecondary} onClick={() => { setMStep(0); setMVal({ name: "", cost: "", price: "" }); }}>✕</button></>}
    </div>}
  </section>;
}
