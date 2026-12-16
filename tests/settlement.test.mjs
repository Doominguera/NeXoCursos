import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {settleVerifiedPayment} from '../services/finance/settlement.mjs';
test('liquidação SQLite: divergência, confirmação, repetição e rollback',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 for(const f of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('database/migrations/'+f,'utf8'));
 sql.exec("INSERT INTO users VALUES ('s','s@example.invalid','student'); INSERT INTO courses VALUES ('c','QA'); INSERT INTO course_versions VALUES ('v','c',1,'published'); INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('o','s','v','qa','r',1990),('o2','s','v','qa','r2',1990)");
 const db={prepare(q){return {bind(...a){const s=sql.prepare(q);return {first:async()=>s.get(...a),run:async()=>s.run(...a)}}}},async batch(stmts){sql.exec('BEGIN');try{for(const s of stmts)await s.run();sql.exec('COMMIT')}catch(e){sql.exec('ROLLBACK');throw e}}};
 const event={provider:'qa',reference:'r',amountCents:1990,currency:'BRL',status:'confirmed',eventId:'event-1'};
 assert.equal(await settleVerifiedPayment(db,{...event,amountCents:1}),false);
 assert.equal(await settleVerifiedPayment(db,event),true);
 assert.equal(await settleVerifiedPayment(db,event),false);
 await assert.rejects(settleVerifiedPayment(db,{...event,reference:'r2'}));
 assert.equal(sql.prepare("SELECT status FROM financial_orders WHERE id='o2'").get().status,'pending');
 assert.equal(sql.prepare('SELECT count(*) AS n FROM enrollments').get().n,1);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM financial_receipts').get().n,1);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM audit_events').get().n,1);
 assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{sql.close()}
});
