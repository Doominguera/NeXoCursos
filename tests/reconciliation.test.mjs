import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
test('conciliação calcula recebimentos, estornos e saldo líquido em centavos',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('database/migrations/'+f,'utf8'));
 db.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published'); INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('o','s','v','qa','r',1990),('p','s','v','qa','r2',500),('x','s','v','qa','r3',700); UPDATE financial_orders SET status='cancelled' WHERE id='x'; INSERT INTO financial_receipts(order_id,provider,event_id) VALUES ('o','qa','pay'); UPDATE financial_orders SET status='confirmed' WHERE id='o'; INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents) VALUES ('a','o','refund',1000)");
 const rows=db.prepare('SELECT order_id,received_cents,refunded_cents,net_cents FROM financial_reconciliation ORDER BY order_id').all().map(r=>({...r}));
 assert.deepEqual(rows,[{order_id:'o',received_cents:1990,refunded_cents:1000,net_cents:990},{order_id:'p',received_cents:0,refunded_cents:0,net_cents:0},{order_id:'x',received_cents:0,refunded_cents:0,net_cents:0}]);
 }finally{db.close()}
});
