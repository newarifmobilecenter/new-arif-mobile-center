import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { cleanUser, hashPw } from "@/lib/storeAuth";
import { oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";

/** Customer ko shop ka username/password dena: { customerId, username, password } ; DELETE ?customerId = access band. */
export async function POST(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const b = await req.json().catch(() => ({})), _id = oid(b.customerId), user = cleanUser(b.username), pass = String(b.password ?? "");
  if (!_id) return NextResponse.json({ error: "Customer chunein." }, { status: 400 });
  if (user.length < 3) return NextResponse.json({ error: "Username (email) kam az kam 3 harf ka likhein." }, { status: 400 });
  const col = (await db()).collection("customers"), c: any = await col.findOne({ _id });
  if (!c) return NextResponse.json({ error: "Customer nahi mila." }, { status: 404 });
  if (await col.findOne({ shopUser: user, _id: { $ne: _id } }, { projection: { _id: 1 } })) return NextResponse.json({ error: "Ye username kisi aur customer ke paas hai." }, { status: 409 });
  if (pass) { if (pass.length < 6) return NextResponse.json({ error: "Password kam az kam 6 characters ka rakhein." }, { status: 400 }); }
  else if (!c.shopPass) return NextResponse.json({ error: "Password likhein." }, { status: 400 });
  await col.updateOne({ _id }, { $set: { shopUser: user, ...(pass ? { shopPass: hashPw(pass) } : {}) } });
  return NextResponse.json({ ok: true, username: user, name: String(c.name || ""), phone: String(c.mobile || c.phone || c.phoneNo || "") });
}
export async function DELETE(req: NextRequest) {
  if (!(await getSession())) return NextResponse.json({ error: "Login required." }, { status: 401 });
  const _id = oid(req.nextUrl.searchParams.get("customerId")); if (!_id) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  await (await db()).collection("customers").updateOne({ _id }, { $unset: { shopUser: "", shopPass: "", shopToken: "" } });
  return NextResponse.json({ ok: true });
}
