import { applyExtraToCustomer } from "@/lib/extraPayment";
import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { db, client } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { nextUniqueNumber } from "@/lib/counters";
import { REPAIR_COLLECTION } from "@/lib/repairs";
import { customerBalance } from "@/lib/vouchers";

export async function POST(req: NextRequest) {
  const sessionUser = await getSession();
  if (!sessionUser) return NextResponse.json({ error: "Login required." }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (String(body.type || "").toUpperCase() === "RETURN") {
    return NextResponse.json({ error: "Process returns through the sale return workflow." }, { status: 400 });
  }

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) return NextResponse.json({ error: "At least one item is required." }, { status: 400 });
  if (items.some((item:any) => !Number.isInteger(Number(item.qty)) || Number(item.qty) <= 0 || !Number.isFinite(Number(item.price)) || Number(item.price) < 0 || !Number.isFinite(Number(item.discountPct ?? 0)) || Number(item.discountPct ?? 0) < 0 || Number(item.discountPct ?? 0) > 100)) {
    return NextResponse.json({ error: "Each item needs a positive whole quantity, a valid price, and a discount from 0 to 100 percent." }, { status: 400 });
  }

  const num = (v:any) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  };

  let [freight, discountPct, salesTaxPct, paid] = [
    body.freight ?? 0,
    body.discountPct ?? 0,
    body.salesTaxPct ?? 0,
    body.paid ?? 0,
  ].map(Number);
  if (![freight, discountPct, salesTaxPct, paid].every(Number.isFinite) || freight < 0 || discountPct < 0 || discountPct > 100 || salesTaxPct < 0 || paid < 0) {
    return NextResponse.json({ error: "Freight, percentages, and paid amount must be valid non-negative values; discount cannot exceed 100%." }, { status: 400 });
  }
  const subtotal = items.reduce((sum:any, i:any) => sum + num(i.qty) * num(i.price), 0);
  const lineDiscountAmount = items.reduce((sum:any, i:any) => sum + num(i.qty) * num(i.price) * num(i.discountPct) / 100, 0);
  const globalDiscountAmount = Math.max(0, subtotal - lineDiscountAmount) * discountPct / 100;
  const discountAmount = lineDiscountAmount + globalDiscountAmount;
  const taxable = Math.max(0, subtotal - discountAmount + freight);
  const salesTaxValue = taxable * salesTaxPct / 100;
  const netTotal = Math.max(0, taxable + salesTaxValue);
  // CASH sale ka matlab poora paisa mil gaya; udhar mein na jaye.
  if (String(body.type || "").toUpperCase() === "CASH") paid = netTotal;
  // Bill se zyada paisa (purana udhaar / advance): POS pooch kar paid = net bhejta hai aur baqi extraPayment mein.
  const extra = Math.max(0, num(body.extraPayment));
  if (extra > 0 && !(body.customerId && ObjectId.isValid(String(body.customerId)))) {
    return NextResponse.json({ error: "Extra payment ke liye customer select karna zaroori hai." }, { status: 400 });
  }
  if (paid > netTotal + 0.000001) {
    return NextResponse.json({ error: "Paid amount cannot exceed the net total." }, { status: 400 });
  }
  const remaining = Math.max(0, netTotal - paid);

  const d = await db();
  const sales = d.collection("sales");
  const products = d.collection("products");
  const movements = d.collection("stockMovements");
  const transactions = d.collection("transactions");

  const normalizedItems = items.map((i:any) => ({
    ...i,
    qty: num(i.qty),
    price: num(i.price),
    discountPct: num(i.discountPct),
    discountAmount: num(i.qty) * num(i.price) * num(i.discountPct) / 100,
    total: num(i.qty) * num(i.price) * (1 - num(i.discountPct) / 100),
    ...(i.repairId && (num(i.itemPrice) || num(i.repairFee)) ? { itemPrice: num(i.itemPrice), repairFee: num(i.repairFee) } : {}),
    ...(Array.isArray(i.parts) ? { parts: i.parts.slice(0, 30).map((x:any) => ({ name: String(x?.name || "").slice(0, 160), qty: Math.max(1, num(x?.qty) || 1), cost: num(x?.cost), price: num(x?.price), ...(ObjectId.isValid(String(x?.productId)) ? { productId: String(x.productId) } : {}), ...(x?.extra ? { extra: true } : {}), ...(x?.misc ? { misc: true } : {}) })) } : {}),
  }));

  const requestedInvoiceNo = String(body.invoiceNo || "");
  body.invoiceNo = await nextUniqueNumber(d, "sale", "sales", "invoiceNo");
  const session = client.startSession();
  try {
    let saved:any; let extraInfo:any = null;
    let balances: { prevBalance: number | null; newBalance: number | null } = { prevBalance: null, newBalance: null };
    await session.withTransaction(async () => {
      for (const item of normalizedItems) {
        if (!item.productId) continue;
        if (!ObjectId.isValid(String(item.productId))) throw new Error(`Invalid product: ${item.name || "item"}`);
        const updated = await products.findOneAndUpdate(
          { _id: new ObjectId(String(item.productId)) }, // stock 0 par bhi sale ho sakti hai (minus stock) — purchase se khud theek hota hai
          { $inc: { stock: -item.qty }, $set: { updatedAt: new Date() } },
          { session, returnDocument: "after" }
        );
        if (!updated) throw new Error(`Product not found: ${item.name || "item"}.`);
        item.costPrice = Number(updated.costPrice || 0); // snapshot so profit stays correct later
        await movements.insertOne({
          type: "OUT",
          productId: String(item.productId),
          qty: item.qty,
          reason: "Sale",
          ref: String(body.invoiceNo || ""),
          user: sessionUser.u,
          createdAt: new Date(),
        }, { session });
      }

      // Repair lines: fitted parts leave stock now (they were only reserved until billing).
      const billedRepairs: ObjectId[] = [];
      const billedRemaining: Record<string, number> = {};
      let countedRepairDue = 0; // is customer ke balance mein pehle se ginti hui repair ka baqi
      const salePaidInFull = Number(body.remaining || 0) <= 0;
      for (const item of normalizedItems) {
        if (!item.repairId) continue;
        if (!ObjectId.isValid(String(item.repairId))) throw new Error("Invalid repair on bill.");
        const repair = await d.collection(REPAIR_COLLECTION).findOne({ _id: new ObjectId(String(item.repairId)), recordType: "REPAIR" }, { session });
        if (!repair) throw new Error("Repair nahi mili.");
        if (repair.billedSaleId) throw new Error(`Repair ${repair.tokenNo} pehle hi bill ho chuki hai.`);
        if (!["READY", "DELIVERED"].includes(String(repair.status))) throw new Error(`Repair ${repair.tokenNo} abhi Ready nahi hai.`);
        item.costPrice = 0; item.repairBill = Number(repair.totalBill || 0);
        for (const part of Array.isArray(repair.parts) ? repair.parts : []) {
          if (!ObjectId.isValid(String(part.productId))) continue;
          const q = Math.max(1, Number(part.qty || 1));
          const prod = await products.findOne({ _id: new ObjectId(String(part.productId)) }, { session });
          if (!prod) continue;
          item.costPrice = Number(item.costPrice || 0) + Number(prod.costPrice || 0) * q;
          await products.updateOne({ _id: prod._id }, { $set: { stock: Number(prod.stock || 0) - q, updatedAt: new Date() } }, { session });
          await movements.insertOne({ type: "OUT", productId: String(prod._id), qty: q, reason: `Repair ${repair.tokenNo}`, ref: String(body.invoiceNo || ""), user: sessionUser.u, createdAt: new Date() }, { session });
        }
        // Misc items (stock ke baghair): sirf cost hisab mein jodo.
        for (const part of Array.isArray(item.parts) ? item.parts : []) { if (part.misc) item.costPrice = Number(item.costPrice || 0) + Number(part.cost || 0) * Math.max(1, Number(part.qty || 1)); }
        // Sale ke waqt repair mein add ki gayi cheezein: stock se minus.
        for (const part of Array.isArray(item.parts) ? item.parts : []) {
          if (!part.extra || !ObjectId.isValid(String(part.productId))) continue;
          const q = Math.max(1, Number(part.qty || 1));
          const prod = await products.findOne({ _id: new ObjectId(String(part.productId)) }, { session });
          if (!prod) continue;
          item.costPrice = Number(item.costPrice || 0) + Number(prod.costPrice || 0) * q;
          await products.updateOne({ _id: prod._id }, { $set: { stock: Number(prod.stock || 0) - q, updatedAt: new Date() } }, { session });
          await movements.insertOne({ type: "OUT", productId: String(prod._id), qty: q, reason: `Repair ${repair.tokenNo}`, ref: String(body.invoiceNo || ""), user: sessionUser.u, createdAt: new Date() }, { session });
        }
        billedRemaining[String(repair._id)] = Math.max(0, Number(repair.remaining || 0));
        if (body.customerId && String(repair.customerId || "") === String(body.customerId)) countedRepairDue += billedRemaining[String(repair._id)];
        billedRepairs.push(repair._id);
      }

      // Bill se pehle customer ka baqaya (pichla hisab), taake bill par Previous / Current Balance chhap sake.
      let prevBalance: number | null = null;
      if (body.customerId && ObjectId.isValid(String(body.customerId))) prevBalance = Math.round((await customerBalance(d, String(body.customerId), session) - countedRepairDue) * 100) / 100;
      const newBalance = prevBalance === null ? null : Math.round((prevBalance + remaining - extra) * 100) / 100;
      balances = { prevBalance, newBalance };
      const sale = {
        ...body,
        ...(extra > 0 ? { extraPaid: extra } : {}),
        ...balances,
        items: normalizedItems,
        subtotal,
        discountAmount,
        lineDiscountAmount,
        globalDiscountAmount,
        discountPct,
        freight,
        salesTaxValue,
        salesTaxPct,
        grandTotal: subtotal,
        total: netTotal,
        netTotal,
        paid,
        remaining,
        status: remaining > 0 ? "credit" : "paid",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      delete (sale as any)._id;
      saved = await sales.insertOne(sale, { session });
      for (const rid of billedRepairs) await d.collection(REPAIR_COLLECTION).updateOne({ _id: rid }, { $set: { ...(body.customerId && ObjectId.isValid(String(body.customerId)) ? { customerId: String(body.customerId) } : {}), billedSaleId: saved.insertedId.toString(), billedInvoiceNo: body.invoiceNo, remaining: 0, billedRemaining: billedRemaining[String(rid)] || 0, billedPaidAdd: salePaidInFull ? (billedRemaining[String(rid)] || 0) : 0, ...(salePaidInFull ? { paymentStatus: "PAID" } : {}), billedAt: new Date() }, ...(salePaidInFull && (billedRemaining[String(rid)] || 0) > 0 ? { $inc: { paid: billedRemaining[String(rid)] } } : {}) }, { session });

      if (extra > 0) {
        const ex = await applyExtraToCustomer(d, session, { customerId: String(body.customerId), amount: extra, method: String(body.paymentMethod || "Cash"), user: sessionUser.u, invoiceNo: String(body.invoiceNo || ""), prevBalance });
        extraInfo = ex;
        await sales.updateOne({ _id: saved.insertedId }, { $set: { extraApplied: ex.applied, extraAdvance: ex.advance, extraVoucherNo: ex.voucherNo } }, { session });
      }
      if (paid > 0) {
        await transactions.insertOne({
          type: "IN",
          account: body.paymentMethod || "Cash",
          amount: paid,
          ref: body.invoiceNo || null,
          customerId: body.customerId || null,
          note: "Sale",
          user: sessionUser.u,
          createdAt: new Date(),
        }, { session });
      }
    }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });

    return NextResponse.json({
      ok: true,
      ...(requestedInvoiceNo && requestedInvoiceNo !== body.invoiceNo ? { invoiceNotice: `Invoice ${requestedInvoiceNo} kisi aur ne pehle bana li thi. Aap ki sale ${body.invoiceNo} ke naam se save hui.` } : {}),
      _id: saved.insertedId.toString(),
      ...body,
      ...balances,
      ...(extra > 0 ? { extraPaid: extra, extraApplied: extraInfo?.applied, extraAdvance: extraInfo?.advance, extraVoucherNo: extraInfo?.voucherNo } : {}),
      items: normalizedItems,
      subtotal,
      discountAmount,
      lineDiscountAmount,
      globalDiscountAmount,
      discountPct,
      freight,
      salesTaxValue,
      salesTaxPct,
      grandTotal: subtotal,
      total: netTotal,
      netTotal,
      paid,
      remaining,
      status: remaining > 0 ? "credit" : "paid",
    }, { status: 201 });
  } catch (e:any) {
    return NextResponse.json({ error: e?.message || "Sale transaction failed. Nothing was saved." }, { status: 409 });
  } finally {
    await session.endSession();
  }
}
