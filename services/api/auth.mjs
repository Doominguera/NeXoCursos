export async function hash(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')}
const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});
export async function login(req,db){
 if(req.method!=='POST')return reply({error:'Método inválido'},405);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Formato inválido'},415);
 const raw=await req.text();if(raw.length>1024)return reply({error:'Dados inválidos'},400);
 let code;try{code=JSON.parse(raw)?.code}catch{return reply({error:'Dados inválidos'},400)}
 if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code))return reply({error:'Credencial inválida'},401);
 const digest=await hash(code), token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
 const sessionHash=await hash(token);
 const results=await db.batch([
 db.prepare("INSERT INTO sessions(token_hash,user_id,expires_at) SELECT ?,user_id,unixepoch()+900 FROM login_invites WHERE code_hash=? AND used_at IS NULL AND expires_at>unixepoch()").bind(sessionHash,digest),
 db.prepare("UPDATE login_invites SET used_at=unixepoch() WHERE code_hash=? AND used_at IS NULL AND expires_at>unixepoch()").bind(digest)]);
 if(results[0].meta.changes!==1)return reply({error:'Credencial inválida'},401);
 return reply({status:'ok'},200,{'Set-Cookie':'__Host-nexo='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=900'});
}
export async function logout(db,token){await db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=? AND revoked_at IS NULL').bind(await hash(token)).run();return reply({status:'ok'},200,{'Set-Cookie':'__Host-nexo=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0'})}
