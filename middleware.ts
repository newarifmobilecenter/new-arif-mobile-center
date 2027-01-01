import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE, SESSION_SECONDS, internalToken, verifySession } from "@/lib/auth";

// Admin ne "logout" kiya ho to us user ki purani session band. 15 second cache; database/fetch na chale to login band nahi hota.
let rv: { at: number; map: Record<string, number> } = { at: 0, map: {} };
async function revokedMap(origin: string) {
  if (Date.now() - rv.at < 15000) return rv.map;
  try {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 1500);
    const r = await fetch(`${origin}/api/auth/revoked`, { headers: { "x-rv": await internalToken() }, signal: ac.signal, cache: "no-store" });
    clearTimeout(t);
    if (r.ok) rv = { at: Date.now(), map: (await r.json()).map || {} };
  } catch { rv.at = Date.now() - 10000; }
  return rv.map;
}
import { apiAllowed, pageAllowed } from "@/lib/perms";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // Alag store domain (STORE_HOSTS=aml-store.vercel.app): is host par sirf online shop khulti hai, POS/login/admin bilkul nahi.
  const host = (req.headers.get("host") || "").toLowerCase().split(":")[0];
  const storeHosts = (process.env.STORE_HOSTS || "").toLowerCase().split(",").map((h) => h.trim()).filter(Boolean);
  // Alag Panic Analyzer domain (PANIC_HOSTS): sirf analyzer page + store login/panic API, POS bilkul nahi.
  const panicHosts = (process.env.PANIC_HOSTS || "").toLowerCase().split(",").map((h) => h.trim()).filter(Boolean);
  if (panicHosts.includes(host)) {
    if (pathname === "/") { const u = req.nextUrl.clone(); u.pathname = "/iphone-panic-analyzer"; return NextResponse.rewrite(u); }
    if (pathname === "/iphone-panic-analyzer" || pathname === "/api/store/login" || pathname === "/api/store/logout" || pathname === "/api/store/panic" || pathname === "/api/store/info" || pathname.startsWith("/_next/") || pathname === "/favicon.ico" || /\.(?:svg|png|jpg|jpeg|webp|ico)$/.test(pathname)) return NextResponse.next();
    return new NextResponse("Not found", { status: 404 });
  }
  if (storeHosts.includes(host)) {
    if (pathname === "/") { const u = req.nextUrl.clone(); u.pathname = "/store"; return NextResponse.rewrite(u); }
    if (pathname === "/store" || pathname === "/iphone-panic-analyzer" || pathname.startsWith("/api/store/") || pathname.startsWith("/_next/") || pathname === "/favicon.ico" || /\.(?:svg|png|jpg|jpeg|webp|ico)$/.test(pathname)) return NextResponse.next();
    return new NextResponse("Not found", { status: 404 });
  }
  if (
    pathname === "/login" ||
    pathname.startsWith("/api/auth/") ||
    pathname === "/api/health" ||
    pathname === "/store" || pathname === "/iphone-panic-analyzer" || pathname.startsWith("/api/store/") ||
    pathname.startsWith("/_next/") ||
    pathname === "/favicon.ico"
  ) return NextResponse.next();

  let session = await verifySession(req.cookies.get(AUTH_COOKIE)?.value);
  if (session) {
    const m = await revokedMap(req.nextUrl.origin), iat = session.iat ?? session.exp - SESSION_SECONDS, b = Math.max(m[session.u] || 0, m["*"] || 0);
    if (b > 0 && iat < b) session = null;
  }
  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("next", `${pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(url);
  }
  if (pathname.startsWith("/api/")) {
    if (!apiAllowed(session, pathname, req.method)) return NextResponse.json({ error: "Is kaam ki ijazat nahi hai. Admin se access maangein." }, { status: 403 });
  } else if (!pageAllowed(session, pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = "/";
    url.search = "?blocked=1";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt)$).*)"],
};
