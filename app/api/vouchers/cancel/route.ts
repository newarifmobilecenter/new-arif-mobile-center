import { NextResponse } from "next/server";
import { db, client } from "@/lib/mongodb";
import { getSession, hasRole } from "@/lib/auth";
import { cancelVoucher } from "@/lib/voucherCancel";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || !hasRole(s, "ADMIN")) return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const reason = String(b.reason || "").trim().slice(0, 200);
  if (!reason) return NextResponse.json({ error: "Please write a reason for cancelling." }, { status: 400 });
  try {
    const voucher = await cancelVoucher(await db(), client, String(b.id || ""), reason, s.u);
    return NextResponse.json({ ok: true, voucher });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Could not cancel the voucher." }, { status: 400 });
  }
}
