import test from 'node:test';
import assert from 'node:assert/strict';
import {login,logout,hash} from '../services/api/auth.mjs';
const code='a'.repeat(64);
const request=(c)=>new Request('https://example.invalid/api/v1/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:c})});
test('convite inválido não consulta banco',async()=>assert.equal((await login(request('bad'),{})).status,401));
test('convite descartável emite cookie seguro apenas uma vez',async()=>{let used=false;const db={prepare:sql=>({bind:(...args)=>({sql,args})}),batch:async statements=>{assert.equal(statements[0].args[1],await hash(code));const changes=used?0:1;used=true;return [{meta:{changes}},{meta:{changes}}]}};const r=await login(request(code),db);assert.equal(r.status,200);assert.match(r.headers.get('set-cookie'),/^__Host-nexo=[a-f0-9]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=900$/);assert.equal((await login(request(code),db)).status,401)});
test('logout revoga hash e remove cookie',async()=>{const db={prepare:sql=>({bind:token=>({run:async()=>{assert.match(sql,/revoked_at/);assert.equal(token,await hash(code))}})})};const r=await logout(db,code);assert.match(r.headers.get('set-cookie'),/Max-Age=0/)});
