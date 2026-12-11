"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type P = { id: string; name: string; category: string; price: number; wholesale: number; stock: number; hidden: boolean; img: number };
type Cfg = { enabled: boolean; title: string; tagline: string; whatsapp: string; showStock: string; hideOut: boolean; note: string };
type Cu = { id: string; name: string; phone: string; level: string; hasLink: boolean };
const money = (n: number) => Number(n || 0).toLocaleString("en-PK");
const toIntl = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("92") ? d : d.startsWith("0") ? "92" + d.slice(1) : d; };

function resize(file: File): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const S = 480, k = Math.min(1, S / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.72)); };
    im.onerror = () => rej(new Error("Photo khul nahi saki.")); im.src = url;
  });
}

export default function ShopManager() {
  const [tab, setTab] = useState<"products" | "settings" | "links">("products");
  const [origin, setOrigin] = useState(""); useEffect(() => setOrigin(location.origin), []);
  const [msg, setMsg] = useState("");
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };
  const link = origin + "/store";

  // products
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [only, setOnly] = useState(""), [page, setPage] = useState(1);
  const [rows, setRows] = useState<P[]>([]), [cats, setCats] = useState<string[]>([]), [pages, setPages] = useState(1), [total, setTotal] = useState(0), [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    const u = new URLSearchParams({ page: String(page) }); if (q) u.set("q", q); if (cat) u.set("cat", cat); if (only) u.set("only", only);
    const r = await fetch(`/api/shop-manager/products?${u}`, { cache: "no-store" }); const d = await r.json();
    if (r.ok) { setRows(d.items); setCats(d.cats); setPages(d.pages); setTotal(d.total); } else flash(d.error || "Load nahi hua.");
  }, [q, cat, only, page]);
  useEffect(() => { if (tab !== "products") return; const t = setTimeout(() => void load(), 250); return () => clearTimeout(t); }, [load, tab]);
  useEffect(() => setPage(1), [q, cat, only]);

  async function upload(p: P, f?: File) {
    if (!f) return; setBusy(p.id);
    try { const dataUrl = await resize(f); const r = await fetch("/api/shop-manager/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, dataUrl }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows((c) => c.map((x) => x.id === p.id ? { ...x, img: d.v } : x)); }
    catch (e: any) { flash(e?.message || "Photo save nahi hui."); } finally { setBusy(""); }
  }
  async function rmImg(p: P) { setBusy(p.id); await fetch(`/api/shop-manager/image?id=${p.id}`, { method: "DELETE" }); setRows((c) => c.map((x) => x.id === p.id ? { ...x, img: 0 } : x)); setBusy(""); }
  async function hide(p: P) { await fetch("/api/shop-manager/products", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, hidden: !p.hidden }) }); setRows((c) => c.map((x) => x.id === p.id ? { ...x, hidden: !p.hidden } : x)); }

  // settings
  const [cfg, setCfg] = useState<Cfg | null>(null);
  useEffect(() => { if (tab === "settings" && !cfg) fetch("/api/shop-manager/settings", { cache: "no-store" }).then((r) => r.json()).then(setCfg).catch(() => {}); }, [tab, cfg]);
  async function saveCfg() { const r = await fetch("/api/shop-manager/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) }); if (r.ok) { setCfg(await r.json()); flash("Settings save ho gayin."); } else flash("Save nahi hua."); }

  // links
  const [cq, setCq] = useState(""), [cl, setCl] = useState<Cu[]>([]), [made, setMade] = useState<{ name: string; phone: string; level: string; url: string } | null>(null);
  useEffect(() => { if (cq.trim().length < 2) { setCl([]); return; } const t = setTimeout(() => fetch(`/api/shop-manager/customers?q=${encodeURIComponent(cq)}`).then((r) => r.json()).then((d) => setCl(Array.isArray(d) ? d : [])), 250); return () => clearTimeout(t); }, [cq]);
  async function mk(c: Cu, reset = false) {
    if (reset && !confirm("Naya link banega, customer ka purana link band ho jayega. Theek hai?")) return;
    const r = await fetch("/api/shop-manager/link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerId: c.id, reset }) }); const d = await r.json();
    if (r.ok) setMade({ name: d.name, phone: d.phone, level: d.level, url: `${origin}/store?c=${d.token}` }); else flash(d.error || "Link nahi bana.");
  }
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => flash("Copy ho gaya."), () => flash("Copy nahi hua.")); };
  const waShare = (phone: string, text: string) => window.open(`https://wa.me/${toIntl(phone)}?text=${encodeURIComponent(text)}`, "_blank");

  const inp: React.CSSProperties = { padding: "9px 11px", borderRadius: 9, border: "1px solid #8aa", background: "#fff", color: "#111", fontSize: 14, width: "100%" };
  const card: React.CSSProperties = { border: "1px solid rgba(120,160,200,.4)", borderRadius: 12, padding: 12, background: "rgba(255,255,255,.06)" };
  const btn = (on = false): React.CSSProperties => ({ padding: "8px 14px", borderRadius: 9, border: "1px solid #3b82f6", background: on ? "#2563eb" : "transparent", color: on ? "#fff" : "inherit", fontWeight: 700, cursor: "pointer" });

  return <main style={{ maxWidth: 1000, margin: "0 auto", padding: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><h1 style={{ margin: 0 }}>🌐 Online Shop Manager</h1><div style={{ display: "flex", gap: 8 }}><Link href="/shop-orders" style={{ ...btn(), textDecoration: "none", color: "inherit" }}>📥 Online Orders</Link><Link href="/" style={{ ...btn(), textDecoration: "none", color: "inherit" }}>← Home</Link></div></div>
    <div style={{ ...card, margin: "12px 0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span>Public link:</span><b style={{ wordBreak: "break-all" }}>{link}</b>
      <button style={btn()} onClick={() => copy(link)}>Copy</button><button style={btn()} onClick={() => window.open(link, "_blank")}>Open</button><button style={btn()} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent("Hamari online shop dekhein (rates aur availability): " + link)}`, "_blank")}>WhatsApp</button></div>
    <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>{(["products", "settings", "links"] as const).map((t) => <button key={t} style={btn(tab === t)} onClick={() => setTab(t)}>{t === "products" ? "📦 Products & Photos" : t === "settings" ? "⚙️ Shop Settings" : "🔗 Customer Links"}</button>)}</div>
    {msg && <div style={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", background: "#111", color: "#fff", padding: "10px 18px", borderRadius: 10, zIndex: 99 }}>{msg}</div>}

    {tab === "products" && <div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8, marginBottom: 10 }}>
        <input style={inp} placeholder="Search item…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={inp} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Sab categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select style={inp} value={only} onChange={(e) => setOnly(e.target.value)}><option value="">Sab</option><option value="noimg">Bina photo</option><option value="img">Photo wale</option><option value="hidden">Shop se chhupe</option></select></div>
      <p style={{ opacity: .8, fontSize: 13 }}>{total} items. Rate aur stock POS se khud update hote hain. Yahan sirf photo aur chhupana/dikhana hai. (Rate 0 wale items shop par nazar nahi aate.)</p>
      <div style={{ display: "grid", gap: 8 }}>{rows.map((p) => <div key={p.id} style={{ ...card, display: "flex", gap: 10, alignItems: "center", opacity: p.hidden ? .55 : 1 }}>
        <div style={{ width: 64, height: 64, borderRadius: 10, background: "#cde", overflow: "hidden", flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", color: "#357" }}>{p.img ? <img src={`/api/store/img/${p.id}?v=${p.img}`} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "No photo"}</div>
        <div style={{ flex: 1, minWidth: 0 }}><b>{p.name}</b><div style={{ fontSize: 12, opacity: .85 }}>{p.category} · Retail Rs.{money(p.price)} · Wholesale Rs.{money(p.wholesale)} · Stock {p.stock}</div></div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <label style={{ ...btn(), fontSize: 13 }}>{busy === p.id ? "…" : p.img ? "📷 Badlein" : "📷 Photo"}<input type="file" accept="image/*" hidden onChange={(e) => { void upload(p, e.target.files?.[0]); e.target.value = ""; }} /></label>
          {p.img > 0 && <button style={{ ...btn(), fontSize: 13 }} onClick={() => void rmImg(p)}>🗑</button>}
          <button style={{ ...btn(p.hidden), fontSize: 13 }} onClick={() => void hide(p)}>{p.hidden ? "Dikhayein" : "Chhupayein"}</button></div></div>)}</div>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 12 }}><button style={btn()} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Pehle</button><span>{page}/{pages || 1}</span><button style={btn()} disabled={page >= pages} onClick={() => setPage(page + 1)}>Agle →</button></div></div>}

    {tab === "settings" && cfg && <div style={{ ...card, display: "grid", gap: 10, maxWidth: 560 }}>
      <label><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Online shop chalu hai</label>
      <label>Shop ka naam<input style={inp} value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} /></label>
      <label>Tagline<input style={inp} value={cfg.tagline} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} /></label>
      <label>Order wala WhatsApp number (03xx… ya 92…)<input style={inp} inputMode="tel" value={cfg.whatsapp} onChange={(e) => setCfg({ ...cfg, whatsapp: e.target.value })} /></label>
      <label>Stock kaise dikhayein<select style={inp} value={cfg.showStock} onChange={(e) => setCfg({ ...cfg, showStock: e.target.value })}><option value="label">Sirf Available / Khatam</option><option value="count">Asal quantity</option><option value="hide">Sirf Khatam wale par</option></select></label>
      <label><input type="checkbox" checked={cfg.hideOut} onChange={(e) => setCfg({ ...cfg, hideOut: e.target.checked })} /> Stock khatam wale items na dikhayein</label>
      <label>Customers ke liye note (offer, timing…)<textarea style={{ ...inp, minHeight: 60 }} value={cfg.note} onChange={(e) => setCfg({ ...cfg, note: e.target.value })} /></label>
      <button style={btn(true)} onClick={() => void saveCfg()}>💾 Save</button></div>}

    {tab === "links" && <div style={{ display: "grid", gap: 10, maxWidth: 640 }}>
      <p style={{ margin: 0, opacity: .85, fontSize: 13 }}>Saved customer ka apna private link banayein. Is link se customer ko uske level ke rates (wholesale/retail) dikhte hain, aur order uske naam par POS mein aata hai. Link sirf usi ko bhejein.</p>
      <input style={inp} placeholder="Customer ka naam ya number search karein…" value={cq} onChange={(e) => setCq(e.target.value)} />
      {cl.map((c) => <div key={c.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><div><b>{c.name}</b><div style={{ fontSize: 12, opacity: .8 }}>{c.phone || "Number nahi"} · {c.level === "1" ? "Wholesale" : "Retail"}</div></div><div style={{ display: "flex", gap: 6 }}><button style={btn(true)} onClick={() => void mk(c)}>{c.hasLink ? "Link dekhein" : "Link banayein"}</button>{c.hasLink && <button style={btn()} onClick={() => void mk(c, true)}>Reset</button>}</div></div>)}
      {made && <div style={{ ...card, borderColor: "#22c55e" }}><b>{made.name}</b> · {made.level === "1" ? "Wholesale" : "Retail"} rates<div style={{ wordBreak: "break-all", margin: "8px 0" }}>{made.url}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button style={btn()} onClick={() => copy(made.url)}>Copy</button>
          <button style={btn(true)} onClick={() => waShare(made.phone, `Assalam o Alaikum ${made.name}, ye aap ka apna online shop link hai (aap ke rates aur availability yahan dekh kar order kar sakte hain):\n${made.url}`)}>💬 Customer ko WhatsApp</button></div>
        {!made.phone && <p style={{ color: "#c2410c", fontSize: 12 }}>Is customer ka number saved nahi, WhatsApp khali number par khulega.</p>}</div>}</div>}
  </main>;
}
