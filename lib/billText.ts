import { SHOP } from "@/lib/shop";

/** WhatsApp ke saath jaane wala bill ka message (PNG ke saath). */
export function billText(d: any, fallbackName?: string) {
  const m = (v: unknown) => Number(v || 0).toLocaleString("en-US", { maximumFractionDigits: 0 });
  const total = Number(d.total ?? d.netTotal ?? 0), remaining = Number(d.remaining || 0);
  const cust = String(d.customerName || fallbackName || "").trim();
  const day = String(d.createdAt || d.date || "").slice(0, 10);
  const L = [SHOP.nameUpper, `Invoice: ${d.invoiceNo || "-"}${day ? "  |  " + day : ""}`];
  if (cust) L.push(`Customer: ${cust}`);
  L.push(`Bill: Rs. ${m(total)}`, `Paid: Rs. ${m(d.paid)}`);
  if (remaining > 0) L.push(`Remaining: Rs. ${m(remaining)}`);
  if (d.prevBalance != null && !isNaN(Number(d.prevBalance))) L.push(`Current Balance: Rs. ${m(Number(d.prevBalance) + remaining)}`);
  L.push("", "Shukriya! Apka bill upar image mein hai.");
  return L.join("\n");
}
