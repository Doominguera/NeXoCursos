export async function hash(value){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('')}
const reply=(body,status=200,headers={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store',...headers}});
const CLEAR='__Host-nexo=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
// "Sair" encerra a sessão no servidor (não só no navegador). Com {"todas":true}, encerra as sessões da conta em todos os dispositivos.
export async function logout(db,token,user,all=false){
 const action=all?'session.revoke_all':'session.logout';
 await db.batch([
 all?db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL').bind(user.id)
 :db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=? AND revoked_at IS NULL').bind(await hash(token)),
 db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(),user.id,action,user.id)]);
 return reply({status:'ok'},200,{'Set-Cookie':CLEAR});
}
