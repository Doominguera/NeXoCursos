import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
test('recibo exige pedido pendente e provedor correspondente',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('database/migrations/'+f,'utf8'));
 db.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published'); INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,status) VALUES ('o','s','v','qa','r',1990,'pending'),('p','s','v','qa','r2',1990,'pending')");
 db.exec("UPDATE financial_orders SET status='cancelled' WHERE id='o'");
 const insert=db.prepare('INSERT INTO financial_receipts(order_id,provider,event_id) VALUES (?,?,?)');
 assert.throws(()=>insert.run('o','qa','e1'));
 assert.throws(()=>insert.run('p','other','e2'));
 insert.run('p','qa','e3');
 assert.equal(db.prepare('SELECT count(*) AS n FROM financial_receipts').get().n,1);
 }finally{db.close()}
});
