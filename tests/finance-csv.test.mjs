import test from 'node:test';
import assert from 'node:assert/strict';
import {summaryCsv} from '../services/finance/summary-csv.mjs';
import {manage} from '../services/api/management.mjs';
const totals={orders:1,received_cents:1990,refunded_cents:1000,net_cents:990};
const url='https://qa.example.invalid/api/v1/admin/finance.csv';
test('CSV financeiro usa BOM, separador brasileiro e centavos exatos',()=>{
 const csv=summaryCsv(totals);
 assert.equal(csv.charCodeAt(0),0xfeff);
 assert.match(csv,/Recebimentos \(BRL\);19,90\r\n/);
 assert.match(csv,/Saldo líquido \(BRL\);9,90\r\n/);
 assert.throws(()=>summaryCsv({...totals,net_cents:NaN}));
});
test('aluno não exporta CSV financeiro',async()=>{
 const r=await manage(new Request(url),{prepare(){throw Error('unexpected database access')}},{role:'student'});
 assert.equal(r.status,403);
});
test('CSV administrativo é anexo sem cache',async()=>{
 const r=await manage(new Request(url),{prepare(){return {first:async()=>totals}}},{role:'admin'});
 assert.equal(r.status,200);
 assert.match(r.headers.get('content-type'),/^text\/csv/);
 assert.match(r.headers.get('content-disposition'),/^attachment/);
 assert.equal(r.headers.get('cache-control'),'no-store');
 assert.match(await r.text(),/Saldo líquido \(BRL\);9,90/);
});
