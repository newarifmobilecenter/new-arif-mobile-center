import type { Db } from "mongodb";

export type NoticeKind = "order" | "device" | "error" | "message" | "stock" | "reminder";
/** Task/Notification box mein ek khabar jodta hai. Fail ho to asal kaam na rukay. */
export async function addNotice(d: Db, n: { kind: NoticeKind; title: string; body?: string; href?: string; level?: "info" | "warn" | "error" }) {
  try {
    await d.collection("notices").insertOne({ kind: n.kind, title: n.title.slice(0, 120), body: (n.body || "").slice(0, 300), href: n.href || "", level: n.level || "info", createdAt: new Date(), readBy: [] });
    if (Math.random() < 0.03) await d.collection("notices").deleteMany({ createdAt: { $lt: new Date(Date.now() - 60 * 86400000) } });
  } catch { /* ignore */ }
}
