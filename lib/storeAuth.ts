import crypto from "crypto";
import type { Db } from "mongodb";
import type { NextRequest } from "next/server";
import { oid } from "./storeServer";

export const STORE_COOKIE = "na_store";
const TTL = 30 * 24 * 3600;
const key = () => { const s = (process.env.AUTH_SECRET || "").trim(); if (s.length < 32) throw new Error("AUTH_SECRET missing"); return "store:" + s; };
const mac = (v: string) => crypto.createHmac("sha256", key()).update(v).digest("base64url");

export const hashPw = (pw: string, salt = crypto.randomBytes(12).toString("hex")) => `${salt}:${crypto.scryptSync(pw, salt, 32).toString("hex")}`;
export function checkPw(pw: string, stored: string) {
  const [salt, h] = String(stored || "").split(":"); if (!salt || !h) return false;
  const a = Buffer.from(crypto.scryptSync(pw, salt, 32).toString("hex")), b = Buffer.from(h);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export const cleanUser = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, "").slice(0, 80);
/** Cookie value: customerId.expiry.pwTag.signature ; password badalne par purani sessions khud band. */
export function makeSession(c: any) {
  const body = `${String(c._id)}.${Math.floor(Date.now() / 1000) + TTL}.${String(c.shopPass || "").slice(-8)}`;
  return `${body}.${mac(body)}`;
}
export const sessionMaxAge = TTL;

export async function storeCustomer(d: Db, req: NextRequest) {
  const v = req.cookies.get(STORE_COOKIE)?.value || ""; const p = v.split(".");
  if (p.length !== 4) return null;
  const body = p.slice(0, 3).join("."), want = mac(body);
  if (want.length !== p[3].length || !crypto.timingSafeEqual(Buffer.from(want), Buffer.from(p[3]))) return null;
  if (Number(p[1]) < Date.now() / 1000) return null;
  const _id = oid(p[0]); if (!_id) return null;
  const c: any = await d.collection("customers").findOne({ _id });
  if (!c || !c.shopUser || !c.shopPass || String(c.shopPass).slice(-8) !== p[2]) return null;
  return c;
}
