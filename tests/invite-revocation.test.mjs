import test from 'node:test';
import assert from 'node:assert/strict';
import {manage} from '../services/api/management.mjs';
const id='12345678-1234-1234-1234-123456789abc';
const req=(userId=id)=>new Request('https://example.invalid/api/v1/admin/invites',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId})});
test('aluno não revoga convite',async()=>assert.equal((await manage(req(),{}, {role:'student'})).status,403));
test('revogação rejeita destinatário inválido',async()=>assert.equal((await manage(req('invalid'),{}, {role:'admin'})).status,400));
test('revogação rejeita destinatário inexistente',async()=>assert.equal((await manage(req(),{prepare:()=>({bind:()=>({first:async()=>null})})},{role:'admin'})).status,404));
for(const changes of [0,1])test('revogação auditada: '+changes,async()=>{
 let statements;
 const db={prepare:sql=>({bind:(...args)=>({sql,args,first:async()=>({id})})}),batch:async s=>{statements=s;return [{meta:{changes}},{meta:{changes:1}}]}};
 const r=await manage(req(),db,{role:'admin',id:'admin'});
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{revoked:changes});
 assert.match(statements[0].sql,/used_at IS NULL AND expires_at>unixepoch/);
 assert.deepEqual(statements[0].args,[id]);
 assert.match(statements[1].sql,/invite.revoke/);
 assert.deepEqual(statements[1].args.slice(1),['admin',id]);
});
