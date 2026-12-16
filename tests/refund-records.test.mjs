import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
test('estornos exigem pagamento confirmado e respeitam saldo e imutabilidade',()=>{
 const db=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())db.exec(readFileSync('database/migrations/'+f,'utf8'));
 db.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published'); INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('o','s','v','qa','r',1990)");
 const add=db.prepare('INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents) VALUES (?,\'o\',?,?)');
 assert.throws(()=>add.run('a','e1',100));
 db.exec("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES ('o','qa','pay'); UPDATE financial_orders SET status='confirmed' WHERE id='o'");
 add.run('a','e1',1000);
 assert.throws(()=>add.run('b','e1',100));
 assert.throws(()=>add.run('b','e2',991));
 add.run('b','e2',990);
 assert.throws(()=>db.exec("DELETE FROM financial_refunds WHERE id='a'"));
 assert.throws(()=>db.exec("UPDATE financial_refunds SET amount_cents=1 WHERE id='a'"));
 assert.equal(db.prepare('SELECT SUM(amount_cents) AS n FROM financial_refunds').get().n,1990);
 }finally{db.close()}
});
