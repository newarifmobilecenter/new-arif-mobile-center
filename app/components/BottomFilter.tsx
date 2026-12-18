"use client";

import { useMemo, useState } from "react";

type P = { category?: string; brandType?: string };
const key = (v: unknown) => String(v ?? "").trim();

/** Neeche sticky bar: Category + Type chunein (sirf wohi items dikhen), aur "Zero stock" tick box. */
export default function BottomFilter({ items, cat, setCat, bt, setBt, zero, setZero, shown }: {
  items: P[]; cat: string; setCat: (v: string) => void; bt: string; setBt: (v: string) => void; zero: boolean; setZero: (v: boolean) => void; shown: number;
}) {
  const [open, setOpen] = useState<"" | "cat" | "bt">("");
  const cats = useMemo(() => count(items.filter((p) => !bt || key(p.brandType) === bt).map((p) => key(p.category))), [items, bt]);
  const types = useMemo(() => count(items.filter((p) => !cat || key(p.category) === cat).map((p) => key(p.brandType))), [items, cat]);
  const list = open === "cat" ? cats : types;
  const pick = (v: string) => { (open === "cat" ? setCat : setBt)(v); setOpen(""); };
  return <>
    {open && <div className="bfShade" onClick={() => setOpen("")} />}
    {open && <div className="bfSheet" role="listbox">
      <button type="button" className={"bfChip" + ((open === "cat" ? cat : bt) === "" ? " on" : "")} onClick={() => pick("")}>Sab</button>
      {list.map(([v, n]) => <button type="button" key={v} className={"bfChip" + ((open === "cat" ? cat : bt) === v ? " on" : "")} onClick={() => pick(v)}>{v} <small>({n})</small></button>)}
    </div>}
    <div className="bfBar">
      <button type="button" className={"bfBtn" + (cat ? " on" : "")} onClick={() => setOpen(open === "cat" ? "" : "cat")}>📂 Category{cat ? `: ${cat}` : ""}</button>
      <button type="button" className={"bfBtn" + (bt ? " on" : "")} onClick={() => setOpen(open === "bt" ? "" : "bt")}>🏷 Type{bt ? `: ${bt}` : ""}</button>
      <label className="bfZero"><input type="checkbox" checked={zero} onChange={(e) => setZero(e.target.checked)} /> Zero stock</label>
      <span className="bfCount">{shown} items</span>
      {(cat || bt || zero) && <button type="button" className="bfBtn" onClick={() => { setCat(""); setBt(""); setZero(false); setOpen(""); }}>✕ Clear</button>}
    </div>
    <div style={{ height: 64 }} />
  </>;
}
function count(a: string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const v of a) if (v) m.set(v, (m.get(v) || 0) + 1);
  return Array.from(m.entries()).sort((x, y) => x[0].localeCompare(y[0]));
}
