"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import StoreLogin from "../store/StoreLogin";
import { decodeBytes } from "@/lib/panicEngine";

type Finding = { id: string; title: string; severity: string; confidence: number; evidence: string[]; component: string; flex: string; board: string; checks: string[]; steps: string[] };
type Rep = { _id: string; fileName: string; modelId: string; modelName: string; os: string; summary: string; level: string; createdAt: string; analysis?: any };
const LV: Record<string, string> = { high: "#dc2626", medium: "#d97706", low: "#2563eb", info: "#6b7280", unknown: "#6b7280" };
const when = (d: any) => (d ? new Date(d).toLocaleString("en-GB") : "-");

export default function PanicAnalyzer() {
  const [need, setNeed] = useState<boolean | null>(null);
  const [info, setInfo] = useState<any>(null);
  const [lu, setLu] = useState(""); const [lp, setLp] = useState(""); const [lerr, setLerr] = useState(""); const [lbusy, setLbusy] = useState(false);
  const [name, setName] = useState("");
  const [tab, setTab] = useState<"new" | "history">("new");
  const [report, setReport] = useState<Rep | null>(null);
  const [hist, setHist] = useState<Rep[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [copied, setCopied] = useState(false); const [mode, setMode] = useState<"file" | "paste">("file"); const [paste, setPaste] = useState(""); const [drag, setDrag] = useState(false);
  const inp = useRef<HTMLInputElement>(null);

  const loadHist = useCallback(async (s = "") => {
    const r = await fetch(`/api/store/panic?q=${encodeURIComponent(s)}`, { cache: "no-store" });
    if (r.status === 401) { setNeed(true); return; }
    const d = await r.json(); setNeed(false); setName(d.customer?.name || ""); setHist(d.reports || []);
  }, []);
  useEffect(() => { fetch("/api/store/info").then((r) => r.json()).then((i) => setInfo({ ...i, title: "AML PANIC ANALYZER", tagline: "iPhone Panic Full Analyzer" })).catch(() => {}); void loadHist(); }, [loadHist]);
  useEffect(() => { if (tab === "history") { const t = setTimeout(() => void loadHist(q), 250); return () => clearTimeout(t); } }, [q, tab, loadHist]);

  async function login() {
    setLbusy(true); setLerr("");
    try { const r = await fetch("/api/store/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: lu, pass: lp }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "Login nahi hua."); setLp(""); await loadHist(); }
    catch (e: any) { setLerr(e.message || "Login nahi hua."); }
    setLbusy(false);
  }
  async function logout() { await fetch("/api/store/logout", { method: "POST" }); setReport(null); setHist([]); setNeed(true); }

  async function pick(f?: File | null) {
    setErr(""); if (!f) return;
    if (!/\.(ips|txt|log|json)$/i.test(f.name)) return setErr("Sirf .ips ya .txt file chunein.");
    if (f.size > 40_000_000) return setErr("File bohat bari hai (40 MB se zyada) — ye panic file nahi lagti.");
    let text = "";
    try { text = decodeBytes(new Uint8Array(await f.arrayBuffer())); } catch { return setErr("File padhi nahi ja saki."); }
    await run(text, f.name);
    if (inp.current) inp.current.value = "";
  }
  // Asli panic sirf shuru ke hisse mein hota hai (baqi system dump). Bari file ka sirf shuru bhejte hain, is liye size ki wajah se reject nahi hoti.
  async function run(full: string, fileName: string) {
    const text = full.length > 400_000 ? full.slice(0, 400_000) : full;
    setErr(""); setBusy(true);
    try {
      const r = await fetch("/api/store/panic", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, fileName }) });
      const d = await r.json(); if (r.status === 401) { setNeed(true); return; } if (!r.ok) throw new Error(d.error || "Analysis nahi hui.");
      setReport(d); void loadHist();
    } catch (e: any) { setErr(e.message || "Analysis nahi hui."); }
    setBusy(false);
  }
  function analyzePasted() {
    const t = paste.trim();
    if (!t) return setErr("Pehle panic ka text paste karein.");
    void run(t, "Pasted text");
  }
  async function open(id: string) { const r = await fetch(`/api/store/panic?id=${id}`); if (r.ok) { setReport(await r.json()); setTab("new"); window.scrollTo(0, 0); } }
  async function del(id: string) { if (!window.confirm("Ye report delete karein?")) return; await fetch(`/api/store/panic?id=${id}`, { method: "DELETE" }); await loadHist(q); if (report?._id === id) setReport(null); }
  function copy() {
    const a = report?.analysis; if (!a) return;
    const t = [`iPhone Panic Analysis — ${a.modelName || a.modelId || "iPhone"}`, a.os && `OS: ${a.os}`, a.missingSensors?.length ? `Missing sensor(s): ${a.missingSensors.join(", ")}` : "", a.summary, "", ...(a.findings || []).map((f: Finding, i: number) => `${i + 1}. ${f.title} (${f.confidence}%)\n   Hissa: ${f.component}${f.flex ? `\n   Flex: ${f.flex}` : ""}${f.board ? `\n   Board: ${f.board}` : ""}${f.checks.length ? `\n   Check: ${f.checks.join("; ")}` : ""}`), "", "Note: indicator-based andaza, further diagnosis zaroori."].filter((x) => x !== "").join("\n");
    void navigator.clipboard?.writeText(t).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  }

  if (need === null) return <main style={{ padding: 24, color: "#fff", background: "#0b1220", minHeight: "100vh" }}>Loading…</main>;
  if (need) return <StoreLogin info={info} user={lu} pass={lp} err={lerr} busy={lbusy} setUser={setLu} setPass={setLp} onLogin={() => void login()} />;

  const a = report?.analysis;
  return (
    <main className="pa">
      <style>{CSS}</style>
      <header className="paTop noprint"><div><h1>📟 iPhone Panic Full Analyzer</h1><p>AML STORE{name ? ` • ${name}` : ""}</p></div><button className="b2" onClick={() => void logout()}>Logout</button></header>
      <nav className="paTabs noprint"><button className={tab === "new" ? "on" : ""} onClick={() => setTab("new")}>🔍 Naya Analysis</button><button className={tab === "history" ? "on" : ""} onClick={() => setTab("history")}>🗂 History ({hist.length})</button></nav>

      {tab === "new" && <>
        <div className="paMode noprint"><button className={mode === "file" ? "on" : ""} onClick={() => setMode("file")}>📂 File Upload</button><button className={mode === "paste" ? "on" : ""} onClick={() => setMode("paste")}>📋 Copy / Paste</button></div>
        {mode === "paste" && <section className="paPaste noprint">
          <textarea value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Panic log ka poora text ya sirf panic string yahan paste karein (jaise: panic(cpu 0 caller …): userspace watchdog timeout … Missing sensor(s): Prs0)" rows={9} spellCheck={false} />
          <div className="paAct"><button className="b1" disabled={busy || !paste.trim()} onClick={analyzePasted}>{busy ? "Analysis ho rahi hai…" : "🔍 Analyze"}</button><button className="b2" onClick={() => { setPaste(""); setErr(""); }}>✖ Clear</button><button className="b2" onClick={async () => { try { setPaste(await navigator.clipboard.readText()); } catch { setErr("Clipboard se paste nahi hua — text par long-press karke paste karein."); } }}>📥 Clipboard se</button></div>
        </section>}
        {mode === "file" && <section className={`paDrop noprint ${drag ? "drag" : ""}`} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); void pick(e.dataTransfer.files?.[0]); }} onClick={() => inp.current?.click()}>
          <input ref={inp} type="file" accept=".ips,.txt,.log,.json,text/plain" hidden onChange={(e) => void pick(e.target.files?.[0])} />
          <div style={{ fontSize: 40 }}>📂</div>
          <b>{busy ? "Analysis ho rahi hai…" : "Panic file yahan drop karein ya click karke chunein"}</b>
          <small>.ips ya .txt — iPhone: Settings → Privacy → Analytics &amp; Improvements → Analytics Data → panic-full-…</small>
          <small>Asal file save nahi hoti; sirf natija aap ki history mein rehta hai.</small>
        </section>}
        {err && <p className="paErr noprint">⚠ {err}</p>}

        {report && a && <section className="paRep" id="rep">
          <div className="paHead" style={{ borderColor: LV[a.level] }}>
            <h2>Panic Analysis Report</h2>
            <div className="paGrid">
              <span><i>Model</i><b>{a.modelName || a.modelId || "Maloom nahi"}</b>{a.modelName && <small>{a.modelId}</small>}</span>
              <span><i>iOS</i><b>{a.os || "-"}</b></span>
              <span><i>Panic waqt</i><b>{a.time || "-"}</b></span>
              <span><i>Report</i><b>{when(report.createdAt)}</b></span>
            </div>
            {a.missingSensors?.length > 0 && <p><i>Missing sensor(s):</i> {a.missingSensors.map((s: string) => <code key={s}>{s}</code>)}</p>}
            <p className="paSum" style={{ color: LV[a.level] }}>{a.summary}</p>
          </div>
          <div className="noprint paAct"><button className="b1" onClick={() => window.print()}>📄 PDF Download / Print</button><button className="b2" onClick={copy}>{copied ? "✔ Copy ho gaya" : "📋 Result Copy"}</button></div>
          {(a.findings as Finding[]).map((f) => <article key={f.id} className="paCard" style={{ borderLeftColor: LV[f.severity] }}>
            <div className="paCh"><b>{f.title}</b><span style={{ background: LV[f.severity] }}>{f.confidence}% confidence</span></div>
            {f.evidence.filter(Boolean).map((e, i) => <pre key={i}>{e}</pre>)}
            <dl>
              {f.component && <><dt>Mumkina hissa</dt><dd>{f.component}</dd></>}
              {f.flex && <><dt>Related flex / sensor</dt><dd>{f.flex}</dd></>}
              {f.board && <><dt>Motherboard</dt><dd>{f.board}</dd></>}
              {f.checks.length > 0 && <><dt>Checking points</dt><dd><ul>{f.checks.map((c, i) => <li key={i}>{c}</li>)}</ul></dd></>}
              {f.steps.length > 0 && <><dt>Repairing guide</dt><dd><ol>{f.steps.map((c, i) => <li key={i}>{c}</li>)}</ol></dd></>}
            </dl>
          </article>)}
          {!a.findings.length && <article className="paCard"><b>Koi saaf hardware indicator nahi mila.</b><p>DFU restore karke dobara dekhein. Further diagnosis required.</p></article>}
          <div className="paNote"><b>Technician recommendation</b><ul><li>Panic log mein missing sensor aur service ka naam pehchanein.</li><li>Related flex aur connector inspect karein.</li><li>Schematic se related line verify karein.</li><li>Evidence ke baghair CPU replacement recommend na karein.</li></ul><small>Ye natija indicator-based andaza hai, qatai faisla nahi. Further diagnosis zaroori hai.</small></div>
          {a.panicHead && <details className="noprint"><summary>Panic string (shuru ka hissa)</summary><pre>{a.panicHead}</pre></details>}
        </section>}
      </>}

      {tab === "history" && <section className="paHist noprint">
        <input placeholder="iPhone model se search (jaise 13, XR, iPhone 11)…" value={q} onChange={(e) => setQ(e.target.value)} />
        {hist.map((r) => <div key={r._id} className="paRow"><div onClick={() => void open(r._id)} style={{ cursor: "pointer", flex: 1 }}><b>{r.modelName || r.modelId || "iPhone"}</b> <small>{r.os}</small><br /><small>{when(r.createdAt)} • {r.fileName}</small><br /><span style={{ color: LV[r.level] }}>{r.summary}</span></div><button className="b2" onClick={() => void del(r._id)}>🗑</button></div>)}
        {!hist.length && <p>Koi report nahi mili.</p>}
      </section>}
    </main>
  );
}

const CSS = `
.pa{max-width:900px;margin:0 auto;padding:14px;color:#e8eefc;background:#0b1220;min-height:100vh;font-family:system-ui,sans-serif}
.pa h1{margin:0;font-size:20px}.pa h2{margin:0 0 8px;display:block}.pa p{margin:4px 0}
.paTop{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}.paTop p{opacity:.7;font-size:13px}
.pa button{cursor:pointer;border-radius:8px;border:1px solid #2b3a57;background:#15213a;color:#e8eefc;padding:8px 12px;font-size:14px}
.pa .b1{background:#2563eb;border-color:#2563eb}.paTabs{display:flex;gap:6px;margin-bottom:10px}.paTabs .on{background:#2563eb;border-color:#2563eb}
.paDrop{border:2px dashed #3a4d75;border-radius:14px;padding:26px 14px;text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center;cursor:pointer;background:#0f1a30}.paDrop.drag{border-color:#22c55e;background:#10261f}.paDrop small{opacity:.65}
.paMode{display:flex;gap:6px;margin-bottom:8px}.paMode .on{background:#2563eb;border-color:#2563eb}.paPaste textarea{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #2b3a57;background:#0f1a30;color:#e8eefc;font-family:ui-monospace,monospace;font-size:12px}
.paErr{background:#3b1515;border:1px solid #dc2626;border-radius:8px;padding:8px 10px}
.paRep{margin-top:14px}.paHead{border:1px solid #2b3a57;border-left:6px solid;border-radius:12px;padding:12px;background:#0f1a30}
.paGrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:8px 0}.paGrid span{display:flex;flex-direction:column}.paGrid i,.paHead p i{font-style:normal;opacity:.6;font-size:12px}
.paHead code{background:#1c2b4a;border-radius:6px;padding:1px 7px;margin:0 4px}.paSum{font-weight:700}
.paAct{display:flex;gap:8px;margin:10px 0;flex-wrap:wrap}
.paCard{border:1px solid #2b3a57;border-left:6px solid;border-radius:12px;padding:10px 12px;margin:10px 0;background:#0f1a30}
.paCh{display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}.paCh span{color:#fff;border-radius:10px;padding:2px 10px;font-size:12px}
.paCard pre,.pa details pre{background:#07101f;border-radius:8px;padding:8px;overflow:auto;white-space:pre-wrap;word-break:break-word;font-size:12px}
.paCard dl{margin:6px 0 0;display:grid;grid-template-columns:150px 1fr;gap:4px 10px}.paCard dt{opacity:.65}.paCard dd{margin:0}.paCard ul,.paCard ol{margin:0;padding-left:18px}
@media(max-width:560px){.paCard dl{grid-template-columns:1fr}}
.paNote{border:1px solid #2b3a57;border-radius:12px;padding:10px 12px;background:#101c33}.paNote ul{margin:6px 0;padding-left:18px}
.paHist input{width:100%;padding:10px;border-radius:8px;border:1px solid #2b3a57;background:#0f1a30;color:#e8eefc;margin-bottom:8px}
.paRow{display:flex;gap:8px;align-items:flex-start;border:1px solid #2b3a57;border-radius:10px;padding:8px 10px;margin:6px 0;background:#0f1a30}
@media print{.noprint{display:none!important}.pa{background:#fff;color:#000;padding:0}.paHead,.paCard,.paNote{background:#fff;border-color:#999;color:#000;break-inside:avoid}.paCard pre{background:#f3f4f6;color:#000}.paHead code{background:#eee}}
`;
