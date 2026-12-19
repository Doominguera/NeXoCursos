import {financeFilter} from '../finance/filters.mjs';
import {summaryCsv} from '../finance/summary-csv.mjs';
export async function manage(req,db,user){
 const path=new URL(req.url).pathname;
 if(path==='/api/v1/enrollments'||path==='/api/v1/admin/enrollments'){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 const admin=path.startsWith('/api/v1/admin/');
 if(user?.role!==(admin?'admin':'student'))return reply({error:'Acesso negado'},403);
 if(req.method!=='GET')return reply({error:'Método não permitido'},405);
 const base="SELECT e.id,e.user_id,e.version_id,c.title,v.version FROM enrollments e JOIN course_versions v ON v.id=e.version_id JOIN courses c ON c.id=v.course_id";
 // Aluno: dados reais do cartão do curso (capa do catálogo, carga cumprida no ciclo atual e certificado válido), sem estimativas.
 const mine="SELECT e.id,e.user_id,e.version_id,c.title,v.version,"+
  "(SELECT k.slug FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE w.course_id=v.course_id LIMIT 1) AS slug,"+
  "(SELECT k.cover FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE w.course_id=v.course_id LIMIT 1) AS cover,"+
  "(SELECT k.title FROM catalog_courses k JOIN course_versions w ON w.id=k.version_id WHERE w.course_id=v.course_id LIMIT 1) AS catalogTitle,"+
  "p.total_minutes AS totalMinutes,y.number AS cycle,y.status AS cycleStatus,"+
  "COALESCE((SELECT SUM(r.minutes) FROM academic_credits r WHERE r.cycle_id=y.id),0) AS minutes,"+
  "EXISTS(SELECT 1 FROM certificates t JOIN academic_cycles z ON z.id=t.cycle_id WHERE z.enrollment_id=e.id AND NOT EXISTS(SELECT 1 FROM certificate_revocations x WHERE x.certificate_id=t.id)) AS certified,"+
  "EXISTS(SELECT 1 FROM enrollment_holds h WHERE h.enrollment_id=e.id) AS suspended "+
  "FROM enrollments e JOIN course_versions v ON v.id=e.version_id JOIN courses c ON c.id=v.course_id "+
  "LEFT JOIN academic_plans p ON p.version_id=e.version_id "+
  "LEFT JOIN academic_cycles y ON y.enrollment_id=e.id AND y.number=(SELECT MAX(number) FROM academic_cycles WHERE enrollment_id=e.id) "+
  "WHERE e.user_id=? ORDER BY e.id LIMIT 100";
 const result=admin?await db.prepare(base+" ORDER BY e.id LIMIT 100").all():await db.prepare(mine).bind(user.id).all();
 if(!admin)return reply({items:result.results.map(r=>({...r,certified:!!r.certified,suspended:!!r.suspended}))});
 return reply({items:result.results});
 }
 if(path==='/api/v1/admin/finance'||path==='/api/v1/admin/finance.csv'){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(user?.role!=='admin')return reply({error:'Acesso negado'},403);
 if(req.method!=='GET')return reply({error:'Método não permitido'},405);
 let filter;try{filter=financeFilter(req.url)}catch{return reply({error:"Filtro inválido"},400)}
 const query=db.prepare("SELECT COUNT(*) AS orders,COALESCE(SUM(received_cents),0) AS received_cents,COALESCE(SUM(refunded_cents),0) AS refunded_cents,COALESCE(SUM(net_cents),0) AS net_cents FROM financial_reconciliation"+filter.where);
 const totals=await (filter.values.length?query.bind(...filter.values):query).first();
 if(path.endsWith('.csv'))return new Response(summaryCsv(totals),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="nexo-financeiro.csv"','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 return reply({totals});
 }
 const routes=['/api/v1/admin/courses','/api/v1/admin/students','/api/v1/admin/students/sessions'];
 if(!routes.includes(path))return null;
 const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 // A permissão é conferida no servidor em cada operação administrativa.
 if(user?.role!=='admin')return respond({error:'Acesso negado'},403);
 // Revogação: encerra todas as sessões de um aluno (ele precisará entrar de novo com senha e código).
 if(path.endsWith('/sessions')){
 if(req.method!=='POST')return respond({error:'Método não permitido'},405);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return respond({error:'Formato inválido'},415);
 const raw=await req.text();if(raw.length>1024)return respond({error:'Dados inválidos'},400);
 let id;try{id=JSON.parse(raw)?.userId}catch{return respond({error:'Dados inválidos'},400)}
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return respond({error:'Dados inválidos'},400);
 const target=await db.prepare("SELECT id FROM users WHERE id=? AND role='student'").bind(id).first();
 if(!target)return respond({error:'Aluno não encontrado'},404);
 const results=await db.batch([
 db.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL').bind(id),
 db.prepare('UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL').bind(id),
 db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'session.admin_revoke',?)").bind(crypto.randomUUID(),user.id,id)]);
 return respond({revoked:results[0].meta.changes});
 }
 const course=path.endsWith('/courses');
 if(req.method==='GET'){
 const result=await db.prepare(course?"SELECT c.id,c.title,v.id AS version_id,v.version,v.status FROM courses c JOIN course_versions v ON v.course_id=c.id ORDER BY c.title LIMIT 100":"SELECT u.id,u.email,c.display_name AS name,c.email_verified_at IS NOT NULL AS verified,(SELECT count(*) FROM sessions s WHERE s.user_id=u.id AND s.revoked_at IS NULL AND s.expires_at>unixepoch() AND (s.absolute_at IS NULL OR s.absolute_at>unixepoch())) AS sessions FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.role='student' ORDER BY u.email LIMIT 100").all();
 return respond({items:result.results});
 }
 if(req.method!=='POST')return respond({error:'Método não permitido'},405);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return respond({error:'Formato inválido'},415);
 const raw=await req.text();if(raw.length>4096)return respond({error:'Corpo excessivo'},413);
 let body;try{body=JSON.parse(raw)}catch{return respond({error:'JSON inválido'},400)}
 if(!body||typeof body!=='object'||Array.isArray(body))return respond({error:'Dados inválidos'},400);
 const value=course?body.title:body.email;
 if(typeof value!=='string'||!value.trim()||value.length>254)return respond({error:'Dados inválidos'},400);
 const normalized=course?value.trim():value.trim().toLowerCase();
 if(!course&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))return respond({error:'Email inválido'},400);
 const id=crypto.randomUUID(), statements=[];
 if(course){statements.push(db.prepare('INSERT INTO courses(id,title) VALUES (?,?)').bind(id,normalized),db.prepare("INSERT INTO course_versions(id,course_id,version,status) VALUES (?,?,1,'draft')").bind(crypto.randomUUID(),id));}
 else{statements.push(db.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").bind(id,normalized));}
 statements.push(db.prepare('INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,?,?)').bind(crypto.randomUUID(),user.id,course?'course.create':'student.create',id));
 try { await db.batch(statements); }
 catch (error) {
   if (!course && /UNIQUE constraint failed: users\.email/i.test(error.message))
     return respond({error:'Este e-mail já está cadastrado.'},409);
   throw error;
 }
 return respond({id,...(course?{title:normalized,status:'draft'}:{email:normalized,role:'student'})},201);
}
