import {NextRequest,NextResponse} from "next/server";
import {db,client} from "@/lib/mongodb";
import {getSession} from "@/lib/auth";
import {ObjectId} from "mongodb";
import {REPAIR_COLLECTION,REPAIR_PAYMENT_METHODS} from "@/lib/repairs";
import {createVoucher} from "@/lib/vouchers";

export async function POST(req:NextRequest){
 const session=await getSession(); if(!session)return NextResponse.json({error:"Login required."},{status:401});
 try{
  const b=await req.json(); const customerId=String(b.customerId||""), cash=Number(b.amount||0), disc=Math.max(0,Number(b.discount)||0), paymentMethod=String(b.paymentMethod||"Cash");
  // Discount: customer ka baqi (cash + discount) se kam hota hai, lekin cash sirf "amount" aata hai; discount profit mein se minus hota hai.
  const amount=Math.round((cash+disc+Number.EPSILON)*100)/100;
  if(!ObjectId.isValid(customerId)||!Number.isFinite(cash)||cash<0||!Number.isFinite(amount)||amount<=0)return NextResponse.json({error:"Valid customer and payment amount are required."},{status:400});
  if(!(REPAIR_PAYMENT_METHODS as readonly string[]).includes(paymentMethod))return NextResponse.json({error:"Select a valid payment method."},{status:400});
  const d=await db(), sales=d.collection("sales"), repairs=d.collection(REPAIR_COLLECTION), tx=d.collection("transactions");
  const s=client.startSession(); let applied=0, left=amount, prev=0; let voucher:any=null; let allocs:any[]=[];
  try{
   await s.withTransaction(async()=>{
    applied=0; left=amount; allocs=[];
    const credits=await sales.find({customerId,status:{$ne:"cancelled"},remaining:{$gt:0}}).sort({createdAt:1}).toArray();
    prev=credits.reduce((a:number,x:any)=>a+Number(x.remaining||0),0);
    for(const sale of credits){
      if(left<=0)break; const due=Number(sale.remaining||0), use=Math.min(due,left); if(use<=0)continue;
      const r=await sales.updateOne({_id:sale._id,remaining:{$gte:use}},{$inc:{paid:use},$set:{remaining:due-use,status:due-use>0?"credit":"paid",updatedAt:new Date()}},{session:s});
      if(r.modifiedCount!==1)throw new Error("Payment allocation conflict; please retry.");
      applied+=use;left-=use;allocs.push({col:"sales",id:String(sale._id),amount:use});
    }
    const repairCredits=await repairs.find({recordType:"REPAIR",deletedAt:null,customerId,remaining:{$gt:0}}).sort({receivedAt:1,createdAt:1}).toArray();
    prev+=repairCredits.reduce((a:number,x:any)=>a+Number(x.remaining||0),0);
    for(const repair of repairCredits){
      if(left<=0)break; const due=Number(repair.remaining||0),use=Math.min(due,left); if(use<=0)continue;
      const remaining=Math.round((due-use+Number.EPSILON)*100)/100,paidAt=new Date();
      const paymentHistory=[...(repair.paymentHistory||[]),{amount:use,paymentMethod,type:"CUSTOMER_PAYMENT",reference:b.ref||null,at:paidAt,user:session.u}];
      const r=await repairs.updateOne({_id:repair._id,recordType:"REPAIR",deletedAt:null,remaining:{$gte:use}},{$inc:{paid:use},$set:{remaining,paymentStatus:remaining>0?"PAYMENT_DUE":"PAID",paymentHistory,updatedAt:paidAt,updatedBy:session.u}},{session:s});
      if(r.modifiedCount!==1)throw new Error("Repair payment allocation conflict; please retry.");
      applied+=use;left-=use;allocs.push({col:"repairs",id:String(repair._id),amount:use});
    }
    if(applied<=0)throw new Error("Customer has no outstanding balance.");
    const cust=await d.collection("customers").findOne({_id:new ObjectId(customerId)},{session:s});
    // Local purchase mein jo paisa humein is customer ko dena baqi hai, wo net balance se minus hota hai.
    const localDue=(await d.collection("purchases").find({kind:"LOCAL",customerId,remaining:{$gt:0}},{session:s}).toArray()).reduce((a:number,x:any)=>a+Number(x.remaining||0),0);
    const discApplied=Math.min(disc,applied), cashApplied=Math.round((applied-discApplied+Number.EPSILON)*100)/100;
    voucher=await createVoucher(d,{kind:"CUSTOMER_RECEIVE",partyType:"customer",partyId:customerId,partyName:String(cust?.name||""),phone:String(cust?.phone||cust?.phoneNo||""),amount:cashApplied,discount:discApplied,account:paymentMethod,note:String(b.ref||""),prevBalance:Math.round((prev-localDue)*100)/100,newBalance:Math.round((prev-applied-localDue)*100)/100,allocations:allocs,user:session.u},s);
    if(discApplied>0){
      const ex=await d.collection("expenses").insertOne({expenseNo:voucher.voucherNo,title:`Customer discount — ${String(cust?.name||"")}`,category:"Customer Discount",amount:discApplied,account:"",party:String(cust?.name||""),ref:voucher.voucherNo,note:"Wasooli par discount (cash nahi gaya, sirf profit se minus)",isDiscount:true,voucherNo:voucher.voucherNo,customerId,createdAt:new Date(),updatedAt:new Date(),createdBy:session.u},{session:s});
      await d.collection("vouchers").updateOne({_id:new ObjectId(voucher._id)},{$set:{discountExpenseId:String(ex.insertedId)}},{session:s});
    }
    if(cashApplied>0)await tx.insertOne({type:"IN",account:paymentMethod,amount:cashApplied,customerId,party:String(cust?.name||""),ref:voucher.voucherNo,note:"Customer balance payment",voucherType:"RECEIVE",user:session.u,createdAt:new Date()},{session:s});
   });
  }finally{await s.endSession();}
  return NextResponse.json({ok:true,applied,cash:Math.round((applied-Math.min(disc,applied)+Number.EPSILON)*100)/100,discount:Math.min(disc,applied),unapplied:left,voucher});
 }catch(e:any){return NextResponse.json({error:e?.message||"Payment failed."},{status:400});}
}
