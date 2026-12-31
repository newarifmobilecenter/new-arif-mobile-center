"use client";

import { SHOP } from "@/lib/shop";
import { useEffect, useState } from "react";
import { pageAllowed } from "@/lib/perms";
import Link from "next/link";
import RepairReminderSummary from "./components/RepairReminderSummary";
import DashboardSearch from "./components/DashboardSearch";
import NegativeStockPanel from "./components/NegativeStockPanel";
import DashSidebar from "./components/DashSidebar";

import { allCategories } from "@/lib/dashMenu";

export default function Home(){
 const [activeCategory, setActiveCategory] = useState<string | null>(null);
 const [sess, setSess] = useState<{ r: "ADMIN" | "STAFF"; p?: string[] } | null>(null);
 useEffect(() => { fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json()).then((d) => { if (d?.authenticated) setSess({ r: d.role, p: Array.isArray(d.perms) ? d.perms : undefined }); }).catch(() => {}); }, []);
 const [layout, setLayout] = useState<"classic" | "sidebar">("classic");
 useEffect(() => { try { if (localStorage.getItem("na-layout") === "sidebar") setLayout("sidebar"); } catch {} }, []);
 const pickLayout = (v: "classic" | "sidebar") => { try { localStorage.setItem("na-layout", v); } catch {} setLayout(v); };
 const [blocked, setBlocked] = useState(false);
 useEffect(() => { try { setBlocked(new URLSearchParams(window.location.search).get("blocked") === "1"); } catch {} }, []);
 const ok = (href: string) => !sess || pageAllowed(sess, href.split("?")[0]);
 const categories = allCategories.map((c) => ({ ...c, items: c.items.filter((i: readonly string[]) => ok(i[2])) })).filter((c) => c.items.length > 0);
 const selected = categories.find(category => category.id === activeCategory);

 const blockedMsg = blocked && <p role="alert" style={{ background: "#7f1d1d", color: "#fff", padding: "10px 14px", borderRadius: 10, fontWeight: 700 }}>🚫 Ye page aap ke account ke liye band hai. Zaroorat ho to Admin se kahein.</p>;
 if (layout === "sidebar") return <DashSidebar categories={categories as any} onClassic={() => pickLayout("classic")}>
  {blockedMsg}
  <DashboardSearch />
  <NegativeStockPanel show={!!sess && pageAllowed(sess, "/purchases")} />
  {ok("/repairs/new") && <div style={{ margin: "14px 0" }}><Link href="/repairs/new" className="btn green" style={{ fontWeight: 800 }}>＋ New Mobile Repair</Link></div>}
 </DashSidebar>;
 return <main className="shell dashboardHome">
  <section className="hero dashboardHero"><div><div className="eyebrow">{SHOP.nameUpper}</div><h1>Business Dashboard</h1><p className="muted">Kaam ki category chunein, phir uska option kholen</p></div><div className="icon">📱</div></section>
  {blocked && <p role="alert" style={{ background: "#7f1d1d", color: "#fff", padding: "10px 14px", borderRadius: 10, fontWeight: 700 }}>🚫 Ye page aap ke account ke liye band hai. Zaroorat ho to Admin se access maangein.</p>}
  <DashboardSearch />
  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}><button type="button" className="btn" onClick={() => pickLayout("sidebar")}>🗂 Sidebar layout</button></div>
  <div style={{ display: "flex", justifyContent: "flex-end" }}><button type="button" className="btn" onClick={() => pickLayout("sidebar")}>🗂 Sidebar layout</button></div>
  <nav className="dashboardMenu" aria-label="Main menu">{categories.map(category=><button type="button" key={category.id} className={activeCategory===category.id?"dashboardMenuButton active":"dashboardMenuButton"} data-cat={category.id} aria-expanded={activeCategory===category.id} aria-controls="dashboardCategoryPanel" onClick={()=>setActiveCategory(activeCategory===category.id?null:category.id)}><span aria-hidden="true">{category.icon}</span>{category.title}</button>)}</nav>
  {selected&&<section className="panel dashboardCategoryPanel" id="dashboardCategoryPanel" data-cat={selected.id}><div className="dashboardCategoryHeading"><h2>{selected.icon} {selected.title}</h2><button type="button" className="dashboardClose" onClick={()=>setActiveCategory(null)} aria-label="Close menu">×</button></div><div className="dashboardActionGrid">{selected.items.map(([title,description,href])=><Link href={href} target={href==="/product-cost"?"_blank":undefined} rel={href==="/product-cost"?"noreferrer":undefined} className="dashboardAction" key={title}><span className="dashboardActionTitle">{title}</span><span className="muted">{description}</span><span className="go">Open →</span></Link>)}</div>{selected.id==="slips"&&<RepairReminderSummary/>}</section>}
  {!selected&&<p className="dashboardHint">Upar category par click karein; us category ke options yahin khulenge.</p>}
  <NegativeStockPanel show={!!sess && pageAllowed(sess, "/purchases")} />
  {ok("/repairs/new") && <div style={{display:"flex",justifyContent:"center",margin:"14px 0 10px",flexWrap:"wrap",gap:10}}><Link href="/repairs/new" className="btn green" style={{fontSize:16,padding:"10px 22px",fontWeight:800}}>＋ New Mobile Repair <small style={{opacity:.8,fontWeight:600}}>(Alt+N)</small></Link></div>}
  <div style={{display:"flex",justifyContent:"center",margin:"4px 0 10px"}}><Link href="/store" target="_blank" rel="noreferrer" className="btn" style={{fontSize:15,padding:"10px 22px",fontWeight:800}}>🛒 Open Online Store</Link></div>
 <footer className="dashFoot" aria-label="Quick links">
  {ok("/daily-summary") && <Link href="/daily-summary">📅 Daily Summary</Link>}
  <span className="dashFootHelp">📞 Helpline: {SHOP.helpline}</span>
  {ok("/orders") && <Link href="/orders">📒 Order Book</Link>}
  {ok("/orders") && <Link href="/orders?tab=stock">📦 Out of Stock</Link>}
 </footer>
 </main>
}
