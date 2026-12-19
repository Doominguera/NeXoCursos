import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
test('pedido preserva condições comerciais e exige recibo',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('database/migrations/'+f,'utf8'));
 db.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published'); INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('o','s','v','qa','r',1990)");
 assert.throws(()=>db.exec("UPDATE financial_orders SET amount_cents=1 WHERE id='o'"));
 assert.throws(()=>db.exec("UPDATE financial_orders SET status='confirmed' WHERE id='o'"));
 db.exec("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES ('o','qa','e'); UPDATE financial_orders SET status='confirmed' WHERE id='o'");
 assert.equal(db.prepare("SELECT status FROM financial_orders WHERE id='o'").get().status,'confirmed');
 }finally{db.close()}
});
