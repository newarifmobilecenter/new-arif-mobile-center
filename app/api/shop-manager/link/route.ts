import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { levelOf, oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

/** Customer ka private link: token ek dafa bantaa hai (reset=true se naya, purana link band). */
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const b = await req.json().catch(() => ({})), _id = oid(b.customerId);
  if (!_id) return NextResponse.json({ error: "Customer chunein." }, { status: 400 });
  const col = (await db()).collection("customers"), c: any = await col.findOne({ _id });
  if (!c) return NextResponse.json({ error: "Customer nahi mila." }, { status: 404 });
  let token = String(c.shopToken || "");
  if (!token || b.reset) { token = randomBytes(12).toString("hex"); await col.updateOne({ _id }, { $set: { shopToken: token } }); }
  return NextResponse.json({ token, name: String(c.name || ""), phone: String(c.mobile || c.phone || c.phoneNo || ""), level: levelOf(c) });
}
