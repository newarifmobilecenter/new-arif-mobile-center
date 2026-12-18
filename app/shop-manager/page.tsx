"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type P = { id: string; name: string; category: string; price: number; wholesale: number; stock: number; hidden: boolean; img: string };
type Cfg = { logo?: string; enabled: boolean; title: string; tagline: string; whatsapp: string; showStock: string; hideOut: boolean; publicRates?: boolean; note: string };
type Cu = { id: string; name: string; phone: string; level: string; username: string; lastLogin?: string };
const money = (n: number) => Number(n || 0).toLocaleString("en-PK");
const toIntl = (p: string) => { const d = p.replace(/\D/g, ""); return d.startsWith("92") ? d : d.startsWith("0") ? "92" + d.slice(1) : d; };

function resize(file: File, S = 480): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, S / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      const x = c.getContext("2d")!; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.72)); };
    im.onerror = () => rej(new Error("Photo khul nahi saki.")); im.src = url;
  });
}

export default function ShopManager() {
  const [tab, setTab] = useState<"products" | "cats" | "settings" | "links">("products");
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
    try { const dataUrl = await resize(f); const r = await fetch("/api/shop-manager/image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, dataUrl }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setRows((c) => c.map((x) => x.id === p.id ? { ...x, img: d.url } : x)); }
    catch (e: any) { flash(e?.message || "Photo save nahi hui."); } finally { setBusy(""); }
  }
  async function rmImg(p: P) { setBusy(p.id); await fetch(`/api/shop-manager/image?id=${p.id}`, { method: "DELETE" }); setRows((c) => c.map((x) => x.id === p.id ? { ...x, img: "" } : x)); setBusy(""); }
  async function hide(p: P) { await fetch("/api/shop-manager/products", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, hidden: !p.hidden }) }); setRows((c) => c.map((x) => x.id === p.id ? { ...x, hidden: !p.hidden } : x)); }

  // category photos
  const [cps, setCps] = useState<{ cat: string; count: number; url: string }[]>([]), [cbusy, setCbusy] = useState("");
  const loadCats = useCallback(() => { fetch("/api/shop-manager/cat-image", { cache: "no-store" }).then((r) => r.json()).then((d) => setCps(d.cats || [])).catch(() => {}); }, []);
  useEffect(() => { if (tab === "cats") loadCats(); }, [tab, loadCats]);
  async function upCat(cat: string, f?: File) {
    if (!f) return; setCbusy(cat);
    try { const dataUrl = await resize(f, 640); const r = await fetch("/api/shop-manager/cat-image", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cat, dataUrl }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error); loadCats(); flash("Category ki photo lag gayi."); }
    catch (e: any) { flash(e?.message || "Photo save nahi hui."); } finally { setCbusy(""); }
  }
  async function rmCat(cat: string) { setCbusy(cat); await fetch(`/api/shop-manager/cat-image?cat=${encodeURIComponent(cat)}`, { method: "DELETE" }); loadCats(); setCbusy(""); }

  // settings
  const [cfg, setCfg] = useState<Cfg | null>(null);
  useEffect(() => { if (tab === "settings" && !cfg) fetch("/api/shop-manager/settings", { cache: "no-store" }).then((r) => r.json()).then(setCfg).catch(() => {}); }, [tab, cfg]);
  async function upLogo(f?: File) {
    if (!f) return;
    try {
      const url = URL.createObjectURL(f), im = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error("Logo khul nahi saka.")); i.src = url; });
      const k = Math.min(1, 400 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const r = await fetch("/api/shop-manager/logo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataUrl: c.toDataURL("image/png") }) }); const d = await r.json();
      if (!r.ok) throw new Error(d.error); setCfg((x) => x && { ...x, logo: d.logo }); flash("Logo lag gaya.");
    } catch (e: any) { flash(e?.message || "Logo save nahi hua."); }
  }
  async function resetLogo() { await fetch("/api/shop-manager/logo", { method: "DELETE" }); setCfg((x) => x && { ...x, logo: "" }); flash("Default AML STORE logo wapas."); }
  async function saveCfg() { const r = await fetch("/api/shop-manager/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cfg) }); if (r.ok) { setCfg(await r.json()); flash("Settings save ho gayin."); } else flash("Save nahi hua."); }

  // customer access (username + password)
  const [cq, setCq] = useState(""), [cl, setCl] = useState<Cu[]>([]), [sel, setSel] = useState<Cu | null>(null), [un, setUn] = useState(""), [pw, setPw] = useState(""), [made, setMade] = useState<{ name: string; phone: string; user: string; pass: string } | null>(null);
  const search = useCallback(() => { if (cq.trim().length < 2) { setCl([]); return; } fetch(`/api/shop-manager/customers?q=${encodeURIComponent(cq)}`).then((r) => r.json()).then((d) => setCl(Array.isArray(d) ? d : [])); }, [cq]);
  useEffect(() => { const t = setTimeout(search, 250); return () => clearTimeout(t); }, [search]);
  const [acc, setAcc] = useState<Cu[]>([]);
  const loadAcc = useCallback(() => { fetch("/api/shop-manager/customers?access=1", { cache: "no-store" }).then((r) => r.json()).then((d) => setAcc(Array.isArray(d) ? d : [])).catch(() => {}); }, []);
  useEffect(() => { if (tab === "links") loadAcc(); }, [tab, loadAcc]);
  const pick = (c: Cu) => { setSel(c); setUn(c.username || ""); setPw(""); setMade(null); };
  async function saveAccess() {
    if (!sel) return;
    const r = await fetch("/api/shop-manager/access", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customerId: sel.id, username: un, password: pw }) }); const d = await r.json();
    if (!r.ok) return flash(d.error || "Save nahi hua.");
    setMade({ name: d.name, phone: d.phone, user: d.username, pass: pw }); setSel({ ...sel, username: d.username }); setPw(""); search(); loadAcc(); flash("Access save ho gaya.");
  }
  async function stopAccess() {
    if (!sel || !confirm(`${sel.name} ka shop access band karein? Uska username/password khatam ho jayega.`)) return;
    await fetch(`/api/shop-manager/access?customerId=${sel.id}`, { method: "DELETE" }); setSel(null); setMade(null); search(); loadAcc(); flash("Access band kar diya.");
  }
  const copy = (t: string) => { navigator.clipboard?.writeText(t).then(() => flash("Copy ho gaya."), () => flash("Copy nahi hua.")); };
  const waShare = (phone: string, text: string) => window.open(`https://wa.me/${toIntl(phone)}?text=${encodeURIComponent(text)}`, "_blank");
  const msgFor = (m: { name: string; user: string; pass: string }) => `Assalam o Alaikum ${m.name},\nAap ka online shop access:\nLink: ${link}\nUsername: ${m.user}\nPassword: ${m.pass}\nIs link par login kar ke rates aur availability dekhein aur order karein. Password kisi ko na batayein.`;

  const inp: React.CSSProperties = { padding: "9px 11px", borderRadius: 9, border: "1px solid #8aa", background: "#fff", color: "#111", fontSize: 14, width: "100%" };
  const card: React.CSSProperties = { border: "1px solid rgba(120,160,200,.4)", borderRadius: 12, padding: 12, background: "rgba(255,255,255,.06)" };
  const btn = (on = false): React.CSSProperties => ({ padding: "8px 14px", borderRadius: 9, border: "1px solid #3b82f6", background: on ? "#2563eb" : "transparent", color: on ? "#fff" : "inherit", fontWeight: 700, cursor: "pointer" });

  return <main style={{ maxWidth: 1000, margin: "0 auto", padding: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}><h1 style={{ margin: 0 }}>🌐 Online Shop Manager</h1><div style={{ display: "flex", gap: 8 }}><Link href="/shop-orders" style={{ ...btn(), textDecoration: "none", color: "inherit" }}>📥 Online Orders</Link><Link href="/" style={{ ...btn(), textDecoration: "none", color: "inherit" }}>← Home</Link></div></div>
    <div style={{ ...card, margin: "12px 0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span>Public link:</span><b style={{ wordBreak: "break-all" }}>{link}</b>
      <button style={btn()} onClick={() => copy(link)}>Copy</button><button style={btn()} onClick={() => window.open(link, "_blank")}>Open</button><button style={btn()} onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent("Hamari online shop dekhein (rates aur availability): " + link)}`, "_blank")}>WhatsApp</button></div>
    <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>{(["products", "cats", "settings", "links"] as const).map((t) => <button key={t} style={btn(tab === t)} onClick={() => setTab(t)}>{t === "products" ? "📦 Products & Photos" : t === "cats" ? "🗂 Category Photos" : t === "settings" ? "⚙️ Shop Settings" : "🔑 Customer Access"}</button>)}</div>
    {msg && <div style={{ position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)", background: "#111", color: "#fff", padding: "10px 18px", borderRadius: 10, zIndex: 99 }}>{msg}</div>}

    {tab === "products" && <div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr", gap: 8, marginBottom: 10 }}>
        <input style={inp} placeholder="Search item…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={inp} value={cat} onChange={(e) => setCat(e.target.value)}><option value="">Sab categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>
        <select style={inp} value={only} onChange={(e) => setOnly(e.target.value)}><option value="">Sab</option><option value="noimg">Bina photo</option><option value="img">Photo wale</option><option value="hidden">Shop se chhupe</option></select></div>
      <p style={{ opacity: .8, fontSize: 13 }}>{total} items. Rate aur stock POS se khud update hote hain. Yahan sirf photo aur chhupana/dikhana hai. (Rate 0 wale items shop par nazar nahi aate.)</p>
      <div style={{ display: "grid", gap: 8 }}>{rows.map((p) => <div key={p.id} style={{ ...card, display: "flex", gap: 10, alignItems: "center", opacity: p.hidden ? .55 : 1 }}>
        <div style={{ width: 64, height: 64, borderRadius: 10, background: "#cde", overflow: "hidden", flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", color: "#357" }}>{p.img ? <img src={p.img} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "No photo"}</div>
        <div style={{ flex: 1, minWidth: 0 }}><b>{p.name}</b><div style={{ fontSize: 12, opacity: .85 }}>{p.category} · Retail Rs.{money(p.price)} · Wholesale Rs.{money(p.wholesale)} · Stock {p.stock}</div></div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
          <label style={{ ...btn(), fontSize: 13 }}>{busy === p.id ? "…" : p.img ? "📷 Badlein" : "📷 Photo"}<input type="file" accept="image/*" hidden onChange={(e) => { void upload(p, e.target.files?.[0]); e.target.value = ""; }} /></label>
          {p.img && <button style={{ ...btn(), fontSize: 13 }} onClick={() => void rmImg(p)}>🗑</button>}
          <button style={{ ...btn(p.hidden), fontSize: 13 }} onClick={() => void hide(p)}>{p.hidden ? "Dikhayein" : "Chhupayein"}</button></div></div>)}</div>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 12 }}><button style={btn()} disabled={page <= 1} onClick={() => setPage(page - 1)}>← Pehle</button><span>{page}/{pages || 1}</span><button style={btn()} disabled={page >= pages} onClick={() => setPage(page + 1)}>Agle →</button></div></div>}

    {tab === "cats" && <div style={{ display: "grid", gap: 8 }}>
      <p style={{ margin: 0, opacity: .85, fontSize: 13 }}>Har category ki ek photo lagayein: us category ke wo saare items (naye bhi) jin ki apni photo nahi, un par yehi dikhegi. Kisi item ki apni photo ho to wo pehle dikhti hai. Photo na ho to AML STORE logo.</p>
      {!cps.length && <p>Categories load ho rahi hain…</p>}
      {cps.map((c) => <div key={c.cat} style={{ ...card, display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ width: 64, height: 64, borderRadius: 10, background: "#cde", overflow: "hidden", flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", color: "#357", fontSize: 11 }}>{c.url ? <img src={c.url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "No photo"}</div>
        <div style={{ flex: 1, minWidth: 0 }}><b>{c.cat}</b><div style={{ fontSize: 12, opacity: .85 }}>{c.count} items</div></div>
        <div style={{ display: "flex", gap: 6 }}><label style={{ ...btn(), fontSize: 13 }}>{cbusy === c.cat ? "…" : c.url ? "📷 Badlein" : "📷 Photo lagayein"}<input type="file" accept="image/*" hidden onChange={(e) => { void upCat(c.cat, e.target.files?.[0]); e.target.value = ""; }} /></label>{c.url && <button style={{ ...btn(), fontSize: 13 }} onClick={() => void rmCat(c.cat)}>🗑</button>}</div></div>)}</div>}

    {tab === "settings" && cfg && <div style={{ ...card, display: "grid", gap: 10, maxWidth: 560 }}>
      <label><input type="checkbox" checked={cfg.enabled} onChange={(e) => setCfg({ ...cfg, enabled: e.target.checked })} /> Online shop chalu hai</label>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>{cfg.logo ? <img src={cfg.logo} alt="" style={{ width: 70, height: 70, objectFit: "contain", background: "#fff", borderRadius: 10 }} /> : <div style={{ width: 70, height: 70, borderRadius: 14, background: "linear-gradient(135deg,#1d8fe8,#0b4f9c)", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontWeight: 900, lineHeight: 1 }}><span style={{ fontSize: 22 }}>AML</span><span style={{ fontSize: 10, letterSpacing: 2 }}>STORE</span></div>}
        <div style={{ display: "grid", gap: 6 }}><b>Shop ka logo</b><div style={{ display: "flex", gap: 6 }}><label style={{ ...btn(), fontSize: 13 }}>🖼 Logo badlein<input type="file" accept="image/*" hidden onChange={(e) => { void upLogo(e.target.files?.[0]); e.target.value = ""; }} /></label>{cfg.logo && <button style={{ ...btn(), fontSize: 13 }} onClick={() => void resetLogo()}>Default par wapas</button>}</div><span style={{ fontSize: 12, opacity: .8 }}>Photo na wale items par bhi yehi logo dikhta hai.</span></div></div>
      <label>Shop ka naam<input style={inp} value={cfg.title} onChange={(e) => setCfg({ ...cfg, title: e.target.value })} /></label>
      <label>Tagline<input style={inp} value={cfg.tagline} onChange={(e) => setCfg({ ...cfg, tagline: e.target.value })} /></label>
      <label>Order wala WhatsApp number (03xx… ya 92…)<input style={inp} inputMode="tel" value={cfg.whatsapp} onChange={(e) => setCfg({ ...cfg, whatsapp: e.target.value })} /></label>
      <label>Stock kaise dikhayein<select style={inp} value={cfg.showStock} onChange={(e) => setCfg({ ...cfg, showStock: e.target.value })}><option value="label">Sirf Available / Khatam</option><option value="count">Asal quantity</option><option value="hide">Sirf Khatam wale par</option></select></label>
      <label><input type="checkbox" checked={!!cfg.publicRates} onChange={(e) => setCfg({ ...cfg, publicRates: e.target.checked })} /> 🌐 Public: bina login ke koi bhi RETAIL rate dekh sake (order sirf login wale karenge)</label>
      <label><input type="checkbox" checked={cfg.hideOut} onChange={(e) => setCfg({ ...cfg, hideOut: e.target.checked })} /> Stock khatam wale items na dikhayein</label>
      <label>Customers ke liye note (offer, timing…)<textarea style={{ ...inp, minHeight: 60 }} value={cfg.note} onChange={(e) => setCfg({ ...cfg, note: e.target.value })} /></label>
      <button style={btn(true)} onClick={() => void saveCfg()}>💾 Save</button></div>}

    {tab === "links" && <div style={{ display: "grid", gap: 10, maxWidth: 640 }}>
      <p style={{ margin: 0, opacity: .85, fontSize: 13 }}>Online shop sirf unhi customers ko khulta hai jin ko aap username (email) aur password dein. Sirf link mil jane se koi kuch nahi dekh sakta. Customer ko uske level ke rates (wholesale/retail) dikhte hain aur order us ke naam par POS mein aata hai.</p>
      <input style={inp} placeholder="Saved customer ka naam ya number search karein…" value={cq} onChange={(e) => setCq(e.target.value)} />
      {cl.map((c) => <div key={c.id} style={{ ...card, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}><div><b>{c.name}</b><div style={{ fontSize: 12, opacity: .8 }}>{c.phone || "Number nahi"} · {c.level === "1" ? "Wholesale" : "Retail"} · {c.username ? `✔ ${c.username}` : "Access nahi"}</div></div><button style={btn(true)} onClick={() => pick(c)}>{c.username ? "Badlein" : "Access dein"}</button></div>)}
      <div style={{ ...card }}><b>✔ Access wale customers ({acc.length})</b>
        {!acc.length && <div style={{ fontSize: 13, opacity: .8, marginTop: 6 }}>Abhi kisi customer ko access nahi diya.</div>}
        {acc.map((c) => <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "7px 0", borderTop: "1px solid rgba(120,160,200,.3)" }}><div style={{ minWidth: 0 }}><b>{c.name}</b> <span style={{ fontSize: 12, opacity: .8 }}>· {c.level === "1" ? "Wholesale" : "Retail"}</span><div style={{ fontSize: 12, opacity: .8, wordBreak: "break-all" }}>{c.username} · {c.lastLogin ? `Akhri login: ${new Date(c.lastLogin).toLocaleString("en-PK")}` : "Abhi tak login nahi kiya"}</div></div><button style={{ ...btn(), fontSize: 13 }} onClick={() => pick(c)}>Badlein</button></div>)}</div>
      {sel && <div style={{ ...card, display: "grid", gap: 8 }}><b>{sel.name}</b>
        <label>Username (customer ki email)<input style={inp} type="email" autoCapitalize="none" value={un} onChange={(e) => setUn(e.target.value)} /></label>
        <label>Password {sel.username ? "(khali chhoden to purana rahega)" : "(aap khud set karein, kam az kam 6)"}<input style={inp} type="text" autoComplete="off" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button style={btn(true)} onClick={() => void saveAccess()}>💾 Save</button>{sel.username && <button style={btn()} onClick={() => void stopAccess()}>Access band karein</button>}</div></div>}
      {made && <div style={{ ...card, borderColor: "#22c55e" }}><b>{made.name}</b> ka access tayyar hai.<div style={{ margin: "8px 0", wordBreak: "break-all" }}>Link: {link}<br />Username: {made.user}<br />{made.pass ? `Password: ${made.pass}` : "Password: (purana hi hai)"}</div>
        {made.pass && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><button style={btn()} onClick={() => copy(msgFor(made))}>Copy</button><button style={btn(true)} onClick={() => waShare(made.phone, msgFor(made))}>💬 Customer ko WhatsApp</button></div>}
        {!made.phone && <p style={{ color: "#c2410c", fontSize: 12 }}>Is customer ka number saved nahi, WhatsApp khali number par khulega.</p>}</div>}</div>}
  </main>;
}
