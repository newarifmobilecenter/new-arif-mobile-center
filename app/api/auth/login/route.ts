import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, createSession } from "@/lib/auth";
import { authenticate, envUsers } from "@/lib/users";
import { logLogin } from "@/lib/loginLog";
import { isTrusted, makeTicket, tfCol, TRUST_COOKIE } from "@/lib/twofa";
import { db } from "@/lib/mongodb";

export async function POST(req: NextRequest) {
  try {
    const { username, password, ch } = await req.json();
    if ((process.env.AUTH_SECRET || "").trim().length < 32) {
      return NextResponse.json({ error: "Login is not set up on this deployment: AUTH_SECRET is missing or shorter than 32 characters in the Vercel Environment Variables, then Redeploy." }, { status: 500 });
    }
    const user = await authenticate(String(username || ""), String(password || ""));
    if (!user) {
      await Promise.race([logLogin(req, String(username || ""), false, undefined, ch), new Promise((r) => setTimeout(r, 1500))]);
      if (envUsers().length === 0) return NextResponse.json({ error: "Login is not set up on this deployment: ADMIN_USERNAME and ADMIN_PASSWORD are missing in the Vercel Environment Variables (enable Production and Preview), then Redeploy." }, { status: 500 });
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }
    // Two Step Verification: ON ho aur ye device trusted na ho to pehle code maangein
    // (Database na mile to login pehle jaisa chalta hai, taake owner bahar na ho jaye.)
    let needCode = false;
    try {
      const d2 = await db(), tf: any = await tfCol(d2).findOne({ username: user.username });
      needCode = !!tf?.enabled && !(await isTrusted(d2, user.username, req.cookies.get(TRUST_COOKIE)?.value));
    } catch (e) { console.error("2FA lookup failed:", e); }
    if (needCode) return NextResponse.json({ need2fa: true, ticket: makeTicket(user.username) });
    await Promise.race([logLogin(req, user.username, true, user.role, ch), new Promise((r) => setTimeout(r, 1500))]); // log dheema ho to login na ruke
    const res = NextResponse.json({ ok: true, role: user.role });
    res.cookies.set(AUTH_COOKIE, await createSession(user.username, user.role, user.perms), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 60 * 60 });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
