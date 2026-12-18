"use client";
import { useEffect, useState } from "react";
import { KINDS, loadPrefs, savePrefs, type Prefs } from "@/lib/notifPrefs";

/** Settings → Notifications: ye setting SIRF is device ki hai. Jis device par ON karein usi par notification aayegi. */
export default function NotifSettings() {
  const [p, setP] = useState<Prefs | null>(null), [perm, setPerm] = useState<string>("…"), [msg, setMsg] = useState("");
  useEffect(() => { setP(loadPrefs()); setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission); }, []);
  if (!p) return null;
  const upd = (n: Prefs) => { setP(n); savePrefs(n); };
  async function enablePopup() {
    if (typeof Notification === "undefined") return setMsg("Is browser mein notification popup support nahi. (iPhone par pehle site ko Home Screen par add karein.)");
    try { if ("serviceWorker" in navigator) await navigator.serviceWorker.register("/sw.js"); } catch {}
    const r = Notification.permission === "granted" ? "granted" : await Notification.requestPermission(); setPerm(r);
    if (r === "granted") { upd({ ...p!, popup: true }); setMsg("Is device par popup chalu ho gaya."); } else setMsg("Browser ne ijazat nahi di. Address bar ke 🔒 icon se Notifications ko Allow karein.");
  }
  async function test() {
    try { const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (reg && Notification.permission === "granted") await reg.showNotification("Test notification ✅", { body: "Is device par notification theek chal rahi hai.", icon: "/icon.svg" });
      else if (Notification.permission === "granted") new Notification("Test notification ✅", { body: "Is device par notification theek chal rahi hai." });
      else setMsg("Pehle popup chalu karein."); } catch { setMsg("Test nahi ho saka."); }
  }
  return <div className="panel"><h2>🔔 Notifications (sirf is device ke liye)</h2>
    <p style={{ opacity: .75, fontSize: 14 }}>Har phone / computer ki setting alag hoti hai. Jis device par aap notification chahte hain wahan ON rakhein, baqi par OFF.</p>
    <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "8px 0", fontWeight: 700 }}><input type="checkbox" checked={p.on} onChange={(e) => upd({ ...p, on: e.target.checked })} /> Is device par notifications ON</label>
    {p.on && <>
      <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "8px 0", fontWeight: 700 }}><input type="checkbox" checked={p.popup && perm === "granted"} onChange={(e) => e.target.checked ? void enablePopup() : upd({ ...p, popup: false })} /> Phone / PC par popup bhi dikhayein <small style={{ opacity: .6, fontWeight: 400 }}>(browser ki ijazat: {perm})</small></label>
      <p style={{ opacity: .7, fontSize: 13, margin: "0 0 8px" }}>Kin cheezon ki notification chahiye:</p>
      <div style={{ display: "grid", gap: 6 }}>{KINDS.map(([k, i, t]) => <label key={k} style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={p.kinds[k] !== false} onChange={(e) => upd({ ...p, kinds: { ...p.kinds, [k]: e.target.checked } })} /> {i} {t}</label>)}</div>
      <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap" }}><button type="button" className="btn" onClick={() => void test()}>🧪 Test notification</button></div>
    </>}
    {msg && <p style={{ fontWeight: 700, marginTop: 8 }}>{msg}</p>}
    <p style={{ opacity: .6, fontSize: 12.5, marginTop: 10 }}>Note: popup tab tak aata hai jab tak app (browser tab) khula ho ya background mein chal raha ho. Band app par push abhi nahi.</p>
  </div>;
}
