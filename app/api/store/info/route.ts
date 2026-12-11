import { NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { SHOP } from "@/lib/shop";
import { loadStoreCfg, shopTitle, shopWhatsApp } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
// Login se pehle sirf naam aur WhatsApp (koi item ya rate nahi).
export async function GET() {
  const cfg = await loadStoreCfg(await db());
  return NextResponse.json({ closed: !cfg.enabled, title: shopTitle(cfg), tagline: cfg.tagline, whatsapp: shopWhatsApp(cfg), phone: SHOP.phones[0] || "", logo: cfg.logo });
}
