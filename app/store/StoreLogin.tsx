"use client";
import { useEffect, useState } from "react";
import styles from "../login/login.module.css";

type Info = { logo?: string; title: string; tagline: string; whatsapp: string } | null;
type Props = { info: Info; user: string; pass: string; err: string; busy: boolean; setUser: (v: string) => void; setPass: (v: string) => void; onLogin: () => void };
const HELPLINE = "03290882200";

// POS wale login ka bhai: wohi lamp + phone, lekin store ke liye alag rang/likhai, upar Arabic (animation) aur neeche helpline.
export default function StoreLogin({ info, user, pass, err, busy, setUser, setPass, onLogin }: Props) {
  const [show, setShow] = useState(false); const [lit, setLit] = useState(true); const [focus, setFocus] = useState("");
  const [theme, setTheme] = useState<"green" | "blue">("blue");
  useEffect(() => { try { const t = localStorage.getItem("na-store-login-theme"); if (t === "blue" || t === "green") setTheme(t); } catch {} }, []);
  const pickTheme = (t: "green" | "blue") => { setTheme(t); try { localStorage.setItem("na-store-login-theme", t); } catch {} };
  const cls = [styles.wall, lit ? "" : styles.off, err ? styles.err : "", busy ? styles.spin : "", focus === "pass" && !show ? styles.shy : ""].filter(Boolean).join(" ");
  const d = (s: string) => ({ "--d": s } as any);
  const title = info?.title || "AML STORE";
  return (
    <main className={cls} data-theme={theme} style={{ position: "fixed", inset: 0, overflow: "auto", zIndex: 50 }}>
      <style>{CSS}</style>
      <div className={styles.themes} role="group" aria-label="Theme">
        <button type="button" className={`${styles.dot} ${styles.dG}`} aria-pressed={theme === "green"} aria-label="Green theme" onClick={() => pickTheme("green")} />
        <button type="button" className={`${styles.dot} ${styles.dB}`} aria-pressed={theme === "blue"} aria-label="Blue theme" onClick={() => pickTheme("blue")} />
      </div>

      <div className="saStage">
        <div className="saAr" dir="rtl" lang="ar">
          <div className="saL1"><span>بِسْمِ اللّٰهِ الرَّحْمَٰنِ الرَّحِيمِ</span></div>
          <i className="saRule" />
          <div className="saL2"><span>إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ</span></div>
        </div>

        <div className={styles.card}>
          <div className={styles.scene}>
            <svg className={styles.lamp} viewBox="0 0 90 60" aria-hidden="true"><line x1="45" y1="0" x2="45" y2="14" stroke="#9aa7a1" strokeWidth="2" /><path d="M10 52 L30 14 H60 L80 52 Z" fill="#1d2b27" stroke="#9aa7a1" strokeWidth="2" /><ellipse cx="45" cy="52" rx="35" ry="6" fill={lit ? "var(--a)" : "#33413c"} style={{ filter: lit ? "drop-shadow(0 0 10px var(--a))" : "none", transition: "fill .3s" }} /></svg>
            <button type="button" className={styles.cordBtn} onClick={() => setLit((v) => !v)} aria-label={lit ? "Light band karein" : "Light on karein"}><span /><i /></button>
            <div className={styles.cone} /><div className={styles.glowFloor} />
            <div className={styles.mascot} aria-hidden="true">
              <svg viewBox="0 0 150 250" className={styles.mascotSvg}>
                <rect x="22" y="4" width="106" height="226" rx="22" fill="#12201c" stroke="var(--a)" strokeWidth="3" />
                <rect x="32" y="22" width="86" height="188" rx="12" fill="#06100d" />
                <rect x="58" y="10" width="34" height="5" rx="2.5" fill="#2c4a42" />
                <text x="75" y="48" textAnchor="middle" fontSize="13" fontWeight="800" fill="var(--a)" fontFamily="Arial,sans-serif" letterSpacing="1.5">AML STORE</text>
                <g fill="var(--a)"><ellipse className={styles.eye} cx="55" cy="95" rx="9" ry="12" /><ellipse className={styles.eye} cx="95" cy="95" rx="9" ry="12" /></g>
                <path d={err ? "M56 145 Q75 131 94 145" : "M54 133 Q75 157 96 133"} stroke="var(--a)" strokeWidth="5" fill="none" strokeLinecap="round" />
                <g className="saCart" fill="none" stroke="var(--a)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M50 176h8l6 20h30l6-15H61" /><circle cx="68" cy="203" r="3" fill="var(--a)" /><circle cx="92" cy="203" r="3" fill="var(--a)" /></g>
                <rect x="12" y="90" width="6" height="32" rx="3" fill="var(--a2)" /><rect x="132" y="70" width="6" height="52" rx="3" fill="var(--a2)" />
              </svg>
            </div>
          </div>

          <form className={styles.form} onSubmit={(e) => { e.preventDefault(); onLogin(); }}>
            {info?.logo && <img className={`${styles.rise} saLogo`} style={d("1.9s")} src={info.logo} alt="logo" />}
            <h1 className={styles.rise} style={d("1.9s")}>Welcome to <b>{title}</b></h1>
            <p className={`${styles.sub} ${styles.rise}`} style={d("2.05s")}>{info?.tagline || "Login karke apne rates dekhein aur order karein"}</p>
            <label className={styles.rise} style={d("2.2s")} htmlFor="st-user">Username / Email</label>
            <div className={`${styles.field} ${styles.rise}`} style={d("2.3s")}><span className={styles.ico}>👤</span>
              <input id="st-user" value={user} onChange={(e) => setUser(e.target.value)} onFocus={() => setFocus("user")} autoCapitalize="none" autoCorrect="off" autoComplete="username" placeholder="Username / Email" required /></div>
            <label className={styles.rise} style={d("2.45s")} htmlFor="st-pass">Password</label>
            <div className={`${styles.field} ${styles.rise}`} style={d("2.55s")}><span className={styles.ico}>🔒</span>
              <input id="st-pass" type={show ? "text" : "password"} value={pass} onChange={(e) => setPass(e.target.value)} onFocus={() => setFocus("pass")} onBlur={() => setFocus("")} autoComplete="current-password" placeholder="Password" required />
              <button type="button" className={styles.eyeBtn} onClick={() => setShow((v) => !v)}>{show ? "HIDE" : "SHOW"}</button></div>
            {err && <p className={styles.error} role="alert">{err}</p>}
            <button className={`${styles.btn} ${styles.rise}`} style={d("2.7s")} disabled={busy || !user || !pass}>{busy ? "CHECKING..." : "ENTER STORE 🛒"}</button>
            {info?.whatsapp && <a className={`saWa ${styles.rise}`} style={d("2.85s")} href={`https://wa.me/${info.whatsapp}?text=${encodeURIComponent("Assalam o Alaikum, mujhe online shop ka username/password chahiye.")}`} target="_blank" rel="noreferrer">💬 Username / password dukan se mangwayein</a>}
            <p className={`${styles.foot} ${styles.rise}`} style={d("3s")}>Registered customers only • Wholesale & Retail rates</p>
          </form>
        </div>
        <div className="saHelp"><span>Helpline: {HELPLINE}</span></div>
      </div>
    </main>
  );
}

const CSS = `
.helplineMark{display:none!important}
.saStage{position:relative;z-index:1;width:100%;display:grid;justify-items:center;gap:14px;padding:6px 0}
.saAr{text-align:center;display:grid;justify-items:center;gap:6px;font-family:"Amiri","Scheherazade New","Noto Naskh Arabic","Traditional Arabic",serif;color:#f4d98a}
.saAr span{display:inline-block;text-shadow:0 0 14px rgba(var(--glow),.55)}
.saL1{font-size:clamp(26px,5vw,38px);line-height:1.5;opacity:0;animation:saReveal 1.3s .1s cubic-bezier(.2,.8,.2,1) forwards}
.saL2{font-size:clamp(20px,4vw,28px);line-height:1.5;opacity:0;animation:saReveal 1.2s .8s cubic-bezier(.2,.8,.2,1) forwards}
.saL1 span,.saL2 span{background:linear-gradient(100deg,#f4d98a 0%,#f4d98a 38%,#fff 50%,#f4d98a 62%,#f4d98a 100%);background-size:260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;animation:saShimmer 1.2s 1.8s ease-in-out both;filter:drop-shadow(0 0 10px rgba(var(--glow),.55))}
.saRule{display:block;width:min(260px,60vw);height:2px;border-radius:2px;background:linear-gradient(90deg,transparent,var(--a),transparent);transform:scaleX(0);animation:saRule 1s .55s ease-out forwards}
@keyframes saReveal{0%{opacity:0;transform:translateY(-26px) scale(.86);filter:blur(10px);letter-spacing:.35em}45%{opacity:1;filter:blur(1px)}70%{transform:translateY(3px) scale(1.04);filter:blur(0);letter-spacing:.02em}100%{opacity:1;transform:none;filter:none;letter-spacing:0}}
@keyframes saRule{0%{transform:scaleX(0);opacity:0}60%{opacity:1}100%{transform:scaleX(1);opacity:.9}}
@keyframes saShimmer{0%{background-position:130% 0}100%{background-position:-30% 0}}
input:-webkit-autofill,input:-webkit-autofill:focus{-webkit-box-shadow:0 0 0 100px #0a1b30 inset!important;-webkit-text-fill-color:#fff!important;caret-color:#fff;font-size:15px!important;transition:background-color 9999s}
.saLogo{width:64px;height:64px;object-fit:contain;border-radius:14px;background:#fff;padding:4px;margin-bottom:6px}
.saWa{display:block;margin-top:12px;text-align:center;padding:10px;border-radius:10px;background:rgba(34,197,94,.14);border:1px solid rgba(74,222,128,.5);color:#86efac;text-decoration:none;font-weight:700;font-size:13px}
.saCart{animation:saCartBob 2.4s 2.6s ease-in-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes saCartBob{0%,100%{transform:translateX(0)}50%{transform:translateX(5px)}}
.saHelp{margin-top:2px;opacity:0;animation:saUp .7s 2.2s ease forwards}
.saHelp span{display:inline-block;padding:7px 20px;border-radius:999px;background:rgba(0,0,0,.35);border:1px solid rgba(var(--glow),.55);color:#e8f5f0;font-weight:800;letter-spacing:.1em;font-size:14px;box-shadow:0 0 18px rgba(var(--glow),.35)}
@keyframes saUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.saL1,.saL2,.saRule,.saHelp{animation-duration:.01s!important;animation-delay:0s!important}.saL1 span,.saL2 span{animation:none!important}}
`;
