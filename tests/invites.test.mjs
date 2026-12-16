import test from 'node:test';
import assert from 'node:assert/strict';
import {manage} from '../services/api/management.mjs';
import {hash} from '../services/api/auth.mjs';
const id='12345678-1234-1234-1234-123456789abc';
const req=()=>new Request('https://example.invalid/api/v1/admin/invites',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:id})});
test('aluno não emite convite',async()=>assert.equal((await manage(req(),{}, {role:'student'})).status,403));
test('destinatário inexistente ou não aluno é recusado',async()=>assert.equal((await manage(req(),{prepare:sql=>({bind:()=>({first:async()=>{assert.match(sql,/role='student'/);return null}})})},{role:'admin'})).status,404));
test('emissão grava somente hash, invalida anteriores e audita',async()=>{let statements;const db={prepare:sql=>({bind:(...args)=>({sql,args,first:async()=>({id})})}),batch:async s=>{statements=s}};const r=await manage(req(),db,{role:'admin',id:'admin'});assert.equal(r.status,201);const d=await r.json();assert.match(d.code,/^[a-f0-9]{64}$/);assert.equal(d.expiresIn,600);assert.match(statements[0].sql,/UPDATE login_invites/);assert.equal(statements[1].args[0],await hash(d.code));assert.match(statements[2].sql,/invite.create/);assert.ok(!JSON.stringify(statements).includes(d.code))});
