 "use client";

import { SHOP } from "@/lib/shop";
import { FormEvent, useEffect, useState } from "react";
import styles from "./login.module.css";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const [theme, setTheme] = useState<"green" | "blue">("green");
  const [lit, setLit] = useState(true);
  const [focus, setFocus] = useState("");
  const [ticket, setTicket] = useState(""), [code, setCode] = useState(""), [trust, setTrust] = useState(true);
  useEffect(() => { try { const t = localStorage.getItem("na-login-theme"); if (t === "blue" || t === "green") setTheme(t); } catch {} }, []);
  const pickTheme = (t: "green" | "blue") => { setTheme(t); try { localStorage.setItem("na-login-theme", t); } catch {} };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      // Phone ka model / asli Android version (Chrome Client Hints); na mile to khali.
      let ch: any; try { ch = await (navigator as any).userAgentData?.getHighEntropyValues?.(["model", "platform", "platformVersion"]); } catch {}
      const r = await fetch(ticket ? "/api/auth/2fa" : "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ticket ? { ticket, code, trust, ch } : { username, password, ch }),
      });
      const data = await r.json();
      if (data.restart) { setTicket(""); setCode(""); }
      if (!r.ok) throw new Error(data.error || "Login failed");
      if (data.need2fa) { setTicket(data.ticket); setCode(""); return; }
      const requestedNext = new URLSearchParams(window.location.search).get("next") || "/";
      const next = requestedNext.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
        ? requestedNext
        : "/";
      router.replace(next);
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Login failed");
    } finally {
      setLoading(false);
    }
  }

  const cls = [styles.wall, lit ? "" : styles.off, error ? styles.err : "", loading ? styles.spin : "", focus === "pass" && !show ? styles.shy : ""].filter(Boolean).join(" ");
  return (
    <main className={cls} data-theme={theme}>
      <div className={styles.themes} role="group" aria-label="Theme">
        <button type="button" className={`${styles.dot} ${styles.dG}`} aria-pressed={theme === "green"} aria-label="Green theme" title="Green" onClick={() => pickTheme("green")} />
        <button type="button" className={`${styles.dot} ${styles.dB}`} aria-pressed={theme === "blue"} aria-label="Blue theme" title="Blue" onClick={() => pickTheme("blue")} />
      </div>
      <div className={styles.card}>
        <div className={styles.scene} aria-hidden={false}>
          <svg className={styles.lamp} viewBox="0 0 90 60" aria-hidden="true"><line x1="45" y1="0" x2="45" y2="14" stroke="#9aa7a1" strokeWidth="2" /><path d="M10 52 L30 14 H60 L80 52 Z" fill="#1d2b27" stroke="#9aa7a1" strokeWidth="2" /><ellipse cx="45" cy="52" rx="35" ry="6" fill={lit ? "var(--a)" : "#33413c"} style={{ filter: lit ? "drop-shadow(0 0 10px var(--a))" : "none", transition: "fill .3s" }} /></svg>
          <button type="button" className={styles.cordBtn} onClick={() => setLit((v) => !v)} aria-label={lit ? "Light band karein" : "Light on karein"} title="Toggle lamp light"><span /><i /></button>
          <div className={styles.cone} />
          <div className={styles.glowFloor} />
          <div className={styles.mascot} aria-hidden="true">
            <svg viewBox="0 0 150 250" className={styles.mascotSvg}>
              <rect x="22" y="4" width="106" height="226" rx="22" fill="#12201c" stroke="var(--a)" strokeWidth="3" />
              <rect x="32" y="22" width="86" height="188" rx="12" fill="#06100d" />
              <rect x="58" y="10" width="34" height="5" rx="2.5" fill="#2c4a42" />
              <text x="75" y="52" textAnchor="middle" fontSize="14" fontWeight="800" fill="var(--a)" fontFamily="Arial,sans-serif" letterSpacing="1.5">AMLPOS</text>
              <g fill="var(--a)"><ellipse className={styles.eye} cx="55" cy="105" rx="9" ry="12" /><ellipse className={styles.eye} cx="95" cy="105" rx="9" ry="12" /></g>
              <path d={error ? "M56 160 Q75 146 94 160" : "M54 148 Q75 172 96 148"} stroke="var(--a)" strokeWidth="5" fill="none" strokeLinecap="round" />
              <rect x="56" y="218" width="38" height="4" rx="2" fill="#2c4a42" />
              <rect x="12" y="90" width="6" height="32" rx="3" fill="var(--a2)" /><rect x="132" y="70" width="6" height="52" rx="3" fill="var(--a2)" />
            </svg>
          </div>
        </div>
        <form id="login-form" className={styles.form} onSubmit={submit}>
          <h1 className={styles.rise} style={{ "--d": "1.9s" } as any}>Welcome <b>Back.</b></h1>
          <p className={`${styles.sub} ${styles.rise}`} style={{ "--d": "2.05s" } as any}>Sign in to manage sales, stock and repairs</p>
          {!ticket ? <>
          <label className={styles.rise} style={{ "--d": "2.2s" } as any} htmlFor="lg-user">Username</label>
          <div className={`${styles.field} ${styles.rise}`} style={{ "--d": "2.3s" } as any}><span className={styles.ico}>👤</span>
            <input id="lg-user" value={username} onChange={(e) => setUsername(e.target.value)} onFocus={() => setFocus("user")} autoComplete="username" placeholder="Username" required /></div>
          <label className={styles.rise} style={{ "--d": "2.45s" } as any} htmlFor="lg-pass">Password</label>
          <div className={`${styles.field} ${styles.rise}`} style={{ "--d": "2.55s" } as any}><span className={styles.ico}>🔒</span>
            <input id="lg-pass" type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} onFocus={() => setFocus("pass")} onBlur={() => setFocus("")} autoComplete="current-password" placeholder="Password" required />
            <button type="button" className={styles.eyeBtn} onClick={() => setShow((v) => !v)} aria-label={show ? "Hide password" : "Show password"}>{show ? "HIDE" : "SHOW"}</button></div>
          </> : <>
            <label htmlFor="lg-code">🛡 Two Step Verification</label>
            <div className={styles.field}><span className={styles.ico}>🔢</span><input id="lg-code" value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code (ya backup code)" autoFocus required /></div>
            <p className={styles.sub} style={{ margin: "6px 0" }}>Authenticator app (Google / Microsoft) kholein aur uska 6-digit code likhein.</p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} /> Is device par 30 din yaad rakhein</label>
            <button type="button" style={{ background: "none", border: 0, color: "inherit", textDecoration: "underline", cursor: "pointer", margin: "6px 0" }} onClick={() => { setTicket(""); setCode(""); setError(""); }}>← Wapas</button>
          </>}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={`${styles.btn} ${styles.rise}`} style={{ "--d": "2.7s" } as any} disabled={loading}>{loading ? "SIGNING IN..." : ticket ? "VERIFY →" : "SIGN IN →"}</button>
          <p className={`${styles.foot} ${styles.rise}`} style={{ "--d": "2.9s" } as any}>Mobile Repairing POS • Staff login</p>
        </form>
      </div>
    </main>
  );
}
