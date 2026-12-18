import test from 'node:test';
import assert from 'node:assert/strict';
import {manage} from '../services/api/management.mjs';
const req=(admin=false,method='GET')=>new Request('https://qa.example.invalid/api/v1/'+(admin?'admin/':'')+'enrollments',{method});
test('aluno não lista matrículas administrativas',async()=>assert.equal((await manage(req(true),{}, {role:'student'})).status,403));
test('consulta do aluno usa exclusivamente identidade autenticada',async()=>{
 const db={prepare:sql=>{assert.match(sql,/WHERE e.user_id=\?/);return {bind:id=>{assert.equal(id,'student-a');return {all:async()=>({results:[{id:'own'}]})}}}}};
 const r=await manage(req(),db,{role:'student',id:'student-a'});assert.equal(r.status,200);assert.deepEqual(await r.json(),{items:[{id:'own',certified:false,suspended:false}]});
});
test('admin consulta matrículas sem alterar dados',async()=>{
 const db={prepare:sql=>{assert.match(sql,/^SELECT/);return {all:async()=>({results:[]})}}};
 assert.equal((await manage(req(true),db,{role:'admin'})).status,200);
});
test('criação de matrícula permanece bloqueada antes da integração financeira',async()=>{
 for(const admin of [true,false])assert.equal((await manage(req(admin,'POST'),{}, {role:admin?'admin':'student'})).status,405);
});
