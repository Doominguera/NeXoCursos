export default {async fetch(request,env){
 const url=new URL(request.url);
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(!url.pathname.startsWith('/api/v1/'))return new Response('Not found',{status:404});
 if(!['GET','POST'].includes(request.method)&&!(request.method==='DELETE'&&url.pathname==='/api/v1/admin/invites'))return new Response('Method not allowed',{status:405});
 const callback=url.pathname==='/api/v1/pix/webhook/pix';
 if(callback && (request.method!=='POST'||['Origin','Cookie','Authorization'].some(h=>request.headers.has(h))))return new Response('Forbidden',{status:403});
 // O callback é autenticado no Worker pela identidade mTLS do provedor.
 if(!callback&&request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403});
 if(!env.NEXO_API)return Response.json({error:'Backend indisponível'},{status:503,headers:{'Cache-Control':'no-store'}});
 return env.NEXO_API.fetch(request);
}};
