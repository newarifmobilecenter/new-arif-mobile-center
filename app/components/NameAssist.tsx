"use client";
// Product naam ka input: galat/naya alfaaz red, likhte waqt suggestions (shop ke apne products se).
import { useMemo, useRef, useState } from "react";
import { Vocab, completions, isKnown, nearest, tokens } from "@/lib/vocab";

export default function NameAssist({ label, value, onChange, onBlur, vocab, styles }: { label: string; value: string; onChange: (v: string) => void; onBlur?: () => void; vocab: Vocab; styles: Record<string, string> }) {
  const [focus, setFocus] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const endsWithSpace = /\s$/.test(value);
  const words = useMemo(() => value.split(/(\s+|\/)/), [value]);
  const last = endsWithSpace ? "" : (tokens(value).pop() || "");
  const comp = useMemo(() => (focus && last ? completions(last, vocab) : []), [focus, last, vocab]);
  const bad = useMemo(() => tokens(value).filter((w, i, a) => !isKnown(w, vocab) && !(i === a.length - 1 && !endsWithSpace && focus && completions(w, vocab, 1).length)), [value, vocab, endsWithSpace, focus]);
  const fixes = useMemo(() => Array.from(new Set(bad)).slice(0, 3).map((b) => ({ b, s: nearest(b, vocab) })).filter((x) => x.s.length), [bad, vocab]);
  const replaceLast = (w: string) => { const i = value.toLowerCase().lastIndexOf(last.toLowerCase()); onChange(value.slice(0, i) + w + " "); ref.current?.focus(); };
  const fix = (b: string, w: string) => onChange(value.replace(new RegExp(`(^|[^A-Za-z0-9+.])${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9+.])`, "i"), (_m, p) => p + w));
  return <label className={styles.field} style={{ position: "relative" }}>
    <span>{label}</span>
    <input ref={ref} value={value} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => { setTimeout(() => setFocus(false), 150); onBlur?.(); }} />
    {value.trim() && <div style={{ fontSize: 13, marginTop: 3, lineHeight: 1.5 }} aria-live="polite">
      {words.map((w, i) => (w.trim() && w !== "/" && !isKnown(w, vocab) && bad.includes(w)) ? <span key={i} style={{ color: "#ef4444", fontWeight: 700, textDecoration: "underline wavy #ef4444" }} title="Ye alfaaz pehle kisi product mein nahi mila — spelling check karein">{w}</span> : <span key={i}>{w}</span>)}
      {fixes.map(({ b, s }) => <span key={b} style={{ marginLeft: 8, color: "#94a3b8" }}>· <b style={{ color: "#ef4444" }}>{b}</b> → {s.map((x) => <button key={x} type="button" onMouseDown={(e) => { e.preventDefault(); fix(b, x); }} style={{ margin: "0 3px", padding: "1px 7px", borderRadius: 10, border: "1px solid #334155", background: "transparent", color: "#38bdf8", cursor: "pointer" }}>{x}</button>)}</span>)}
    </div>}
    {comp.length > 0 && <div style={{ position: "absolute", left: 0, right: 0, top: "100%", zIndex: 30, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, marginTop: 2, maxHeight: 200, overflow: "auto" }}>
      {comp.map((c) => <div key={c} onMouseDown={(e) => { e.preventDefault(); replaceLast(c); }} style={{ padding: "6px 10px", cursor: "pointer", color: "#e5e7eb" }}>{c}</div>)}
    </div>}
  </label>;
}
