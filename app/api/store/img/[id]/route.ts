import { NextRequest } from "next/server";
import { db } from "@/lib/mongodb";
import { oid } from "@/lib/storeServer";

export const dynamic = "force-dynamic";
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const _id = oid(id);
  if (!_id) return new Response("Not found", { status: 404 });
  const row: any = await (await db()).collection("productImages").findOne({ _id });
  const data = row?.data ? String(row.data).split(",").pop() || "" : "";
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(data, "base64"), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" } });
}
