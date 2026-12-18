// Site principal (venda de cursos e criação da matrícula) no domínio próprio; Área do Aluno e Administração no
// endereço da Cloudflare (.pages.dev). A mesma publicação atende os dois endereços: toda atualização vale para ambos.
const SITES={'nexocursos.net.br':'homologacao.nexo-cursos-homologacao.pages.dev'};
const APP=/^\/(?:student|gestao)(?:\.html)?(?:\/|$)/;
const ENTRY=/^\/(?:entrar|cadastro)(?:\.html)?$/;
function elsewhere(url){
 const bare=url.hostname.replace(/^www\./,''),app=SITES[bare];
 if(!app)return null;
 const next=url.searchParams.get('next')||'';
 // Entrada sem destino de compra leva à Área do Aluno ou à Administração: o acesso é feito direto no endereço delas.
 if(APP.test(url.pathname)||(ENTRY.test(url.pathname)&&(!next||APP.test(next.split(/[?#]/)[0]))))return 'https://'+app+url.pathname+url.search;
 return bare===url.hostname?null:'https://'+bare+url.pathname+url.search;
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method==='GET'||request.method==='HEAD'){
  const to=url.pathname.startsWith('/api/')?null:elsewhere(url);
  if(to)return new Response(null,{status:302,headers:{Location:to,'Cache-Control':'no-store'}});
 }
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(!url.pathname.startsWith('/api/v1/'))return new Response('Not found',{status:404});
 if(!['GET','POST'].includes(request.method))return new Response('Method not allowed',{status:405});
 const callback=url.pathname==='/api/v1/pix/webhook/pix';
 if(callback && (request.method!=='POST'||['Origin','Cookie','Authorization'].some(h=>request.headers.has(h))))return new Response('Forbidden',{status:403});
 // O callback é autenticado no Worker pela identidade mTLS do provedor.
 if(!callback&&request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403});
 if(!env.NEXO_API)return Response.json({error:'Backend indisponível'},{status:503,headers:{'Cache-Control':'no-store'}});
 return env.NEXO_API.fetch(request);
}};
