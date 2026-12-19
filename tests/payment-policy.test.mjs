import test from 'node:test';
import assert from 'node:assert/strict';
import {eligiblePayment} from '../services/finance/payment-policy.mjs';
const order={status:'pending',provider:'qa',reference:'order-1',amountCents:1990,currency:'BRL'};
const event={...order,status:'confirmed'};
test('política aceita correspondência integral de pagamento',()=>assert.equal(eligiblePayment(order,event),true));
for(const [key,value] of Object.entries({status:'pending',provider:'other',reference:'other',amountCents:1,currency:'USD'}))test('política rejeita divergência '+key,()=>assert.equal(eligiblePayment(order,{...event,[key]:value}),false));
test('política rejeita pedido já confirmado',()=>assert.equal(eligiblePayment({...order,status:'confirmed'},event),false));
test('política rejeita valor zero',()=>assert.equal(eligiblePayment({...order,amountCents:0},{...event,amountCents:0}),false));
