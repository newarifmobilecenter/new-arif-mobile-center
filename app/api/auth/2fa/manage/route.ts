import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { authenticate } from "@/lib/users";
import { db } from "@/lib/mongodb";
import { SHOP } from "@/lib/shop";
import { checkTotp, hashBackup, newBackupCodes, newSecret, otpUri, tfCol } from "@/lib/twofa";

export const runtime = "nodejs";
const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

/** Har user apne account ki Two Step Verification yahan se chalata hai. */
export async function GET() {
  const s = await getSession(); if (!s) return err("Login required.", 401);
  const doc: any = await tfCol(await db()).findOne({ username: s.u });
  return NextResponse.json({ enabled: !!doc?.enabled, backupLeft: doc?.backup?.length || 0, devices: (doc?.trusted || []).filter((t: any) => t.exp > Date.now()).map((t: any) => ({ label: t.label, at: t.at, exp: t.exp })) });
}

export async function POST(req: NextRequest) {
  const s = await getSession(); if (!s) return err("Login required.", 401);
  try {
    const b = await req.json(), d = await db(), col = tfCol(d), doc: any = await col.findOne({ username: s.u });
    const needPw = async () => !!(await authenticate(s.u, String(b.password || "")));
    switch (b.action) {
      case "setup": {
        if (doc?.enabled) return err("Two Step Verification pehle se chalu hai.");
        const secret = newSecret();
        await col.updateOne({ username: s.u }, { $set: { pending: secret } }, { upsert: true });
        return NextResponse.json({ secret, uri: otpUri(secret, s.u, SHOP.name || "POS") });
      }
      case "enable": {
        if (!doc?.pending) return err("Pehle setup shuru karein.");
        if (!checkTotp(doc.pending, String(b.code || ""))) return err("Code galat hai. App ka naya 6-digit code likhein.");
        const codes = newBackupCodes();
        await col.updateOne({ username: s.u }, { $set: { enabled: true, secret: doc.pending, backup: codes.map(hashBackup), trusted: [], enabledAt: new Date() }, $unset: { pending: "" } });
        return NextResponse.json({ ok: true, backupCodes: codes });
      }
      case "disable": {
        if (!(await needPw())) return err("Password galat hai.");
        await col.deleteOne({ username: s.u }); return NextResponse.json({ ok: true });
      }
      case "backup": {
        if (!doc?.enabled) return err("Two Step Verification chalu nahi hai.");
        if (!(await needPw())) return err("Password galat hai.");
        const codes = newBackupCodes();
        await col.updateOne({ username: s.u }, { $set: { backup: codes.map(hashBackup) } });
        return NextResponse.json({ ok: true, backupCodes: codes });
      }
      case "forget": {
        await col.updateOne({ username: s.u }, { $set: { trusted: [] } }); return NextResponse.json({ ok: true });
      }
      default: return err("Ghalat action.");
    }
  } catch { return err("Invalid request."); }
}
