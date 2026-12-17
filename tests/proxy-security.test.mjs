import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../apps/public/_worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const origin='https://qa.example.invalid';
for(const header of [undefined,'https://external.example.invalid'])test('POST bloqueia origem '+(header||'ausente'),async()=>{
 const req=new Request(origin+'/api/v1/account/login',{method:'POST',headers:header?{Origin:header}:{}});
 const res=await worker.fetch(req,{NEXO_API:{fetch(){throw Error('Não deve encaminhar')}}});
 assert.equal(res.status,403);
});
test('POST com origem válida encaminha ao backend',async()=>{
 const req=new Request(origin+'/api/v1/account/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:'a@b.c'})});
 const res=await worker.fetch(req,{NEXO_API:{async fetch(r){assert.equal(r,req);return new Response(null,{status:204})}}});
 assert.equal(res.status,204);
});
for(const method of ['DELETE','PUT','PATCH'])test(method+' é bloqueado em qualquer rota (inclusive a antiga de convites)',async()=>{
 for(const path of ['/api/v1/admin/courses','/api/v1/admin/invites'])
  assert.equal((await worker.fetch(new Request(origin+path,{method,headers:{Origin:origin}}),{NEXO_API:{fetch(){throw Error('Não deve encaminhar')}}})).status,405);
});
