import type { Db } from "mongodb";

/** Admin ne jis user ko "logout" kiya, us ke naam ke saath waqt (seconds) save hota hai; us se pehle ki har session band. "*" = sab users. */
export async function revokeMap(d: Db): Promise<Record<string, number>> {
  const rows = await d.collection("authRevoke").find({}).toArray();
  const m: Record<string, number> = {};
  for (const r of rows) m[String(r.username)] = Math.floor(new Date(r.before).getTime() / 1000);
  return m;
}
export const isRevoked = (map: Record<string, number>, s: { u: string; iat?: number; exp: number }, ttl: number) => {
  const iat = s.iat ?? s.exp - ttl, b = Math.max(map[s.u] || 0, map["*"] || 0);
  return b > 0 && iat < b;
};
