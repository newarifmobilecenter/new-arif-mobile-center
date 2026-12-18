import crypto from "crypto";
import type { Db } from "mongodb";

/* Two Step Verification (TOTP: Google/Microsoft Authenticator) — sirf POS login ke liye. Koi extra package nahi. */
export const TRUST_COOKIE = "na_trusted";
export const TRUST_DAYS = 30;
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export const newSecret = () => { const b = crypto.randomBytes(20); let bits = "", out = ""; for (const x of b) bits += x.toString(2).padStart(8, "0"); for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)]; return out; };
function unb32(s: string) { let bits = ""; for (const c of s.replace(/=+$/, "").toUpperCase()) { const i = B32.indexOf(c); if (i >= 0) bits += i.toString(2).padStart(5, "0"); } const out: number[] = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); }
function hotp(secret: string, counter: number) {
  const buf = Buffer.alloc(8); buf.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac("sha1", unb32(secret)).update(buf).digest(), o = h[h.length - 1] & 15;
  return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1000000).padStart(6, "0");
}
export function checkTotp(secret: string, code: string) {
  const c = String(code || "").replace(/\s/g, ""); if (!/^\d{6}$/.test(c)) return false;
  const t = Math.floor(Date.now() / 30000);
  for (const w of [0, -1, 1]) { const a = Buffer.from(hotp(secret, t + w)), b = Buffer.from(c); if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true; }
  return false;
}
export const otpUri = (secret: string, user: string, issuer: string) => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(user)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

const sha = (s: string) => crypto.createHash("sha256").update(s).digest("hex");
export const newBackupCodes = () => Array.from({ length: 8 }, () => crypto.randomBytes(4).toString("hex").toUpperCase().replace(/(.{4})/, "$1-"));
const normCode = (c: string) => String(c || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
export const hashBackup = (c: string) => sha("bk:" + normCode(c));

// Ticket: password sahi hone ke baad 5 minute ke liye "ab code dein" ka signed token (session nahi)
const key = () => { const s = (process.env.AUTH_SECRET || "").trim(); if (s.length < 32) throw new Error("AUTH_SECRET missing"); return "2fa:" + s; };
const mac = (v: string) => crypto.createHmac("sha256", key()).update(v).digest("base64url");
export function makeTicket(username: string) { const p = Buffer.from(JSON.stringify({ u: username, e: Date.now() + 5 * 60000 })).toString("base64url"); return `${p}.${mac(p)}`; }
export function readTicket(t: string): string | null {
  const [p, m] = String(t || "").split("."); if (!p || !m) return null;
  const a = Buffer.from(mac(p)), b = Buffer.from(m); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const d = JSON.parse(Buffer.from(p, "base64url").toString()); return d.e > Date.now() ? String(d.u) : null; } catch { return null; }
}

// Galat code ki koshishein: 5 ghalat = 10 minute lock (per username)
const fails = new Map<string, { n: number; until: number }>();
export const lockedFor = (u: string) => { const f = fails.get(u); return f && f.until > Date.now() ? Math.ceil((f.until - Date.now()) / 60000) : 0; };
export function noteFail(u: string) { const f = fails.get(u) || { n: 0, until: 0 }; f.n++; if (f.n >= 5) { f.until = Date.now() + 10 * 60000; f.n = 0; } fails.set(u, f); }
export const clearFails = (u: string) => { fails.delete(u); };

export const tfCol = (d: Db) => d.collection("twoFactor");

/** Trusted device cookie ("username.token") sahi hai? */
export async function isTrusted(d: Db, username: string, cookie: string | undefined) {
  if (!cookie) return false; const i = cookie.lastIndexOf("."); if (i < 1) return false;
  if (cookie.slice(0, i) !== username) return false;
  const doc: any = await tfCol(d).findOne({ username });
  const h = sha("tr:" + cookie.slice(i + 1)), now = Date.now();
  return !!doc?.trusted?.some((t: any) => t.h === h && t.exp > now);
}
export async function addTrusted(d: Db, username: string, label: string) {
  const token = crypto.randomBytes(24).toString("base64url"), now = Date.now();
  const entry = { h: sha("tr:" + token), label: label.slice(0, 80), at: new Date(), exp: now + TRUST_DAYS * 86400000 };
  await tfCol(d).updateOne({ username }, { $push: { trusted: { $each: [entry], $slice: -15 } } as any });
  await tfCol(d).updateOne({ username }, { $pull: { trusted: { exp: { $lt: now } } } as any });
  return `${username}.${token}`;
}
