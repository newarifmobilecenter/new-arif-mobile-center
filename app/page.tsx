"use client";

import { SHOP } from "@/lib/shop";
import { useEffect, useState } from "react";
import { pageAllowed } from "@/lib/perms";
import Link from "next/link";
import RepairReminderSummary from "./components/RepairReminderSummary";
import DashboardSearch from "./components/DashboardSearch";
import NegativeStockPanel from "./components/NegativeStockPanel";

const allCategories = [
  { id:"file", title:"File", icon:"📁", items:[
    ["1. Add Product","Naya product aur uski details darj karein","/admin"],
    ["2. Add Customer","Customer ka naam aur contact add karein","/customers"],
    ["3. Change Product Cost","Search karke aik sath kai products ki purchase cost update karein","/product-cost"],
    ["4. Barcode Labels (A4)","Products ke chhote barcode labels A4 par print karein","/barcodes"],
    ["5. Item History","Ek item kahan se aya, kis ko becha — invoice, date, ledger type ke saath","/item-history"],
  ]},
  { id:"sale", title:"Sale", icon:"🛒", items:[
    ["1. New Sale","POS par nayi sale banayein","/pos"],
    ["Daily Summary","Aaj ka sale, purchase, cash aur expense","/daily-summary"],
    ["2. Sales Report","Sales totals aur profit dekhein","/reports"],
    ["3. Sales Report by Date","Reports mein date range select karein","/reports"],
    ["4. Sales Report by Category","Reports ke category/item report options kholen","/reports"],
    ["5. Mobile Repair Report","Repair records aur status dekhein","/repairs"],
    ["6. Customer Sales Report","Customer list se customer ki sales history kholen","/customers?tab=list"],
    ["Sales History","Purani sales, invoice aur payment dekhein","/sales"],
    ["Sale Return","Returned items aur refund record karein","/sales/returns"],
    ["Quotations","Estimate banayein, print karein, phir sale mein badlein","/quotations"],
  ]},
  { id:"purchase", title:"Purchase", icon:"🧾", items:[
    ["New Purchase","Supplier se aayi stock entry karein","/purchases"],
    ["Purchase History","Purani purchase aur payments dekhein","/purchases/history"],
    ["Purchase Return","Supplier ko stock wapas record karein","/purchases/returns"],
    ["Local Purchase","Saved customer se maal lena (cash ya baqi mein adjust)","/local-purchase"],
  ]},
  { id:"inventory", title:"Inventory", icon:"📦", items:[
    ["Product List","Products, SKU aur prices manage karein","/admin?tab=list"],
    ["Stock Dashboard","Current stock aur stock value dekhein","/stock"],
    ["Stock Report","Maujooda stock dekhein","/stock"],
    ["Item History","Ek item ki purchase/sale ki poori detail","/item-history"],
    ["Damage / Missing","Toota ya gum item stock se kam karein, nuksan dekhein","/stock/damage"],
  ]},
  { id:"voucher", title:"Voucher", icon:"🧾", items:[
    ["Customer se Wasooli","Saved customer ka baqi wasool karein (print ke saath)","/vouchers?tab=due"],
    ["Walking Customer Voucher","Jin walking customers ka paisa baqi hai un se wasooli","/vouchers?tab=walk"],
    ["Receive / Pay Voucher","Koi bhi paisa aaya ya gaya","/vouchers?tab=gen"],
    ["Supplier / Party ko Payment","Supplier ya local purchase ka baqi ada karein","/vouchers?tab=pay"],
    ["Purana Baqi (Old Pending)","Software se pehle ka purana hisaab darj karein","/vouchers?tab=old"],
    ["Voucher History / Reprint","Purane vouchers dekhein aur dobara print karein","/vouchers"],
  ]},
  { id:"walking", title:"Walking Customers", icon:"🚶", items:[
    ["Walking Customer List","Jin ka repair/sale ka paisa baqi hai (alag list)","/walking-customers"],
    ["Walking Customer Voucher","Un se wasooli ka voucher","/vouchers?tab=walk"],
  ]},
  { id:"customer", title:"Customer", icon:"👤", items:[
    ["Add / Find Customer","Customer record add ya search karein","/customers"],
    ["Customer Ledger","Customer ka hisaab aur baki dekhein","/ledger"],
    ["Customer Sales / History","Customer select karke sales aur ledger history dekhein","/customers?tab=list"],
  ]},
  { id:"supplier", title:"Supplier", icon:"🤝", items:[
    ["Supplier List","Supplier add karein aur account dekhein","/suppliers"],
    ["Purchase from Supplier","Nayi supplier purchase record karein","/purchases"],
    ["Purchase History","Purani purchases dekhein","/purchases/history"],
  ]},
  { id:"reports", title:"Reports", icon:"📊", items:[
    ["Daily Summary","Sale, purchase, cash aur expense ka summary","/daily-summary"],
    ["Date Wise Summary","From/To date select karke totals dekhein","/reports"],
    ["Item / Category Report Options","Reports page par available report options dekhein","/reports"],
    ["Customer Ledger","Customer balances aur entries dekhein","/ledger"],
    ["Stock Report","Current stock dekhein","/stock"],
  ]},
  { id:"expense", title:"Expense", icon:"💸", items:[
    ["Add Expense","Naya kharcha aur category record karein","/expenses"],
    ["Expense History","Shop ke purane kharche dekhein","/expenses"],
    ["Expense Report","Date-wise kharchon ka summary","/reports"],
    ["Salary Payments","Employees ki salary record karein","/salaries"],
  ]},
  { id:"accounts", title:"Accounts", icon:"💳", items:[
    ["Accounts Dashboard","Cash aur digital account balances","/accounts"],
    ["Cash Receive / Pay Voucher","Cash transaction ya voucher banayein","/vouchers"],
    ["Cash Book","Cash aur ledger entries dekhein","/ledger"],
    ["Expenses","Shop ke kharche dekhein","/expenses"],
  ]},
  { id:"bank", title:"Bank", icon:"🏦", items:[
    ["Bank Balances","Bank aur wallet balances dekhein","/accounts"],
    ["Bank Receive / Pay Voucher","Bank transaction record karein","/vouchers"],
    ["Account Transactions","Account wise in/out history","/accounts"],
    ["Bank Summary","Reports mein account totals dekhein","/reports"],
  ]},
  { id:"cheque", title:"Cheque System", icon:"🧾", items:[
    ["Cheque / Bank Vouchers","Voucher mein bank transaction aur reference darj karein","/vouchers"],
    ["Bank Account Ledger","Bank account ka in/out hisaab","/accounts"],
    ["Cheque Payment Summary","Bank payments aur account totals","/reports"],
  ]},
  { id:"orders", title:"Order Book", icon:"📒", items:[
    ["Urgent Order Book","Repair ke liye jo parts stock mein nahi, category wise list","/orders"],
    ["Out of Stock","Jo saman stock mein nahi (Panel, CHB Strip, Back Ring...)","/orders?tab=stock"],
  ]},
  { id:"shop", title:"Online Shop", icon:"🌐", items:[
    ["Online Orders","Customers ke website orders (WhatsApp bhi aata hai)","/shop-orders"],
    ["Shop Manager","Photos, link, customer links aur shop settings","/shop-manager"],
  ]},
  { id:"slips", title:"Slips", icon:"🖨️", items:[
    ["Repair Receiving Slip","Customer phone receiving slip kholen","/repairs"],
    ["Sale Invoice","Sale invoice aur print options","/invoices"],
    ["Notebook / Payment Vouchers","Notebook entries aur printable vouchers","/notebook"],
  ]},
  { id:"more", title:"More", icon:"🧰", items:[
    ["Invoices & Warranty","Invoices aur warranty records","/invoices"],
    ["Task / Notification Box","Orders, reminders, errors aur kaam ki list","/notifications"],
    ["Finder Tool","Phone tools aur supported parts dhoondein","/tools"],
    ["Salaries","Employees aur salary payments","/salaries"],
    ["Backup & Restore","Business data backup manage karein","/backup"],
    ["Settings & Themes","Theme, auto-select rules aur shop settings","/settings"],
  ]},
] as const;

export default function Home(){
 const [activeCategory, setActiveCategory] = useState<string | null>(null);
 const [sess, setSess] = useState<{ r: "ADMIN" | "STAFF"; p?: string[] } | null>(null);
 useEffect(() => { fetch("/api/auth/session", { cache: "no-store" }).then((r) => r.json()).then((d) => { if (d?.authenticated) setSess({ r: d.role, p: Array.isArray(d.perms) ? d.perms : undefined }); }).catch(() => {}); }, []);
 const [blocked, setBlocked] = useState(false);
 useEffect(() => { try { setBlocked(new URLSearchParams(window.location.search).get("blocked") === "1"); } catch {} }, []);
 const ok = (href: string) => !sess || pageAllowed(sess, href.split("?")[0]);
 const categories = allCategories.map((c) => ({ ...c, items: c.items.filter((i: readonly string[]) => ok(i[2])) })).filter((c) => c.items.length > 0);
 const selected = categories.find(category => category.id === activeCategory);

 return <main className="shell dashboardHome">
  <section className="hero dashboardHero"><div><div className="eyebrow">{SHOP.nameUpper}</div><h1>Business Dashboard</h1><p className="muted">Kaam ki category chunein, phir uska option kholen</p></div><div className="icon">📱</div></section>
  {blocked && <p role="alert" style={{ background: "#7f1d1d", color: "#fff", padding: "10px 14px", borderRadius: 10, fontWeight: 700 }}>🚫 Ye page aap ke account ke liye band hai. Zaroorat ho to Admin se access maangein.</p>}
  <DashboardSearch />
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
