import { NextRequest, NextResponse } from "next/server";
import { get } from "@vercel/blob";
import { db } from "@/lib/mongodb";
import { getSession } from "@/lib/auth";
import { blobToken } from "@/lib/blobStore";
import { storeCustomer } from "@/lib/storeAuth";

export const dynamic = "force-dynamic";

// Private Blob store ki photos: sirf login wale customer ya admin dekh sakta hai (logo sab ko, login page ke liye).
export async function GET(req: NextRequest) {
  const p = String(req.nextUrl.searchParams.get("p") || "");
  if (!/^shop\/[\w.-]+$/.test(p)) return new NextResponse("Not found", { status: 404 });
  if (!p.startsWith("shop/logo-") && !(await getSession()) && !(await storeCustomer(await db(), req))) return new NextResponse("Login required", { status: 401 });
  try {
    const r = await get(p, { access: "private", token: blobToken() });
    if (!r || r.statusCode !== 200) return new NextResponse("Not found", { status: 404 });
    return new NextResponse(r.stream, { headers: { "Content-Type": r.blob.contentType || "image/jpeg", "Cache-Control": "private, max-age=86400" } });
  } catch { return new NextResponse("Not found", { status: 404 }); }
}
