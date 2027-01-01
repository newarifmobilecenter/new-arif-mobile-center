import { randomBytes } from "node:crypto";
import { ObjectId } from "mongodb";
import { db } from "@/lib/mongodb";

export const REPAIR_COLLECTION = "notebookEntries";
export const REPAIR_COUNTER_COLLECTION = "repairCounters";
export const REPAIR_REMINDER_COLLECTION = "repairReminders";
export const REPAIR_TOKEN_COUNTER_ID = "mobile-repair-token-c";

export const REPAIR_STATES = ["RECEIVED", "IN_REPAIR", "READY", "DELIVERED", "CANCELLED", "RETURNED"] as const;
export const MOBILE_TYPES = ["Android", "iPhone", "Keypad", "Other"] as const;
export const REPAIR_ACCESSORIES = ["SIM", "Memory Card", "Simtray", "Battery", "Other"] as const;
export const REPAIR_PAYMENT_METHODS = ["Cash", "JazzCash", "Easypaisa", "Raast", "NayaPay", "Bank", "Other"] as const;
export const REMINDER_TYPES = ["PAYMENT_DUE", "REPAIR_READY", "MOBILE_DELIVERY"] as const;

export class RepairValidationError extends Error {}

let lastHeal = 0;
export async function ensureRepairIndexes() {
  const d = await db();
  const repairs = d.collection(REPAIR_COLLECTION);
  // Bill ho chuki repair ka baqi sale mein hota hai; repair par remaining dobara aa jaye to wo balance mein double ginti hai. Use 0 kar dein.
  if (Date.now() - lastHeal > 30000) {
    lastHeal = Date.now();
    try { await repairs.updateMany({ recordType: "REPAIR", billedSaleId: { $nin: [null, ""] }, remaining: { $gt: 0 } }, { $set: { remaining: 0 } }); } catch {}
  }
  await Promise.all([
    repairs.createIndex(
      { tokenNo: 1 },
      {
        unique: true,
        name: "repair_token_unique",
        partialFilterExpression: { recordType: "REPAIR", tokenNo: { $type: "string" } },
      },
    ),
    repairs.createIndex({ recordType: 1, customerId: 1, receivedAt: -1 }, { name: "repair_customer_received" }),
    repairs.createIndex({ recordType: 1, customerPhone: 1 }, { name: "repair_phone" }),
    repairs.createIndex({ recordType: 1, imei: 1 }, { name: "repair_imei" }),
    repairs.createIndex({ recordType: 1, receivedAt: -1 }, { name: "repair_received_desc" }),
    repairs.createIndex({ recordType: 1, status: 1, paymentStatus: 1 }, { name: "repair_status_payment" }),
    repairs.createIndex({ recordType: 1, model: 1 }, { name: "repair_model" }),
    repairs.createIndex({ recordType: 1, deletedAt: 1 }, { name: "repair_deleted_at" }),
    d.collection(REPAIR_REMINDER_COLLECTION).createIndex({ repairId: 1, createdAt: -1 }, { name: "repair_reminders_history" }),
    d.collection(REPAIR_REMINDER_COLLECTION).createIndex({ customerId: 1, createdAt: -1 }, { name: "repair_reminders_customer" }),
  ]);
  return repairs;
}

function text(value: unknown, label: string, maxLength: number, required = false) {
  const result = String(value ?? "").trim();
  if (required && !result) throw new RepairValidationError(`${label} is required.`);
  if (result.length > maxLength) throw new RepairValidationError(`${label} must be ${maxLength} characters or fewer.`);
  return result;
}

export function amount(value: unknown, label: string) {
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0 || result > 1_000_000_000_000) {
    throw new RepairValidationError(`${label} must be a valid non-negative amount.`);
  }
  return Math.round((result + Number.EPSILON) * 100) / 100;
}

export function calculateRepairPayment(totalBillValue: unknown, paidValue: unknown) {
  const totalBill = amount(totalBillValue, "Total Bill");
  const paid = amount(paidValue, "Paid");
  if (paid > totalBill) throw new RepairValidationError("Paid cannot exceed Total Bill.");
  const remaining = Math.round((totalBill - paid + Number.EPSILON) * 100) / 100;
  return { totalBill, agreedRate: totalBill, paid, remaining, paymentStatus: remaining > 0 ? "PAYMENT_DUE" : "PAID" };
}

function validDate(value: unknown, label: string) {
  const parsed = new Date(String(value ?? ""));
  if (!value || Number.isNaN(parsed.getTime())) throw new RepairValidationError(`${label} must be a valid date and time.`);
  return parsed;
}

export type RepairPart = { productId: string; name: string; qty: number; price?: number };

export type MiscPart = { name: string; qty: number; cost: number; price: number };
/** Stock ke baghair "Misc Item" (naam, cost, rate) — repair ke saath bill mein jata hai, stock se nahi katta. */
export function normalizeMisc(raw: unknown): MiscPart[] {
  if (!Array.isArray(raw)) return [];
  const out: MiscPart[] = [];
  for (const it of raw.slice(0, 30)) {
    const name = String((it as any)?.name ?? "").trim().slice(0, 160);
    if (!name) continue;
    const c = Number((it as any)?.cost), p = Number((it as any)?.price), q = Number((it as any)?.qty);
    out.push({ name, qty: Math.min(99, Math.max(1, Math.floor(q) || 1)), cost: Number.isFinite(c) && c > 0 ? Math.round(c) : 0, price: Number.isFinite(p) && p > 0 ? Math.round(p) : 0 });
  }
  return out;
}

export function normalizeParts(raw: unknown): RepairPart[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: RepairPart[] = [];
  for (const item of raw.slice(0, 30)) {
    const productId = String((item as any)?.productId ?? "").trim();
    if (!ObjectId.isValid(productId) || seen.has(productId)) continue;
    const qty = Math.min(99, Math.max(1, Math.floor(Number((item as any)?.qty) || 1)));
    seen.add(productId);
    const pr = Number((item as any)?.price);
    out.push({ productId, name: String((item as any)?.name ?? "").trim().slice(0, 160), qty, ...(Number.isFinite(pr) && pr >= 0 && (item as any)?.price !== null && (item as any)?.price !== "" ? { price: Math.round(pr) } : {}) });
  }
  return out;
}

export function normalizeRepairInput(input: any, options: { creating?: boolean; allowUnlinked?: boolean; legacyBackup?: boolean } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new RepairValidationError("Invalid repair record.");
  const customerIdValue = String(input.customerId ?? "").trim();
  if (customerIdValue && !ObjectId.isValid(customerIdValue)) throw new RepairValidationError("Select an existing customer.");
  if (!customerIdValue && !options.allowUnlinked) throw new RepairValidationError("Select an existing customer.");
  const customerId = customerIdValue || null;

  const mobileType = String(input.mobileType || "Android").trim();
  if (!(MOBILE_TYPES as readonly string[]).includes(mobileType)) throw new RepairValidationError("Select a valid mobile type.");
  const accessories: string[] = Array.isArray(input.accessories) ? Array.from(new Set<string>((input.accessories as unknown[]).map((item) => String(item)))) : [];
  if (accessories.some((item: string) => !(REPAIR_ACCESSORIES as readonly string[]).includes(item))) {
    throw new RepairValidationError("Select valid received accessories.");
  }
  const paymentMethod = String(input.paymentMethod || "Cash").trim();
  if (!(REPAIR_PAYMENT_METHODS as readonly string[]).includes(paymentMethod)) {
    throw new RepairValidationError("Select a valid payment method.");
  }

  const receivedAt = options.creating ? new Date() : validDate(input.receivedAt || (options.legacyBackup ? input.createdAt : null), "Received time");
  let expectedReadyAt = input.expectedReadyAt
    ? validDate(input.expectedReadyAt, "Expected ready time")
    : options.legacyBackup && Number.isFinite(Number(input.expectedHours))
      ? new Date(receivedAt.getTime() + Number(input.expectedHours) * 60 * 60 * 1000)
      : new Date(receivedAt.getTime() + 3 * 60 * 60 * 1000);
  if (options.creating && expectedReadyAt < receivedAt && receivedAt.getTime() - expectedReadyAt.getTime() <= 5 * 60 * 1000) {
    expectedReadyAt = new Date(receivedAt.getTime() + 3 * 60 * 60 * 1000);
  }
  if (expectedReadyAt < receivedAt) throw new RepairValidationError("Expected ready time cannot be before the received time. Choose a later date/time.");

  const bill = calculateRepairPayment(input.totalBill ?? input.agreedRate ?? 0, input.paid ?? 0);
  const sourceStatus = String(input.status || "RECEIVED").toUpperCase();
  const status = options.creating ? "RECEIVED" : options.legacyBackup && sourceStatus === "PENDING" ? "RECEIVED" : sourceStatus;
  if (!(REPAIR_STATES as readonly string[]).includes(status)) throw new RepairValidationError("Select a valid repair status.");

  const reminderDateValue = String(input.paymentReminderDate || "").trim();
  let paymentReminderAt: Date | null = null;
  let storedReminderDate = "";
  if (input.paymentReminderAt) {
    const storedDate = new Date(input.paymentReminderAt);
    if (Number.isNaN(storedDate.getTime())) throw new RepairValidationError("Payment reminder date is invalid.");
    storedReminderDate = storedDate.toISOString().slice(0, 10);
  }
  const effectiveReminderDate = Object.prototype.hasOwnProperty.call(input, "paymentReminderDate")
    ? reminderDateValue
    : storedReminderDate || (options.creating && bill.remaining > 0 ? receivedAt.toISOString().slice(0, 10) : "");
  if (effectiveReminderDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(effectiveReminderDate)) throw new RepairValidationError("Payment reminder date is invalid.");
    paymentReminderAt = new Date(`${effectiveReminderDate}T00:00:00.000Z`);
    if (Number.isNaN(paymentReminderAt.getTime()) || paymentReminderAt.toISOString().slice(0, 10) !== effectiveReminderDate) {
      throw new RepairValidationError("Payment reminder date is invalid.");
    }
  }
  const deliveryMode = String(input.deliveryMode || "PICKUP").toUpperCase();
  if (!["PICKUP", "DELIVERY"].includes(deliveryMode)) throw new RepairValidationError("Select a valid delivery plan.");

  return {
    recordType: "REPAIR",
    customerId,
    customerName: text(input.customerName, "Customer name", 120, true),
    customerPhone: text(input.customerPhone, "Customer phone", 32),
    model: text(input.model, "Mobile model", 120, true),
    mobileType,
    fault: text(input.fault, "Fault / problem", 2000, true),
    condition: text(input.condition, "Condition", 1000),
    accessories,
    imei: text(input.imei, "IMEI", 40),
    devicePassword: text(input.devicePassword, "Password/security information", 160),
    ...bill,
    paymentMethod,
    status,
    paymentReminderAt,
    expectedReadyAt,
    receivedAt,
    technician: text(input.technician, "Ref / banane wala", 80),
    shopkeeper: text(input.shopkeeper, "Shopkeeper", 120),
    shopPhone: text(input.shopPhone, "Shop phone", 40),
    shopAddress: text(input.shopAddress, "Shop address", 240),
    remarks: text(input.remarks, "Remarks", 1500),
    parts: normalizeParts(input.parts),
    miscParts: normalizeMisc(input.miscParts),
    deliveryMode,
    delivery: input.delivery && typeof input.delivery === "object" ? input.delivery : null,
  };
}

/** Serial letter: Admin ki repairs "C", staff users ki repairs "R". */
export type TokenPrefix = "C" | "R";
export const tokenPrefixFor = (role: string | undefined): TokenPrefix => (role === "STAFF" ? "R" : "C");
const counterIdFor = (prefix: TokenPrefix) => (prefix === "R" ? "mobile-repair-token-r" : REPAIR_TOKEN_COUNTER_ID);

function repairTokenParts(token: string): { prefix: TokenPrefix; value: number } {
  const match = /^([CR])(\d{1,12})$/i.exec(token.trim());
  if (!match) throw new RepairValidationError("Serial number must start with C or R, for example C1000 or R1000.");
  const value = Number(match[2]);
  if (!Number.isSafeInteger(value)) throw new RepairValidationError("Serial number is invalid.");
  return { prefix: match[1].toUpperCase() as TokenPrefix, value };
}
function repairTokenValue(token: string) { return repairTokenParts(token).value; }

export function normalizeRepairToken(value: unknown) {
  const token = String(value ?? "").trim().toUpperCase();
  if (!token) return "";
  const p = repairTokenParts(token);
  return `${p.prefix}${p.value}`;
}

async function highestRepairTokenValue(repairs: Awaited<ReturnType<typeof ensureRepairIndexes>>, prefix: TokenPrefix = "C") {
  const tokens = await repairs.find(
    { recordType: "REPAIR", tokenNo: { $regex: new RegExp(`^${prefix}\\d+$`, "i") } },
    { projection: { tokenNo: 1 } },
  ).toArray();
  return tokens.reduce((highest, row) => Math.max(highest, repairTokenValue(String(row.tokenNo))), 999);
}

export async function getNextRepairTokenPreview(prefix: TokenPrefix = "C") {
  const d = await db();
  const repairs = await ensureRepairIndexes();
  const counters = d.collection<{ _id: string; value: number }>(REPAIR_COUNTER_COLLECTION);
  const [counter, highestStored] = await Promise.all([
    counters.findOne({ _id: counterIdFor(prefix) }),
    highestRepairTokenValue(repairs, prefix),
  ]);
  return `${prefix}${Math.max(999, Number(counter?.value || 0), highestStored) + 1}`;
}

export async function advanceRepairTokenCounter(token: string) {
  const { prefix, value } = repairTokenParts(token);
  const counters = (await db()).collection<{ _id: string; value: number }>(REPAIR_COUNTER_COLLECTION);
  const id = counterIdFor(prefix);
  try {
    await counters.updateOne({ _id: id }, { $max: { value } }, { upsert: true });
  } catch (error: any) {
    if (error?.code !== 11000) throw error;
    await counters.updateOne({ _id: id }, { $max: { value } });
  }
}

export async function generateRepairToken(prefix: TokenPrefix = "C") {
  const d = await db();
  const repairs = await ensureRepairIndexes();
  const counters = d.collection<{ _id: string; value: number }>(REPAIR_COUNTER_COLLECTION);
  const counterId = counterIdFor(prefix);
  if (!(await counters.findOne({ _id: counterId }))) {
    const highestStored = await highestRepairTokenValue(repairs, prefix);
    try {
      await counters.updateOne({ _id: counterId }, { $max: { value: Math.max(999, highestStored) } }, { upsert: true });
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
    }
  }
  const counter = await counters.findOneAndUpdate(
    { _id: counterId },
    { $inc: { value: 1 } },
    { returnDocument: "after" },
  );
  if (!counter || !Number.isSafeInteger(counter.value)) throw new Error("Repair token sequence could not be advanced.");
  return `${prefix}${counter.value}`;
}

export function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function toRepairListItem(repair: any) {
  const { imei, devicePassword, ...safe } = repair;
  return { ...safe, _id: String(repair._id) };
}

export function getRepairShopkeepers() {
  const names = [String(process.env.ADMIN_USERNAME || "").trim()];
  try {
    const staff = JSON.parse(process.env.STAFF_USERS_JSON || "[]");
    if (Array.isArray(staff)) for (const user of staff) if (user?.username) names.push(String(user.username).trim());
  } catch {}
  return [...new Set(names.filter(Boolean))];
}
