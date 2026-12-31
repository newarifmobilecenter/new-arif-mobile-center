"use client";
import { variantTag } from "@/lib/variant";
import { searchProducts } from "@/lib/searchRank";
import BottomFilter from "../components/BottomFilter";
import {useEffect,useMemo,useState} from "react";
import Link from "next/link";

export default function Stock(){
  const[p,setP]=useState<any[]>([]),[product,setProduct]=useState(""),[qty,setQty]=useState("1"),
  [type,setType]=useState("IN"),[reason,setReason]=useState("Adjustment"),[msg,setMsg]=useState("");
  const[q,setQ]=useState(""),[cat,setCat]=useState(""),[bt,setBt]=useState(""),[brand,setBrand]=useState(""),[st,setSt]=useState("all"),[low,setLow]=useState("2"),[sort,setSort]=useState("name"),[zeroOnly,setZeroOnly]=useState(false),[lim,setLim]=useState(150);
  const uniq=(k:string)=>Array.from(new Set(p.map(x=>String(x[k]||"").trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
  const cats=useMemo(()=>uniq("category"),[p]),bts=useMemo(()=>uniq("brandType"),[p]),brands=useMemo(()=>uniq("brand"),[p]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows=useMemo(()=>{
    const t=q.toLowerCase().split(/\s+/).filter(Boolean),L=Number(low)||0;
    const f=p.filter(x=>{
      const stk=Number(x.stock||0);
      if(cat&&String(x.category||"")!==cat)return false;
      if(bt&&String(x.brandType||"")!==bt)return false;
      if(brand&&String(x.brand||"")!==brand)return false;
      if(st==="in"&&stk<=0)return false;
      if(st==="low"&&!(stk>0&&stk<=L))return false;
      if(st==="out"&&stk!==0)return false;
      if(st==="neg"&&stk>=0)return false;
      if(zeroOnly&&stk>0)return false;
      if(!t.length)return true;
      const h=`${x.name||""} ${x.model||""} ${x.code||""} ${x.barcode||""} ${x.category||""} ${x.brand||""}`.toLowerCase();
      return t.every(w=>h.includes(w));
    });
    const key:Record<string,(a:any,b:any)=>number>={
      name:(a,b)=>String(a.name||"").localeCompare(String(b.name||"")),
      stockAsc:(a,b)=>Number(a.stock||0)-Number(b.stock||0),
      stockDesc:(a,b)=>Number(b.stock||0)-Number(a.stock||0),
      value:(a,b)=>Number(b.stock||0)*Number(b.costPrice||0)-Number(a.stock||0)*Number(a.costPrice||0)};
    if (q.trim() && sort==="name") return searchProducts(f, q);
    return [...f].sort(key[sort]||key.name);
  },[p,q,cat,bt,brand,st,low,sort,zeroOnly]);
  const sum=useMemo(()=>{let units=0,cost=0,retail=0,out=0,lowc=0,neg=0;const L=Number(low)||0;
    for(const x of rows){const s=Number(x.stock||0);units+=Math.max(0,s);cost+=Math.max(0,s)*Number(x.costPrice||0);retail+=Math.max(0,s)*Number(x.price||0);if(s===0)out++;else if(s<0)neg++;else if(s<=L)lowc++;}
    return{units,cost,retail,out,lowc,neg};},[rows,low]);
  const money=(n:number)=>Math.round(n).toLocaleString("en-US");
  function exportCsv(){
    const e=(v:any)=>`"${String(v??"").replace(/"/g,'""')}"`;
    const lines=[["Code","Name","Category","Brand","Type","Stock","Cost","Retail","Stock Value (cost)"].join(","),...rows.map(x=>[x.code,x.name,x.category,x.brand,x.brandType,x.stock||0,x.costPrice||0,x.price||0,Number(x.stock||0)*Number(x.costPrice||0)].map(e).join(","))];
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\ufeff"+lines.join("\n")],{type:"text/csv"}));a.download="stock.csv";a.click();
  }

  const load=()=>fetch("/api/data?collection=products&limit=20000",{cache:"no-store"}).then(r=>r.json()).then((d:any)=>Array.isArray(d)?d:[]).then(x=>setP(Array.isArray(x)?x:[]));
  useEffect(()=>{void load()},[]);

  async function move(){
    setMsg("");
    const pr=p.find(x=>x._id===product);
    if(!pr)return setMsg("Product select karein.");
    const q=Number(qty);
    if(!Number.isInteger(q)||q<=0)return setMsg("Quantity positive whole number honi chahiye.");
    if(["OUT","DAMAGE","EXPIRED"].includes(type)&&q>Number(pr.stock||0))
      return setMsg(`Insufficient stock. Available: ${Number(pr.stock||0)}.`);
    const r=await fetch("/api/stock/move",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({productId:product,type,qty:q,reason})});
    const data=await r.json().catch(()=>({}));
    if(!r.ok)return setMsg(data.error||"Stock movement failed.");
    setMsg(`Stock updated. New stock: ${data.stock}`);
    setQty("1"); await load();
  }

  return <main className="shell">
    <div className="nav"><Link href="/">← Dashboard</Link><Link href="/admin">Products</Link><Link href="/purchases">Purchases</Link></div>
    <h1>📊 Inventory / Stock</h1>
    <div className="panel"><div className="grid">
      <select className="input" value={product} onChange={e=>setProduct(e.target.value)}>
        <option value="">Product</option>{p.map(x=><option key={x._id} value={x._id}>{x.name} / {x.model} — Stock: {x.stock||0}</option>)}
      </select>
      <select className="input" value={type} onChange={e=>setType(e.target.value)}>
        <option value="IN">Stock In</option><option value="OUT">Stock Out</option><option value="DAMAGE">Damaged</option><option value="EXPIRED">Expired</option>
      </select>
      <input className="input" type="number" min="1" step="1" value={qty} onChange={e=>setQty(e.target.value)} placeholder="Quantity"/>
      <input className="input" value={reason} onChange={e=>setReason(e.target.value)} placeholder="Reason"/>
    </div><button className="btn green" onClick={move}>Save Stock Movement</button>{msg&&<p>{msg}</p>}</div>
    <div className="panel"><h2>Current Stock</h2>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",margin:"4px 0 10px"}}>
        {([["Products",rows.length,""],["Units",sum.units,""],["Stock Value (cost)","Rs. "+money(sum.cost),""],["Stock Value (retail)","Rs. "+money(sum.retail),""],["Low",sum.lowc,"low"],["Zero",sum.out,"out"],["Minus",sum.neg,"neg"]] as any[]).map(([l,v,k])=><button type="button" key={l} onClick={()=>k&&setSt(st===k?"all":k)} className="card" style={{padding:"8px 12px",minWidth:110,textAlign:"left",cursor:k?"pointer":"default",outline:st===k&&k?"2px solid #22d3ee":"none"}}><div style={{opacity:.7,fontSize:12}}>{l}</div><b style={{fontSize:18}}>{v}</b></button>)}
      </div>
      <div className="grid">
        <input className="input" value={q} onChange={e=>{setQ(e.target.value);setLim(150)}} placeholder="🔍 Search: naam / code / barcode / brand"/>
        <select className="input" value={cat} onChange={e=>{setCat(e.target.value);setLim(150)}}><option value="">All Categories</option>{cats.map(c=><option key={c}>{c}</option>)}</select>
        <select className="input" value={bt} onChange={e=>{setBt(e.target.value);setLim(150)}}><option value="">All Types (Parts / Phone...)</option>{bts.map(c=><option key={c}>{c}</option>)}</select>
        <select className="input" value={brand} onChange={e=>{setBrand(e.target.value);setLim(150)}}><option value="">All Brands</option>{brands.map(c=><option key={c}>{c}</option>)}</select>
        <select className="input" value={st} onChange={e=>{setSt(e.target.value);setLim(150)}}><option value="all">Sab</option><option value="in">Stock mein hai</option><option value="low">Kam stock (low)</option><option value="out">Zero stock</option><option value="neg">Minus stock</option></select>
        <input className="input" type="number" min="0" value={low} onChange={e=>setLow(e.target.value)} title="Itne ya kam = Low" placeholder="Low ≤"/>
        <select className="input" value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Naam (A-Z)</option><option value="stockAsc">Stock kam se zyada</option><option value="stockDesc">Stock zyada se kam</option><option value="value">Stock value zyada</option></select>
        <button type="button" className="btn" onClick={exportCsv}>⬇ Excel / CSV</button>
      </div>
      <div style={{overflow:"auto",marginTop:10}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:14}}>
        <thead><tr>{["Code","Product","Category","Brand","Type","Stock","Cost","Retail","Value"].map(h=><th key={h} style={{textAlign:"left",padding:"4px 8px",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead>
        <tbody>{rows.slice(0,lim).map(x=>{const s=Number(x.stock||0),L=Number(low)||0;const col=s<0?"#f87171":s===0?"#fb923c":s<=L?"#fbbf24":"inherit";return <tr key={x._id} onClick={()=>{setProduct(x._id);window.scrollTo({top:0,behavior:"smooth"})}} style={{cursor:"pointer",borderTop:"1px solid rgba(128,128,128,.25)"}} title="Click: upar stock movement ke liye chunein">
          <td style={{padding:"4px 8px"}}>{x.code||""}</td><td style={{padding:"4px 8px",maxWidth:380,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{x.name}{variantTag(x) && <b style={{ marginLeft: 6, fontSize: "0.85em", color: "#0ea5e9", whiteSpace: "nowrap" }}>[{variantTag(x)}]</b>}</td><td style={{padding:"4px 8px"}}>{x.category}</td><td style={{padding:"4px 8px"}}>{x.brand}</td><td style={{padding:"4px 8px"}}>{x.brandType}</td>
          <td style={{padding:"4px 8px",fontWeight:800,color:col}}>{s}</td><td style={{padding:"4px 8px"}}>{x.costPrice||0}</td><td style={{padding:"4px 8px"}}>{x.price||0}</td><td style={{padding:"4px 8px"}}>{money(Math.max(0,s)*Number(x.costPrice||0))}</td></tr>})}
          {!rows.length&&<tr><td colSpan={9} style={{padding:10}}>Koi product nahi mila.</td></tr>}</tbody></table></div>
      <BottomFilter items={p} cat={cat} setCat={v=>{setCat(v);setLim(150)}} bt={bt} setBt={v=>{setBt(v);setLim(150)}} zero={zeroOnly} setZero={setZeroOnly} shown={rows.length}/>
      {rows.length>lim&&<button type="button" className="btn" style={{marginTop:8}} onClick={()=>setLim(lim+300)}>Aur dikhayein ({rows.length-lim} baqi)</button>}
    </div>
  </main>
}
