import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
const request=(path,token)=>new Request('https://example.test'+path,{headers:token?{Authorization:'Bearer '+token}:{}});
test('admin exige autenticação',async()=>assert.equal((await worker.fetch(request('/api/v1/admin/students'),{})).status,401));
test('aluno não pode listar alunos',async()=>{const DB={prepare:()=>({bind:()=>({first:async()=>({id:'demo',role:'student'})})})};assert.equal((await worker.fetch(request('/api/v1/admin/students','a'.repeat(43)),{DB})).status,403)});
test('sessão inexistente rejeitada',async()=>{const DB={prepare:()=>({bind:()=>({first:async()=>null})})};assert.equal((await worker.fetch(request('/api/v1/me','a'.repeat(43)),{DB})).status,401)});
test('falha D1 não expõe detalhes',async()=>{const r=await worker.fetch(request('/api/v1/health'),{});assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'Serviço indisponível'})});
