// Endereços da NeXo Cursos (prioridade 04). Site comercial e Área do Aluno (/aluno) no mesmo endereço: o login feito
// na compra vale para os cursos, sem digitar senha ou código de novo. Administração em endereço próprio (admin.), com
// sessão separada. Homologação em endereço à parte, fora da busca, com todas as áreas juntas. O build de produção troca
// ENV para 'producao' e DOMAIN para o domínio publicado; a homologação não separa os endereços.
const ENV='homologacao';
const DOMAIN='nexocursos.net.br',ADMIN='admin.'+DOMAIN;
// Links antigos da Área do Aluno: o caminho muda e o restante segue igual. O trecho depois do # (curso, aula, posição
// do vídeo, certificados) não chega ao servidor e o navegador o mantém no redirecionamento.
const OLD_STUDENT=/^\/student(?:\.html)?\/?$/;
const GESTAO=/^\/gestao(?:\.html)?(?:\/|$)/;
const ADMIN_PAGES=/^\/(?:entrar|recuperar-senha|redefinir-senha)(?:\.html)?$/;
function destination(url){
 if(OLD_STUDENT.test(url.pathname))return [301,'/aluno'+url.search];
 if(ENV!=='producao')return null;
 const host=url.hostname,next=(url.searchParams.get('next')||'').split(/[?#]/)[0];
 if(host==='www.'+DOMAIN)return [301,'https://'+DOMAIN+url.pathname+url.search];
 if(host===ADMIN){
  if(url.pathname==='/')return [302,'/gestao'];
  if(GESTAO.test(url.pathname)||ADMIN_PAGES.test(url.pathname))return null;
  return [302,'https://'+DOMAIN+url.pathname+url.search];
 }
 if(host===DOMAIN&&(GESTAO.test(url.pathname)||(/^\/entrar(?:\.html)?$/.test(url.pathname)&&GESTAO.test(next))))
  return [302,'https://'+ADMIN+url.pathname+url.search];
 return null;
}
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(request.method==='GET'||request.method==='HEAD'){
  const to=url.pathname.startsWith('/api/')?null:destination(url);
  if(to)return new Response(null,{status:to[0],headers:{Location:to[1],'Cache-Control':'no-store'}});
 }
 // Produção: as rotas da equipe só respondem no endereço da Administração.
 if(ENV==='producao'&&url.hostname!==ADMIN&&url.pathname.startsWith('/api/v1/admin/'))return Response.json({error:'Recurso não encontrado'},{status:404,headers:{'Cache-Control':'no-store'}});
 if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(!url.pathname.startsWith('/api/v1/'))return new Response('Not found',{status:404});
 if(!['GET','POST'].includes(request.method))return new Response('Method not allowed',{status:405});
 // Chamadas de provedores (servidor a servidor, sem Origin): o retorno do Pix e o retorno do provedor de e-mail.
 const callback=url.pathname==='/api/v1/pix/webhook/pix'||url.pathname==='/api/v1/mail/eventos';
 if(callback && (request.method!=='POST'||['Origin','Cookie','Authorization'].some(h=>request.headers.has(h))))return new Response('Forbidden',{status:403});
 // O retorno do Pix é autenticado no Worker pela identidade mTLS do provedor; o do e-mail, pela assinatura do webhook.
 if(!callback&&request.method!=='GET'&&request.headers.get('Origin')!==url.origin)return new Response('Forbidden',{status:403});
 if(!env.NEXO_API)return Response.json({error:'Backend indisponível'},{status:503,headers:{'Cache-Control':'no-store'}});
 return env.NEXO_API.fetch(request);
}};
