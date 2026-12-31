"use client";

import { searchProducts } from "@/lib/searchRank";
import BottomFilter from "../components/BottomFilter";
import { SHOP } from "@/lib/shop";
import SearchSelect from "@/app/components/SearchSelect";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import styles from "./admin.module.css";
import { applyRules, detectBrand, matchBrandRule, AUTO_RULES_TYPE, BRAND_RULES_TYPE, DEFAULT_RULES, AutoRule, withNewDefaults, canonCategory } from "@/lib/autoRules";

const cats = ["Displays / LCD", "Displays / INCELL / TFT", "Displays LED ORG", "Batteries", "Charging Ports", "Speakers / Mic", "Cameras", "Buttons / Flex", "Body / Housing", "Repairing Parts", "Tools", "Other Parts"];
const brands = ["Infinix", "Tecno", "Itel", "Vivo", "Oppo", "Realme", "OnePlus", "Samsung", "iPhone", "Universal", "Other"];
const baseOptions: Record<string, string[]> = {
  category: cats, brand: brands, brandType: ["Phone", "Parts", "Accessories", "Other"],
  bin: ["Main Bin", "Rack A", "Rack B", "Store"], itemType: ["Part", "Accessory", "Phone", "Service", "Tool", "Other"],
  productGroup: ["Mobile Parts", "Accessories", "Phones", "Tools", "Services"], uom: ["PCS", "SET", "BOX", "PAIR", "KG", "OTHER"], branch: ["Main Branch"], network: ["3G", "4G", "5G", "4G+5G"], battery: [],
};
const tabs = ["New Product", "Multi Supplier", "Product List", "Price Level", "Opening"] as const;
type Tab = (typeof tabs)[number];

type Form = {
  code: string; barcode: string; name: string; brand: string; brandType: string;
  bin: string; category: string; itemType: string; productGroup: string; uom: string;
  costPrice: string; price: string; wholesale: string;
  branch: string; openingQty: string; description: string; sku: string; warrantyDays: string; network: string; battery: string;
};

const blank: Form = {
  code: "", barcode: "", name: "", brand: "", brandType: "", bin: "", category: cats[0],
  itemType: "Part", productGroup: "", uom: "PCS", costPrice: "0",
  price: "0", wholesale: "0", branch: "Main Branch",
  openingQty: "0", description: "", sku: "", warrantyDays: "0", network: "", battery: "",
};

function num(v: string) { return Number(v || 0); }

function Field({ label, value, onChange, type = "text", className = "" }: { label: string; value: string; onChange: (value: string) => void; type?: string; className?: string }) {
  return <label className={`${styles.field} ${className}`}><span>{label}</span><input value={value} type={type} onChange={e => onChange(e.target.value)} /></label>;
}

function Select({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className={styles.field}><span>{label}</span><SearchSelect value={value} onChange={onChange} emptyLabel={`Select ${label}`} options={options} /></label>;
}

function SelectWithN({ label, value, options, onChange, onAdd }: { label: string; value: string; options: string[]; onChange: (value: string) => void; onAdd: () => void }) {
  return <div className={styles.selectRow}><Select label={label} value={value} options={options} onChange={onChange}/><button type="button" className={styles.nBtn} aria-label={`Add ${label}`} onClick={onAdd}>N</button></div>;
}

export default function Admin() {
  const [tab, setTab] = useState<Tab>("New Product");
  const [products, setProducts] = useState<any[]>([]);
  const [options, setOptions] = useState<any[]>([]);
  const [ready, setReady] = useState(false);
  const pendingName = useRef("");
  const [form, setForm] = useState<Form>(blank);
  const [selectedId, setSelectedId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [mgr, setMgr] = useState<{ type: string; label: string } | null>(null);
  // Fields the user changed by hand are not auto-filled again from the product name.
  const touched = useRef<Record<string, boolean>>({});
  const rules: AutoRule[] = useMemo(() => { const saved = options.find(o => o.type === AUTO_RULES_TYPE); return Array.isArray(saved?.rules) && saved.rules.length ? withNewDefaults(saved.rules) : DEFAULT_RULES; }, [options]);

  const load = async () => {
    const [p, o] = await Promise.all([
      fetch("/api/data?collection=products", { cache: "no-store" }).then(r => r.json()),
      fetch("/api/data?collection=productOptions&limit=5000", { cache: "no-store" }).then(r => r.ok ? r.json() : []),
    ]);
    setProducts(Array.isArray(p) ? p : []);
    setOptions(Array.isArray(o) ? o : []);
    setReady(true);
    const existingCodes = (Array.isArray(p) ? p : []).map((product: any) => String(product.code ?? product.sku ?? "").trim()).filter((code: string) => /^\d+$/.test(code)).map(Number);
    const suggestedCode = String(Math.max(0, ...existingCodes) + 1).padStart(4, "0");
    setForm(current => current.code ? current : { ...current, code: suggestedCode, barcode: suggestedCode });
    return Array.isArray(p) ? p : [];
  };
  useEffect(() => { void load(); }, []);
  useEffect(() => { const q = new URLSearchParams(window.location.search); if (q.get("tab") === "list") setTab("Product List"); pendingName.current = (q.get("name") || "").trim().slice(0, 200); }, []);
  // Purchase page ke "Naya item banayein" se aaya naam: auto brand / category / rates ke saath khud likh do
  useEffect(() => { if (ready && pendingName.current) { const v = pendingName.current; pendingName.current = ""; changeName(v); } }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps

  const choices = (type: string, category = form.category) => Array.from(new Set([
    ...(baseOptions[type] || []),
    ...(["category", "brandType", "productGroup", "itemType"].includes(type) ? rules.map(r => String((r as any)[type] || "").trim()).filter(Boolean) : []),
    ...options.filter(option => option.type === type && (!option.category || option.category === category)).map(option => String(option.name || "").trim()).filter(Boolean),
    ...products.filter(product => product[type] && (!category || type === "category" || product.category === category)).map(product => String(product[type]).trim()).filter(Boolean),
    // Auto-select hua (ya pehle se chuna hua) brand/type dropdown mein hamesha nazar aaye, chahe wo is category ki list mein na ho.
    ...(((type === "category") || category === form.category) && (form as any)[type] ? [String((form as any)[type]).trim()] : []),
  ]));

  const [fCat, setFCat] = useState(""), [fType, setFType] = useState(""), [fZero, setFZero] = useState(false);
  const filtered = useMemo(() => {
    return searchProducts(products.filter(p => {
      if (fCat && String(p.category ?? "").trim() !== fCat) return false;
      if (fType && String(p.brandType ?? "").trim() !== fType) return false;
      if (fZero && Number(p.stock ?? 0) > 0) return false;
      return true;
    }), search);
  }, [products, search, fCat, fType, fZero]);

  const set = (k: keyof Form, v: string) => {
    touched.current[k] = true;
    if (k === "category") { touched.current.brandType = true; touched.current.productGroup = true; touched.current.itemType = true; }
    setForm(f => ({ ...f, [k]: v, ...(k === "category" ? { brand: touched.current.brand ? f.brand : "", brandType: "" } : {}) }));
  };

  function changeName(value: string) {
    setForm(current => {
      const next: Form = { ...current, name: value };
      const t = touched.current;
      const brandList = Array.from(new Set([...baseOptions.brand, ...options.filter(o => o.type === "brand").map(o => String(o.name || "").trim()), ...products.map(pr => String(pr.brand || "").trim())].filter(Boolean)));
      const rule = applyRules(value, rules);
      const brandRules = options.find(o => o.type === BRAND_RULES_TYPE)?.rules;
      if (!t.brand) { const b = (rule && rule.brand) || (Array.isArray(brandRules) ? matchBrandRule(value, brandRules) : "") || detectBrand(value, brandList); if (b) next.brand = b; }
      if (!t.category && rule && rule.category) {
        next.category = canonCategory(rule.category, choices("category", ""));
        if (!t.brandType && rule.brandType) next.brandType = rule.brandType;
        if (!t.productGroup && rule.productGroup) next.productGroup = rule.productGroup;
        if (!t.itemType && rule.itemType) next.itemType = rule.itemType;
      }
      return next;
    });
  }

  function addOption(type: string, label: string) {
    setMgr({ type, label });
  }

  function updateField(k: keyof Form, value: string) {
    setForm(current => ({ ...current, [k]: value, ...(k === "code" && current.barcode === current.code ? { barcode: value } : {}) }));
  }

  function newProduct(list: any[] = products) {
    setSelectedId("");
    touched.current = {};
    const numericCodes = list.map(p => String(p.code ?? p.sku ?? "").trim()).filter(code => /^\d+$/.test(code)).map(Number);
    const nextCode = String(Math.max(0, ...numericCodes) + 1).padStart(4, "0");
    setForm({ ...blank, code: nextCode, barcode: nextCode });
    setTab("New Product");
  }

  function loadProduct(p: any) {
    setSelectedId(String(p._id || ""));
    touched.current = { brand: true, category: true, brandType: true, productGroup: true, itemType: true };
    setForm({ ...blank, ...p, code: String(p.code ?? p.sku ?? ""), barcode: String(p.barcode ?? p.code ?? ""), name: String(p.name ?? ""), brand: String(p.brand ?? ""), brandType: String(p.brandType ?? ""), bin: String(p.bin ?? ""), category: String(p.category ?? cats[0]), itemType: String(p.itemType ?? "Part"), productGroup: String(p.productGroup ?? ""), uom: String(p.uom ?? "PCS"), costPrice: String(p.costPrice ?? "0"), price: String(p.price ?? "0"), wholesale: String(p.wholesale ?? p.wholesalePrice ?? "0"), branch: String(p.branch ?? "Main Branch"), openingQty: String(p.openingQty ?? p.stock ?? "0"), description: String(p.description ?? ""), sku: String(p.sku ?? ""), warrantyDays: String(p.warrantyDays ?? "0"), network: String(p.network ?? ""), battery: String(p.battery ?? "") });
    setTab("New Product");
  }

  async function save() {
    if (!form.name.trim() || !form.price.trim()) return alert("Product Name aur Retail Price zaroor likhein.");
    const duplicate = !selectedId && products.some(p => String(p.name || "").trim().toLowerCase() === form.name.trim().toLowerCase() && String(p.category || "").toLowerCase() === form.category.toLowerCase() && String(p.brandType || "").toLowerCase() === form.brandType.toLowerCase() && String(p.brand || "").toLowerCase() === form.brand.toLowerCase());
    if (duplicate && !window.confirm("Yeh product pehle se save hai. Kya aap phir bhi duplicate product save karna chahte hain?")) return;
    setBusy(true);
    try {
      const payload = {
        collection: "products", ...(selectedId ? { id: selectedId } : {}),
        code: form.code, barcode: form.barcode, name: form.name, brand: form.brand, brandType: form.brandType,
        bin: form.bin, category: form.category, itemType: form.itemType, productGroup: form.productGroup, uom: form.uom,
        costPrice: num(form.costPrice), price: num(form.price), wholesale: num(form.wholesale),
        branch: form.branch, ...(selectedId ? {} : { openingQty: num(form.openingQty), stock: num(form.openingQty) }), description: form.description, sku: form.sku || form.code, warrantyDays: num(form.warrantyDays), network: form.network.trim(), battery: form.battery.trim()
      };
      const r = await fetch("/api/data", { method: selectedId ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      if (!r.ok) throw new Error();
      const fresh = await load();
      alert(selectedId ? "Product updated successfully" : "Product saved successfully");
      newProduct(fresh);
    } catch { alert("Product save nahi hua."); } finally { setBusy(false); }
  }

  // Keyboard shortcuts: Ctrl+S = save product, Alt+N = new product. Always call the latest handlers.
  const keyActions = useRef<{ save: () => void; fresh: () => void }>({ save: () => {}, fresh: () => {} });
  keyActions.current = { save: () => { if (!busy && tab === "New Product") void save(); }, fresh: () => newProduct() };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && k === "s") { e.preventDefault(); keyActions.current.save(); }
      else if (e.altKey && !e.ctrlKey && !e.shiftKey && e.code === "KeyN") { e.preventDefault(); keyActions.current.fresh(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);


  return <main className={styles.page}>
    <header className={styles.titlebar}><div>▣ <b>New Item - {SHOP.name}</b></div><div className={styles.user}>Product Management</div></header>
    <nav className={styles.tabs}>{tabs.filter(t => t !== "Opening" || tab === "Opening").map(t => <button key={t} className={tab === t ? styles.activeTab : ""} onClick={() => setTab(t)}>{t}</button>)}{tab !== "Opening" && <button type="button" style={{ opacity: .45, fontSize: 12, marginLeft: "auto" }} title="Opening stock (advanced)" onClick={() => setTab("Opening")}>⚙ Opening</button>}</nav>

    {tab === "New Product" && <>
      <section className={styles.heading}><h1>▣ Product Definition</h1><input type="date" defaultValue={new Date().toISOString().slice(0, 10)} /></section>
      <section className={styles.formPanel}>
        <div className={styles.left}>
          <Field label="Code" value={form.code} onChange={v => updateField("code", v)} />
          <Field label="Barcode" value={form.barcode} onChange={v => updateField("barcode", v)} />
          <Field label="Product Name" value={form.name} onChange={changeName} />
          <SelectWithN label="Make / Brand" value={form.brand} options={choices("brand")} onChange={v => set("brand", v)} onAdd={() => void addOption("brand", "Make / Brand")}/>
          <SelectWithN label="Category" value={form.category} options={choices("category", "")} onChange={v => set("category", v)} onAdd={() => void addOption("category", "Category")}/>
          <SelectWithN label="Brand Type" value={form.brandType} options={choices("brandType")} onChange={v => set("brandType", v)} onAdd={() => void addOption("brandType", "Brand Type")}/>
          <SelectWithN label="Bin Location" value={form.bin} options={choices("bin")} onChange={v => set("bin", v)} onAdd={() => void addOption("bin", "Bin Location")}/>
          <SelectWithN label="Item Type" value={form.itemType} options={choices("itemType")} onChange={v => set("itemType", v)} onAdd={() => void addOption("itemType", "Item Type")}/>
          <SelectWithN label="Product Group" value={form.productGroup} options={choices("productGroup")} onChange={v => set("productGroup", v)} onAdd={() => void addOption("productGroup", "Product Group")}/>
          <SelectWithN label="UOM" value={form.uom} options={choices("uom")} onChange={v => set("uom", v)} onAdd={() => void addOption("uom", "UOM")}/>
          <SelectWithN label="Network (opt.)" value={form.network} options={choices("network", "")} onChange={v => set("network", v)} onAdd={() => void addOption("network", "Network")}/>
          <SelectWithN label="Battery (opt.)" value={form.battery} options={choices("battery", "")} onChange={v => set("battery", v)} onAdd={() => void addOption("battery", "Battery")}/>
        </div>
        <div className={styles.right}>
          <div className={styles.two}><Field label="Cost" value={form.costPrice} onChange={v => updateField("costPrice", v)} type="number"/><Field label="Retail" value={form.price} onChange={v => updateField("price", v)} type="number"/></div>
          <Field label="W.Rate" value={form.wholesale} onChange={v => updateField("wholesale", v)} type="number"/>
          <div className={styles.branchBox}><SelectWithN label="Branch Code" value={form.branch} options={choices("branch", "")} onChange={v => updateField("branch", v)} onAdd={() => addOption("branch", "Branch")}/><Field label="Open Qty" value={form.openingQty} onChange={v => updateField("openingQty", v)} type="number"/></div>
          <Field label="SKU / Part No" value={form.sku} onChange={v => updateField("sku", v)} />
          <Field label="Warranty Days" value={form.warrantyDays} onChange={v => updateField("warrantyDays", v)} type="number" />
        </div>
      </section>
      <section className={styles.actions}><button className={styles.save} onClick={save} disabled={busy}>▣ {busy ? "Saving..." : "Save"} (Ctrl+S)</button><button className={styles.edit} onClick={() => selectedId ? save() : alert("Product List se product select karein.")}>✎ Edit</button><button className={styles.newBtn} onClick={() => newProduct()}>＋ New (Alt+N)</button><Link href="/" className={styles.back}>← Dashboard</Link></section>
    </>}

    {tab === "Product List" && <section className={styles.listPanel}><div className={styles.listTop}><h2>Product List ({filtered.length})</h2><input placeholder="Search name / code / brand / barcode..." value={search} onChange={e => setSearch(e.target.value)}/><button onClick={() => newProduct()}>＋ New Product</button></div><div className={styles.tableWrap}><table><thead><tr><th>Code</th><th>Barcode</th><th>Product Name</th><th>Category</th><th>Brand Type</th><th>Brand</th><th>Network</th><th>Battery</th><th>Cost</th><th>Retail</th><th>W.Rate</th><th>Qty In Hand</th><th>Action</th></tr></thead><tbody>{filtered.map(p => <tr key={p._id} className={Number(p.stock ?? 0) <= 0 ? styles.zeroStock : ""}><td>{p.code ?? p.sku ?? "-"}</td><td>{p.barcode ?? "-"}</td><td title={p.name}><span>{p.name}</span></td><td>{p.category ?? "-"}</td><td>{p.brandType ?? "-"}</td><td>{p.brand ?? "-"}</td><td>{p.network || "-"}</td><td>{p.battery || "-"}</td><td>{p.costPrice ?? 0}</td><td>{p.price ?? 0}</td><td>{p.wholesale ?? 0}</td><td>{Number(p.stock ?? 0) <= 0 ? "⚠ 0 (Stock zero)" : p.stock}</td><td><button onClick={() => loadProduct(p)}>Edit</button></td></tr>)}</tbody></table></div><BottomFilter items={products} cat={fCat} setCat={setFCat} bt={fType} setBt={setFType} zero={fZero} setZero={setFZero} shown={filtered.length} /></section>}

    {tab === "Opening" && <OpeningPanel products={products} reload={load} />}

    {tab === "Multi Supplier" && <section className={styles.simplePanel}><h2>Multi Supplier</h2><p className={styles.muted}>Supplier details product ke saath maintain karne ke liye.</p><div className={styles.supplierGrid}><input placeholder="Supplier Name"/><input placeholder="Supplier Code"/><input placeholder="Purchase Rate" type="number"/><input placeholder="Supplier Item Code"/><button className={styles.save}>＋ Add Supplier</button></div></section>}

    {tab === "Price Level" && <section className={styles.simplePanel}><h2>Price Level</h2><p className={styles.muted}>Retail aur wholesale ke saath additional sale levels set karein.</p><div className={styles.levelGrid}>{["Level 0", "Level 1", "Level 2", "Level 3"].map((x,i) => <div className={styles.levelCard} key={x}><b>{x}</b><input placeholder="Price" type="number"/><input placeholder="Discount %" type="number" defaultValue={i === 0 ? 0 : ""}/></div>)}</div></section>}
    {mgr && <OptionManager type={mgr.type} label={mgr.label} options={options} products={products} categories={choices("category", "")} initialCategory={form.category}
      existing={(t, c) => choices(t, c)}
      onClose={() => setMgr(null)} reload={load}
      onPick={(name, category) => { setForm(f => mgr.type === "category" ? { ...f, category: name, brand: "", brandType: "" } : { ...f, ...(category && mgr.type === "brand" ? { category } : {}), [mgr.type === "branch" ? "branch" : mgr.type]: name }); setMgr(null); }} />}
  </main>;
}

function OpeningPanel({ products, reload }: { products: any[]; reload: () => Promise<unknown> | void }) {
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState("");
  const list = q.trim() ? searchProducts(products, q).slice(0, 40) : products.slice(0, 20);
  async function save(p: any, val: string) {
    const n = Number(val);
    const old = Number(p.openingQty ?? 0);
    if (!Number.isFinite(n) || n < 0 || n === old) return;
    const adj = window.confirm(`Opening ${old} se ${n} kar di jayegi.\n\nOK = maujooda stock mein bhi ${n - old > 0 ? "+" : ""}${n - old} ka farq lagao (sale ka asar bacha rahega).\nCancel = sirf Opening record badlo, stock na chhedo.`);
    const r = await fetch("/api/stock/opening", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: p._id, openingQty: n, adjustStock: adj }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? `${p.name}: Opening ${n}${adj ? `, stock ${j.stock}` : ""} save.` : j.error || "Save nahi hua.");
    await reload();
  }
  return <section className={styles.simplePanel}><h2 style={{ display: "block" }}>Opening Stock (advanced)</h2>
    <p className={styles.muted}>Opening = shuru ka record. Sale se ye kam nahi hota; sirf &quot;Current Stock&quot; kam hota hai.</p>
    <input placeholder="Item search..." value={q} onChange={e => setQ(e.target.value)} style={{ width: "100%", margin: "6px 0" }} />
    {msg && <p className={styles.muted}>{msg}</p>}
    <div className={styles.openGrid}>{list.map(p => <div className={styles.openCard} key={p._id}><b>{p.name}</b><span>{p.brand} • {p.model}</span>
      <label>Opening Qty<input type="number" key={`${p._id}-${p.openingQty ?? ""}`} defaultValue={p.openingQty ?? ""} placeholder="0" onBlur={e => e.target.value !== "" && void save(p, e.target.value)} /></label>
      <span>Current Stock: <b>{p.stock ?? 0}</b></span></div>)}</div></section>;
}

/** Make/Brand, Category, Brand Type, Bin, Item Type, Product Group, UOM, Branch — sab ke liye ek jaisa manager:
    1. Enter New (naya add)   2. List (galat naam ✎ Rename / 🗑 Delete / ✔ Select). */
function OptionManager({ type, label, options, products, categories, initialCategory, existing, onClose, onPick, reload }: {
  type: string; label: string; options: any[]; products: any[]; categories: string[]; initialCategory: string;
  existing: (type: string, category: string) => string[]; onClose: () => void; onPick: (name: string, category: string) => void; reload: () => Promise<unknown> | void;
}) {
  const scoped = type !== "category" && type !== "branch" && type !== "network" && type !== "battery";
  const [tab, setTab] = useState<"new" | "list">("new");
  const [cat, setCat] = useState(initialCategory || categories[0] || "");
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const [edit, setEdit] = useState<{ key: string; val: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const field = type === "branch" ? "branch" : type;

  const groups = useMemo(() => {
    const g = new Map<string, Map<string, number>>();
    const add = (c: string, n: string, cnt: number) => { if (!n) return; const m = g.get(c) || new Map<string, number>(); m.set(n, (m.get(n) || 0) + cnt); g.set(c, m); };
    for (const o of options) if (o.type === type) add(scoped ? String(o.category || "").trim() : "", String(o.name || "").trim(), 0);
    for (const p of products) { const v = String(p[field] ?? "").trim(); if (v) add(scoped ? String(p.category || "").trim() : "", v, 1); }
    const needle = q.trim().toLowerCase();
    return [...g.entries()].map(([c, m]) => ({ cat: c, items: [...m.entries()].filter(([n]) => !needle || n.toLowerCase().includes(needle) || c.toLowerCase().includes(needle)).sort((a, b) => a[0].localeCompare(b[0])) }))
      .filter(x => x.items.length).sort((a, b) => a.cat.localeCompare(b.cat));
  }, [options, products, type, scoped, field, q]);

  async function create(keepOpen: boolean) {
    const name = draft.trim();
    if (!name) { setMsg({ t: `${label} ka naam likhein.`, ok: false }); return; }
    if (scoped && !cat) { setMsg({ t: "Pehle category chunein.", ok: false }); return; }
    if (existing(type, scoped ? cat : "").some(v => v.toLowerCase() === name.toLowerCase())) { setMsg({ t: `"${name}" ${scoped ? "is category mein" : "pehle se"} mojood hai. List tab mein jaa kar dekh lein ya Rename karein.`, ok: false }); return; }
    setBusy(true);
    const r = await fetch("/api/data", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ collection: "productOptions", type, name, category: scoped ? cat : "" }) });
    setBusy(false);
    if (!r.ok) { setMsg({ t: `${label} save nahi hua.`, ok: false }); return; }
    await reload();
    if (keepOpen) { setDraft(""); setMsg({ t: `✔ "${name}" add ho gaya. Agla naam likhein.`, ok: true }); } else onPick(name, scoped ? cat : "");
  }
  async function call(action: "rename" | "delete", c: string, name: string, to?: string) {
    setBusy(true);
    const r = await fetch("/api/options", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, type, name, category: scoped ? c : "", to }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) { setMsg({ t: j.error || "Change nahi hua.", ok: false }); return false; }
    await reload();
    setMsg({ t: action === "delete" ? `✔ "${name}" delete ho gaya.` : `✔ "${name}" → "${to}"${j.products ? ` (${j.products} product(s) bhi badal gaye)` : ""}${j.merged ? " — pehle se maujood naam mein merge ho gaya" : ""}.`, ok: true });
    return true;
  }

  const inp: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: "10px 12px", borderRadius: 8, border: "1px solid #1d5f93", background: "#04101f", color: "#e5ecff", fontSize: 16 };
  const how = type === "brand"
    ? "Kaise karein: 1) Category chunein (jis cheez ka brand hai, jaise Displays / LCD). 2) Brand ka naam likhein. 3) Save dabayein — brand us category mein add ho kar form mein select ho jayega."
    : scoped ? `Kaise karein: 1) Category chunein. 2) ${label} ka naam likhein. 3) Save dabayein.` : `Kaise karein: ${label} ka naam likhein aur Save dabayein.`;

  return <div className={styles.brandModalBackdrop} role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className={styles.brandModal} role="dialog" aria-modal="true" style={{ maxHeight: "86vh", overflow: "auto" }}>
      <header className={styles.brandModalHeader}><h2>{label} Management</h2><button type="button" onClick={onClose} aria-label="Close">×</button></header>
      <nav className={styles.brandModalTabs}>
        <button type="button" className={tab === "new" ? styles.brandModalTabActive : ""} onClick={() => { setTab("new"); setMsg(null); }}>1. Enter New {label}</button>
        <button type="button" className={tab === "list" ? styles.brandModalTabActive : ""} onClick={() => { setTab("list"); setMsg(null); }}>2. {label} List / Edit</button>
      </nav>
      <div className={styles.brandModalContent}>
        {msg && <p style={{ margin: "0 0 8px", padding: "8px 10px", borderRadius: 8, background: msg.ok ? "#0f2e1d" : "#3b1515", color: msg.ok ? "#86efac" : "#fca5a5", border: `1px solid ${msg.ok ? "#16a34a" : "#dc2626"}` }}>{msg.t}</p>}
        {tab === "new" && <>
          <p style={{ margin: "0 0 10px", opacity: .8, fontSize: 13 }}>{how}</p>
          {scoped && <label className={styles.brandModalField}><span>Category</span><SearchSelect className="" style={{ width: "100%" }} value={cat} onChange={setCat} options={categories} emptyLabel="— Category chunein —" /></label>}
          <label className={styles.brandModalField}><span>{label} Name</span><input autoFocus value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter") void create(false); }} placeholder={`Enter ${label.toLowerCase()} name`} /></label>
          {draft.trim() && (() => { const near = existing(type, scoped ? cat : "").filter(v => v.toLowerCase().includes(draft.trim().toLowerCase())).slice(0, 6); return near.length ? <p style={{ fontSize: 13, opacity: .85 }}>Milte julte pehle se hain: {near.map(n => <b key={n} style={{ marginRight: 8 }}>{n}</b>)}</p> : null; })()}
          <footer className={styles.brandModalActions}>
            <button type="button" onClick={onClose}>Cancel</button>
            <button type="button" disabled={busy} onClick={() => void create(true)}>Save + Naya</button>
            <button type="button" className={styles.brandModalSave} disabled={busy} onClick={() => void create(false)}>Save {label}</button>
          </footer>
        </>}
        {tab === "list" && <>
          <p style={{ margin: "0 0 8px", opacity: .8, fontSize: 13 }}>Galat likha ho to <b>✎ Rename</b> dabayein — us naam ke sab products bhi naye naam par aa jayenge. Naya naam kisi maujood naam jaisa rakhein to dono <b>merge</b> ho jayenge. <b>✔ Select</b> form mein chun leta hai.</p>
          <input style={inp} value={q} onChange={e => setQ(e.target.value)} placeholder="🔍 Search…" />
          {groups.map(gr => <section key={gr.cat || "all"} style={{ margin: "10px 0", border: "1px solid #1d5f93", borderRadius: 10, padding: 8 }}>
            {scoped && <h3 style={{ margin: "0 0 6px", fontSize: 14, color: "#7dd3fc" }}>{gr.cat || "(Bina category)"}</h3>}
            {gr.items.map(([name, cnt]) => { const key = `${gr.cat}|${name}`; const editing = edit?.key === key; return <div key={key} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "5px 0", borderTop: "1px solid #123" }}>
              {editing ? <>
                <input style={{ ...inp, flex: "1 1 160px", padding: "6px 8px" }} autoFocus value={edit!.val} onChange={e => setEdit({ key, val: e.target.value })} onKeyDown={e => { if (e.key === "Enter") void call("rename", gr.cat, name, edit!.val.trim()).then(ok => ok && setEdit(null)); if (e.key === "Escape") setEdit(null); }} />
                <button type="button" disabled={busy} onClick={() => void call("rename", gr.cat, name, edit!.val.trim()).then(ok => ok && setEdit(null))}>💾 Save</button>
                <button type="button" onClick={() => setEdit(null)}>✖</button>
              </> : <>
                <span style={{ flex: "1 1 140px", wordBreak: "break-word" }}><b>{name}</b> <small style={{ opacity: .65 }}>({cnt} product{cnt === 1 ? "" : "s"})</small></span>
                <button type="button" onClick={() => onPick(name, gr.cat)}>✔ Select</button>
                <button type="button" onClick={() => { setEdit({ key, val: name }); setMsg(null); }}>✎ Rename</button>
                <button type="button" disabled={busy} onClick={() => { if (window.confirm(`"${name}" delete karein?`)) void call("delete", gr.cat, name); }}>🗑</button>
              </>}
            </div>; })}
          </section>)}
          {!groups.length && <p>Koi {label.toLowerCase()} nahi mila.</p>}
        </>}
      </div>
    </section>
  </div>;
}
