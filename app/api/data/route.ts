import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/mongodb";
import { ObjectId } from "mongodb";
import { getSession, hasRole, can } from "@/lib/auth";
import { clearOrdersForPurchase } from "@/lib/orderBookServer";

const allowed = ["damages","products","productOptions","customers","sales","purchases","transactions","expenses","salaries","stockMovements","suppliers","invoices","warranties","settings","backupLogs","quotations","employees","auditLogs","returns","walkingCustomers","vouchers"];
const oid = (id:string) => ObjectId.isValid(id) ? new ObjectId(id) : null;
const adminOnly = new Set(["settings","employees","auditLogs","backupLogs","salaries"]);
// Money/stock records are only ever changed by their own APIs; direct PATCH is admin-only.
const patchAdminOnly = new Set(["damages","sales","purchases","transactions","returns","stockMovements","expenses","invoices"]);
// Staff ke liye collection-wise likhne ki ijazat (Admin ko sab kuch).
function writeBlocked(session: any, c: string, method: "POST" | "PATCH") {
  if (hasRole(session, "ADMIN")) return false;
  if (c === "products") return !(method === "POST" ? can(session, "sale", "products") : can(session, "products"));
  if (c === "productOptions") return !can(session, "products", "orders", "sale");
  if (c === "suppliers") return !can(session, "purchases");
  if (c === "customers") return !can(session, "sale", "customers", "vouchers");
  if (c === "quotations") return !can(session, "sale");
  return false;
}
const dbError = (e: unknown) => { console.error("api/data error:", e); return NextResponse.json({ error: "Database error. Dobara koshish karein." }, { status: 500 }); };

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({error:"Login required."}, {status:401});
  try {
    const c = req.nextUrl.searchParams.get("collection") || "products";
    if (!allowed.includes(c)) return NextResponse.json({error:"Invalid collection"}, {status:400});
    if (adminOnly.has(c) && !hasRole(session, "ADMIN")) return NextResponse.json({error:"Admin access required."},{status:403});
    const d = await db();
    // Master lists (products, customers...) poori dikhni chahiyen: pehle default 1000 tha, is liye 1000 se zyada products mein purane products list se gayab dikhte the (data delete nahi hota tha).
    const bigLists = new Set(["products", "customers", "suppliers", "productOptions"]);
    const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") || (bigLists.has(c) ? 20000 : 1000)), 20000);
    const filter: Record<string, unknown> = c === "sales" && req.nextUrl.searchParams.get("includeCancelled") !== "1" ? { status: { $ne: "cancelled" } } : {};
    const rows = await d.collection(c).find(filter).sort({createdAt:-1}).limit(limit).toArray();
    return NextResponse.json(rows.map(x=>({...x,_id:x._id.toString()})));
  } catch(e:any) { return dbError(e); }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({error:"Login required."}, {status:401});
  try {
    const body = await req.json();
    const {collection, ...doc} = body;
    if (!allowed.includes(collection)) return NextResponse.json({error:"Invalid collection"}, {status:400});
    if (adminOnly.has(collection) && !hasRole(session, "ADMIN")) return NextResponse.json({error:"Admin access required."},{status:403});
    if (writeBlocked(session, collection, "POST")) return NextResponse.json({error:"Is kaam ki ijazat nahi hai. Admin se access maangein."},{status:403});
    const d = await db();
    doc.createdAt = new Date();
    doc.updatedAt = new Date();
    const r = await d.collection(collection).insertOne(doc);
    if (collection === "products" && Number(doc.stock || doc.openingQty || 0) > 0) { try { await clearOrdersForPurchase(d, [{ productId: r.insertedId.toString(), name: String(doc.name || "") }], "New product"); } catch {} }
    return NextResponse.json({_id:r.insertedId.toString(), ...doc}, {status:201});
  } catch(e:any) { return dbError(e); }
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({error:"Login required."}, {status:401});
  try {
    const body = await req.json();
    const {collection, id, ...changes} = body;
    const _id = oid(id);
    if (!allowed.includes(collection) || !_id) return NextResponse.json({error:"Invalid collection/id"}, {status:400});
    if ((adminOnly.has(collection) || patchAdminOnly.has(collection)) && !hasRole(session, "ADMIN")) return NextResponse.json({error:"Admin access required."},{status:403});
    if (writeBlocked(session, collection, "PATCH")) return NextResponse.json({error:"Is kaam ki ijazat nahi hai. Admin se access maangein."},{status:403});
    delete changes._id; delete changes.createdAt; changes.updatedAt = new Date();
    const d = await db();
    const r = await d.collection(collection).findOneAndUpdate({_id}, {$set:changes}, {returnDocument:"after"});
    if (!r) return NextResponse.json({error:"Not found"}, {status:404});
    return NextResponse.json({...r,_id:r._id.toString()});
  } catch(e:any) { return dbError(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.r !== "ADMIN") return NextResponse.json({error:"Admin access required."},{status:403});
    const collection=req.nextUrl.searchParams.get("collection")||"";
    const _id=oid(req.nextUrl.searchParams.get("id")||"");
    if (!allowed.includes(collection) || !_id) return NextResponse.json({error:"Invalid collection/id"}, {status:400});
    const d=await db(); const r=await d.collection(collection).deleteOne({_id});
    return NextResponse.json({ok:r.deletedCount===1});
  } catch(e:any) { return dbError(e); }
}
