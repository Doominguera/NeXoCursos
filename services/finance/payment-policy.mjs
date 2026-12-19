// Política pura; não confirma pagamentos nem concede acesso por si só.
export function eligiblePayment(order,event){
 if(!order||!event||order.status!=='pending'||event.status!=='confirmed')return false;
 if(!Number.isSafeInteger(order.amountCents)||order.amountCents<=0)return false;
 return typeof order.provider==='string'&&order.provider.length>0&&
 typeof order.reference==='string'&&order.reference.length>0&&
 event.provider===order.provider&&event.reference===order.reference&&
 event.amountCents===order.amountCents&&order.currency==='BRL'&&event.currency==='BRL';
}
