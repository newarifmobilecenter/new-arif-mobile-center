import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const TYPES = ["category", "brand", "brandType", "bin", "itemType", "productGroup", "uom", "branch", "network", "battery"];
const FIELD: Record<string, string> = { category: "category", brand: "brand", brandType: "brandType", bin: "bin", itemType: "itemType", productGroup: "productGroup", uom: "uom", branch: "branch", network: "network", battery: "battery" };

/** Dropdown ki value (brand / category / type ...) ka naam theek karna (rename / merge) ya delete karna.
    Rename par is naam wale sab products bhi naye naam par aa jate hain. */
export async function POST(req: NextRequest) {
  const user = await getSession(); if (!user) return fail("Login required.", 401);
  try {
    const b = await req.json().catch(() => ({}));
    const type = String(b.type || ""), action = String(b.action || "");
    const from = String(b.name || "").trim(), to = String(b.to || "").trim(), category = String(b.category || "").trim();
    if (!TYPES.includes(type)) return fail("Ye option type sahi nahi.");
    if (!from) return fail("Naam nahi mila.");
    const d = await db(), opts = d.collection("productOptions"), prods = d.collection("products");
    // category-wali types (brand, brandType, ...) mein products ko sirf usi category tak mehdood karein
    const scoped = type !== "category" && type !== "branch" && !!category;
    const pFilter: any = { [FIELD[type]]: from, ...(scoped ? { category } : {}) };
    const oFilter: any = { type, name: from, ...(type === "category" ? {} : scoped ? { category } : {}) };

    if (action === "delete") {
      const used = await prods.countDocuments(pFilter);
      if (used > 0) return fail(`${used} product(s) is naam par hain. Pehle unhein badlein, ya Rename se doosre naam mein merge karein.`, 409);
      const r = await opts.deleteMany(oFilter);
      return NextResponse.json({ ok: true, deleted: r.deletedCount });
    }
    if (action === "rename") {
      if (!to) return fail("Naya naam likhein.");
      if (to === from) return fail("Naya naam purane jaisa hi hai.");
      const now = new Date();
      const dupFilter: any = { type, ...(type === "category" ? {} : scoped ? { category } : {}) };
      const dup = await opts.findOne({ ...dupFilter, $and: [{ name: { $regex: `^${to.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" } }, { name: { $ne: from } }] });
      let optionDocs = 0;
      if (dup) { optionDocs = (await opts.deleteMany(oFilter)).deletedCount; } // naam pehle se hai: purana option hata do (merge)
      else { optionDocs = (await opts.updateMany(oFilter, { $set: { name: to, updatedAt: now } })).modifiedCount; }
      const p = await prods.updateMany(pFilter, { $set: { [FIELD[type]]: to, updatedAt: now } });
      // Category badalne par category wale options ke naam bhi naye category par
      if (type === "category") await opts.updateMany({ category: from, type: { $ne: "category" } }, { $set: { category: to } });
      if (!dup && optionDocs === 0 && type !== "category") await opts.insertOne({ type, name: to, category: scoped ? category : "", createdAt: now });
      return NextResponse.json({ ok: true, products: p.modifiedCount, merged: !!dup });
    }
    return fail("Action sahi nahi.");
  } catch (e: any) { return fail(e?.message || "Change nahi hua.", 500); }
}
