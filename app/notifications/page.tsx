"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import NotifSettings from "../components/NotifSettings";
import { KINDS, loadPrefs } from "@/lib/notifPrefs";

type Alert = { id: string; kind: string; level: string; title: string; body: string; href: string; count: number };
type Ev = { id: string; kind: string; level: string; title: string; body: string; href: string; at: string; read: boolean };
const ico = Object.fromEntries(KINDS.map(([k, i]) => [k, i]));
const col = (l: string) => (l === "error" ? "#ef4444" : l === "warn" ? "#f59e0b" : "#3b82f6");
const when = (v: string) => { const d = new Date(v); return isNaN(+d) ? "" : d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); };

export default function Notifications() {
  const [alerts, setAlerts] = useState<Alert[]>([]), [events, setEvents] = useState<Ev[]>([]), [err, setErr] = useState(""), [loading, setLoading] = useState(true), [only, setOnly] = useState<"all" | "unread">("all"), [admin, setAdmin] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/notifications", { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error);
      const p = loadPrefs(); setAlerts((d.alerts || []).filter((a: Alert) => p.kinds[a.kind] !== false)); setEvents(d.events || []); setErr("");
    } catch (e: any) { setErr(e.message || "Load nahi hua."); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); const id = setInterval(load, 60000); fetch("/api/auth/session").then((r) => r.json()).then((d) => setAdmin(d?.role === "ADMIN")).catch(() => {}); return () => clearInterval(id); }, [load]);
  const post = async (b: any) => { await fetch("/api/notifications", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); window.dispatchEvent(new Event("na-notif-changed")); await load(); };
  const shown = events.filter((e) => only === "all" || !e.read);
  return <main className="shell">
    <div className="nav"><Link href="/">← Dashboard</Link><Link href="/settings">⚙️ Settings</Link></div>
    <h1>🔔 Task / Notification Box</h1>
    {err && <p style={{ color: "#f87171" }}>{err}</p>}
    <div className="panel"><h2>📌 Abhi karne wale kaam</h2>
      {loading ? <p>Loading…</p> : !alerts.length ? <p style={{ opacity: .75 }}>✅ Koi kaam baqi nahi. Sab theek hai.</p> :
        <div style={{ display: "grid", gap: 8 }}>{alerts.map((a) => <Link key={a.id} href={a.href} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", borderRadius: 12, border: `1px solid ${col(a.level)}`, borderLeftWidth: 5, textDecoration: "none", color: "inherit" }}>
          <span style={{ fontSize: 24 }}>{ico[a.kind] || "🔔"}</span><span style={{ flex: 1 }}><b>{a.title}</b><br /><small style={{ opacity: .75 }}>{a.body}</small></span><span style={{ opacity: .5, fontSize: 22 }}>›</span></Link>)}</div>}
      <p style={{ opacity: .6, fontSize: 12.5, marginTop: 8 }}>Ye khud hat jate hain jab masla hal ho jaye.</p>
    </div>
    <div className="panel"><div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><h2 style={{ margin: 0, flex: 1 }}>📨 Khabrein</h2>
      <button type="button" className={"btn" + (only === "unread" ? " green" : "")} onClick={() => setOnly(only === "all" ? "unread" : "all")}>{only === "all" ? "Sirf unread" : "Sab dikhayein"}</button>
      <button type="button" className="btn" onClick={() => void post({ action: "readAll" })}>✔ Sab parh liye</button>
      {admin && <button type="button" className="btn" onClick={() => { if (confirm("Saari purani khabrein saaf karein?")) void post({ action: "clear" }); }}>🗑 Saaf</button>}</div>
      {!shown.length ? <p style={{ opacity: .75 }}>{loading ? "Loading…" : "Koi khabar nahi."}</p> :
        <div style={{ display: "grid", gap: 8, marginTop: 10 }}>{shown.map((e) => <div key={e.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(148,163,184,.3)", borderLeft: `5px solid ${col(e.level)}`, opacity: e.read ? .6 : 1 }}>
          <span style={{ fontSize: 22 }}>{ico[e.kind] || "🔔"}</span>
          <span style={{ flex: 1, minWidth: 0 }}><b>{e.title}</b>{!e.read && <span style={{ background: "#ef4444", color: "#fff", borderRadius: 999, fontSize: 10, padding: "1px 6px", marginLeft: 6 }}>NEW</span>}<br /><small style={{ opacity: .8, wordBreak: "break-word" }}>{e.body}</small><br /><small style={{ opacity: .55 }}>{when(e.at)}</small></span>
          {e.href && <Link className="btn" href={e.href} onClick={() => void post({ action: "read", id: e.id })}>Kholein</Link>}
          {!e.read && <button type="button" className="btn" onClick={() => void post({ action: "read", id: e.id })}>✔</button>}
        </div>)}</div>}
    </div>
    <details style={{ marginTop: 12 }}><summary style={{ cursor: "pointer", fontWeight: 700 }}>⚙️ Is device ki notification setting</summary><NotifSettings /></details>
  </main>;
}
