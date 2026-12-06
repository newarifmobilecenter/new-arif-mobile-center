"use client";
// Slow internet par bhi pata chale ke click ho chuka hai: top par chalti patti + chhota "Loading…" badge.
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

export default function BusyIndicator() {
  const pathname = usePathname();
  const [nav, setNav] = useState(false);
  const [net, setNet] = useState(0);
  const pend = useRef(0);
  const shown = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Page badal gaya = navigation poori
  useEffect(() => { setNav(false); }, [pathname]);

  // Internal link click => foran patti dikhao (page aane par pathname badalta hai)
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
      setNav(true);
      if (t) clearTimeout(t);
      t = setTimeout(() => setNav(false), 20000);
    };
    document.addEventListener("click", onClick, true);
    return () => { document.removeEventListener("click", onClick, true); if (t) clearTimeout(t); };
  }, []);

  // Har fetch (save / load) ginte hain; 300ms se lamba chale to badge
  useEffect(() => {
    const orig = window.fetch;
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      pend.current++;
      if (!shown.current) shown.current = setTimeout(() => { shown.current = null; setNet(pend.current); }, 300);
      try { return await orig(...args); }
      finally {
        pend.current = Math.max(0, pend.current - 1);
        if (pend.current === 0) { if (shown.current) { clearTimeout(shown.current); shown.current = null; } setNet(0); }
        else setNet((n) => (n ? pend.current : n));
      }
    };
    return () => { window.fetch = orig; };
  }, []);

  const busy = nav || net > 0;
  return <>
    <div aria-hidden="true" className="no-print" style={{ position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 9999, overflow: "hidden", pointerEvents: "none", opacity: busy ? 1 : 0, transition: "opacity .2s" }}>
      <div style={{ height: "100%", width: "40%", background: "linear-gradient(90deg, transparent, #22d3ee, #34d399)", animation: busy ? "naBusy 1.1s ease-in-out infinite" : "none" }} />
    </div>
    {busy && <div role="status" aria-live="polite" className="no-print" style={{ position: "fixed", top: 8, right: 10, zIndex: 9999, display: "flex", alignItems: "center", gap: 7, padding: "5px 11px", borderRadius: 999, background: "rgba(15,23,42,.92)", color: "#e2e8f0", border: "1px solid #22d3ee", fontSize: 13, fontWeight: 700, pointerEvents: "none", boxShadow: "0 4px 14px rgba(0,0,0,.4)" }}>
      <span style={{ width: 13, height: 13, borderRadius: "50%", border: "2px solid #22d3ee", borderTopColor: "transparent", display: "inline-block", animation: "naSpin .7s linear infinite" }} />
      {nav ? "Page khul raha hai…" : "Loading…"}
    </div>}
    <style>{`@keyframes naBusy{0%{transform:translateX(-100%)}100%{transform:translateX(260%)}}@keyframes naSpin{to{transform:rotate(360deg)}}`}</style>
  </>;
}
