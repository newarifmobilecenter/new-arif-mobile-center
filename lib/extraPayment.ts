import { ObjectId, type ClientSession, type Db } from "mongodb";
import { REPAIR_COLLECTION } from "./repairs";
import { createVoucher } from "./vouchers";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Bill par customer ne bill se zyada paisa diya: pehle purane udhaar (oldest first) mein lagta hai, jo bache wo ADVANCE
 *  (sales mein negative-remaining entry, balance khud minus ho jata hai). Receive voucher bhi ban jata hai. */
export async function applyExtraToCustomer(d: Db, s: ClientSession, o: { customerId: string; amount: number; method: string; user: string; invoiceNo: string; prevBalance: number | null }) {
  const sales = d.collection("sales"), repairs = d.collection(REPAIR_COLLECTION), tx = d.collection("transactions");
  const ids: any[] = [o.customerId]; if (ObjectId.isValid(o.customerId)) ids.push(new ObjectId(o.customerId));
  let left = o.amount, applied = 0; const allocs: any[] = [];
  const credits = await sales.find({ customerId: { $in: ids }, status: { $nin: ["cancelled", "advance"] }, remaining: { $gt: 0 } }, { session: s }).sort({ createdAt: 1 }).toArray();
  for (const sale of credits) {
    if (left <= 0) break; const due = Number(sale.remaining || 0), use = Math.min(due, left); if (use <= 0) continue;
    await sales.updateOne({ _id: sale._id }, { $inc: { paid: use }, $set: { remaining: r2(due - use), status: due - use > 0 ? "credit" : "paid", updatedAt: new Date() } }, { session: s });
    applied += use; left -= use; allocs.push({ col: "sales", id: String(sale._id), amount: use });
  }
  const reps = await repairs.find({ recordType: "REPAIR", deletedAt: null, customerId: { $in: ids }, remaining: { $gt: 0 } }, { session: s }).sort({ receivedAt: 1, createdAt: 1 }).toArray();
  for (const rp of reps) {
    if (left <= 0) break; const due = Number(rp.remaining || 0), use = Math.min(due, left); if (use <= 0) continue;
    const rem = r2(due - use), at = new Date();
    await repairs.updateOne({ _id: rp._id }, { $inc: { paid: use }, $set: { remaining: rem, paymentStatus: rem > 0 ? "PAYMENT_DUE" : "PAID", paymentHistory: [...(rp.paymentHistory || []), { amount: use, paymentMethod: o.method, type: "CUSTOMER_PAYMENT", reference: o.invoiceNo, at, user: o.user }], updatedAt: at, updatedBy: o.user } }, { session: s });
    applied += use; left -= use; allocs.push({ col: "repairs", id: String(rp._id), amount: use });
  }
  const cust: any = await d.collection("customers").findOne({ _id: ObjectId.isValid(o.customerId) ? new ObjectId(o.customerId) : (o.customerId as any) }, { session: s });
  let advance = 0;
  if (left > 0.000001) {
    advance = r2(left);
    const adv = await sales.insertOne({ type: "ADVANCE", status: "advance", advance: true, customerId: o.customerId, customerName: String(cust?.name || ""), invoiceNo: `ADV-${o.invoiceNo}`, items: [], subtotal: 0, total: 0, netTotal: 0, grandTotal: 0, paid: 0, remaining: -advance, paymentMethod: o.method, date: new Date().toISOString().slice(0, 10), note: `Advance received with invoice ${o.invoiceNo}`, createdAt: new Date(), updatedAt: new Date() }, { session: s });
    allocs.push({ col: "advance", id: String(adv.insertedId), amount: advance });
  }
  const total = r2(applied + advance);
  const voucher = await createVoucher(d, { kind: "CUSTOMER_RECEIVE", partyType: "customer", partyId: o.customerId, partyName: String(cust?.name || ""), phone: String(cust?.phone || cust?.phoneNo || ""), amount: total, account: o.method, note: `With invoice ${o.invoiceNo}${advance > 0 ? ` (advance Rs. ${advance})` : ""}`, prevBalance: o.prevBalance, newBalance: o.prevBalance === null ? null : r2(o.prevBalance - total), allocations: allocs, user: o.user } as any, s);
  await tx.insertOne({ type: "IN", account: o.method, amount: total, customerId: o.customerId, party: String(cust?.name || ""), ref: voucher.voucherNo, note: advance > 0 ? "Customer balance payment + advance (with sale)" : "Customer balance payment (with sale)", voucherType: "RECEIVE", user: o.user, createdAt: new Date() }, { session: s });
  return { applied: r2(applied), advance, voucherNo: voucher.voucherNo as string };
}
