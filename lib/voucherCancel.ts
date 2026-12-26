import { ObjectId, type ClientSession, type Db, type MongoClient } from "mongodb";
import { REPAIR_COLLECTION } from "./repairs";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const oid = (id: unknown) => (ObjectId.isValid(String(id || "")) ? new ObjectId(String(id)) : null);
const idsOf = (id: string) => { const a: any[] = [id]; const o = oid(id); if (o) a.push(o); return a; };

export const CANCELLABLE: Record<string, string> = {
  CUSTOMER_RECEIVE: "customer receive", WALKING_RECEIVE: "walking customer receive", SUPPLIER_PAY: "supplier payment", PARTY_PAY: "party payment",
  RECEIVE: "receive", PAY: "pay", OWNER_PAY: "owner cash out",
};

type Alloc = { col: "sales" | "repairs" | "purchases" | "advance"; id: string; amount: number };

/** Un-apply `amount` of payment on one document (puts it back as unpaid). Returns what was really reversed. */
async function unpay(d: Db, a: Alloc, voucherNo: string, user: string, s: ClientSession) {
  const _id = oid(a.id); if (!_id) return 0;
  const now = new Date();
  if (a.col === "advance") { // advance entry cancel: balance se hat jati hai
    const adv: any = await d.collection("sales").findOne({ _id }, { session: s });
    if (!adv || adv.status === "cancelled") return 0;
    await d.collection("sales").updateOne({ _id }, { $set: { status: "cancelled", remaining: 0, updatedAt: now, cancelNote: `Voucher ${voucherNo} cancelled` } }, { session: s });
    return a.amount;
  }
  if (a.col === "repairs") {
    const doc: any = await d.collection(REPAIR_COLLECTION).findOne({ _id }, { session: s });
    if (!doc || doc.deletedAt) return 0;
    const use = Math.min(a.amount, Number(doc.paid || 0)); if (use <= 0) return 0;
    const hist = [...(doc.paymentHistory || []), { amount: -use, type: "PAYMENT_REVERSED", reference: voucherNo, at: now, user }];
    await d.collection(REPAIR_COLLECTION).updateOne({ _id }, { $inc: { paid: -use }, $set: { remaining: r2(Number(doc.remaining || 0) + use), paymentStatus: "PAYMENT_DUE", paymentHistory: hist, updatedAt: now, updatedBy: user } }, { session: s });
    return use;
  }
  const col = d.collection(a.col);
  const doc: any = await col.findOne({ _id }, { session: s });
  if (!doc || doc.status === "cancelled") return 0;
  const use = Math.min(a.amount, Number(doc.paid || 0)); if (use <= 0) return 0;
  await col.updateOne({ _id }, { $inc: { paid: -use }, $set: { remaining: r2(Number(doc.remaining || 0) + use), status: "credit", updatedAt: now } }, { session: s });
  return use;
}

/** Old vouchers (made before allocations were stored): best guess = newest credit documents first. */
async function guessAllocs(d: Db, v: any, s: ClientSession): Promise<Alloc[]> {
  const out: Alloc[] = []; let left = Number(v.amount || 0);
  const pid = String(v.partyId || ""); if (!pid) return out;
  const take = (docs: any[], col: Alloc["col"]) => { for (const x of docs) { if (left <= 0) break; const use = Math.min(left, Number(x.paid || 0)); if (use > 0) { out.push({ col, id: String(x._id), amount: use }); left -= use; } } };
  if (v.kind === "CUSTOMER_RECEIVE") {
    take(await d.collection("sales").find({ customerId: { $in: idsOf(pid) }, type: "CREDIT", status: { $ne: "cancelled" }, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "sales");
    take(await d.collection(REPAIR_COLLECTION).find({ recordType: "REPAIR", deletedAt: null, customerId: { $in: idsOf(pid) }, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "repairs");
  } else if (v.kind === "WALKING_RECEIVE") {
    take(await d.collection("sales").find({ walkingId: pid, type: "CREDIT", status: { $ne: "cancelled" }, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "sales");
    take(await d.collection(REPAIR_COLLECTION).find({ recordType: "REPAIR", deletedAt: null, walkingId: pid, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "repairs");
  } else if (v.kind === "SUPPLIER_PAY") {
    take(await d.collection("purchases").find({ supplierId: pid, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "purchases");
  } else if (v.kind === "PARTY_PAY") {
    take(await d.collection("purchases").find({ kind: "LOCAL", customerId: pid, paid: { $gt: 0 } }, { session: s }).sort({ createdAt: -1 }).toArray(), "purchases");
  }
  return out;
}

/** Cancel a voucher: reverse the payment allocation, post a counter cash/bank entry and mark the voucher CANCELLED (never deleted). */
export async function cancelVoucher(d: Db, client: MongoClient, id: string, reason: string, user: string) {
  const _id = oid(id); if (!_id) throw new Error("Invalid voucher.");
  const s = client.startSession(); let result: any = null;
  try {
    await s.withTransaction(async () => {
      const v: any = await d.collection("vouchers").findOne({ _id }, { session: s });
      if (!v) throw new Error("Voucher not found.");
      if (v.status === "CANCELLED") throw new Error(`Voucher ${v.voucherNo} is already cancelled.`);
      if (!CANCELLABLE[v.kind]) throw new Error("Opening-balance vouchers cannot be cancelled here. Edit the opening entry instead.");
      const now = new Date();
      const exact = Array.isArray(v.allocations);
      const allocs: Alloc[] = exact ? v.allocations : await guessAllocs(d, v, s);
      let restored = 0;
      for (const a of allocs) restored += await unpay(d, a, v.voucherNo, user, s);

      // Original cash/bank row: by voucher number, else same account/amount/party made at the same moment.
      const tx = d.collection("transactions");
      let orig: any = await tx.findOne({ ref: v.voucherNo, voucherType: { $ne: "REVERSAL" } }, { session: s });
      if (!orig) {
        const t0 = new Date(new Date(v.createdAt).getTime() - 15000), t1 = new Date(new Date(v.createdAt).getTime() + 15000);
        orig = await tx.findOne({ account: v.account, amount: v.amount, party: v.partyName, createdAt: { $gte: t0, $lte: t1 }, voucherType: { $ne: "REVERSAL" } }, { session: s });
      }
      const wasIn = orig ? orig.type === "IN" : ["CUSTOMER_RECEIVE", "WALKING_RECEIVE", "RECEIVE"].includes(v.kind);
      // Wasooli par diya gaya discount: kharcha (profit se minus) bhi wapas
      if (v.discountExpenseId) { try { await d.collection("expenses").deleteOne({ _id: new ObjectId(String(v.discountExpenseId)) }, { session: s }); } catch { /* ignore */ } }
      if (Number(v.amount) > 0) await tx.insertOne({
        type: wasIn ? "OUT" : "IN", account: v.account || orig?.account || "Cash", amount: v.amount, party: v.partyName || "",
        ...(orig?.customerId ? { customerId: orig.customerId } : {}), ...(orig?.supplierId ? { supplierId: orig.supplierId } : {}), ...(orig?.walkingId ? { walkingId: orig.walkingId } : {}),
        ref: v.voucherNo, note: `Cancelled voucher ${v.voucherNo}${reason ? `: ${reason}` : ""}`, voucherType: "REVERSAL", user, createdAt: now,
      }, { session: s });
      await d.collection("vouchers").updateOne({ _id }, { $set: { status: "CANCELLED", cancelledAt: now, cancelledBy: user, cancelReason: reason, cancelExact: exact, cancelRestored: r2(restored) } }, { session: s });
      result = { ...v, _id: String(v._id), status: "CANCELLED", cancelReason: reason, cancelExact: exact, restored: r2(restored) };
    });
  } finally { await s.endSession(); }
  return result;
}
