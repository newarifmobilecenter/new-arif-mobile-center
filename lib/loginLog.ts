import { NextRequest } from "next/server";
import { db } from "@/lib/mongodb";
import { applyHints, parseUA, type Hints } from "@/lib/device";
import { addNotice } from "@/lib/notify";

// Login ki jaankari (kaun, kis device se, kahan se) — kamyab aur nakam dono
export async function logLogin(req: NextRequest, username: string, ok: boolean, role?: string, hints?: Hints | null) {
  try {
    const h = req.headers; const ua = h.get("user-agent") || "";
    const dec = (v: string | null) => { try { return v ? decodeURIComponent(v) : ""; } catch { return v || ""; } };
    const d = await db();
    const pu = applyHints(parseUA(ua), hints);
    if (ok) { // naya device? (is user ka pehle kabhi aisa device nahi tha)
      const lg = d.collection("loginLogs"), mine = { username: username.slice(0, 60), ok: true };
      const [any, same] = await Promise.all([lg.countDocuments(mine, { limit: 1 }), lg.countDocuments({ ...mine, device: pu.device, os: pu.os, browser: pu.browser, model: pu.model }, { limit: 1 })]);
      if (any && !same) await addNotice(d, { kind: "device", level: "warn", title: `Naye device se login: ${username}`, body: [pu.device, pu.os, pu.browser, pu.model].filter(Boolean).join(" · "), href: "/settings" });
    }
    await d.collection("loginLogs").insertOne({ username: username.slice(0, 60), ok, role: role || "", ip: (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "", city: dec(h.get("x-vercel-ip-city")), region: dec(h.get("x-vercel-ip-country-region")), country: h.get("x-vercel-ip-country") || "", ua: ua.slice(0, 300), ...pu, at: new Date() });
    if (Math.random() < 0.05) await d.collection("loginLogs").deleteMany({ at: { $lt: new Date(Date.now() - 120 * 86400000) } });
  } catch { /* log fail ho to login na rukay */ }
}

