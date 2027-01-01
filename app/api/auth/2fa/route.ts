import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, createSession } from "@/lib/auth";
import { listUsers } from "@/lib/users";
import { db } from "@/lib/mongodb";
import { parseUA } from "@/lib/device";
import { logLogin } from "@/lib/loginLog";
import { addTrusted, checkTotp, clearFails, hashBackup, lockedFor, noteFail, readTicket, tfCol, TRUST_COOKIE, TRUST_DAYS } from "@/lib/twofa";

export const runtime = "nodejs";

/** Login ka doosra qadam: password ke baad authenticator code (ya backup code). */
export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const username = readTicket(String(b.ticket || ""));
    if (!username) return NextResponse.json({ error: "Waqt khatam ho gaya. Dobara username/password se login karein.", restart: true }, { status: 401 });
    const lock = lockedFor(username);
    if (lock) return NextResponse.json({ error: `Bohat ghalat koshishein. ${lock} minute baad try karein.` }, { status: 429 });
    const d = await db(), doc: any = await tfCol(d).findOne({ username });
    if (!doc?.enabled || !doc.secret) return NextResponse.json({ error: "Two Step Verification chalu nahi hai.", restart: true }, { status: 400 });
    const code = String(b.code || "").trim();
    let ok = checkTotp(doc.secret, code);
    if (!ok && code.replace(/[^A-Za-z0-9]/g, "").length >= 8) {
      const h = hashBackup(code);
      const r = await tfCol(d).updateOne({ username, backup: h }, { $pull: { backup: h } as any });
      ok = r.modifiedCount === 1;
    }
    if (!ok) { noteFail(username); await logLogin(req, username, false, undefined, b.ch); return NextResponse.json({ error: "Code galat hai. App mein naya 6-digit code dekhein." }, { status: 401 }); }
    clearFails(username);
    const me = (await listUsers()).find((u) => u.username === username && u.active);
    if (!me) return NextResponse.json({ error: "User nahi mila." }, { status: 401 });
    await Promise.race([logLogin(req, username, true, me.role, b.ch), new Promise((r) => setTimeout(r, 1500))]);
    const res = NextResponse.json({ ok: true, role: me.role });
    res.cookies.set(AUTH_COOKIE, await createSession(me.username, me.role, me.perms), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 60 * 60 });
    if (b.trust) {
      const ua = parseUA(req.headers.get("user-agent") || "");
      const token = await addTrusted(d, username, [ua.device, ua.os, ua.browser].filter(Boolean).join(" · "));
      res.cookies.set(TRUST_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TRUST_DAYS * 86400 });
    }
    return res;
  } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
}
