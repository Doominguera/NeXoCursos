import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {randomBytes,randomUUID} from 'node:crypto';
import worker from '../services/api/worker.mjs';
import {hash} from '../services/api/auth.mjs';
test('QA local: administrador efêmero, convites, sessões e RBAC',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
 for(const file of readdirSync('database/migrations').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('database/migrations/'+file,'utf8'));
 const db={prepare(query){return {bind(...args){const stmt=sql.prepare(query);return {first:async()=>stmt.get(...args),all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})}}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 const admin=randomUUID(),code=randomBytes(32).toString('hex');
 sql.prepare("INSERT INTO users VALUES (?,?,'admin')").run(admin,'qa@example.invalid');
 sql.prepare("INSERT INTO login_invites VALUES (?,?,unixepoch()+600,NULL)").run(await hash(code),admin);
 const call=(path,method='GET',body,cookie)=>worker.fetch(new Request('https://qa.example.invalid/api/v1/'+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{})},...(body?{body:JSON.stringify(body)}:{})}),{DB:db});
 const login=await call('login','POST',{code});assert.equal(login.status,200);
 const cookie=login.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await call('login','POST',{code})).status,401);
 assert.equal((await call('admin/courses','POST',{title:'Curso QA'},cookie)).status,201);
 const student=await (await call('admin/students','POST',{email:'student@example.invalid'},cookie)).json();
 assert.ok(student.id);
 const invite=async()=>{const r=await call('admin/invites','POST',{userId:student.id},cookie);assert.equal(r.status,201);return (await r.json()).code};
 const first=await invite();const revoke=await call('admin/invites','DELETE',{userId:student.id},cookie);assert.equal(revoke.status,200);assert.equal((await revoke.json()).revoked,1);
 assert.equal((await call('login','POST',{code:first})).status,401);
 const second=await invite();const studentLogin=await call('login','POST',{code:second});assert.equal(studentLogin.status,200);
 const sc=studentLogin.headers.get('Set-Cookie').split(';')[0];
 assert.equal((await call('admin/courses','GET',undefined,sc)).status,403);
 assert.equal((await call('admin/invites','DELETE',{userId:student.id},sc)).status,403);
 assert.equal((await call('logout','POST',{},cookie)).status,200);
 assert.equal((await call('me','GET',undefined,cookie)).status,401);
 assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
 }finally{sql.close()}
});
