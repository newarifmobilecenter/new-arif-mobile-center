"use client";
import { useEffect, useState } from "react";

type Info = { logo?: string; title: string; tagline: string; whatsapp: string } | null;
type Props = { info: Info; user: string; pass: string; err: string; busy: boolean; setUser: (v: string) => void; setPass: (v: string) => void; onLogin: () => void };
const WORDS = ["Original LCD & Displays", "Batteries & Chargers", "Mobile Parts & Accessories", "Wholesale & Retail Rates", "Live Stock & Rates"];

function Floaty({ x, y, d, s, children }: { x: string; y: string; d: number; s: number; children: React.ReactNode }) {
  return <div className="slF" style={{ left: x, top: y, animationDelay: `${d}s`, width: s, height: s }}>{children}</div>;
}

export default function StoreLogin({ info, user, pass, err, busy, setUser, setPass, onLogin }: Props) {
  const [time, setTime] = useState(""); const [w, setW] = useState(0); const [shake, setShake] = useState(0); const [show, setShow] = useState(false);
  useEffect(() => { const t = () => setTime(new Date().toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", hour12: false })); t(); const i = setInterval(t, 20000); return () => clearInterval(i); }, []);
  useEffect(() => { const i = setInterval(() => setW((x) => (x + 1) % WORDS.length), 2400); return () => clearInterval(i); }, []);
  useEffect(() => { if (err) setShake((x) => x + 1); }, [err]);
  const wa = info?.whatsapp;
  return <div className="sl">
    <style>{CSS}</style>
    <div className="slAurora a1" /><div className="slAurora a2" /><div className="slAurora a3" /><div className="slGrid" />
    <Floaty x="6%" y="14%" d={0} s={54}><svg viewBox="0 0 48 48"><rect x="6" y="14" width="32" height="20" rx="4" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="38" y="20" width="5" height="8" rx="1.5" fill="currentColor" /><rect x="10" y="18" width="14" height="12" rx="2" fill="currentColor" opacity=".7" /></svg></Floaty>
    <Floaty x="86%" y="20%" d={1.2} s={50}><svg viewBox="0 0 48 48"><rect x="10" y="10" width="28" height="28" rx="5" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="18" y="18" width="12" height="12" rx="2" fill="currentColor" opacity=".7" /><path d="M16 4v6M24 4v6M32 4v6M16 38v6M24 38v6M32 38v6M4 16h6M4 24h6M4 32h6M38 16h6M38 24h6M38 32h6" stroke="currentColor" strokeWidth="2.5" /></svg></Floaty>
    <Floaty x="10%" y="72%" d={2.1} s={48}><svg viewBox="0 0 48 48"><path d="M17 5v10M31 5v10M12 15h24v8a12 12 0 0 1-24 0zM24 35v9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></Floaty>
    <Floaty x="84%" y="70%" d={0.7} s={56}><svg viewBox="0 0 48 48"><rect x="13" y="4" width="22" height="40" rx="5" fill="none" stroke="currentColor" strokeWidth="3" /><rect x="17" y="9" width="14" height="24" rx="1.5" fill="currentColor" opacity=".55" /><circle cx="24" cy="38.5" r="2" fill="currentColor" /></svg></Floaty>
    <Floaty x="48%" y="6%" d={1.7} s={40}><svg viewBox="0 0 48 48"><path d="M27 4 12 27h10l-3 17 17-25H26z" fill="currentColor" opacity=".8" /></svg></Floaty>

    <div className="slWrap">
      <div className="slText">
        <div className="slBrand">{info?.logo ? <img src={info.logo} alt="logo" /> : <div className="slBadge"><b>AML</b><span>STORE</span></div>}</div>
        <h1>{info?.title || "AML STORE"}</h1>
        <p className="slTag">{info?.tagline || "Mobile parts, accessories & repairing"}</p>
        <div className="slWords" aria-live="polite"><span key={w}>{WORDS[w]}</span></div>
        <ul className="slPts"><li>📲 Apne rates aur stock ek nazar mein</li><li>🛒 Order seedha dukan tak</li><li>🔒 Sirf registered customers ke liye</li></ul>
      </div>

      <div className="slPhoneWrap">
        <div className="slGlow" />
        <div className="slPhone">
          <i className="slBtn b1" /><i className="slBtn b2" /><i className="slBtn b3" />
          <div className="slScreen">
            <div className="slShine" />
            <div className="slStatus"><span>{time}</span><span className="slCam" /><span className="slIcons"><span className="slSig"><i /><i /><i /><i /></span><span className="slBat"><i /></span></span></div>
            <div className="slBody">
              <div className="slHello">🔒 Customer Login</div>
              <p className="slSub">Dukan se mile username aur password se andar aayein</p>
              <div key={shake} className={`slForm ${err ? "slShake" : ""}`}>
                <label><span>👤</span><input placeholder="Username / Email" autoCapitalize="none" autoCorrect="off" autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} /></label>
                <label><span>🔑</span><input placeholder="Password" type={show ? "text" : "password"} autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onLogin()} /><button type="button" className="slEye" onClick={() => setShow((s) => !s)} aria-label="Password dikhayein">{show ? "🙈" : "👁"}</button></label>
              </div>
              {err && <div className="slErr">{err}</div>}
              <button type="button" className="slGo" disabled={busy || !user || !pass} onClick={onLogin}><span>{busy ? "Check ho raha hai…" : "Login karein"}</span><i /></button>
              {wa && <a className="slWa" href={`https://wa.me/${wa}?text=${encodeURIComponent("Assalam o Alaikum, mujhe online shop ka username/password chahiye.")}`} target="_blank" rel="noreferrer">💬 Username/password dukan se mangwayein</a>}
            </div>
            <div className="slHome" />
          </div>
        </div>
      </div>
    </div>
  </div>;
}

const CSS = `
.helplineMark{display:none!important}
.sl{position:fixed;inset:0;overflow:auto;background:radial-gradient(120% 90% at 20% 0%,#16306b 0%,#0a1633 45%,#050a1a 100%);color:#e8f1ff;font-family:Inter,"Segoe UI",Roboto,system-ui,sans-serif;z-index:50;-webkit-font-smoothing:antialiased}
.sl *{box-sizing:border-box}.sl h1,.sl p{margin:0}
.slAurora{position:absolute;border-radius:50%;filter:blur(70px);opacity:.55;pointer-events:none;animation:slDrift 14s ease-in-out infinite alternate}
.a1{width:420px;height:420px;background:#2563eb;left:-120px;top:-100px}.a2{width:380px;height:380px;background:#06b6d4;right:-120px;top:25%;animation-delay:-4s;opacity:.4}.a3{width:360px;height:360px;background:#7c3aed;left:30%;bottom:-160px;animation-delay:-8s;opacity:.4}
.slGrid{position:absolute;inset:0;background-image:linear-gradient(rgba(120,170,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(120,170,255,.07) 1px,transparent 1px);background-size:44px 44px;mask-image:radial-gradient(70% 70% at 50% 40%,#000,transparent);pointer-events:none}
.slF{position:absolute;color:rgba(125,190,255,.42);animation:slFloat 7s ease-in-out infinite;pointer-events:none}.slF svg{width:100%;height:100%;filter:drop-shadow(0 0 10px rgba(80,160,255,.5))}
.slWrap{position:relative;min-height:100%;max-width:1060px;margin:0 auto;padding:28px 18px;display:flex;align-items:center;justify-content:center;gap:48px;flex-wrap:wrap}
.slText{flex:1 1 340px;max-width:480px;display:grid;gap:12px;animation:slUp .8s ease both}
.slBrand img{width:84px;height:84px;object-fit:contain;border-radius:20px;background:#fff;padding:6px}
.slBadge{width:84px;height:84px;border-radius:22px;background:linear-gradient(135deg,#38bdf8,#2563eb 60%,#1e3a8a);display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;box-shadow:0 8px 30px rgba(37,99,235,.55),inset 0 0 0 2px rgba(255,255,255,.6);animation:slPulse 3.2s ease-in-out infinite}
.slBadge b{font-size:30px;font-weight:900;color:#fff;letter-spacing:.5px}.slBadge span{font-size:11px;font-weight:800;letter-spacing:3px;color:#dbeafe;margin-top:4px}
.slText h1{font-size:clamp(28px,5vw,44px);font-weight:900;line-height:1.05;background:linear-gradient(90deg,#fff,#93c5fd 60%,#67e8f9);-webkit-background-clip:text;background-clip:text;color:transparent}
.slTag{color:#a9c1ea;font-size:15px}
.slWords{height:34px;overflow:hidden}.slWords span{display:inline-block;padding:5px 14px;border-radius:999px;background:rgba(56,189,248,.14);border:1px solid rgba(56,189,248,.45);color:#7dd3fc;font-weight:700;font-size:14px;animation:slWord 2.4s ease both}
.slPts{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:8px;color:#c7d8f5;font-size:14px}
.slPhoneWrap{position:relative;flex:0 0 auto;perspective:1100px;animation:slUp .8s .15s ease both}
.slGlow{position:absolute;inset:-30px;border-radius:60px;background:radial-gradient(closest-side,rgba(56,189,248,.5),transparent);filter:blur(30px);animation:slPulse 4s ease-in-out infinite}
.slPhone{position:relative;width:min(330px,88vw);border-radius:46px;padding:11px;background:linear-gradient(145deg,#3b4a6b,#0d1426 40%,#2a3858);box-shadow:0 30px 70px rgba(0,0,0,.65),inset 0 0 0 2px rgba(255,255,255,.18),inset 0 0 14px rgba(0,0,0,.6);animation:slTilt 8s ease-in-out infinite;transform-style:preserve-3d}
.slBtn{position:absolute;width:4px;background:#2a3858;border-radius:3px}.b1{left:-4px;top:110px;height:44px}.b2{left:-4px;top:166px;height:44px}.b3{right:-4px;top:140px;height:70px}
.slScreen{position:relative;border-radius:36px;overflow:hidden;min-height:560px;background:linear-gradient(180deg,#0b1f4a 0%,#0a1230 55%,#070b1d 100%);display:flex;flex-direction:column;animation:slBoot 1.4s ease both}
.slShine{position:absolute;inset:0;background:linear-gradient(115deg,transparent 35%,rgba(255,255,255,.1) 48%,transparent 60%);transform:translateX(-120%);animation:slSweep 5s 1.5s ease-in-out infinite;pointer-events:none;z-index:3}
.slStatus{display:flex;align-items:center;justify-content:space-between;padding:12px 22px 4px;font-size:12px;font-weight:700;color:#dbe7ff;position:relative}
.slCam{position:absolute;left:50%;top:10px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#02050f;box-shadow:inset 0 0 0 2px #1b2a52,0 0 0 2px #0a1230}
.slIcons{display:flex;gap:7px;align-items:center}.slSig{display:flex;gap:2px;align-items:flex-end;height:12px}.slSig i{width:3px;background:#dbe7ff;border-radius:1px;animation:slBar 1.8s ease-in-out infinite}.slSig i:nth-child(1){height:4px}.slSig i:nth-child(2){height:6px;animation-delay:.15s}.slSig i:nth-child(3){height:9px;animation-delay:.3s}.slSig i:nth-child(4){height:12px;animation-delay:.45s}
.slBat{width:22px;height:11px;border:1.5px solid #dbe7ff;border-radius:3px;padding:1px;position:relative}.slBat::after{content:"";position:absolute;right:-4px;top:2.5px;width:2px;height:4px;background:#dbe7ff;border-radius:0 1px 1px 0}.slBat i{display:block;height:100%;width:100%;background:#4ade80;border-radius:1px;animation:slCharge 3s ease-in-out infinite}
.slBody{flex:1;padding:26px 22px 10px;display:grid;align-content:center;gap:12px}
.slHello{font-size:22px;font-weight:800;color:#fff}.slSub{font-size:12.5px;color:#9db4de;margin-top:-6px}
.slForm{display:grid;gap:10px}.slForm label{display:flex;align-items:center;gap:8px;padding:0 12px;height:50px;border-radius:14px;background:rgba(255,255,255,.07);border:1.5px solid rgba(147,197,253,.28);transition:.2s}
.slForm label:focus-within{border-color:#38bdf8;box-shadow:0 0 0 3px rgba(56,189,248,.25),0 0 18px rgba(56,189,248,.3);background:rgba(255,255,255,.1)}
.slForm input{flex:1;min-width:0;border:0;outline:0;background:transparent;color:#fff;font-size:15px;height:100%}.slForm input::placeholder{color:#7f97c4}.slEye{border:0;background:transparent;font-size:16px;cursor:pointer;padding:4px}
.slShake{animation:slShake .45s ease}.slErr{background:rgba(239,68,68,.16);border:1px solid rgba(248,113,113,.55);color:#fecaca;padding:8px 11px;border-radius:10px;font-size:13px}
.slGo{position:relative;overflow:hidden;height:52px;border:0;border-radius:16px;background:linear-gradient(135deg,#22d3ee,#2563eb 55%,#7c3aed);color:#fff;font-size:16px;font-weight:800;cursor:pointer;box-shadow:0 8px 24px rgba(37,99,235,.55);animation:slPulseBtn 2.6s ease-in-out infinite}
.slGo:disabled{opacity:.55;cursor:not-allowed;animation:none}.slGo span{position:relative;z-index:1}.slGo i{position:absolute;top:0;bottom:0;width:60px;left:-80px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-20deg);animation:slBtnShine 3s 1s ease-in-out infinite}
.slWa{display:block;text-align:center;padding:11px;border-radius:14px;background:rgba(34,197,94,.14);border:1px solid rgba(74,222,128,.5);color:#86efac;text-decoration:none;font-weight:700;font-size:13px}
.slHome{width:110px;height:5px;border-radius:3px;background:rgba(255,255,255,.55);margin:10px auto 9px}
@keyframes slDrift{from{transform:translate(0,0) scale(1)}to{transform:translate(40px,30px) scale(1.15)}}
@keyframes slFloat{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-22px) rotate(8deg)}}
@keyframes slPulse{0%,100%{opacity:.85;transform:scale(1)}50%{opacity:1;transform:scale(1.05)}}
@keyframes slUp{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes slTilt{0%,100%{transform:rotateY(-5deg) rotateX(2deg) translateY(0)}50%{transform:rotateY(5deg) rotateX(-2deg) translateY(-8px)}}
@keyframes slBoot{0%{filter:brightness(0);transform:scale(.97)}40%{filter:brightness(.4)}100%{filter:brightness(1);transform:none}}
@keyframes slSweep{0%{transform:translateX(-120%)}35%,100%{transform:translateX(120%)}}
@keyframes slBar{0%,100%{opacity:1}50%{opacity:.35}}
@keyframes slCharge{0%,100%{width:55%}50%{width:100%}}
@keyframes slWord{0%{opacity:0;transform:translateY(14px)}15%,85%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-14px)}}
@keyframes slShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}
@keyframes slPulseBtn{0%,100%{box-shadow:0 8px 24px rgba(37,99,235,.5)}50%{box-shadow:0 8px 34px rgba(34,211,238,.75)}}
@keyframes slBtnShine{0%{left:-80px}45%,100%{left:130%}}
@media (max-width:760px){.slWrap{gap:22px;padding:18px 12px}.slText{text-align:center;justify-items:center}.slPts{display:none}.slScreen{min-height:520px}}
@media (prefers-reduced-motion:reduce){.sl *,.sl *::before{animation:none!important}}
`;
