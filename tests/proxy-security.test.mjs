import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../apps/public/_worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const origin='https://qa.example.invalid';
for(const method of ['POST','DELETE'])for(const header of [undefined,'https://external.example.invalid'])test(method+' bloqueia origem '+(header||'ausente'),async()=>{
 const req=new Request(origin+'/api/v1/admin/invites',{method,headers:header?{Origin:header}:{}});
 const res=await worker.fetch(req,{NEXO_API:{fetch(){throw Error('Não deve encaminhar')}}});
 assert.equal(res.status,403);
});
test('DELETE de convite com origem válida encaminha ao backend',async()=>{
 const req=new Request(origin+'/api/v1/admin/invites',{method:'DELETE',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({userId:'test'})});
 const res=await worker.fetch(req,{NEXO_API:{async fetch(r){assert.equal(r,req);assert.deepEqual(await r.json(),{userId:'test'});return new Response(null,{status:204})}}});
 assert.equal(res.status,204);
});
test('DELETE em rota diferente é bloqueado',async()=>{
 const res=await worker.fetch(new Request(origin+'/api/v1/admin/courses',{method:'DELETE',headers:{Origin:origin}}),{});
 assert.equal(res.status,405);
});
