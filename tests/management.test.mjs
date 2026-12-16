import test from 'node:test';
import assert from 'node:assert/strict';
import {manage} from '../services/api/management.mjs';
const req=(route,body)=>new Request('https://example.test/api/v1/admin/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const admin={id:'admin-demo',role:'admin'};
function mock(){const batches=[];return {batches,prepare:sql=>({bind:(...args)=>({sql,args})}),batch:async statements=>{batches.push(statements);return statements.map(()=>({success:true}))}}}
test('curso nasce em rascunho com auditoria',async()=>{const db=mock();const r=await manage(req('courses',{title:'Curso teste'}),db,admin);assert.equal(r.status,201);assert.equal((await r.json()).status,'draft');assert.equal(db.batches[0].length,3);assert.match(db.batches[0][2].sql,/audit_events/)});
test('aluno normalizado e auditado',async()=>{const db=mock();const r=await manage(req('students',{email:'TEST@example.invalid',role:'admin'}),db,admin);assert.equal(r.status,201);assert.equal((await r.json()).role,'student');assert.equal(db.batches[0][0].args[1],'test@example.invalid')});
test('aluno não cadastra cursos',async()=>{const db=mock();assert.equal((await manage(req('courses',{title:'Teste'}),db,{role:'student'})).status,403);assert.equal(db.batches.length,0)});
test('email inválido não grava',async()=>{const db=mock();assert.equal((await manage(req('students',{email:'invalid'}),db,admin)).status,400);assert.equal(db.batches.length,0)});
