"use client";

import { SHOP } from "@/lib/shop";
import ShareBtns from "@/app/components/ShareBtns";
import { useEffect, useState } from "react";
import Link from "next/link";
import SearchSelect from "../../components/SearchSelect";
import { useParams, usePathname, useRouter } from "next/navigation";
import ReceivingSlip from "../ReceivingSlip";
import MobileTag from "../MobileTag";
import { useThermalFit } from "@/lib/thermalFit";
import NotebookEntryForm, { type NotebookEntry } from "../NotebookEntryForm";
import NotebookVoucher from "../NotebookVoucher";
import RepairParts from "../RepairParts";
import RepairSale from "../RepairSale";
import styles from "../notebook.module.css";

const money = (value: number) => Number(value || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 });
const localDateTime = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

function RepairDetailPage() {
  const { id } = useParams<{ id: string }>();
  useThermalFit("article[aria-label=\"Customer copy mobile receiving slip\"]", "receivingSlipPage", 76);
  useThermalFit("article[aria-label=\"Mobile tag small label\"]", "mobileTagPage", 76);
  const [repair, setRepair] = useState<any>(null);
  const [customerBalance, setCustomerBalance] = useState(0);
  const [reminders, setReminders] = useState<any[]>([]);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [edit, setEdit] = useState<any>({});
  const [ret, setRet] = useState<any>(null);
  const [pay, setPay] = useState({ amount: "", account: "Cash", note: "" });
  const [deliveryRecipientType, setDeliveryRecipientType] = useState("CUSTOMER");
  const [deliveryRecipientName, setDeliveryRecipientName] = useState("");
  const [deliveryCnic, setDeliveryCnic] = useState("");
  const [deliveryPhone, setDeliveryPhone] = useState("");
  const [reminderType, setReminderType] = useState("");
  const [reminderMessage, setReminderMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [repairResponse, reminderResponse] = await Promise.all([fetch(`/api/repairs/${encodeURIComponent(id)}`), fetch(`/api/repairs/${encodeURIComponent(id)}/reminders`)]);
      const record = await repairResponse.json();
      if (!repairResponse.ok) throw new Error(record.error || "Repair record could not be loaded.");
      setRepair(record);
      setReminders(reminderResponse.ok ? await reminderResponse.json() : []);
      if (record.customerId) {
        const summaryResponse = await fetch(`/api/customers/${record.customerId}/summary`);
        if (summaryResponse.ok) setCustomerBalance(Number((await summaryResponse.json()).balance || 0));
      } else {
        setCustomerBalance(0);
      }
    } catch (caught: any) {
      setError(caught.message || "Repair record could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [id]);

  // Opened right after "Receive Mobile": print the customer copy automatically.
  useEffect(() => {
    if (!repair || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("print") !== "1") return;
    url.searchParams.delete("print");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
    const t = window.setTimeout(() => window.print(), 700);
    return () => window.clearTimeout(t);
  }, [repair]);

  // Edit mein jo field badli wo peeli highlight + purani value
  const le = repair?.lastEdit;
  const changed = (k: string) => !!le?.fields?.includes(k);
  const hl = (k: string): React.CSSProperties | undefined => (changed(k) ? { background: "#fef08a", color: "#000", borderRadius: 6, padding: "2px 6px", outline: "2px solid #eab308" } : undefined);
  const was = (k: string) => (changed(k) && le?.before?.[k] !== undefined && le.before[k] !== "" ? <small style={{ color: "#b45309" }}> (pehle: {String(le.before[k])})</small> : null);
  const shownName = repair ? (repair.originalName && repair.originalName !== repair.customerName ? `${repair.customerName} (${repair.originalName})` : repair.customerName) : "";
  const [linkOpen, setLinkOpen] = useState(false);
  const [custs, setCusts] = useState<any[]>([]);
  const [link, setLink] = useState({ customerId: "", name: "", phone: "" });
  async function openLink() {
    setLink({ customerId: repair.customerId || "", name: repair.customerName || "", phone: repair.customerPhone || "" });
    setLinkOpen(true);
    if (!custs.length) { try { const r = await fetch("/api/data?collection=customers&limit=20000"); const d = await r.json(); setCusts(Array.isArray(d) ? d : []); } catch {} }
  }
  async function saveLink(mode: "customer" | "walking") {
    if (mode === "customer" && !link.customerId) { setError("Pehle saved customer chunein."); return; }
    if (mode === "walking" && !link.name.trim()) { setError("Walking customer ka naam likhein."); return; }
    if (!window.confirm(mode === "customer" ? "Ye repair is saved customer ke khate mein chali jayegi. Theek hai?" : "Ye repair saved customer ke khate se hat kar walking customer ki ho jayegi (baqi bhi uske saath jayega). Theek hai?")) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/repairs/relink", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, customerId: mode === "customer" ? link.customerId : "", name: link.name, phone: link.phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Change nahi hua.");
      setLinkOpen(false); await load();
    } catch (caught: any) { setError(caught.message || "Change nahi hua."); }
    finally { setBusy(false); }
  }

  function beginEdit() {
    setEdit({
      model: repair.model, mobileType: repair.mobileType, fault: repair.fault, condition: repair.condition,
      accessories: repair.accessories || [], imei: repair.imei || "", devicePassword: repair.devicePassword || "",
      expectedReadyAt: localDateTime(repair.expectedReadyAt), totalBill: String(repair.totalBill ?? repair.agreedRate ?? 0),
      paymentReminderDate: repair.paymentReminderAt ? new Date(repair.paymentReminderAt).toISOString().slice(0, 10) : "",
      deliveryMode: repair.deliveryMode || "PICKUP", remarks: repair.remarks || "", shopkeeper: repair.shopkeeper || "", technician: repair.technician || "", customerName: repair.customerName || "", customerPhone: repair.customerPhone || "",
    });
    setEditing(true);
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/repairs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...edit, expectedReadyAt: new Date(edit.expectedReadyAt).toISOString(), totalBill: Number(edit.totalBill) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Repair could not be updated.");
      setRepair(data);
      setEditing(false);
      await load();
    } catch (caught: any) { setError(caught.message || "Repair could not be updated."); }
    finally { setBusy(false); }
  }

  async function submitReturn() {
    if (!ret) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/repairs/return", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, charge: Number(ret.charge || 0), reason: ret.reason, account: ret.account, collectNow: ret.collectNow, recipientType: ret.recipientType, recipientName: ret.name, cnic: ret.cnic, phone: ret.phone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Wapsi save nahi hui.");
      setRepair(data); setRet(null); await load();
    } catch (caught: any) { setError(caught.message || "Wapsi save nahi hui."); }
    finally { setBusy(false); }
  }

  async function savePayment(direction: "IN" | "OUT") {
    const amount = Number(pay.amount);
    if (!(amount > 0)) { setError("Raqam likhein."); return; }
    if (direction === "OUT" && !pay.note.trim()) { setError("Payment wapas karne ki wajah likhein."); return; }
    if (!window.confirm(`${direction === "IN" ? "Payment JAMA (+)" : "Payment WAPAS (−)"} Rs. ${money(amount)} — pakka?`)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/repairs/payment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, direction, amount, account: pay.account, note: pay.note }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Payment save nahi hui.");
      setPay({ amount: "", account: pay.account, note: "" });
      await load();
    } catch (caught: any) { setError(caught.message || "Payment save nahi hui."); }
    finally { setBusy(false); }
  }

  async function changeStatus(status: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/repairs", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status, deliveryRecipientType, deliveryRecipientName, deliveryCnic, deliveryPhone }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Repair status could not be updated.");
      setRepair(data);
      await load();
    } catch (caught: any) { setError(caught.message || "Repair status could not be updated."); }
    finally { setBusy(false); }
  }

  function beginReminder(type: string) {
    const greeting = `Assalam-o-Alaikum ${repair.customerName},`;
    const messages: Record<string, string> = {
      PAYMENT_DUE: `${greeting}\n${SHOP.short} ki taraf se aapka outstanding balance Rs. ${money(customerBalance)} hai.\nToken: ${repair.tokenNo}\nShukriya.`,
      REPAIR_READY: `Assalam-o-Alaikum ${repair.customerName},\nآپ کا موبائل تیار ہے۔\nToken: ${repair.tokenNo}\n${SHOP.short}`,
      MOBILE_DELIVERY: `Assalam-o-Alaikum ${repair.customerName},\nآپ کے موبائل کی ڈلیوری کے لیے رابطہ کریں۔\nToken: ${repair.tokenNo}\n${SHOP.short}`,
    };
    setReminderType(type);
    setReminderMessage(messages[type] || messages.REPAIR_READY);
  }

  async function openWhatsApp() {
    const url = `https://wa.me/?text=${encodeURIComponent(reminderMessage)}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setReminderType("");
    const response = await fetch(`/api/repairs/${repair._id}/reminders`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: reminderType, message: reminderMessage }) });
    const result = await response.json();
    if (!response.ok) { setError(result.error || "Reminder preparation could not be recorded."); return; }
    await load();
  }

  if (loading) return <main className={`shell ${styles.page} ${styles.repairDetailPage}`}><p>Loading repair...</p></main>;
  if (!repair) return <main className={`shell ${styles.page} ${styles.repairDetailPage}`}><Link href="/repairs">← Repairs</Link><p className={styles.notice}>{error || "Repair record not found."}</p></main>;

  return <main className={`shell ${styles.page} ${styles.repairDetailPage}`}>
    <nav className={`${styles.nav} ${styles.noPrint}`}><Link href="/repairs">← Repairs</Link>{repair.customerId && <Link href={`/customers/${repair.customerId}`}>Customer Profile</Link>}<Link href="/ledger">Customer Ledger</Link><Link href="/reminders">Reminder Inbox</Link></nav>
    {error && <p className={`${styles.notice} ${styles.noPrint}`} role="alert">{error}</p>}
    <header className={`${styles.header} ${styles.noPrint}`}>
      <div><h1>{repair.tokenNo}</h1><p>{new Date(repair.receivedAt).toLocaleString("en-PK")} · {shownName} · {repair.model}</p></div>
      <div className={styles.actions}>
        <button className={styles.buttonSecondary} onClick={() => window.print()}>Print Customer Copy</button><ShareBtns target="main" name="Repair-Customer-Copy" className={styles.buttonSecondary} />
        <button className={styles.button} onClick={beginEdit}>Edit Repair</button>
        {repair.customerId && <Link className={styles.buttonSecondary} href={`/ledger?customer=${repair.customerId}`}>Receive Payment</Link>}
      </div>
    </header>

    {editing ? <form className={`${styles.panel} ${styles.repairForm} ${styles.noPrint}`} onSubmit={saveEdit}>
      <h2>Edit Repair</h2>
      <div className={styles.formGrid}>
        <label className={styles.field}>Customer Name<input value={edit.customerName} onChange={(event) => setEdit({ ...edit, customerName: event.target.value })} required /></label>
        <label className={styles.field}>Customer Phone<input inputMode="tel" value={edit.customerPhone} onChange={(event) => setEdit({ ...edit, customerPhone: event.target.value })} /></label>
        <label className={styles.field}>Ref (banane wala)<input value={edit.technician || ""} onChange={(event) => setEdit({ ...edit, technician: event.target.value })} maxLength={80} /></label>
        <label className={styles.field}>Mobile Model<input value={edit.model} onChange={(event) => setEdit({ ...edit, model: event.target.value })} required /></label>
        <label className={styles.field}>Mobile Type<select value={edit.mobileType} onChange={(event) => setEdit({ ...edit, mobileType: event.target.value })}>{["Android", "iPhone", "Keypad", "Other"].map((value) => <option key={value}>{value}</option>)}</select></label>
        <label className={`${styles.field} ${styles.wide}`}>Fault / Problem<textarea value={edit.fault} onChange={(event) => setEdit({ ...edit, fault: event.target.value })} required /></label>
        <label className={`${styles.field} ${styles.wide}`}>Condition<textarea value={edit.condition} onChange={(event) => setEdit({ ...edit, condition: event.target.value })} /></label>
        <label className={styles.field}>Expected Ready<input type="datetime-local" value={edit.expectedReadyAt} onChange={(event) => setEdit({ ...edit, expectedReadyAt: event.target.value })} required /></label>
        <label className={styles.field}>Total Bill<input type="number" min="0" step="0.01" value={edit.totalBill} onChange={(event) => setEdit({ ...edit, totalBill: event.target.value })} required /></label>
        <label className={styles.field}>Payment Reminder<input type="date" value={edit.paymentReminderDate} onChange={(event) => setEdit({ ...edit, paymentReminderDate: event.target.value })} /></label>
        <label className={styles.field}>IMEI (internal)<input value={edit.imei} onChange={(event) => setEdit({ ...edit, imei: event.target.value })} /></label>
        <label className={styles.field}>Password (internal)<input type="password" autoComplete="new-password" value={edit.devicePassword} onChange={(event) => setEdit({ ...edit, devicePassword: event.target.value })} /></label>
        <label className={`${styles.field} ${styles.wide}`}>Remarks<textarea value={edit.remarks} onChange={(event) => setEdit({ ...edit, remarks: event.target.value })} /></label>
      </div>
      <div className={styles.actions}><button type="button" className={styles.buttonSecondary} onClick={() => setEditing(false)}>Cancel</button><button className={styles.button} disabled={busy}>Save Changes</button></div>
    </form> : <>
      <section className={`${styles.panel} ${styles.noPrint}`}>
        <div className={styles.balanceSummary}>
          <div><span className={styles.muted}>Repair Status</span><div><span className={styles.status} data-status={repair.status}>{repair.status}</span></div></div>
          <div><span className={styles.muted}>Payment Status</span><div><span className={styles.status} data-status={repair.paymentStatus}>{repair.paymentStatus === "PAID" ? "PAID" : "CREDIT / PAYMENT DUE"}</span></div></div>
          <div><span className={styles.muted}>{repair.customerId ? "Customer Outstanding" : "POS Customer Link"}</span><div className={styles.balanceValue}>{repair.customerId ? `Rs. ${money(customerBalance)}` : "Not linked"}</div></div>
        </div>
        <div className={styles.actions}>
          {repair.status === "RECEIVED" && <button className={styles.button} disabled={busy} onClick={() => void changeStatus("IN_REPAIR")}>Start Repair</button>}
          {repair.status === "IN_REPAIR" && <button className={styles.button} disabled={busy} onClick={() => void changeStatus("READY")}>Mark Ready</button>}
          {["RECEIVED", "IN_REPAIR", "READY"].includes(repair.status) && Number(repair.totalBill || 0) === 0 && Number(repair.paid || 0) === 0 && <button className={styles.buttonDanger} disabled={busy} onClick={() => void changeStatus("CANCELLED")}>Cancel Unbilled Repair</button>}
          {["RECEIVED", "IN_REPAIR", "READY"].includes(repair.status) && <button className={styles.buttonDanger} disabled={busy} onClick={() => setRet({ charge: "0", reason: "", account: "Cash", collectNow: true, recipientType: "CUSTOMER", name: "", cnic: "", phone: "" })}>↩ Mobile Wapas (Repair nahi hua)</button>}
          {repair.status === "READY" && <button className={styles.buttonSecondary} onClick={() => beginReminder("REPAIR_READY")}>WhatsApp Reminder</button>}
          {repair.remaining > 0 && <button className={styles.buttonSecondary} onClick={() => beginReminder("PAYMENT_DUE")}>WhatsApp Payment Due</button>}
          {repair.status === "READY" && repair.deliveryMode === "DELIVERY" && <button className={styles.buttonSecondary} onClick={() => beginReminder("MOBILE_DELIVERY")}>WhatsApp Delivery</button>}
        </div>
      </section>

      {le && <p className={styles.noPrint} style={{ background: "#fef9c3", color: "#713f12", border: "1px solid #eab308", borderRadius: 8, padding: "6px 10px", margin: "8px 0" }}>✎ Ye repair edit hui hai ({new Date(le.at).toLocaleString("en-PK")}, {le.by}). Badli hui cheezein peele rang mein hain.</p>}
      {linkOpen && <section className={`${styles.panel} ${styles.noPrint}`}>
        <h2>Repair ka Customer</h2>
        <p className={styles.muted}>Walking ko saved customer se jodna ho ya saved customer se alag karna ho — baqi (hisaab) bhi saath chala jata hai. Naam badlein to dikhega: NAYA (PURANA).</p>
        <div className={styles.formGrid}>
          <label className={styles.field}>Naam<input value={link.name} onChange={(event) => setLink({ ...link, name: event.target.value })} /></label>
          <label className={styles.field}>Phone<input inputMode="tel" value={link.phone} onChange={(event) => setLink({ ...link, phone: event.target.value })} /></label>
          <label className={`${styles.field} ${styles.wide}`}>Saved customer (jodne ke liye)<SearchSelect value={link.customerId} onChange={(v) => { const c = custs.find((x) => String(x._id) === v); setLink({ customerId: v, name: c ? c.name : link.name, phone: c ? (c.phone || "") : link.phone }); }} options={custs.map((c) => ({ value: String(c._id), label: `${c.name}${c.phone ? " · " + c.phone : ""}` }))} emptyLabel="— saved customer chunein (search) —" /></label>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.buttonSecondary} onClick={() => setLinkOpen(false)}>Cancel</button>
          <button type="button" className={styles.button} disabled={busy} onClick={() => void saveLink("customer")}>🔗 Is saved customer se jodein</button>
          {repair.customerId && <button type="button" className={styles.buttonDanger} disabled={busy} onClick={() => void saveLink("walking")}>✂ Saved customer se alag karein (walking)</button>}
        </div>
      </section>}
      <section className={`${styles.panel} ${styles.noPrint}`}>
        <h2>Repair Record</h2>
        <div className={styles.formGrid}>
          <div><b>Customer:</b> <span style={hl("customerName")}>{shownName}</span>{was("customerName")} · <span style={hl("customerPhone")}>{repair.customerPhone || "-"}</span>{was("customerPhone")}</div><div><b>POS Customer:</b> <span style={hl("customer")}>{repair.customerId ? "Linked (saved customer)" : "Walking (alag)"}</span> <button type="button" className={styles.buttonSecondary} style={{ padding: "2px 10px" }} onClick={() => void openLink()}>🔗 Customer badlein / alag karein</button></div>
          <div><b>Model:</b> <span style={hl("model")}>{repair.model}</span>{was("model")} · <span style={hl("mobileType")}>{repair.mobileType}</span></div><div><b>Fault:</b> <span style={hl("fault")}>{repair.fault}</span>{was("fault")}</div><div><b>Condition:</b> <span style={hl("condition")}>{repair.condition || "-"}</span>{was("condition")}</div>
          <div><b>Accessories:</b> {(repair.accessories || []).join(", ") || "None"}</div><div><b>Expected Ready:</b> <span style={hl("expectedReadyAt")}>{new Date(repair.expectedReadyAt).toLocaleString("en-PK")}</span></div>
          <div><b>Total Bill:</b> <span style={hl("totalBill")}>Rs. {money(repair.totalBill ?? repair.agreedRate)}</span>{was("totalBill")}</div><div><b>Paid:</b> Rs. {money(repair.paid)}</div><div><b>Remaining:</b> Rs. {money(repair.remaining)}</div>
          <div><b>Payment Method:</b> {repair.paymentMethod}</div><div><b>Reminder Date:</b> <span style={hl("paymentReminderAt")}>{repair.paymentReminderAt ? new Date(repair.paymentReminderAt).toLocaleDateString("en-PK") : "-"}</span></div>
          <div><b>Delivery Plan:</b> <span style={hl("deliveryMode")}>{repair.deliveryMode}</span></div><div><b>Remarks:</b> <span style={hl("remarks")}>{repair.remarks || "-"}</span>{was("remarks")}</div>
        </div>
        <details className={styles.formSection}><summary>Internal security details</summary><div className={styles.formGrid}><div><b>IMEI:</b> <span style={hl("imei")}>{repair.imei || "-"}</span></div><div><b>Password:</b> <span style={hl("devicePassword")}>{repair.devicePassword || "-"}</span></div></div></details>
      </section>

      <RepairParts repair={repair} onSaved={load} />

      <section className={`${styles.panel} ${styles.noPrint}`}>
        <h2>Delivery / Handover</h2>
        {repair.delivery ? <p>Delivered to {repair.delivery.recipientType === "CUSTOMER" ? "customer" : repair.delivery.name}{repair.delivery.phone ? ` · ${repair.delivery.phone}` : ""}{repair.delivery.cnic ? ` · CNIC ${repair.delivery.cnic}` : ""}</p> : <div className={styles.formGrid}>
          <label className={styles.field}>Recipient<select value={deliveryRecipientType} onChange={(event) => setDeliveryRecipientType(event.target.value)}><option value="CUSTOMER">Customer</option><option value="OTHER_PERSON">Other Person</option></select></label>
          {deliveryRecipientType === "OTHER_PERSON" && <><label className={styles.field}>Name<input value={deliveryRecipientName} onChange={(event) => setDeliveryRecipientName(event.target.value)} /></label><label className={styles.field}>CNIC<input value={deliveryCnic} onChange={(event) => setDeliveryCnic(event.target.value)} /></label><label className={styles.field}>Phone<input value={deliveryPhone} onChange={(event) => setDeliveryPhone(event.target.value)} /></label></>}
          {repair.status === "READY" && <button className={styles.button} disabled={busy} onClick={() => void changeStatus("DELIVERED")}>Deliver Mobile</button>}
        </div>}
      </section>

      {!repair.billedSaleId && ["READY", "DELIVERED"].includes(repair.status) && <RepairSale repair={repair} onSaved={load} />}

      {ret && (() => {
        const paid = Number(repair.paid || 0), charge = Math.max(0, Number(ret.charge || 0)), refund = Math.max(0, paid - charge), extra = Math.max(0, charge - paid);
        return <section className={`${styles.panel} ${styles.noPrint}`}>
          <h2>↩ Mobile Wapas — Repair nahi ho saki</h2>
          <label className={styles.field}>Wajah<input value={ret.reason} placeholder="jaise: board dead, part nahi mila" onChange={(event) => setRet({ ...ret, reason: event.target.value })} /></label>
          <label className={styles.field}>Shop ka charge (checking / part / mehnat) Rs.<input inputMode="decimal" value={ret.charge} onFocus={(event) => event.target.select()} onChange={(event) => setRet({ ...ret, charge: event.target.value.replace(/[^\d.]/g, "") })} /></label>
          <div className={styles.balanceSummary}>
            <div><span className={styles.muted}>Advance liya tha</span><div className={styles.balanceValue}>Rs. {money(paid)}</div></div>
            <div><span className={styles.muted}>Shop ka charge</span><div className={styles.balanceValue}>Rs. {money(charge)}</div></div>
            <div><span className={styles.muted}>{extra > 0 ? "Customer se lena hai" : "Customer ko wapas dena hai"}</span><div className={styles.balanceValue}>Rs. {money(extra > 0 ? extra : refund)}</div></div>
          </div>
          {(refund > 0 || (extra > 0 && ret.collectNow)) && <label className={styles.field}>Account<select value={ret.account} onChange={(event) => setRet({ ...ret, account: event.target.value })}><option>Cash</option><option>Bank</option><option>JazzCash</option><option>Easypaisa</option></select></label>}
          {extra > 0 && <label className={styles.field}><span><input type="checkbox" checked={ret.collectNow} onChange={(event) => setRet({ ...ret, collectNow: event.target.checked })} /> Baqi Rs. {money(extra)} abhi cash liya{repair.customerId ? " (nahi to customer ke hisab mein baqi rahega)" : ""}</span></label>}
          <label className={styles.field}>Mobile kis ko diya<select value={ret.recipientType} onChange={(event) => setRet({ ...ret, recipientType: event.target.value })}><option value="CUSTOMER">Customer</option><option value="OTHER_PERSON">Dusra bandha</option></select></label>
          {ret.recipientType === "OTHER_PERSON" && <><label className={styles.field}>Naam<input value={ret.name} onChange={(event) => setRet({ ...ret, name: event.target.value })} /></label><label className={styles.field}>CNIC<input value={ret.cnic} onChange={(event) => setRet({ ...ret, cnic: event.target.value })} /></label><label className={styles.field}>Phone<input value={ret.phone} onChange={(event) => setRet({ ...ret, phone: event.target.value })} /></label></>}
          <div className={styles.actions}><button type="button" className={styles.buttonSecondary} onClick={() => setRet(null)}>Cancel</button><button type="button" className={styles.buttonDanger} disabled={busy} onClick={() => { if (window.confirm(`Mobile wapas kar dein?${refund > 0 ? ` Rs. ${money(refund)} refund hoga.` : ""}`)) void submitReturn(); }}>Confirm — Mobile Wapas</button></div>
        </section>;
      })()}
      {repair.status === "RETURNED" && repair.returnInfo && <section className={`${styles.panel} ${styles.noPrint}`}><h2>↩ Mobile Wapas Kiya Gaya</h2><p>Wajah: {repair.returnInfo.reason} · Advance Rs. {money(repair.returnInfo.advancePaid)} · Charge Rs. {money(repair.returnInfo.charge)}{repair.returnInfo.refund > 0 ? ` · Refund Rs. ${money(repair.returnInfo.refund)}` : ""}{repair.returnInfo.extraCharged > 0 ? ` · Baqi charge Rs. ${money(repair.returnInfo.extraCharged)}` : ""}{Number(repair.remaining || 0) > 0 ? ` · Customer ke zimme Rs. ${money(repair.remaining)}` : ""}</p></section>}
      {!repair.billedSaleId && !["CANCELLED"].includes(repair.status) && <section className={`${styles.panel} ${styles.noPrint}`}>
        <h2>💰 Payment Jama / Wapas</h2>
        <p className={styles.muted}>Paid Rs. {money(repair.paid)} · Baqi Rs. {money(repair.remaining)}. Paid raqam seedha badli nahi ja sakti: neeche + (jama) ya − (wapas) se likhein. Har entry date aur waqt ke saath Payment History mein jati hai.</p>
        <div className={styles.formGrid}>
          <label className={styles.field}>Raqam (Rs.)<input type="number" min="0" step="0.01" inputMode="decimal" value={pay.amount} onChange={(event) => setPay({ ...pay, amount: event.target.value })} /></label>
          <label className={styles.field}>Account<select value={pay.account} onChange={(event) => setPay({ ...pay, account: event.target.value })}>{["Cash", "Bank", "JazzCash", "Easypaisa"].map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className={`${styles.field} ${styles.wide}`}>Wajah / Note (wapsi mein zaroori)<input value={pay.note} onChange={(event) => setPay({ ...pay, note: event.target.value })} placeholder="jaise: customer ne advance diya / repair nahi hui, paisa wapas" /></label>
        </div>
        <div className={styles.actions}>
          <button className={styles.button} disabled={busy} onClick={() => void savePayment("IN")}>＋ Payment Jama</button>
          <button className={styles.buttonDanger} disabled={busy} onClick={() => void savePayment("OUT")}>－ Payment Wapas</button>
        </div>
      </section>}
      <section className={`${styles.panel} ${styles.noPrint}`}><h2>Status History</h2><div className={styles.historyList}>{(repair.statusHistory || []).map((item: any, index: number) => <div className={styles.historyItem} key={`${item.status}-${index}`}><b>{item.status}</b> · {new Date(item.at).toLocaleString("en-PK")} · {item.user}</div>)}</div></section>
      <section className={`${styles.panel} ${styles.noPrint}`}><h2>Payment History</h2>{repair.paymentHistory?.length ? <div className={styles.historyList}>{repair.paymentHistory.map((item: any, index: number) => <div className={styles.historyItem} key={`${item.reference}-${index}`}><b style={item.type === "PAYMENT_OUT" || item.type === "RETURN_REFUND" ? { color: "#f87171" } : undefined}>{item.type === "PAYMENT_OUT" || item.type === "RETURN_REFUND" ? "−" : "+"} Rs. {money(item.amount)}</b> · {item.paymentMethod} · {item.type === "PAYMENT_OUT" ? "WAPAS" : item.type === "PAYMENT_IN" ? "JAMA" : item.type} · {new Date(item.at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })} · {item.user}<br /><small>{item.note ? `Wajah: ${item.note} · ` : ""}Reference: {item.reference || repair.tokenNo}</small></div>)}</div> : <p className={styles.muted}>No repair payments recorded.</p>}</section>
      <section className={`${styles.panel} ${styles.noPrint}`}><h2>Reminder History</h2>{reminders.length ? <div className={styles.historyList}>{reminders.map((item: any) => <div className={styles.historyItem} key={item._id}><b>{item.type}</b> · {item.method} · {item.action} · {new Date(item.createdAt).toLocaleString("en-PK")}<br /><small>Draft preparation recorded only. Sending is not verified.</small></div>)}</div> : <p className={styles.muted}>No reminders prepared.</p>}</section>
    </>}

    {!editing && <ReceivingSlip repair={repair} />}
    {!editing && <MobileTag repair={repair} />}
    {reminderType && <div className={styles.reminderModal} role="presentation"><section className={styles.reminderDialog} role="dialog" aria-modal="true" aria-labelledby="reminder-title"><h2 id="reminder-title">Review WhatsApp message</h2><label className={styles.field}>Message<textarea value={reminderMessage} onChange={(event) => setReminderMessage(event.target.value)} rows={7} /></label><p className={styles.muted}>This prepares an editable WhatsApp draft. It will not send automatically, and the app cannot verify that it was opened or sent.</p><div className={styles.actions}><button className={styles.buttonSecondary} onClick={() => setReminderType("")}>Cancel</button><button className={styles.button} onClick={() => void openWhatsApp()}>Prepare WhatsApp Draft</button></div></section></div>}
  </main>;
}

function NotebookEntryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [entry, setEntry] = useState<NotebookEntry | null>(null);
  const [canDelete, setCanDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/notebook/${encodeURIComponent(id)}`)
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Notebook entry could not be loaded.");
        if (!active) return;
        setEntry(data.entry);
        setCanDelete(Boolean(data.permissions?.canDelete));
        setError("");
      })
      .catch((caught) => {
        if (active) setError(caught instanceof Error ? caught.message : "Notebook entry could not be loaded.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  async function softDelete() {
    if (!entry?._id || !window.confirm(`Move Notebook entry ${entry.entryNo || ""} to deleted records?`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/notebook/${encodeURIComponent(entry._id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Notebook entry could not be deleted.");
      router.push("/notebook");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Notebook entry could not be deleted.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className={`shell ${styles.page} ${styles.notebookDetailPage}`}><p>Loading Notebook entry...</p></main>;
  if (!entry) return <main className={`shell ${styles.page} ${styles.notebookDetailPage}`}><Link href="/notebook">← Notebook</Link><p className={styles.notice}>{error || "Notebook entry not found."}</p></main>;

  return <main className={`shell ${styles.page} ${styles.notebookDetailPage}`}>
    <nav className={`${styles.nav} ${styles.noPrint}`}><Link href="/notebook">← Notebook</Link><Link href="/">Dashboard</Link></nav>
    {error && <p className={`${styles.notice} ${styles.noPrint}`} role="alert">{error}</p>}
    <header className={`${styles.header} ${styles.noPrint}`}>
      <div><h1>{entry.entryNo || "Notebook Entry"}</h1><p>{entry.customerName} · {entry.title}</p></div>
      <div className={styles.actions}>
        <button className={styles.buttonSecondary} onClick={() => window.print()}>Print Voucher</button><ShareBtns target="main" name="Notebook-Voucher" className={styles.buttonSecondary} />
        <button className={styles.button} onClick={() => setEditing(true)}>Edit Entry</button>
        {canDelete && <button className={styles.buttonDanger} disabled={busy} onClick={() => void softDelete()}>Delete Entry</button>}
      </div>
    </header>
    {editing
      ? <div className={styles.noPrint}><NotebookEntryForm entry={entry} onCancel={() => setEditing(false)} onSaved={(saved) => { setEntry(saved); setEditing(false); }} /></div>
      : <NotebookVoucher entry={entry} />}
  </main>;
}

export default function NotebookOrRepairDetailPage() {
  const pathname = usePathname();
  return pathname.startsWith("/repairs/") ? <RepairDetailPage /> : <NotebookEntryDetailPage />;
}