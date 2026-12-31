"use client";

import { DEFAULT_WARRANTIES, loadBill, type Warranty, type RateRule } from "@/lib/billSettings";
import { SHOP } from "@/lib/shop";
import SearchSelect from "@/app/components/SearchSelect";
import { ALT_ROUTES, OTHER_SHORTCUTS } from "@/lib/shortcuts";
import { useEffect, useState } from "react";
import Link from "next/link";
import { AUTO_RULES_TYPE, AutoRule, DEFAULT_RULES, ruleMatches, BRAND_RULES_TYPE, BrandRule, matchBrandRule, DEFAULT_BRANDS, withNewDefaults, catKey } from "@/lib/autoRules";
import { THEMES, getTheme, setTheme, getLayout, setLayout, DashLayout } from "@/lib/themes";
import UsersPanel from "./UsersPanel";
import RateListImport from "@/app/components/RateListImport"; // TEMP-RATELIST
import ProductMerge from "@/app/components/ProductMerge";
import LoginDevices from "@/app/components/LoginDevices";
import AccountSecurity from "@/app/components/AccountSecurity";
import NotifSettings from "@/app/components/NotifSettings";
import FinderSettings from "@/app/components/FinderSettings";

const arr = (r: Response) => r.json().then((d: any) => (Array.isArray(d) ? d : []));
const blankRule = (): AutoRule => ({ id: `r-${Date.now()}`, keywords: "", category: "", brand: "", brandType: "Parts", productGroup: "Mobile Parts", itemType: "Part" });

export default function Settings() {
  const [autoPrint, setAutoPrint] = useState(false);
  useEffect(() => { try { setAutoPrint(localStorage.getItem("na-autoprint") === "1"); } catch {} }, []);
  const [s, setS] = useState<any>({ shopName: SHOP.nameUpper, address: "", phone: "", defaultWarranty: 7, currency: "PKR" });
  const [msg, setMsg] = useState("");
  const [sec, setSec] = useState<string | null>(null);
  const [theme, setThemeState] = useState("blue");
  const [layout, setLayoutState] = useState<DashLayout>("classic");
  const [rules, setRules] = useState<AutoRule[]>(DEFAULT_RULES);
  const [ruleId, setRuleId] = useState("");
  const [ruleMsg, setRuleMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [cats, setCats] = useState<string[]>([]);
  const [newCat, setNewCat] = useState<string[]>([]);
  const [testName, setTestName] = useState("");
  const [brandRules, setBrandRules] = useState<BrandRule[]>([]);
  // Auto Select Rules ke dropdowns (Brand / Brand Type / Product Group / Item Type): maujooda options + products se
  const [lists, setLists] = useState<Record<string, string[]>>({});
  const [brandRuleId, setBrandRuleId] = useState("");
  const [brandNames, setBrandNames] = useState<string[]>([]);
  const [brandMsg, setBrandMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [brandTest, setBrandTest] = useState("");
  const [newBrandIds, setNewBrandIds] = useState<string[]>([]);
  const [mFrom, setMFrom] = useState("");
  const [mTo, setMTo] = useState("");
  const [mMsg, setMMsg] = useState<{ text: string; ok: boolean } | null>(null);
  async function mergeCats() {
    if (!mFrom || !mTo || mFrom === mTo) { setMMsg({ text: "Dono alag categories chunein.", ok: false }); return; }
    if (!window.confirm(`"${mFrom}" ke sab products "${mTo}" mein chale jayenge aur "${mFrom}" category khatam ho jayegi. Koi product delete nahi hota. Theek hai?`)) return;
    try {
      const r = await fetch("/api/categories/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: mFrom, to: mTo }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Merge nahi hui");
      setMMsg({ text: `Ho gaya: ${d.products} products, ${d.orders} orders, ${d.rules} rules "${mTo}" mein aa gaye. Page refresh ho raha hai…`, ok: true });
      setTimeout(() => window.location.reload(), 1800);
    } catch (e: any) { setMMsg({ text: e?.message || "Merge nahi hui.", ok: false }); }
  }
  const hitIdx = testName.trim() ? rules.findIndex(r => ruleMatches(r, testName)) : -1;

  useEffect(() => {
    setThemeState(getTheme());
    setLayoutState(getLayout());
    fetch("/api/data?collection=settings&limit=10").then(arr).then(x => { if (x[0]) setS(x[0]); }).catch(() => {});
    fetch("/api/data?collection=productOptions&limit=5000", { cache: "no-store" }).then(arr).then(o => {
      const saved = o.find((x: any) => x.type === AUTO_RULES_TYPE);
      if (saved) { setRuleId(String(saved._id)); if (Array.isArray(saved.rules) && saved.rules.length) setRules(withNewDefaults(saved.rules)); }
      const bs = o.find((x: any) => x.type === BRAND_RULES_TYPE);
      if (bs) setBrandRuleId(String(bs._id));
      const fromOpts = (t: string) => o.filter((x: any) => x.type === t).map((x: any) => String(x.name || "").trim()).filter(Boolean);
      setLists({ brand: fromOpts("brand"), brandType: fromOpts("brandType"), productGroup: fromOpts("productGroup"), itemType: fromOpts("itemType") });
      const optBrands = o.filter((x: any) => x.type === "brand").map((x: any) => String(x.name || "").trim()).filter(Boolean);
      setBrandNames(optBrands);
      // Pehle se maujood brands (Samsung, Vivo waghera + products/options wale) bhi list mein dikhayein, taake keywords manual set ho saken.
      const merge = (prods: any[]) => {
        const saved: BrandRule[] = bs && Array.isArray(bs.rules) ? bs.rules : [];
        const known = new Set(saved.map(r => String(r.brand || "").trim().toLowerCase()));
        const names = [...DEFAULT_BRANDS, ...optBrands, ...prods.map(p => String(p.brand || "").trim())].filter(b => b && !/^(other|universal)$/i.test(b));
        const extra: BrandRule[] = [];
        for (const n of names) { const k = n.toLowerCase(); if (known.has(k)) continue; known.add(k); extra.push({ id: `b-${k.replace(/[^a-z0-9]/g, "")}`, brand: n, keywords: "" }); }
        setBrandRules([...saved, ...extra]);
      };
      merge([]);
      fetch("/api/data?collection=products&limit=20000", { cache: "no-store" }).then(arr).then((prods: any[]) => { merge(prods); setLists(cur => { const nx = { ...cur }; for (const t of ["brand", "brandType", "productGroup", "itemType"]) nx[t] = [...(cur[t] || []), ...prods.map((p: any) => String(p[t] || "").trim()).filter(Boolean)]; return nx; }); setCats(cur => Array.from(new Set([...cur, ...prods.map(p => String(p.category || "").trim())])).filter(Boolean)); }).catch(() => {});
      setCats(Array.from(new Set(o.filter((x: any) => x.type === "category").map((x: any) => String(x.name || "")))).filter(Boolean) as string[]);
    }).catch(() => {});
  }, []);

  const [rCat, setRCat] = useState(""); const [rR, setRR] = useState("2"); const [rW, setRW] = useState("1.5");
  const warrList: Warranty[] = Array.isArray(s.warranties) ? s.warranties : DEFAULT_WARRANTIES;
  const setWarr = (i: number, patch: Partial<Warranty>) => setS({ ...s, warranties: warrList.map((w, k) => (k === i ? { ...w, ...patch } : w)) });
  const rRules: RateRule[] = Array.isArray(s.rateRules) ? s.rateRules : [];

  async function save() {
    const all = await fetch("/api/data?collection=settings&limit=10").then(arr);
    const body = { collection: "settings", ...s };
    if (all[0]) await fetch("/api/data", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, id: all[0]._id }) });
    else await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setMsg("Settings save ho gayi.");
    loadBill().catch(() => {});
  }

  async function saveRules(list: AutoRule[]) {
    try {
      const clean = list.filter(r => r.keywords.trim());
      const payload = { collection: "productOptions", type: AUTO_RULES_TYPE, name: "Auto select rules", rules: clean };
      const r = await fetch("/api/data", { method: ruleId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ruleId ? { ...payload, id: ruleId } : payload) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Save nahi hua");
      if (!ruleId && d._id) setRuleId(String(d._id));
      setRules(clean.length ? clean : DEFAULT_RULES);
      setRuleMsg({ text: "Auto-select rules save ho gaye. Add Product page refresh karein.", ok: true });
    } catch (e: any) { setRuleMsg({ text: e?.message || "Rules save nahi hue.", ok: false }); }
  }

  async function saveBrandRules() {
    try {
      const clean = brandRules.map(r => ({ ...r, brand: r.brand.trim(), keywords: r.keywords.trim() })).filter(r => r.brand);
      const payload = { collection: "productOptions", type: BRAND_RULES_TYPE, name: "Brand select rules", rules: clean };
      const r = await fetch("/api/data", { method: brandRuleId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(brandRuleId ? { ...payload, id: brandRuleId } : payload) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Save nahi hua");
      if (!brandRuleId && d._id) setBrandRuleId(String(d._id));
      // Naya brand Make / Brand ki list mein bhi shamil karein (sab categories ke liye), taake dropdown mein nazar aaye.
      const have = new Set(brandNames.map(b => b.toLowerCase()));
      const added: string[] = [];
      for (const br of clean) {
        if (have.has(br.brand.toLowerCase())) continue;
        const x = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collection: "productOptions", type: "brand", name: br.brand, category: "" }) });
        if (x.ok) { added.push(br.brand); have.add(br.brand.toLowerCase()); }
      }
      if (added.length) setBrandNames(cur => [...cur, ...added]);
      setBrandRules(clean);
      setBrandMsg({ text: "Brand selection save ho gayi. Add Product page refresh karein.", ok: true });
    } catch (e: any) { setBrandMsg({ text: e?.message || "Save nahi hua.", ok: false }); }
  }
  const updBrand = (id: string, patch: Partial<BrandRule>) => setBrandRules(cur => cur.map(r => r.id === id ? { ...r, ...patch } : r));
  const brandHit = brandTest.trim() ? matchBrandRule(brandTest, brandRules) : "";

  const catListAll = Array.from(new Set(cats.filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const upd = (id: string, patch: Partial<AutoRule>) => setRules(cur => cur.map(r => r.id === id ? { ...r, ...patch } : r));
  const move = (i: number, d: number) => setRules(cur => { const j = i + d; if (j < 0 || j >= cur.length) return cur; const n = [...cur]; [n[i], n[j]] = [n[j], n[i]]; return n; });

  return <main className="shell">
    <div className="nav"><Link href="/">← Dashboard</Link><Link href="/backup">Backup</Link></div>
    <h1>⚙️ Settings</h1>

    <style>{`
      .stHome{max-width:760px;margin:0 auto}.stGroup{margin:18px 0 6px;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;opacity:.6;padding-left:6px}
      .stList{background:rgba(255,255,255,.04);border:1px solid rgba(148,163,184,.25);border-radius:14px;overflow:hidden}
      .stRow{display:flex;align-items:center;gap:14px;width:100%;padding:13px 16px;background:transparent;border:0;border-bottom:1px solid rgba(148,163,184,.18);color:inherit;text-align:left;cursor:pointer;font:inherit}
      .stRow:last-child{border-bottom:0}.stRow:hover{background:rgba(59,130,246,.12)}
      .stIcon{width:40px;height:40px;border-radius:12px;display:grid;place-items:center;font-size:20px;background:rgba(59,130,246,.18);flex:0 0 auto}
      .stText{flex:1;min-width:0}.stText b{display:block;font-size:16px}.stText small{opacity:.65;font-size:12.5px}.stChev{opacity:.5;font-size:22px}
      .stBar{display:flex;align-items:center;gap:10px;margin:6px 0 14px}.stBack{background:transparent;border:1px solid rgba(148,163,184,.4);color:inherit;border-radius:10px;padding:7px 12px;cursor:pointer;font:inherit}
      .stBar h2{margin:0;font-size:22px}.stBody>.panel>h2:first-child{display:none}.stBody>.panel{margin-top:0}
    `}</style>
    {!sec && <div className="stHome">
      {([
        ["Account", [["account", "👤", "Account", "Username aur password badlein"], ["devices", "📡", "Login Devices", "Kaun, kis device se, kahan se login hua"], ["notif", "🔔", "Notifications", "Is device par kya aur kab notification aaye"], ["finder", "🔧", "Finder Tools", "Compatible finder ki settings aur list ka manager"], ["security", "🛡️", "Security & Permissions", "Staff users, passwords aur kis ko kya access"]]],
        ["Appearance", [["theme", "🎨", "Theme", "App ka rang aur look"]]],
        ["Products", [["rules", "🏷️", "Auto Select Rules", "Product add karte waqt category / brand khud chunna"], ["brands", "🏷️", "Brand Selection", "Brand ke keywords manual set karein"], ["merge", "🧩", "Merge Categories", "Do categories ko aik karein"], ["godmode", "⚡", "Merge Products", "Do products ko aik karein (stock + history saath)"], ["autorate", "💹", "Auto Rate", "Naye product ki pehli purchase par retail / wholesale khud (category ke hisab se)"], ["ratelist", "💡", "Rate List (temporary)", "Purani Excel rate list import, product likhte waqt cost dikhegi"]]],
        ["Business", [["shop", "🏪", "Shop", "Dukaan ka naam, pata aur phone"], ["slip", "🧾", "Bill / Slip", "Logo ka text (AML) aur warranty ki details"], ["autoprint", "🖨", "Auto Print", "Staff ki repair slip ka notification aur print is PC par"], ["shortcuts", "⌨️", "Keyboard Shortcuts", "Tez raste (shortcut keys)"]]],
      ] as [string, [string, string, string, string][]][]).map(([g, rows]) => <div key={g}>
        <div className="stGroup">{g}</div>
        <div className="stList">{rows.map(([id, ic, t, d]) => <button key={id} type="button" className="stRow" onClick={() => { setSec(id); window.scrollTo(0, 0); }}>
          <span className="stIcon">{ic}</span><span className="stText"><b>{t}</b><small>{d}</small></span><span className="stChev">›</span>
        </button>)}</div>
      </div>)}
    </div>}
    {sec && <div className="stHome" style={{ maxWidth: 980 }}>
      <div className="stBar"><button type="button" className="stBack" onClick={() => setSec(null)}>← Settings</button><h2>{({ account: "Account", security: "Security & Permissions", theme: "Theme", rules: "Auto Select Rules", brands: "Brand Selection", merge: "Merge Categories", shop: "Shop", autoprint: "Auto Print", autorate: "Auto Rate", ratelist: "Rate List", godmode: "Merge Products", devices: "Login Devices", notif: "Notifications", finder: "Finder Tools", slip: "Bill / Slip", shortcuts: "Keyboard Shortcuts" } as Record<string, string>)[sec]}</h2></div>
      <div className="stBody">
        {sec === "account" && <><AccountSecurity /><UsersPanel part="account" /></>}
        {sec === "security" && <UsersPanel part="users" />}
        {sec === "devices" && <LoginDevices />}
        {sec === "notif" && <NotifSettings />}
        {sec === "finder" && <FinderSettings />}
        {sec === "theme" && <>
      <div className="panel"><h2>🎨 Theme</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {THEMES.map(t => <button key={t.id} type="button" onClick={() => { setTheme(t.id); setThemeState(t.id); }}
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 14px", borderRadius: 8, cursor: "pointer", border: theme === t.id ? "2px solid #22d3ee" : "1px solid #334155", background: "#0f172a", color: "#e5e7eb" }}>
            <span style={{ width: 22, height: 22, borderRadius: "50%", background: t.swatch, border: "1px solid #fff4" }} />{t.label}{theme === t.id ? " ✓" : ""}
          </button>)}
        </div>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Theme sirf is computer/browser par lagti hai. Print par asar nahi hota.</p>
      </div>
      <div className="panel"><h2>🗂 Dashboard Layout</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {([["classic", "Classic (upar ki bar)"], ["sidebar", "Sidebar (bayen taraf menu)"]] as const).map(([id, label]) => <button key={id} type="button" onClick={() => { setLayout(id); setLayoutState(id); }}
            style={{ padding: "8px 14px", borderRadius: 8, cursor: "pointer", border: layout === id ? "2px solid #22d3ee" : "1px solid #334155", background: "#0f172a", color: "#e5e7eb" }}>{label}{layout === id ? " ✓" : ""}</button>)}
        </div>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Sirf Dashboard (Home) ka look badalta hai. Logout ke baad bhi yehi rahega; jab chahein yahan se badal lein.</p>
      </div>
        </>}
        {sec === "rules" && <>
      <div className="panel"><h2>🏷️ Auto Select Rules (Add Product)</h2>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Product Name mein jo lafz likhein, us se Category waghera khud select hon. Keywords comma (,) se alag karein. Do lafz ek saath chahiye hon to + lagayein, jaise <b>panel+org</b>. Upar wali rule pehle check hoti hai. Khali (blank) field ko chhua nahi jata. Brand khali ho to naam se (Samsung, Vivo…) khud pehchana jata hai.</p>
        <p style={{ color: "#fbbf24", fontSize: 13 }}>Nayi rule <b>sab se upar</b> lagti hai, kyunke upar wali rule pehle check hoti hai. Agar kisi naam par galat category aaye (jaise "panel frame" par Displays), to apni rule ko ↑ se upar kar dein.</p>
        <div style={{ display: "grid", gap: 6, margin: "8px 0 12px" }}>
          <label style={{ fontSize: 13, color: "#94a3b8", fontWeight: 600 }}>🔎 Test: product ka naam likh kar dekhein kaun si rule lagegi
            <input className="input" style={{ marginTop: 4, width: "100%", boxSizing: "border-box", minHeight: 42, fontSize: 16 }} value={testName} onChange={e => setTestName(e.target.value)} placeholder="jaise: Samsung A50 panel frame" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
          {testName.trim() && <div style={{ fontWeight: 700, color: hitIdx >= 0 ? "#4ade80" : "#f87171" }}>{hitIdx >= 0 ? `Rule ${hitIdx + 1} lagegi → Category: ${rules[hitIdx].category || "(khali)"}${rules[hitIdx].keywords ? `  (keywords: ${rules[hitIdx].keywords})` : ""}` : "Koi rule match nahi hui — category khud chunni paregi."}</div>}
        </div>
        <div className="ruleList">
          {rules.map((r, i) => {
            const catOptions = (() => { const seen = new Set<string>(); const out: string[] = []; for (const c of [...cats, ...rules.map(x => x.category), ...DEFAULT_RULES.map(x => x.category)]) { const k = catKey(c); if (c && !seen.has(k)) { seen.add(k); out.push(c); } } return out; })();
            const custom = !!r.category && !catOptions.includes(r.category) || newCat.includes(r.id);
            return <div className="ruleCard" key={r.id}>
              <div className="ruleHead"><b>Rule {i + 1}</b>
                <span><button type="button" aria-label="Upar" onClick={() => move(i, -1)}>↑</button><button type="button" aria-label="Neeche" onClick={() => move(i, 1)}>↓</button><button type="button" aria-label="Delete" onClick={() => setRules(cur => cur.filter(x => x.id !== r.id))}>🗑</button></span></div>
              <label>Keywords<input className="input" value={r.keywords} onChange={e => upd(r.id, { keywords: e.target.value })} placeholder="jaise: incell,tft" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
              <label>Category
                <select className="input" value={custom ? "__new__" : r.category} onChange={e => {
                  if (e.target.value === "__new__") { setNewCat(c => [...c, r.id]); upd(r.id, { category: "" }); }
                  else { setNewCat(c => c.filter(x => x !== r.id)); upd(r.id, { category: e.target.value }); }
                }}>
                  <option value="">— Category chunein —</option>
                  {catOptions.map(c => <option key={c} value={c}>{c}</option>)}
                  <option value="__new__">➕ Nayi category likhein…</option>
                </select>
                {custom && <input className="input" style={{ marginTop: 6 }} value={r.category} onChange={e => upd(r.id, { category: e.target.value })} placeholder="Nayi category ka naam" />}
              </label>
              {(["brand", "brandType", "productGroup", "itemType"] as const).map(f => {
                const base: Record<string, string[]> = { brand: DEFAULT_BRANDS, brandType: ["Phone", "Parts", "Accessories", "Other"], productGroup: ["Mobile Parts", "Accessories", "Phones", "Tools", "Services"], itemType: ["Part", "Accessory", "Phone", "Service", "Tool", "Other"] };
                const opts = Array.from(new Set([...(base[f] || []), ...(lists[f] || []), ...rules.map(x => String((x as any)[f] || "").trim()), String((r as any)[f] || "").trim()].filter(Boolean))).sort((a, b) => a.localeCompare(b));
                const nm = ({ brand: "Brand (optional)", brandType: "Brand Type", productGroup: "Product Group", itemType: "Item Type" } as const)[f];
                return <label key={f}>{nm}<SearchSelect className="input" style={{ width: "100%" }} value={String((r as any)[f] || "")} onChange={v => upd(r.id, { [f]: v } as any)} options={opts} emptyLabel={f === "brand" ? "— koi brand nahi (optional) —" : "— chunein —"} /></label>;
              })}
            </div>;
          })}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <button className="btn" type="button" onClick={() => { setRules(cur => [blankRule(), ...cur]); window.scrollTo?.({ top: 0 }); setTimeout(() => document.querySelector<HTMLElement>(".ruleCard input")?.focus(), 50); }}>＋ Nayi Rule (sab se upar)</button>
          <button className="btn green" type="button" onClick={() => void saveRules(rules)}>Save Rules</button>
          <button className="btn" type="button" onClick={() => { if (window.confirm("Sab rules default par wapas ho jayengi. Save Rules dabane tak change nahi hota. Theek hai?")) setRules(DEFAULT_RULES.map(r => ({ ...r }))); }}>Default par wapas</button>
        </div>
        {ruleMsg && <p role="status" style={{ color: ruleMsg.ok ? "#4ade80" : "#f87171", fontWeight: 700 }}>{ruleMsg.text}</p>}
      </div>
        </>}
        {sec === "brands" && <>
      <div className="panel"><h2>🏷️ Brand Selection (Add Product)</h2>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Product ke naam mein yeh lafz likhein to Make / Brand khud select ho. Brand ka apna naam khud keyword hai (jaise Huawei likhne se Huawei). Extra lafz comma (,) se alag karein, jaise: y9, nova, mate.</p>
        <label style={{ fontSize: 13, color: "#94a3b8", fontWeight: 600 }}>🔎 Test: product ka naam likhein
          <input className="input" style={{ marginTop: 4, width: "100%", boxSizing: "border-box", minHeight: 42, fontSize: 16 }} value={brandTest} onChange={e => setBrandTest(e.target.value)} placeholder="jaise: huawei y9 panel" autoCapitalize="none" autoCorrect="off" spellCheck={false} /></label>
        {brandTest.trim() && <div style={{ fontWeight: 700, color: brandHit ? "#4ade80" : "#f87171" }}>{brandHit ? `Brand select hoga → ${brandHit}` : "Is naam par koi brand rule nahi lagi (purani auto detection chalegi)."}</div>}
        <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
          {brandRules.map(r => <div key={r.id} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(() => {
              const list = Array.from(new Set([...brandNames, ...brandRules.map(x => x.brand.trim())].filter(Boolean))).sort((a, b) => a.localeCompare(b));
              const isNew = newBrandIds.includes(r.id) || (!!r.brand && !list.some(b => b.toLowerCase() === r.brand.trim().toLowerCase()));
              return <div style={{ flex: "1 1 200px", display: "grid", gap: 6 }}>
                <select className="input" value={isNew ? "__new__" : (list.find(b => b.toLowerCase() === r.brand.trim().toLowerCase()) || "")} onChange={e => {
                  if (e.target.value === "__new__") { setNewBrandIds(c => [...c, r.id]); updBrand(r.id, { brand: "" }); }
                  else { setNewBrandIds(c => c.filter(x => x !== r.id)); updBrand(r.id, { brand: e.target.value }); }
                }}>
                  <option value="">— Brand chunein —</option>
                  {list.map(b => <option key={b} value={b}>{b}</option>)}
                  <option value="__new__">➕ Naya brand banayein…</option>
                </select>
                {isNew && <input className="input" value={r.brand} onChange={e => updBrand(r.id, { brand: e.target.value })} placeholder="Naye brand ka naam (jaise Huawei)" autoFocus />}
              </div>;
            })()}
            <input className="input" style={{ flex: "2 1 240px" }} value={r.keywords} onChange={e => updBrand(r.id, { keywords: e.target.value })} placeholder="Extra keywords (optional): y9, nova" autoCapitalize="none" autoCorrect="off" spellCheck={false} />
            <button className="btn" type="button" onClick={() => setBrandRules(cur => cur.filter(x => x.id !== r.id))}>🗑</button>
          </div>)}
          {!brandRules.length && <p style={{ color: "#94a3b8", fontSize: 13 }}>Abhi koi manual brand nahi hai. ➕ dabayein.</p>}
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <button className="btn" type="button" onClick={() => { const id = `b-${Date.now()}`; setNewBrandIds(c => [...c, id]); setBrandRules(cur => [...cur, { id, brand: "", keywords: "" }]); }}>➕ Naya Brand</button>
          <button className="btn green" type="button" onClick={() => void saveBrandRules()}>Save Brands</button>
        </div>
        {brandMsg && <p role="status" style={{ color: brandMsg.ok ? "#4ade80" : "#f87171", fontWeight: 700 }}>{brandMsg.text}</p>}
      </div>
        </>}
        {sec === "merge" && <>
      <div className="panel"><h2>🧩 Do Categories ko Aik Karein</h2>
        <p style={{ color: "#94a3b8", fontSize: 13 }}>Agar aik hi category do naam se ban gayi ho (jaise "Displays OLED" aur "Displays / OLED"), to pehli (jo khatam karni hai) aur doosri (jo rakhni hai) chunein. Pehli ke sab products doosri mein chale jayenge. Koi product delete nahi hota. Sirf Admin kar sakta hai.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <SearchSelect className="input" style={{ flex: "1 1 220px" }} value={mFrom} onChange={setMFrom} emptyLabel="— Khatam karni hai —" options={catListAll} />
          <SearchSelect className="input" style={{ flex: "1 1 220px" }} value={mTo} onChange={setMTo} emptyLabel="— Rakhni hai —" options={catListAll} />
          <button className="btn green" type="button" onClick={() => void mergeCats()}>Aik Karein</button>
        </div>
        {mMsg && <p role="status" style={{ color: mMsg.ok ? "#4ade80" : "#f87171", fontWeight: 700 }}>{mMsg.text}</p>}
      </div>
        </>}
        {sec === "godmode" && <ProductMerge />}
        {sec === "ratelist" && <RateListImport />} {/* TEMP-RATELIST */}
        {sec === "autorate" && <>
      <div className="panel"><h2>💹 Auto Rate</h2>
        <p style={{ fontSize: 13 }}>Sirf us product par lagta hai jise pehli bar purchase kiya ja raha ho aur jis ke rate pehle se set na hon. Jin ke rate pehle se set hain wo wohi rahenge.</p>
        <div className="grid">
          <label>Retail = cost × <input className="input" type="number" step="0.05" min="0.1" value={s.rateRetail ?? 2} onChange={e => setS({ ...s, rateRetail: Number(e.target.value) })} /></label>
          <label>Wholesale = cost × <input className="input" type="number" step="0.05" min="0.1" value={s.rateWholesale ?? 1.5} onChange={e => setS({ ...s, rateWholesale: Number(e.target.value) })} /></label>
        </div>
        <p style={{ fontSize: 12, opacity: .85 }}>Misal: cost 800 → Retail {Math.round(800 * Number(s.rateRetail ?? 2))}, Wholesale {Math.round(800 * Number(s.rateWholesale ?? 1.5))}</p>
        <h3 style={{ marginTop: 14 }}>Category ke hisab se alag</h3>
        <div className="grid">
          <select className="input" value={rCat} onChange={e => setRCat(e.target.value)}><option value="">Category chunein</option>{cats.map(c => <option key={c} value={c}>{c}</option>)}</select>
          <label>Retail × <input className="input" type="number" step="0.05" min="0.1" value={rR} onChange={e => setRR(e.target.value)} /></label>
          <label>Wholesale × <input className="input" type="number" step="0.05" min="0.1" value={rW} onChange={e => setRW(e.target.value)} /></label>
          <button type="button" className="btn" onClick={() => { if (!rCat) return; setS({ ...s, rateRules: [...rRules.filter(x => x.category.toLowerCase() !== rCat.toLowerCase()), { category: rCat, retail: Number(rR) || 2, wholesale: Number(rW) || 1.5 }] }); setRCat(""); }}>＋ Add / Update</button>
        </div>
        {rRules.length > 0 && <table style={{ width: "100%", marginTop: 8 }}><thead><tr><th align="left">Category</th><th>Retail ×</th><th>Wholesale ×</th><th></th></tr></thead><tbody>{rRules.map(r => <tr key={r.category}><td>{r.category}</td><td align="center">{r.retail}</td><td align="center">{r.wholesale}</td><td align="right"><button type="button" className="btn" onClick={() => setS({ ...s, rateRules: rRules.filter(x => x.category !== r.category) })}>✕</button></td></tr>)}</tbody></table>}
        <button className="btn green" style={{ marginTop: 10 }} onClick={() => void save()}>Save Settings</button>{msg && <p>{msg}</p>}
      </div>
        </>}
        {sec === "slip" && <>
      <div className="panel"><h2>🧾 Bill / Slip</h2>
        <label>Logo box ka text (slip ke upar chhota box, maslan AML)
          <input className="input" maxLength={30} value={s.billLogo ?? ""} onChange={e => setS({ ...s, billLogo: e.target.value })} placeholder="AML" />
        </label>
        <p style={{ fontSize: 12, opacity: .85 }}>Khali chhorein to dukaan ke naam ke lafz aayenge.</p>
        <h3 style={{ marginTop: 14 }}>Warranty ki details</h3>
        <p style={{ fontSize: 12, opacity: .85 }}>Bill mein jis item ke naam ya category mein "keywords" mil jayein, us ki warranty slip par likhi jati hai. Keywords comma se alag karein.</p>
        {warrList.map((w, i) => <div key={i} style={{ border: "1px solid rgba(128,128,128,.4)", borderRadius: 8, padding: 8, margin: "8px 0", display: "grid", gap: 6 }}>
          <input className="input" value={w.name} onChange={e => setWarr(i, { name: e.target.value })} placeholder="Naam (maslan Battery)" />
          <input className="input" value={w.keys} onChange={e => setWarr(i, { keys: e.target.value })} placeholder="Keywords: batter, bttry" />
          <textarea className="input" rows={3} value={w.text} onChange={e => setWarr(i, { text: e.target.value })} placeholder="Slip par kya likha aaye" />
          <button type="button" className="btn" onClick={() => setS({ ...s, warranties: warrList.filter((_, k) => k !== i) })}>🗑 Hatayein</button>
        </div>)}
        <button type="button" className="btn" onClick={() => setS({ ...s, warranties: [...warrList, { name: "", keys: "", text: "" }] })}>＋ Nayi warranty</button>
        <div><button className="btn green" style={{ marginTop: 10 }} onClick={() => void save()}>Save Settings</button>{msg && <p>{msg}</p>}</div>
      </div>
        </>}
        {sec === "autoprint" && <>
      <div className="panel"><h2>🖨 Auto Print (is PC par)</h2>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={autoPrint} onChange={e => { setAutoPrint(e.target.checked); try { localStorage.setItem("na-autoprint", e.target.checked ? "1" : "0"); } catch {} }} /> Staff jab repair slip banaye to is PC par notification (aawaz ke saath) aaye aur ek click se print khule</label>
        <p style={{ fontSize: 12, opacity: .8 }}>Sirf isi computer/browser ke liye. Admin login aur site ka koi bhi page khula hona zaroori hai. Notification mein 🖨 Print dabayein, phir browser ka Print dialog aaye ga.</p>
      </div>
        </>}
        {sec === "shop" && <>
      <div className="panel"><h2>🏪 Shop</h2>
        <div className="grid">
          <input className="input" value={s.shopName ?? ""} onChange={e => setS({ ...s, shopName: e.target.value })} placeholder="Shop Name" />
          <input className="input" value={s.address ?? ""} onChange={e => setS({ ...s, address: e.target.value })} placeholder="Shop Address" />
          <input className="input" value={s.phone ?? ""} onChange={e => setS({ ...s, phone: e.target.value })} placeholder="Shop Phone" />
          <input className="input" type="number" value={s.defaultWarranty ?? 0} onChange={e => setS({ ...s, defaultWarranty: Number(e.target.value) })} placeholder="Default Warranty Days" />
          <input className="input" value={s.currency ?? ""} onChange={e => setS({ ...s, currency: e.target.value })} placeholder="Currency" />
        </div>
        <button className="btn green" onClick={() => void save()}>Save Settings</button>{msg && <p>{msg}</p>}
      </div>
        </>}
        {sec === "shortcuts" && <>
      <div className="panel"><h2>⌨️ Keyboard Shortcuts</h2>
        <table style={{ width: "100%", maxWidth: 520 }}><tbody>
          {ALT_ROUTES.map((r) => <tr key={r.code}><td style={{ padding: "4px 8px", whiteSpace: "nowrap" }}><b>Alt + {r.key}</b></td><td style={{ padding: "4px 8px" }}>{r.label}</td></tr>)}
          {OTHER_SHORTCUTS.map((r) => <tr key={r.keys}><td style={{ padding: "4px 8px", whiteSpace: "nowrap" }}><b>{r.keys}</b></td><td style={{ padding: "4px 8px" }}>{r.label}</td></tr>)}
        </tbody></table>
      </div>
        </>}
      </div>
    </div>}
  </main>;
}
