"use client";
import { useEffect, useMemo, useState } from "react";

type Row = { id: string; username: string; ok: boolean; ip: string; city: string; region: string; country: string; device: string; os: string; browser: string; model: string; at: string };
const when = (v: string) => { const d = new Date(v); return isNaN(+d) ? "-" : d.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }); };
const place = (r: Row) => [r.city, r.region, r.country].filter(Boolean).join(", ") || "-";
const icon = (d: string) => d === "Mobile" ? "📱" : d === "Tablet" ? "📲" : "💻";

export default function LoginDevices() {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"dev" | "log" | "bad">("dev");
  useEffect(() => { fetch("/api/login-logs", { cache: "no-store" }).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows(d); }).catch((e) => setErr(e.message || "Load nahi hua.")); }, []);
  const devices = useMemo(() => {
    const m = new Map<string, { r: Row; n: number; first: string }>();
    for (const r of (rows || []).filter((x) => x.ok)) { const k = `${r.username}|${r.device}|${r.os}|${r.browser}|${r.model}|${r.ip}`; const e = m.get(k); if (e) { e.n++; e.first = r.at; } else m.set(k, { r, n: 1, first: r.at }); }
    return Array.from(m.values());
  }, [rows]);
  const [busy, setBusy] = useState(false), [note, setNote] = useState("");
  async function act(action: "logout" | "remove" | "logoutAll", r?: Row) {
    const msg = action === "logoutAll" ? "Sab users (aap samet) logout ho jayenge aur dobara login karna hoga. Theek hai?"
      : action === "remove" ? `"${r!.username}" ko logout karke ye device (${r!.device}${r!.model ? " · " + r!.model : ""}) list se hata dein? Us user ke baqi devices bhi dobara login maangenge.`
      : `"${r!.username}" ko har device se logout karein? Dobara login par password (aur 2-Step on ho to code) lagega.`;
    if (!window.confirm(msg)) return;
    setBusy(true); setNote("");
    try {
      const res = await fetch("/api/auth/devices", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, username: r?.username, ...(action === "remove" && r ? { device: r.device, os: r.os, browser: r.browser, model: r.model, ip: r.ip } : {}) }) });
      const d = await res.json(); if (!res.ok) throw new Error(d.error || "Nahi hua");
      setNote("✔ Ho gaya. Is ka asar 15 second ke andar lag jata hai.");
      if (action === "remove") setRows((cur) => (cur || []).filter((x) => !(x.username === r!.username && x.device === r!.device && x.os === r!.os && x.browser === r!.browser && x.model === r!.model && x.ip === r!.ip)));
    } catch (e: any) { setNote("❌ " + (e?.message || "Nahi hua")); }
    setBusy(false);
  }
  const th = { textAlign: "left" as const, padding: "4px 8px", whiteSpace: "nowrap" as const }, td = { padding: "4px 8px" };
  return <div className="panel"><h2>📡 Login Devices</h2>
    <p style={{ fontSize: 13 }}>Kaun, kis device (mobile / computer) se, kis browser aur kahan se login hua. Sirf Admin ko nazar aata hai. City ka andaza internet ke address se hota hai, isliye kabhi sheher galat ho sakta hai.</p>
    {err && <p role="alert">❌ {err}</p>}
    <p style={{ fontSize: 13 }}><button type="button" className="btn" disabled={busy} onClick={() => void act("logoutAll")}>🚪 Sab ko Logout</button> {note}</p>
    {!rows && !err && <p>Load ho raha hai…</p>}
    {rows && <>
      <div style={{ display: "flex", gap: 8, margin: "6px 0" }}>
        {([["dev", `Devices (${devices.length})`], ["log", `Login History (${rows.filter((r) => r.ok).length})`], ["bad", `Nakam koshishein (${rows.filter((r) => !r.ok).length})`]] as const).map(([k, l]) => <button key={k} type="button" className="btn" onClick={() => setTab(k)} style={{ opacity: tab === k ? 1 : .6 }}>{l}</button>)}
      </div>
      <div style={{ overflow: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        {tab === "dev" && <><thead><tr>{["User", "Device", "Browser / OS", "Kahan se", "IP", "Aakhri login", "Bar", "Action"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{devices.map(({ r, n }) => <tr key={r.id} style={{ borderTop: "1px solid rgba(128,128,128,.25)" }}><td style={td}><b>{r.username}</b></td><td style={td}>{icon(r.device)} {r.device}{r.model ? ` · ${r.model}` : ""}</td><td style={td}>{r.browser} · {r.os}</td><td style={td}>{place(r)}</td><td style={td}>{r.ip || "-"}</td><td style={td}>{when(r.at)}</td><td style={td}>{n}</td><td style={{ ...td, whiteSpace: "nowrap" }}><button type="button" className="btn" disabled={busy} title="Is user ki sab sessions band; dobara login par (2-Step on ho to) code maangega" onClick={() => void act("logout", r)}>🚪 Logout</button> <button type="button" className="btn" disabled={busy} title="Logout + ye device list se hata dein" onClick={() => void act("remove", r)}>🗑 Hatao</button></td></tr>)}</tbody></>}
        {tab !== "dev" && <><thead><tr>{["Waqt", "User", "Device", "Browser / OS", "Kahan se", "IP"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.filter((r) => r.ok === (tab === "log")).slice(0, 300).map((r) => <tr key={r.id} style={{ borderTop: "1px solid rgba(128,128,128,.25)" }}><td style={td}>{when(r.at)}</td><td style={td}><b>{r.username || "-"}</b></td><td style={td}>{icon(r.device)} {r.device}{r.model ? ` · ${r.model}` : ""}</td><td style={td}>{r.browser} · {r.os}</td><td style={td}>{place(r)}</td><td style={td}>{r.ip || "-"}</td></tr>)}</tbody></>}
      </table>{((tab === "dev" && !devices.length) || (tab !== "dev" && !rows.some((r) => r.ok === (tab === "log")))) && <p>Abhi koi record nahi (naye login se banna shuru hoga).</p>}</div>
    </>}
  </div>;
}
