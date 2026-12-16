import {eligiblePayment} from './payment-policy.mjs';
// Internal only: caller MUST independently authenticate and retrieve the provider event.
// Pix calls this only with a server-side provider lookup, never a notification body.
export async function settleVerifiedPayment(db,event){
 if(typeof event?.eventId!=='string'||!event.eventId.trim()||event.eventId.length>255)return false;
 const order=await db.prepare("SELECT id,user_id,version_id,provider,reference,amount_cents AS amountCents,currency,status FROM financial_orders WHERE provider=? AND reference=?").bind(event.provider,event.reference).first();
 if(!eligiblePayment(order,event))return false;
 const receipt=db.prepare("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES (?,?,?)").bind(order.id,event.provider,event.eventId);
 const update=db.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=? AND status='pending'").bind(order.id);
 const enrollment=db.prepare("INSERT INTO enrollments(id,user_id,version_id) SELECT ?,user_id,version_id FROM financial_orders WHERE id=? AND status='confirmed' AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id=financial_orders.user_id AND e.version_id=financial_orders.version_id)").bind(crypto.randomUUID(),order.id);
 const audit=db.prepare("INSERT INTO audit_events(id,action,entity_id) VALUES (?,'payment.confirm',?)").bind(crypto.randomUUID(),order.id);
 await db.batch([receipt,update,enrollment,audit]);
 return true;
}
