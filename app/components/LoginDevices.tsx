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
  const th = { textAlign: "left" as const, padding: "4px 8px", whiteSpace: "nowrap" as const }, td = { padding: "4px 8px" };
  return <div className="panel"><h2>📡 Login Devices</h2>
    <p style={{ fontSize: 13 }}>Kaun, kis device (mobile / computer) se, kis browser aur kahan se login hua. Sirf Admin ko nazar aata hai. City ka andaza internet ke address se hota hai, isliye kabhi sheher galat ho sakta hai.</p>
    {err && <p role="alert">❌ {err}</p>}
    {!rows && !err && <p>Load ho raha hai…</p>}
    {rows && <>
      <div style={{ display: "flex", gap: 8, margin: "6px 0" }}>
        {([["dev", `Devices (${devices.length})`], ["log", `Login History (${rows.filter((r) => r.ok).length})`], ["bad", `Nakam koshishein (${rows.filter((r) => !r.ok).length})`]] as const).map(([k, l]) => <button key={k} type="button" className="btn" onClick={() => setTab(k)} style={{ opacity: tab === k ? 1 : .6 }}>{l}</button>)}
      </div>
      <div style={{ overflow: "auto" }}><table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        {tab === "dev" && <><thead><tr>{["User", "Device", "Browser / OS", "Kahan se", "IP", "Aakhri login", "Bar"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{devices.map(({ r, n }) => <tr key={r.id} style={{ borderTop: "1px solid rgba(128,128,128,.25)" }}><td style={td}><b>{r.username}</b></td><td style={td}>{icon(r.device)} {r.device}{r.model ? ` · ${r.model}` : ""}</td><td style={td}>{r.browser} · {r.os}</td><td style={td}>{place(r)}</td><td style={td}>{r.ip || "-"}</td><td style={td}>{when(r.at)}</td><td style={td}>{n}</td></tr>)}</tbody></>}
        {tab !== "dev" && <><thead><tr>{["Waqt", "User", "Device", "Browser / OS", "Kahan se", "IP"].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{rows.filter((r) => r.ok === (tab === "log")).slice(0, 300).map((r) => <tr key={r.id} style={{ borderTop: "1px solid rgba(128,128,128,.25)" }}><td style={td}>{when(r.at)}</td><td style={td}><b>{r.username || "-"}</b></td><td style={td}>{icon(r.device)} {r.device}{r.model ? ` · ${r.model}` : ""}</td><td style={td}>{r.browser} · {r.os}</td><td style={td}>{place(r)}</td><td style={td}>{r.ip || "-"}</td></tr>)}</tbody></>}
      </table>{((tab === "dev" && !devices.length) || (tab !== "dev" && !rows.some((r) => r.ok === (tab === "log")))) && <p>Abhi koi record nahi (naye login se banna shuru hoga).</p>}</div>
    </>}
  </div>;
}
