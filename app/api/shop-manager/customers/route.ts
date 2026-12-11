import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { esc, levelOf } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const q = String(req.nextUrl.searchParams.get("q") || "").trim().slice(0, 40);
  if (q.length < 2) return NextResponse.json([]);
  const re = new RegExp(esc(q), "i");
  const rows = await (await db()).collection("customers").find({ $or: [{ name: re }, { phone: re }, { mobile: re }] }).limit(12).toArray();
  return NextResponse.json(rows.map((c: any) => ({ id: String(c._id), name: String(c.name || ""), phone: String(c.mobile || c.phone || ""), level: levelOf(c), username: String(c.shopUser || "") })));
}
