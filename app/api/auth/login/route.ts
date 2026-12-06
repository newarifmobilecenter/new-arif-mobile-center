import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, createSession } from "@/lib/auth";
import { authenticate, envUsers } from "@/lib/users";
import { parseUA } from "@/lib/device";
import { db } from "@/lib/mongodb";

// Login ki jaankari (kaun, kis device se, kahan se) — kamyab aur nakam dono
async function logLogin(req: NextRequest, username: string, ok: boolean, role?: string) {
  try {
    const h = req.headers; const ua = h.get("user-agent") || "";
    const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : ""; } catch { return v || ""; } };
    const d = await db();
    await d.collection("loginLogs").insertOne({ username: username.slice(0, 60), ok, role: role || "", ip: (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "", city: dec(h.get("x-vercel-ip-city")), region: dec(h.get("x-vercel-ip-country-region")), country: h.get("x-vercel-ip-country") || "", ua: ua.slice(0, 300), ...parseUA(ua), at: new Date() });
    if (Math.random() < 0.05) await d.collection("loginLogs").deleteMany({ at: { $lt: new Date(Date.now() - 120 * 86400000) } });
  } catch { /* log fail ho to login na rukay */ }
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    if ((process.env.AUTH_SECRET || "").trim().length < 32) {
      return NextResponse.json({ error: "Login is not set up on this deployment: AUTH_SECRET is missing or shorter than 32 characters in the Vercel Environment Variables, then Redeploy." }, { status: 500 });
    }
    const user = await authenticate(String(username || ""), String(password || ""));
    if (!user) {
      await Promise.race([logLogin(req, String(username || ""), false), new Promise((r) => setTimeout(r, 1500))]);
      if (envUsers().length === 0) return NextResponse.json({ error: "Login is not set up on this deployment: ADMIN_USERNAME and ADMIN_PASSWORD are missing in the Vercel Environment Variables (enable Production and Preview), then Redeploy." }, { status: 500 });
      return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
    }
    await Promise.race([logLogin(req, user.username, true, user.role), new Promise((r) => setTimeout(r, 1500))]); // log dheema ho to login na ruke
    const res = NextResponse.json({ ok: true, role: user.role });
    res.cookies.set(AUTH_COOKIE, await createSession(user.username, user.role, user.perms), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 12 * 60 * 60 });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
