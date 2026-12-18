"use client";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { PERMS } from "@/lib/perms";

type TF = { enabled: boolean; backupLeft: number; devices: { label: string; at: string; exp: number }[] };
const dt = (v: any) => { const d = new Date(v); return isNaN(+d) ? "-" : d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }); };

/** Settings → Account: apni jaankari + Two Step Verification (authenticator app). */
export default function AccountSecurity() {
  const [me, setMe] = useState<{ username: string; role: string; perms: any } | null>(null);
  const [tf, setTf] = useState<TF | null>(null);
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState(""), [pw, setPw] = useState(""), [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null), [codes, setCodes] = useState<string[] | null>(null), [busy, setBusy] = useState(false);
  const loadTf = () => fetch("/api/auth/2fa/manage", { cache: "no-store" }).then((r) => r.json()).then((d) => { if (!d.error) setTf(d); }).catch(() => {});
  useEffect(() => { fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json()).then((d) => { if (d?.authenticated) setMe({ username: d.username, role: d.role, perms: d.perms }); }).catch(() => {}); void loadTf(); }, []);
  async function act(action: string, extra: any = {}) {
    setBusy(true); setMsg(null);
    try {
      const r = await fetch("/api/auth/2fa/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...extra }) });
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Nahi hua.");
      return d;
    } catch (e: any) { setMsg({ t: e.message, ok: false }); return null; } finally { setBusy(false); }
  }
  const permNames = !me ? "" : me.perms === "all" ? "Sab kuch (Admin)" : PERMS.filter((p) => (me.perms as string[]).includes(p.key)).map((p) => p.label).join(", ") || "-";
  return <>
    <div className="panel"><h2 style={{ display: "block", fontSize: 19 }}>👤 Meri Account Information</h2>
      {me ? <div style={{ display: "grid", gridTemplateColumns: "130px 1fr", gap: "6px 12px", fontSize: 15 }}>
        <span style={{ opacity: .65 }}>Username</span><b>{me.username}</b>
        <span style={{ opacity: .65 }}>Role</span><b>{me.role === "ADMIN" ? "Admin (owner)" : "Staff"}</b>
        <span style={{ opacity: .65 }}>Access</span><span>{permNames}</span>
        <span style={{ opacity: .65 }}>Two Step</span><b>{tf ? (tf.enabled ? "✅ Chalu" : "❌ Band") : "…"}</b>
      </div> : <p>Loading…</p>}
      <p style={{ opacity: .65, fontSize: 13, marginTop: 8 }}>Kaun kis device se login hua — Settings → Login Devices mein dekhein.</p>
    </div>
    <div className="panel"><h2 style={{ display: "block", fontSize: 19 }}>🛡️ Two Step Verification (sirf POS login)</h2>
      <p style={{ opacity: .75, fontSize: 14 }}>Chalu karne ke baad kisi <b>naye device</b> par password ke saath authenticator app ka 6-digit code bhi lagega. Store (customer) login par iska koi asar nahi.</p>
      {msg && <p style={{ color: msg.ok ? "#22c55e" : "#f87171", fontWeight: 700 }}>{msg.t}</p>}
      {codes && <div style={{ background: "rgba(234,179,8,.15)", border: "1px solid #eab308", borderRadius: 10, padding: 12, margin: "8px 0" }}>
        <b>🔑 Backup codes — abhi kahin likh/screenshot kar lein (dobara nahi dikhenge)</b>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 6, marginTop: 8, fontFamily: "monospace", fontSize: 17 }}>{codes.map((c) => <span key={c}>{c}</span>)}</div>
        <p style={{ fontSize: 13, opacity: .8 }}>Phone kho jaye to inme se koi ek code, 6-digit code ki jagah, aik baar kaam aayega.</p>
        <button type="button" className="btn" onClick={() => setCodes(null)}>Maine mehfooz kar liye</button>
      </div>}
      {tf && !tf.enabled && !setup && <button type="button" className="btn green" disabled={busy} onClick={async () => { const d = await act("setup"); if (d) setSetup(d); }}>Two Step Verification chalu karein</button>}
      {setup && <div style={{ display: "grid", gap: 10, maxWidth: 420 }}>
        <p style={{ margin: 0 }}><b>1.</b> Phone par Google Authenticator ya Microsoft Authenticator kholein → "+" → QR scan karein:</p>
        <div style={{ background: "#fff", padding: 12, borderRadius: 10, width: "fit-content" }}><QRCodeSVG value={setup.uri} size={176} /></div>
        <p style={{ margin: 0, fontSize: 13, opacity: .75 }}>QR na chale to key khud likhein: <code style={{ userSelect: "all" }}>{setup.secret}</code></p>
        <p style={{ margin: 0 }}><b>2.</b> App mein jo 6-digit code aaye wo yahan likhein:</p>
        <input className="input" inputMode="numeric" placeholder="123456" value={code} onChange={(e) => setCode(e.target.value)} />
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn green" disabled={busy} onClick={async () => { const d = await act("enable", { code }); if (d) { setCodes(d.backupCodes); setSetup(null); setCode(""); setMsg({ t: "Two Step Verification chalu ho gayi.", ok: true }); void loadTf(); } }}>Verify karke chalu karein</button>
          <button type="button" className="btn" onClick={() => { setSetup(null); setCode(""); }}>Cancel</button>
        </div>
      </div>}
      {tf?.enabled && <div style={{ display: "grid", gap: 10, maxWidth: 460 }}>
        <p style={{ margin: 0 }}>✅ Chalu hai · Backup codes baqi: <b>{tf.backupLeft}</b> · Trusted devices: <b>{tf.devices.length}</b></p>
        {tf.devices.length > 0 && <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>{tf.devices.map((d, i) => <li key={i}>{d.label || "Device"} — {dt(d.at)} se, {dt(d.exp)} tak</li>)}</ul>}
        {tf.devices.length > 0 && <button type="button" className="btn" disabled={busy} onClick={async () => { if (!confirm("Sab trusted devices hata dein? Un par dobara code lagega.")) return; if (await act("forget")) { setMsg({ t: "Trusted devices hata diye.", ok: true }); void loadTf(); } }}>🧹 Trusted devices hatayein</button>}
        <input className="input" type="password" placeholder="Apna password (band karne / naye backup codes ke liye)" value={pw} onChange={(e) => setPw(e.target.value)} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn" disabled={busy || !pw} onClick={async () => { const d = await act("backup", { password: pw }); if (d) { setCodes(d.backupCodes); setPw(""); void loadTf(); } }}>🔑 Naye backup codes</button>
          <button type="button" className="btn" style={{ background: "#7f1d1d", color: "#fff" }} disabled={busy || !pw} onClick={async () => { if (!confirm("Two Step Verification band kar dein?")) return; if (await act("disable", { password: pw })) { setPw(""); setMsg({ t: "Two Step Verification band ho gayi.", ok: true }); void loadTf(); } }}>Band karein</button>
        </div>
      </div>}
    </div>
  </>;
}
