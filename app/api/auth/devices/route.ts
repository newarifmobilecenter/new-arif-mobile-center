import { NextRequest, NextResponse } from "next/server";
import { getSession, hasRole } from "@/lib/auth";
import { db } from "@/lib/mongodb";
import { tfCol } from "@/lib/twofa";

export const dynamic = "force-dynamic";
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Admin: kisi user (ya sab) ko logout karna. Unke "trusted devices" bhi hat jate hain, isliye dobara login par
    (agar us user ki 2-Step Verification on hai) authenticator code maanga jata hai. */
export async function POST(req: NextRequest) {
  const s = await getSession();
  if (!s || !hasRole(s, "ADMIN")) return fail("Sirf Admin.", 403);
  try {
    const b = await req.json().catch(() => ({}));
    const action = String(b.action || ""), username = String(b.username || "").trim();
    const d = await db(), now = new Date();
    if (action === "logout" || action === "remove") {
      if (!username) return fail("User ka naam nahi mila.");
      await d.collection("authRevoke").updateOne({ username }, { $set: { username, before: now } }, { upsert: true });
      await tfCol(d).updateOne({ username }, { $set: { trusted: [] } });
      if (action === "remove") {
        const f: any = { username };
        for (const k of ["device", "os", "browser", "model", "ip"]) if (typeof b[k] === "string") f[k] = b[k];
        await d.collection("loginLogs").deleteMany(f);
      }
      return NextResponse.json({ ok: true });
    }
    if (action === "logoutAll") {
      await d.collection("authRevoke").updateOne({ username: "*" }, { $set: { username: "*", before: now } }, { upsert: true });
      await tfCol(d).updateMany({}, { $set: { trusted: [] } });
      return NextResponse.json({ ok: true });
    }
    return fail("Ghalat action.");
  } catch (e: any) { return fail(e?.message || "Nahi hua.", 500); }
}
