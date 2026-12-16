import test from 'node:test';
import assert from 'node:assert/strict';
import {financeFilter} from '../services/finance/filters.mjs';
import {manage} from '../services/api/management.mjs';
const base='https://qa.example.invalid/api/v1/admin/finance';
for(const [name,q,expected] of [
 ['sem filtros','',{where:'',values:[]}],
 ['pendente','?status=pending',{where:' WHERE status=?',values:['pending']}],
 ['confirmado','?status=confirmed',{where:' WHERE status=?',values:['confirmed']}],
 ['cancelado','?status=cancelled',{where:' WHERE status=?',values:['cancelled']}],
 ['provedor','?provider=qa',{where:' WHERE provider=?',values:['qa']}],
 ['combinados','?provider=qa&status=confirmed',{where:' WHERE status=? AND provider=?',values:['confirmed','qa']}]
])test('filtro '+name,()=>assert.deepEqual(financeFilter(base+q),expected));
for(const [name,q] of [['status inválido','?status=other'],['duplicado','?status=pending&status=confirmed'],['provedor inválido','?provider=%27']])test('rejeita '+name,()=>assert.throws(()=>financeFilter(base+q)));
test('API aplica mesmos parâmetros ao CSV e resumo',async()=>{
 const totals={orders:1,received_cents:1990,refunded_cents:0,net_cents:1990};
 for(const suffix of ['', '.csv']){
 const db={prepare(q){assert.match(q,/WHERE status=\? AND provider=\?/);return {bind(...v){assert.deepEqual(v,['confirmed','qa']);return {first:async()=>totals}}}}};
 const r=await manage(new Request(base+suffix+'?status=confirmed&provider=qa'),db,{role:'admin'});assert.equal(r.status,200);
 }
});
