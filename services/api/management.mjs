export async function manage(req,db,user){
 const path=new URL(req.url).pathname;
 const routes=['/api/v1/admin/courses','/api/v1/admin/students'];
 if(!routes.includes(path))return null;
 const respond=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
 if(user?.role!=='admin')return respond({error:'Acesso negado'},403);
 const course=path.endsWith('/courses');
 if(req.method==='GET'){
 const result=await db.prepare(course?"SELECT c.id,c.title,v.version,v.status FROM courses c JOIN course_versions v ON v.course_id=c.id ORDER BY c.title LIMIT 100":"SELECT id,email FROM users WHERE role='student' ORDER BY id LIMIT 100").all();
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
 await db.batch(statements);
 return respond({id,...(course?{title:normalized,status:'draft'}:{email:normalized,role:'student'})},201);
}
