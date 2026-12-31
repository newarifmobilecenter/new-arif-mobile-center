"use client";
// Dashboard ka Sidebar layout (Vercel jaisa). Sirf dashboard par; baqi pages par koi asar nahi.
import Link from "next/link";
import { ReactNode, useEffect, useMemo, useState } from "react";
import { SHOP } from "@/lib/shop";
import styles from "./dashSidebar.module.css";

type Cat = { id: string; title: string; icon: string; items: readonly (readonly string[])[] };

export default function DashSidebar({ categories, after, children }: { categories: Cat[]; after?: ReactNode; children?: ReactNode }) {
  const [active, setActiveRaw] = useState<string | null>(null);
  // Page khol kar Back aane par wahi category khuli rahe.
  useEffect(() => { try { setActiveRaw(sessionStorage.getItem("na-dash-cat") || null); } catch {} }, []);
  const setActive = (v: string | null) => { setActiveRaw(v); try { v ? sessionStorage.setItem("na-dash-cat", v) : sessionStorage.removeItem("na-dash-cat"); } catch {} };
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const term = q.trim().toLowerCase();
  const filtered = useMemo(() => !term ? categories : categories
    .map(c => ({ ...c, items: c.items.filter(i => `${i[0]} ${i[1]} ${c.title}`.toLowerCase().includes(term)) }))
    .filter(c => c.items.length), [categories, term]);
  const sel = filtered.find(c => c.id === active) || null;
  const links = (c: Cat) => c.items.map(([t, d, h]) => <Link key={t + h} href={h} className={styles.card} target={h === "/product-cost" ? "_blank" : undefined} rel={h === "/product-cost" ? "noreferrer" : undefined}><b>{t}</b><span>{d}</span><span className={styles.go}>Open →</span></Link>);
  return <div className={styles.root}>
    <div className={`${styles.scrim} ${open ? styles.open : ""}`} onClick={() => setOpen(false)} />
    <aside className={`${styles.side} ${open ? styles.open : ""}`} aria-label="Sidebar menu">
      <div className={styles.brand}><span className={styles.logo}>{SHOP.nameUpper.slice(0, 1)}</span><div>{SHOP.name}<small>{SHOP.city}</small></div></div>
      <input className={styles.filter} placeholder="Menu mein dhoondein…" value={q} onChange={e => setQ(e.target.value)} />
      <button type="button" className={`${styles.cat} ${!active ? styles.on : ""}`} onClick={() => { setActive(null); setOpen(false); }}>🏠 Overview</button>
      <div className={styles.grp}>Menu</div>
      {filtered.map(c => <div key={c.id}>
        <button type="button" className={`${styles.cat} ${active === c.id ? styles.on : ""}`} aria-expanded={active === c.id} onClick={() => setActive(active === c.id ? null : c.id)}>
          <span aria-hidden="true">{c.icon}</span>{c.title}<span className={styles.n}>{c.items.length}</span>
        </button>
        {(active === c.id || !!term) && <div className={styles.sub}>{c.items.map(([t, , h]) => <Link key={t + h} href={h} target={h === "/product-cost" ? "_blank" : undefined} rel={h === "/product-cost" ? "noreferrer" : undefined}>{t}</Link>)}</div>}
      </div>)}
      {!filtered.length && <div className={styles.grp}>Kuch nahi mila</div>}
      <div className={styles.foot}>
        <Link href="/store" target="_blank" rel="noreferrer">🌐 Online Store</Link>
      </div>
    </aside>
    <section className={styles.main}>
      <div className={styles.top}>
        <button type="button" className={styles.burger} onClick={() => setOpen(true)} aria-label="Menu kholen">☰</button>
        <div><h1>{sel ? `${sel.icon} ${sel.title}` : "Business Dashboard"}</h1><p>{sel ? "Option chunein" : `${SHOP.nameUpper} · kaam ki category chunein`}</p></div>
      </div>
      {children}
      {sel
        ? <div className={styles.grid}>{links(sel)}</div>
        : <div className={styles.grid}>{filtered.map(c => <button type="button" key={c.id} className={styles.catCard} onClick={() => setActive(c.id)}>
            <h3><span aria-hidden="true">{c.icon}</span>{c.title}</h3>
            <ul>{c.items.slice(0, 3).map(i => <li key={i[0]}>{i[0]}</li>)}</ul>
            {c.items.length > 3 && <span className={styles.more}>+{c.items.length - 3} aur →</span>}
          </button>)}</div>}
      {after && <div className={styles.extra}>{after}</div>}
    </section>
  </div>;
}
