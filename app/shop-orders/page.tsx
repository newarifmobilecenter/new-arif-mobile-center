"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type It = { name: string; qty: number; price: number };
type O = { _id: string; orderNo: string; status: string; customerName: string; phone: string; level: string; items: It[]; total: number; note: string; source: string; createdAt: string };
const money = (n: number) => Number(n || 0).toLocaleString("en-PK");
const toIntl = (p: string) => { const d = (p || "").replace(/\D/g, ""); return d.startsWith("92") ? d : d.startsWith("0") ? "92" + d.slice(1) : d; };
const LBL: Record<string, string> = { NEW: "Naya", CONFIRMED: "Confirmed", DONE: "Poora", CANCELLED: "Cancel" };

export default function ShopOrders() {
  const [rows, setRows] = useState<O[]>([]), [st, setSt] = useState(""), [err, setErr] = useState(""), [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true); try { const r = await fetch(`/api/shop-manager/orders${st ? `?status=${st}` : ""}`, { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows(d.orders); setErr(""); } catch (e: any) { setErr(e?.message || "Load nahi hua."); } finally { setLoading(false); }
  }, [st]);
  useEffect(() => { void load(); const t = setInterval(() => void load(), 30000); return () => clearInterval(t); }, [load]);
  async function setStatus(o: O, status: string) { await fetch("/api/shop-manager/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: o._id, status }) }); void load(); }
  function wa(o: O, confirm: boolean) {
    const lines = o.items.map((i) => `• ${i.name} x${i.qty}`).join("\n");
    const t = confirm ? `Assalam o Alaikum ${o.customerName}, aap ka order ${o.orderNo} mil gaya.\n${lines}\nTotal: Rs. ${money(o.total)}\nJald tayyar karke bata dete hain. Shukriya!` : `Assalam o Alaikum ${o.customerName}, aap ke order ${o.orderNo} ke baare mein.`;
    window.open(`https://wa.me/${toIntl(o.phone)}?text=${encodeURIComponent(t)}`, "_blank");
  }
  const b: React.CSSProperties = { padding: "7px 12px", borderRadius: 8, border: "1px solid #3b82f6", background: "transparent", color: "inherit", fontWeight: 700, cursor: "pointer", fontSize: 13 };
  return <main style={{ maxWidth: 900, margin: "0 auto", padding: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}><h1 style={{ margin: 0 }}>📥 Online Orders</h1><div style={{ display: "flex", gap: 8 }}><Link href="/shop-manager" style={{ ...b, textDecoration: "none" }}>🌐 Shop Manager</Link><Link href="/" style={{ ...b, textDecoration: "none" }}>← Home</Link></div></div>
    <div style={{ display: "flex", gap: 6, margin: "12px 0", flexWrap: "wrap" }}>{[["", "Naye + Confirmed"], ["DONE", "Poore"], ["CANCELLED", "Cancel"]].map(([v, l]) => <button key={v} style={{ ...b, background: st === v ? "#2563eb" : "transparent", color: st === v ? "#fff" : "inherit" }} onClick={() => setSt(v)}>{l}</button>)}</div>
    {err && <p style={{ color: "#dc2626" }}>{err}</p>}{loading && !rows.length && <p>Loading…</p>}{!loading && !rows.length && !err && <p>Koi order nahi.</p>}
    <div style={{ display: "grid", gap: 10 }}>{rows.map((o) => <div key={o._id} style={{ border: `1px solid ${o.status === "NEW" ? "#f59e0b" : "rgba(120,160,200,.4)"}`, borderRadius: 12, padding: 12, background: "rgba(255,255,255,.06)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><b>{o.orderNo} · {o.customerName}</b><span>{LBL[o.status] || o.status} · {o.level === "1" ? "Wholesale" : "Retail"} · {o.source !== "PUBLIC" ? "Customer login" : "Online"}</span></div>
      <div style={{ fontSize: 12, opacity: .8 }}>{o.phone} · {new Date(o.createdAt).toLocaleString("en-PK")}</div>
      <ul style={{ margin: "8px 0", paddingLeft: 18 }}>{o.items.map((i, k) => <li key={k}>{i.name} × {i.qty} — Rs. {money(i.price * i.qty)}</li>)}</ul>
      {o.note && <div style={{ fontStyle: "italic", marginBottom: 6 }}>Note: {o.note}</div>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><b>Total Rs. {money(o.total)}</b>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><button style={b} onClick={() => wa(o, true)}>💬 Customer ko WhatsApp</button>
          {o.status === "NEW" && <button style={b} onClick={() => void setStatus(o, "CONFIRMED")}>Confirm</button>}
          {(o.status === "NEW" || o.status === "CONFIRMED") && <button style={b} onClick={() => void setStatus(o, "DONE")}>Poora ✔</button>}
          {o.status !== "CANCELLED" && o.status !== "DONE" && <button style={b} onClick={() => confirm("Order cancel karein?") && void setStatus(o, "CANCELLED")}>Cancel</button>}</div></div></div>)}</div>
  </main>;
}
