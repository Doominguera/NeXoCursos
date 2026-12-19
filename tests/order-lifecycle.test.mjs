import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
test('pedidos começam pendentes e estados finais não retrocedem',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('database/migrations/'+f,'utf8'));
 db.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published')");
 const insert=db.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,status) VALUES (?,'s','v','qa',?,1990,?)");
 assert.throws(()=>insert.run('bad','bad','confirmed'));
 assert.throws(()=>insert.run('bad2','bad2','cancelled'));
 insert.run('o','r','pending');
 db.exec("UPDATE financial_orders SET status='cancelled' WHERE id='o'");
 assert.throws(()=>db.exec("UPDATE financial_orders SET status='pending' WHERE id='o'"));
 insert.run('p','r2','pending');
 db.exec("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES ('p','qa','e'); UPDATE financial_orders SET status='confirmed' WHERE id='p'");
 assert.throws(()=>db.exec("UPDATE financial_orders SET status='pending' WHERE id='p'"));
 }finally{db.close()}
});
