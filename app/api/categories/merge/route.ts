import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession, hasRole } from "@/lib/auth";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

// Do naam (category / brand / type / bin / group / uom / branch / network / battery) ko aik karna (Admin only).
// Koi product delete nahi hota aur stock nahi chhua jata; sirf naam ka field badalta hai.
export async function POST(req: NextRequest) {
  const user = await getSession();
  if (!user) return fail("Login required.", 401);
  if (!hasRole(user, "ADMIN")) return fail("Category merge sirf Admin kar sakta hai.", 403);
  try {
    const body = await req.json();
    const TYPES = ["category", "brand", "brandType", "bin", "itemType", "productGroup", "uom", "branch", "network", "battery"];
    const type = TYPES.includes(String(body.type || "")) ? String(body.type) : "category";
    const from = String(body.from || "").trim();
    const to = String(body.to || "").trim();
    // Final naam (optional): jaise "Tecno / Infinix". Khali ho to "to" wala naam hi rahega.
    const final = String(body.newName || "").trim().slice(0, 200) || to;
    if (!from || !to) return fail("Dono naam chunein.");
    if (from === to) return fail("Dono naam aik hi hain.");
    const d = await db();
    // Sirf naam ka field badalta hai: stock, qty, rates, history kuch nahi chhua jata, koi product delete nahi hota.
    const products = (await d.collection("products").updateMany({ [type]: { $in: [from, to] } }, { $set: { [type]: final, updatedAt: new Date() } })).modifiedCount;
    const orders = type === "category" ? (await d.collection("orders").updateMany({ category: { $in: [from, to] } }, { $set: { category: final } })).modifiedCount : 0;
    const opts = d.collection("productOptions");
    let options = 0;
    // Option ki apni entries: from/to dono ko "final" naam mein samet dein; duplicate (same naam + same category) ho to extra hata dein.
    const docs = await opts.find({ type, name: { $in: [from, to] } }).toArray();
    const seen = new Set<string>();
    const existing = final === from || final === to ? [] : await opts.find({ type, name: final }).toArray();
    for (const e of existing) seen.add(type === "category" ? "-" : String(e.category || ""));
    for (const doc of docs) {
      const key = type === "category" ? "-" : String(doc.category || "");
      if (seen.has(key)) options += (await opts.deleteOne({ _id: doc._id })).deletedCount;
      else { seen.add(key); options += (await opts.updateOne({ _id: doc._id }, { $set: { name: final } })).modifiedCount; }
    }
    let rules = 0;
    if (type === "category") {
      // Wo options (brand, type...) jo is category ke saath bandhe thay.
      options += (await opts.updateMany({ type: { $ne: "category" }, category: { $in: [from, to] } }, { $set: { category: final } })).modifiedCount;
      const rulesDoc = await opts.findOne({ type: "autoRules" });
      if (rulesDoc && Array.isArray(rulesDoc.rules)) {
        const next = rulesDoc.rules.map((r: any) => (r && (r.category === from || r.category === to) ? (rules++, { ...r, category: final }) : r));
        if (rules) await opts.updateOne({ _id: rulesDoc._id }, { $set: { rules: next } });
      }
    }
    return NextResponse.json({ ok: true, products, orders, options, rules });
  } catch (e: any) {
    return fail(e?.message || "Category merge nahi hui.", 500);
  }
}
