import test from 'node:test';
import assert from 'node:assert/strict';
import {qaCheckout} from '../services/finance/qa-checkout.mjs';
const env={NEXO_ENV:'homologacao',PIX_QA_ENABLED:'true',PIX_QA_KEY:'00000000-0000-4000-8000-000000000000',PIX_QA_REFERENCE:'fixture'};
const req=new Request('https://qa.example.invalid/api/v1/qa/checkout');
const student={role:'student'};
test('checkout desativado fora de homologação',async()=>{for(const e of [{...env,NEXO_ENV:'production'},{...env,PIX_QA_ENABLED:'false'},{}])assert.equal((await qaCheckout(req,e,student)).status,404)});
test('checkout não divulga chave integral nem referência',async()=>{const r=await qaCheckout(req,env,student);assert.equal(r.status,200);const body=await r.text();assert.ok(!body.includes(env.PIX_QA_KEY));assert.ok(!body.includes('fixture'));assert.equal(JSON.parse(body).amountCents,1990)});
test('checkout bloqueia escrita e perfis não alunos',async()=>{assert.equal((await qaCheckout(req,env,{role:'admin'})).status,403);assert.equal((await qaCheckout(new Request(req.url,{method:'POST'}),env,student)).status,405)});
