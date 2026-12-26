import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import crypto from "crypto";
import { db } from "@/lib/mongodb";
import { storeCustomer } from "@/lib/storeAuth";
import { analyzePanic, MAX_BYTES } from "@/lib/panicEngine";

export const dynamic = "force-dynamic";
const COL = "panicReports";
const hits = new Map<string, number[]>();
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Sirf AML STORE ke saved customer (store username/password) — POS ke staff login se alag. Asal file kabhi save nahi hoti, sirf natija.
async function who(req: NextRequest) { const d = await db(); const c = await storeCustomer(d, req); return { d, c }; }

export async function GET(req: NextRequest) {
  const { d, c } = await who(req); if (!c) return fail("Login required.", 401);
  const id = req.nextUrl.searchParams.get("id"), q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 60);
  if (id) {
    if (!ObjectId.isValid(id)) return fail("Report sahi nahi.");
    const r = await d.collection(COL).findOne({ _id: new ObjectId(id), customerId: String(c._id) });
    return r ? NextResponse.json({ ...r, _id: String(r._id) }) : fail("Report nahi mili.", 404);
  }
  const filter: any = { customerId: String(c._id) };
  if (q) { const re = new RegExp(esc(q), "i"); filter.$or = [{ modelName: re }, { modelId: re }, { summary: re }, { fileName: re }]; }
  const rows = await d.collection(COL).find(filter, { projection: { analysis: 0 } }).sort({ createdAt: -1 }).limit(200).toArray();
  return NextResponse.json({ customer: { name: c.name }, reports: rows.map((r) => ({ ...r, _id: String(r._id) })) });
}

export async function POST(req: NextRequest) {
  const { d, c } = await who(req); if (!c) return fail("Login required.", 401);
  const now = Date.now(), key = String(c._id), recent = (hits.get(key) || []).filter((t) => now - t < 3600000);
  if (recent.length >= 40) return fail("Is ghante mein bohat zyada analysis ho gayi. Thori der baad try karein.", 429);
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 3_000_000) return fail("File ka sirf shuru ka hissa bhejein (client khud karta hai).", 413);
  const b = await req.json().catch(() => null);
  if (!b || typeof b.text !== "string") return fail("Panic file ka text nahi mila.");
  hits.set(key, [...recent, now]);
  const r = analyzePanic(b.text);
  if (!r.ok) return fail(r.error);
  const a = r.analysis;
  const doc = { customerId: key, customerName: String(c.name || ""), fileName: String(b.fileName || "").slice(0, 120), modelId: a.modelId, modelName: a.modelName, os: a.os, summary: a.summary, level: a.level, analysis: a, hash: crypto.createHash("sha256").update(b.text).digest("hex").slice(0, 16), createdAt: new Date() };
  const ins = await d.collection(COL).insertOne(doc);
  return NextResponse.json({ ...doc, _id: String(ins.insertedId) }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { d, c } = await who(req); if (!c) return fail("Login required.", 401);
  const id = req.nextUrl.searchParams.get("id") || ""; if (!ObjectId.isValid(id)) return fail("Report sahi nahi.");
  await d.collection(COL).deleteOne({ _id: new ObjectId(id), customerId: String(c._id) });
  return NextResponse.json({ ok: true });
}
