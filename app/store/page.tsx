"use client";
// Customer online catalog: sirf username/password wale saved customers (login ke baghair kuch nahi dikhta).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Item = { id: string; name: string; category: string; brand: string; price: number; stock: number; img: string };
type Cat = { shop: { logo?: string; title: string; tagline: string; whatsapp: string; note: string; showStock: string; phone: string }; customer: { name: string } | null; level: string; cats: string[]; items: Item[]; total: number; page: number; pages: number; closed?: boolean };
const money = (n: number) => Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 0 });
const CART_KEY = "na-store-cart";

// Default "AML STORE" logo (jab tak owner apna logo na lagaye)
function Logo({ url, big }: { url?: string; big?: boolean }) {
  if (url) return <img src={url} alt="logo" className={big ? "stLogoImg big" : "stLogoImg"} />;
  return <div className={big ? "stLogo big" : "stLogo"}><b>AML</b><span>STORE</span></div>;
}

export default function StorePage() {
  const [info, setInfo] = useState<{ logo?: string; title: string; tagline: string; whatsapp: string; closed?: boolean } | null>(null);
  const [needLogin, setNeedLogin] = useState(false); const [lu, setLu] = useState(""); const [lp, setLp] = useState(""); const [lerr, setLerr] = useState(""); const [lbusy, setLbusy] = useState(false);
  const [q, setQ] = useState(""); const [cat, setCat] = useState("");
  const [data, setData] = useState<Cat | null>(null); const [items, setItems] = useState<Item[]>([]);
  const [page, setPage] = useState(1); const [loading, setLoading] = useState(true); const [err, setErr] = useState("");
  const [cart, setCart] = useState<Record<string, { it: Item; qty: number }>>({});
  const [open, setOpen] = useState(false); const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false); const [done, setDone] = useState<null | { orderNo: string; total: number; waLink: string }>(null); const [formErr, setFormErr] = useState("");
  const seq = useRef(0); const [loginTick, setLoginTick] = useState(0);

  useEffect(() => {
    fetch("/api/store/info", { cache: "no-store" }).then((r) => r.json()).then(setInfo).catch(() => {});
    try { const c = JSON.parse(localStorage.getItem(CART_KEY) || "{}"); if (c && typeof c === "object") setCart(c); } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {} }, [cart]);

  const load = useCallback(async (pg: number, replace: boolean) => {
    const my = ++seq.current; setLoading(true); setErr("");
    try {
      const u = new URLSearchParams({ page: String(pg) }); if (q.trim()) u.set("q", q.trim()); if (cat) u.set("cat", cat);
      const r = await fetch(`/api/store/catalog?${u}`, { cache: "no-store" }); const d = await r.json();
      if (my !== seq.current) return;
      if (r.status === 401) { setNeedLogin(true); setLoading(false); return; }
      setNeedLogin(false);
      if (!r.ok) throw new Error(d.error || "Catalog nahi khula.");
      setData(d); setPage(d.page || pg); setItems((cur) => (replace ? d.items || [] : [...cur, ...(d.items || [])]));
    } catch (e: any) { if (my === seq.current) setErr(e?.message || "Internet check karein."); } finally { if (my === seq.current) setLoading(false); }
  }, [q, cat, loginTick]);
  useEffect(() => { const t = setTimeout(() => void load(1, true), q ? 350 : 0); return () => clearTimeout(t); }, [load, q]);

  // Rate badal gaya ho (ya naya link) to cart ke rate naye catalog se update
  const lines = Object.values(cart); const count = lines.reduce((a, l) => a + l.qty, 0), total = lines.reduce((a, l) => a + l.qty * l.it.price, 0);
  const add = (it: Item, d = 1) => setCart((c) => { const cur = c[it.id]; const qty = (cur?.qty || 0) + d; const n = { ...c }; if (qty <= 0) delete n[it.id]; else n[it.id] = { it: cur ? { ...cur.it, price: it.price } : it, qty: Math.min(999, qty) }; return n; });
  const wa = data?.shop.whatsapp || "";
  const level = data?.level === "1";

  async function send() {
    setFormErr("");
    setBusy(true);
    try {
      const r = await fetch("/api/store/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note, items: lines.map((l) => ({ id: l.it.id, qty: l.qty })) }) });
      const d = await r.json(); if (r.status === 401) { setNeedLogin(true); setOpen(false); } if (!r.ok) throw new Error(d.error || "Order nahi gaya.");
      setDone({ orderNo: d.orderNo, total: d.total, waLink: d.waLink }); setCart({}); setNote("");
    } catch (e: any) { setFormErr(e?.message || "Order nahi gaya. Internet check karein."); } finally { setBusy(false); }
  }
  const catList = useMemo(() => data?.cats || [], [data]);

  async function login() {
    setLerr(""); setLbusy(true);
    try { const r = await fetch("/api/store/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ user: lu, pass: lp }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || "Login nahi hua."); setLp(""); setNeedLogin(false); setLoginTick((x) => x + 1); }
    catch (e: any) { setLerr(e?.message || "Internet check karein."); } finally { setLbusy(false); }
  }
  async function logout() { await fetch("/api/store/logout", { method: "POST" }); setCart({}); setItems([]); setData(null); setNeedLogin(true); }

  if (info?.closed || data?.closed) return <div className="st"><style>{CSS}</style><div className="stClosed"><h1>{info?.title || data?.shop.title}</h1><p>Shop ka online catalog abhi band hai. Hum se WhatsApp par rabta karein.</p></div></div>;
  if (needLogin) return <div className="st"><style>{CSS}</style><div className="stLogin"><div className="stLbox">
    <Logo url={info?.logo} big /><h1>{info?.title || "Online Shop"}</h1><p className="muted">{info?.tagline}</p>
    <h2>🔒 Customer Login</h2>
    <input placeholder="Username / Email" autoCapitalize="none" autoCorrect="off" value={lu} onChange={(e) => setLu(e.target.value)} />
    <input placeholder="Password" type="password" value={lp} onChange={(e) => setLp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void login()} />
    {lerr && <div className="stErr">{lerr}</div>}
    <button className="stSend" disabled={lbusy || !lu || !lp} onClick={() => void login()}>{lbusy ? "Check ho raha hai…" : "Login"}</button>
    <p className="muted c">Username aur password dukan se hasil karein.</p>
    {info?.whatsapp && <a className="stWa big" href={`https://wa.me/${info.whatsapp}?text=${encodeURIComponent("Assalam o Alaikum, mujhe online shop ka username/password chahiye.")}`} target="_blank" rel="noreferrer">💬 Dukan se WhatsApp par mangwayein</a>}
  </div></div></div>;

  return <div className="st"><style>{CSS}</style>
    <header className="stHead">
      <div className="stTop"><Logo url={data?.shop.logo} /><div style={{ flex: 1 }}><h1>{data?.shop.title || "Online Shop"}</h1><p>{data?.shop.tagline}</p></div>
        {wa && <a className="stWa" href={`https://wa.me/${wa}?text=${encodeURIComponent("Assalam o Alaikum, mujhe rate / availability puchni hai.")}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>}</div>
      {data?.customer && <div className="stHi">Assalam o Alaikum, <b>{data.customer.name}</b> {level ? "· Wholesale rates" : "· Aap ke rates"} <button className="stOut" onClick={() => void logout()}>Logout</button></div>}
      {data?.shop.note && <div className="stNote">{data.shop.note}</div>}
      <input className="stSearch" placeholder="🔍 Item search: model ya naam (jaise: tecno spark lcd)" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="stCats"><button className={!cat ? "on" : ""} onClick={() => setCat("")}>Sab</button>{catList.map((c) => <button key={c} className={cat === c ? "on" : ""} onClick={() => setCat(c)}>{c}</button>)}</div>
    </header>

    <main className="stMain">
      {err && <div className="stErr">{err} <button onClick={() => void load(1, true)}>Dobara</button></div>}
      <div className="stGrid">
        {items.map((it) => { const inCart = cart[it.id]?.qty || 0; const out = it.stock <= 0; return <div className="stCard" key={it.id}>
          <div className="stImg">{it.img ? <img src={it.img} alt={it.name} loading="lazy" /> : <Logo url={data?.shop.logo} big />}</div>
          <div className="stBody"><div className="stCat">{it.category}</div><div className="stName">{it.name}</div>
            <div className="stRow"><b className="stPrice">Rs. {money(it.price)}</b>
              {data?.shop.showStock !== "hide" || out ? <span className={out ? "stBad" : "stOk"}>{out ? "Stock khatam" : data?.shop.showStock === "count" ? `Stock ${it.stock}` : "Available"}</span> : <span className="stOk">Available</span>}</div>
            {inCart ? <div className="stQty"><button onClick={() => add(it, -1)}>−</button><b>{inCart}</b><button onClick={() => add(it, 1)}>+</button></div> : <button className="stAdd" onClick={() => add(it, 1)}>{out ? "Order par mangwayein" : "➕ Add"}</button>}
          </div></div>; })}
      </div>
      {!loading && !items.length && !err && <p className="stEmpty">Koi item nahi mila. Search badal kar dekhein ya WhatsApp karein.</p>}
      {loading && <p className="stEmpty">Loading…</p>}
      {data && page < data.pages && !loading && <button className="stMore" onClick={() => void load(page + 1, false)}>Aur items dikhayein ({items.length}/{data.total})</button>}
    </main>

    {count > 0 && !open && <button className="stFab" onClick={() => { setOpen(true); setDone(null); }}>🛒 Cart ({count}) · Rs. {money(total)}</button>}

    {(open || done) && <div className="stSheetBack" onClick={() => { setOpen(false); setDone(null); }}><div className="stSheet" onClick={(e) => e.stopPropagation()}>
      {done ? <div className="stDone"><div className="tick">✔</div><h2>Order mil gaya!</h2><p>Order No <b>{done.orderNo}</b> · Rs. {money(done.total)}</p><p className="muted">Hum jald aap se rabta karenge. Foran jawab ke liye WhatsApp par bhi bhej dein:</p>
        {done.waLink && <a className="stWa big" href={done.waLink} target="_blank" rel="noreferrer">💬 WhatsApp par order bhejein</a>}
        <button className="stGhost" onClick={() => { setDone(null); setOpen(false); }}>Aur shopping karein</button></div>
        : <><div className="stSheetHead"><h2>🛒 Aap ka Cart</h2><button onClick={() => setOpen(false)}>✕</button></div>
          <div className="stLines">{lines.map((l) => <div className="stLine" key={l.it.id}><div><div className="n">{l.it.name}</div><div className="muted">Rs. {money(l.it.price)} × {l.qty} = <b>Rs. {money(l.it.price * l.qty)}</b></div></div>
            <div className="stQty sm"><button onClick={() => add(l.it, -1)}>−</button><b>{l.qty}</b><button onClick={() => add(l.it, 1)}>+</button></div></div>)}</div>
          <div className="stTotal">Total <b>Rs. {money(total)}</b></div>
          <textarea className="stTa" placeholder="Koi note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          {formErr && <div className="stErr">{formErr}</div>}
          <button className="stSend" disabled={busy || !lines.length} onClick={() => void send()}>{busy ? "Bhej rahe hain…" : "✅ Order bhejein"}</button>
          <p className="muted c">Rate aur availability dukan par confirm hoti hai.</p></>}
    </div></div>}
  </div>;
}

const CSS = `
.helplineMark{display:none!important}
.st{position:fixed;inset:0;overflow:auto;background:linear-gradient(180deg,#e3f1fd,#f3f9ff 40%,#eaf4fd);color:#0b2540;font-family:Inter,"Segoe UI",Roboto,system-ui,Arial,sans-serif;-webkit-font-smoothing:antialiased;z-index:50}
.st *{box-sizing:border-box}.st h1,.st h2,.st p{margin:0}
.stHead{position:sticky;top:0;z-index:5;background:linear-gradient(135deg,#0b2a4a,#0f4c81 60%,#1d8fe8);color:#fff;padding:12px 14px 10px;box-shadow:0 3px 14px rgba(11,42,74,.3)}
.stTop{display:flex;align-items:center;justify-content:space-between;gap:10px}.stTop h1{font-size:20px;font-weight:800}.stTop p{font-size:12px;opacity:.85}
.stWa{background:#22c55e;color:#fff;text-decoration:none;padding:8px 14px;border-radius:999px;font-weight:800;font-size:14px;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.25)}.stWa.big{display:block;text-align:center;margin:12px 0;padding:13px;font-size:16px;border-radius:12px}
.stHi{margin-top:8px;background:rgba(255,255,255,.15);padding:6px 10px;border-radius:8px;font-size:13px}.stOut{float:right;border:0;background:rgba(255,255,255,.25);color:#fff;border-radius:8px;padding:2px 10px;font-weight:700;cursor:pointer}.stLogin{min-height:100%;display:flex;align-items:center;justify-content:center;padding:18px}.stLbox{background:#fff;border-radius:18px;padding:22px;width:100%;max-width:380px;display:grid;gap:10px;box-shadow:0 8px 30px rgba(11,42,74,.18)}.stLbox h1{font-size:22px;color:#0b2a4a}.stLbox h2{font-size:17px;margin-top:6px}.stLbox input{padding:12px;border:1.5px solid #b6d6f0;border-radius:10px;font-size:15px}.stLogo{flex:0 0 auto;width:46px;height:46px;border-radius:12px;background:linear-gradient(135deg,#1d8fe8,#0b4f9c);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;box-shadow:0 2px 8px rgba(0,0,0,.25);border:2px solid rgba(255,255,255,.7)}.stLogo b{font-size:16px;font-weight:900;letter-spacing:.5px}.stLogo span{font-size:7.5px;font-weight:800;letter-spacing:1.5px;margin-top:2px}.stLogo.big{width:58%;height:auto;aspect-ratio:1/1;border-radius:20px;margin:0 auto}.stLogo.big b{font-size:34px}.stLogo.big span{font-size:13px;letter-spacing:3px;margin-top:4px}.stLogoImg{width:46px;height:46px;border-radius:12px;object-fit:contain;background:#fff;flex:0 0 auto}.stLogoImg.big{width:70%!important;height:70%!important;object-fit:contain;background:transparent;border-radius:0}.stLbox .stLogo.big,.stLbox .stLogoImg.big{width:90px!important;height:90px!important;margin:0 auto}.stNote{margin-top:6px;font-size:12px;opacity:.9}
.stSearch{width:100%;margin-top:10px;padding:11px 14px;border-radius:12px;border:0;font-size:15px;outline:0;background:#fff;color:#0b2540}
.stCats{display:flex;gap:6px;overflow-x:auto;margin-top:9px;padding-bottom:2px;scrollbar-width:none}.stCats::-webkit-scrollbar{display:none}
.stCats button{flex:0 0 auto;border:0;background:rgba(255,255,255,.18);color:#fff;padding:6px 13px;border-radius:999px;font-weight:700;font-size:13px;cursor:pointer}.stCats button.on{background:#fff;color:#0b6fcf}
.stMain{padding:12px 12px 90px;max-width:1100px;margin:0 auto}
.stGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
.stCard{background:#fff;border:1px solid #cfe3f5;border-radius:14px;overflow:hidden;box-shadow:0 1px 2px rgba(11,42,74,.06),0 4px 14px rgba(29,143,232,.10);display:flex;flex-direction:column}
.stImg{aspect-ratio:1/1;background:linear-gradient(135deg,#dff0ff,#bfe0fb);display:flex;align-items:center;justify-content:center;color:#0b6fcf;font-size:30px;font-weight:900}.stImg img{width:100%;height:100%;object-fit:cover}
.stBody{padding:9px;display:flex;flex-direction:column;gap:5px;flex:1}.stCat{font-size:11px;color:#4f6a86;font-weight:700;text-transform:uppercase}
.stName{font-size:13px;font-weight:700;line-height:1.25;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;min-height:49px}
.stRow{display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}.stPrice{color:#0b6fcf;font-size:16px}
.stOk{background:#dcfce7;color:#15803d;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800}.stBad{background:#fee2e2;color:#b91c1c;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800}
.stAdd{margin-top:auto;border:0;background:linear-gradient(135deg,#1d8fe8,#0b6fcf);color:#fff;padding:9px;border-radius:10px;font-weight:800;font-size:14px;cursor:pointer}
.stQty{margin-top:auto;display:flex;align-items:center;justify-content:space-between;background:#e3f2ff;border-radius:10px;padding:3px}.stQty button{width:38px;height:34px;border:0;border-radius:8px;background:#1d8fe8;color:#fff;font-size:20px;font-weight:800;cursor:pointer}.stQty b{font-size:16px}.stQty.sm button{width:32px;height:30px}
.stMore{display:block;margin:16px auto;padding:11px 22px;border:1.5px solid #1d8fe8;background:#fff;color:#0b6fcf;border-radius:12px;font-weight:800;cursor:pointer}
.stEmpty{text-align:center;padding:26px;color:#4f6a86}.stErr{background:#fee2e2;color:#991b1b;padding:9px 12px;border-radius:10px;margin:8px 0;font-size:14px}.stErr button{margin-left:8px}
.stFab{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:20;border:0;background:linear-gradient(135deg,#22c55e,#15803d);color:#fff;padding:14px 22px;border-radius:999px;font-size:16px;font-weight:800;box-shadow:0 6px 20px rgba(21,128,61,.45);cursor:pointer}
.stSheetBack{position:fixed;inset:0;z-index:40;background:rgba(11,42,74,.55);display:flex;align-items:flex-end;justify-content:center}
.stSheet{background:#fff;width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:18px 18px 0 0;padding:14px}
.stSheetHead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}.stSheetHead button{border:0;background:#eef6ff;border-radius:50%;width:34px;height:34px;font-size:16px;cursor:pointer}
.stLine{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid #e1eefa}.stLine .n{font-weight:700;font-size:14px}.muted{color:#4f6a86;font-size:12px}.muted.c{text-align:center;margin-top:8px}
.stTotal{display:flex;justify-content:space-between;font-size:18px;padding:12px 0}.stTotal b{color:#0b6fcf}
.stForm{display:grid;gap:8px}.stForm input,.stTa{width:100%;padding:11px;border:1.5px solid #b6d6f0;border-radius:10px;font-size:15px;background:#fff;color:#0b2540}.stTa{margin-top:8px;min-height:60px;resize:vertical}
.stSend{width:100%;margin-top:10px;border:0;background:linear-gradient(135deg,#22c55e,#15803d);color:#fff;padding:14px;border-radius:12px;font-size:17px;font-weight:800;cursor:pointer}.stSend:disabled{opacity:.6}
.stDone{text-align:center;padding:10px 4px}.stDone .tick{width:62px;height:62px;border-radius:50%;background:#dcfce7;color:#15803d;font-size:34px;display:flex;align-items:center;justify-content:center;margin:0 auto 10px}.stDone p{margin:6px 0}
.stGhost{border:0;background:#eef6ff;color:#0b6fcf;padding:11px 18px;border-radius:10px;font-weight:800;cursor:pointer}
.stClosed{padding:60px 20px;text-align:center}
`;
