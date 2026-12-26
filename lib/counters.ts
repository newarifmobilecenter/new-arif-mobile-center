import type { ClientSession, Db } from "mongodb";

export const NUMBER_KINDS = {
  sale: "S",
  purchase: "P",
  saleReturn: "R",
  purchaseReturn: "PR",
  expense: "E",
  salary: "SL",
  oldBalance: "OB",
  localPurchase: "LP",
  voucher: "V",
  walking: "WC",
  shopOrder: "SO",
  damage: "DM",
  quotation: "Q",
} as const;
export type NumberKind = keyof typeof NUMBER_KINDS;

export const formatNumber = (kind: NumberKind, seq: number) => `${NUMBER_KINDS[kind]}${String(seq).padStart(3, "0")}`;

// Sequential document numbers: S001, P001, R001 ...
export async function nextNumber(d: Db, kind: NumberKind, session?: ClientSession) {
  const row: any = await d.collection("docCounters").findOneAndUpdate(
    { _id: kind as any },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after", ...(session ? { session } : {}) }
  );
  const doc = row && "value" in row ? row.value : row;
  return formatNumber(kind, Number(doc?.seq || 1));
}

// Counter ke baad bhi check: is number ka document pehle se hai (purane import/manual entry) to agla number lo — duplicate kabhi nahi.
export async function nextUniqueNumber(d: Db, kind: NumberKind, collection: string, field: string) {
  for (let i = 0; i < 20; i++) {
    const no = await nextNumber(d, kind);
    if (!(await d.collection(collection).findOne({ [field]: no }, { projection: { _id: 1 } }))) return no;
  }
  throw new Error("Naya invoice number nahi ban saka, dobara koshish karein.");
}

// The number the next document will get (does not reserve it).
export async function peekNumber(d: Db, kind: NumberKind) {
  const doc: any = await d.collection("docCounters").findOne({ _id: kind as any });
  return formatNumber(kind, Number(doc?.seq || 0) + 1);
}
