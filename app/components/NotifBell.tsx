"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { loadPrefs } from "@/lib/notifPrefs";

const SEEN = "na-notif-seen";
async function show(title: string, body: string, url: string) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, { body, data: { url }, icon: "/icon.svg", tag: url + title });
    else new Notification(title, { body });
  } catch {}
}

/** Header mein 🔔: badge + (agar is device par ON ho) browser notification. Page khula ho tab har 60 second check. */
export default function NotifBell() {
  const [badge, setBadge] = useState(0);
  const first = useRef(true);
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      const p = loadPrefs(); if (!p.on) { if (alive) setBadge(0); return; }
      try {
        const r = await fetch("/api/notifications", { cache: "no-store" }); if (!r.ok) return;
        const d = await r.json(); if (!alive) return;
        const alerts = (d.alerts || []).filter((a: any) => p.kinds[a.kind] !== false);
        const events = (d.events || []).filter((e: any) => !e.read && p.kinds[e.kind] !== false);
        setBadge(alerts.length + events.length);
        let seen: Record<string, number> = {}; try { seen = JSON.parse(localStorage.getItem(SEEN) || "{}"); } catch {}
        const fresh: { t: string; b: string; u: string }[] = []; const next: Record<string, number> = {};
        for (const a of alerts) { next[a.id] = a.count; if ((seen[a.id] ?? 0) < a.count) fresh.push({ t: a.title, b: a.body, u: a.href }); }
        for (const e of events) { next[e.id] = 1; if (!seen[e.id]) fresh.push({ t: e.title, b: e.body, u: e.href || "/notifications" }); }
        try { localStorage.setItem(SEEN, JSON.stringify(next)); } catch {}
        if (!first.current && p.popup) for (const f of fresh.slice(0, 3)) void show(f.t, f.b, f.u);
        first.current = false;
      } catch {}
    };
    void tick(); const id = window.setInterval(() => { if (document.visibilityState === "visible") void tick(); }, 60000);
    const re = () => void tick(); window.addEventListener("na-notif-prefs", re); window.addEventListener("focus", re); window.addEventListener("na-notif-changed", re);
    return () => { alive = false; clearInterval(id); window.removeEventListener("na-notif-prefs", re); window.removeEventListener("focus", re); window.removeEventListener("na-notif-changed", re); };
  }, []);
  return <Link href="/notifications" className="appAuthButton" aria-label="Notifications" title="Notifications / Task box" style={{ position: "relative", padding: "6px 10px" }}>🔔{badge > 0 && <span style={{ position: "absolute", top: -6, right: -6, background: "#ef4444", color: "#fff", borderRadius: 999, minWidth: 18, height: 18, fontSize: 11, fontWeight: 800, display: "grid", placeItems: "center", padding: "0 4px" }}>{badge > 99 ? "99+" : badge}</span>}</Link>;
}
