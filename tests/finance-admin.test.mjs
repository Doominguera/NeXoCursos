import test from 'node:test';
import assert from 'node:assert/strict';
import {manage} from '../services/api/management.mjs';
const url='https://qa.example.invalid/api/v1/admin/finance';
test('aluno não consulta indicadores financeiros',async()=>{
 const r=await manage(new Request(url),{prepare(){throw Error('unexpected database access')}},{role:'student'});
 assert.equal(r.status,403);
});
test('indicadores financeiros não permitem escrita',async()=>{
 const r=await manage(new Request(url,{method:'POST'}),{prepare(){throw Error('unexpected database access')}},{role:'admin'});
 assert.equal(r.status,405);
});
test('administrador recebe totais sem cache',async()=>{
 const totals={orders:1,received_cents:1990,refunded_cents:1000,net_cents:990};
 const r=await manage(new Request(url),{prepare(q){assert.match(q,/financial_reconciliation/);return {first:async()=>totals}}},{role:'admin'});
 assert.equal(r.status,200);
 assert.equal(r.headers.get('cache-control'),'no-store');
 assert.deepEqual(await r.json(),{totals});
});
