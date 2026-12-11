import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { checkPw, cleanUser, makeSession, sessionMaxAge, STORE_COOKIE } from "@/lib/storeAuth";

export const dynamic = "force-dynamic";
const fails = new Map<string, number[]>();

export async function POST(req: NextRequest) {
  const b = await req.json().catch(() => ({})); const user = cleanUser(b.user), pass = String(b.pass ?? "").slice(0, 100);
  const ip = (req.headers.get("x-forwarded-for") || "x").split(",")[0].trim(), k = ip + "|" + user, now = Date.now();
  const recent = (fails.get(k) || []).filter((t) => now - t < 10 * 60000);
  if (recent.length >= 6) return NextResponse.json({ error: "Bohat zyada ghalat koshishein. 10 minute baad try karein." }, { status: 429 });
  const c: any = user && pass ? await (await db()).collection("customers").findOne({ shopUser: user }) : null;
  if (!c || !c.shopPass || !checkPw(pass, c.shopPass)) { fails.set(k, [...recent, now]); return NextResponse.json({ error: "Username ya password ghalat hai." }, { status: 401 }); }
  fails.delete(k);
  await (await db()).collection("customers").updateOne({ _id: c._id }, { $set: { shopLastLogin: new Date() } });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(STORE_COOKIE, makeSession(c), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: sessionMaxAge });
  return res;
}
