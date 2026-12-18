import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../apps/public/_worker.js',import.meta.url),'utf8');
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const origin='https://qa.example.invalid';
for(const header of [undefined,'https://external.example.invalid'])test('POST bloqueia origem '+(header||'ausente'),async()=>{
 const req=new Request(origin+'/api/v1/account/login',{method:'POST',headers:header?{Origin:header}:{}});
 const res=await worker.fetch(req,{NEXO_API:{fetch(){throw Error('Não deve encaminhar')}}});
 assert.equal(res.status,403);
});
test('POST com origem válida encaminha ao backend',async()=>{
 const req=new Request(origin+'/api/v1/account/login',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({email:'a@b.c'})});
 const res=await worker.fetch(req,{NEXO_API:{async fetch(r){assert.equal(r,req);return new Response(null,{status:204})}}});
 assert.equal(res.status,204);
});
for(const method of ['DELETE','PUT','PATCH'])test(method+' é bloqueado em qualquer rota (inclusive a antiga de convites)',async()=>{
 for(const path of ['/api/v1/admin/courses','/api/v1/admin/invites'])
  assert.equal((await worker.fetch(new Request(origin+path,{method,headers:{Origin:origin}}),{NEXO_API:{fetch(){throw Error('Não deve encaminhar')}}})).status,405);
});

// Endereços (prioridade 04): site e Área do Aluno no mesmo endereço; Administração em admin.<domínio> na produção;
// homologação com todas as áreas juntas. O build de produção troca ENV e DOMAIN no mesmo arquivo.
const production=await import('data:text/javascript;base64,'+Buffer.from(source.replace("const ENV='homologacao';","const ENV='producao';")).toString('base64')).then(m=>m.default);
const site='https://nexocursos.net.br',admin='https://admin.nexocursos.net.br',hml='https://homologacao.nexo-cursos-hml.pages.dev';
const page={ASSETS:{async fetch(r){return new Response('página '+new URL(r.url).pathname)}},NEXO_API:{async fetch(r){return new Response('api '+new URL(r.url).pathname,{status:200})}}};
const via=w=>async(address,init)=>{const r=await w.fetch(new Request(address,init),page);return [301,302].includes(r.status)?r.status+' '+r.headers.get('Location'):r.status+' '+await r.text();};
const go=via(worker),prod=via(production);
test('Links antigos da Área do Aluno levam a /aluno no mesmo endereço, com a consulta preservada',async()=>{
 for(const base of [hml,site])for(const w of [go,prod]){
  assert.equal(await w(base+'/student'),'301 /aluno');
  assert.equal(await w(base+'/student.html'),'301 /aluno');
  assert.equal(await w(base+'/student/'),'301 /aluno');
  assert.equal(await w(base+'/student?qa=1'),'301 /aluno?qa=1');
 }
 // Nomes parecidos não são redirecionados.
 assert.equal(await go(hml+'/studentes'),'200 página /studentes');
});
test('Homologação: todas as áreas no mesmo endereço, sem redirecionar',async()=>{
 for(const path of ['/','/aluno','/gestao','/entrar','/cadastro','/cursos','/checkout?itens=excel-basico','/entrar?next=%2Fgestao'])
  assert.equal(await go(hml+path),'200 página '+new URL(hml+path).pathname);
 assert.equal(await go(hml+'/api/v1/admin/overview'),'200 api /api/v1/admin/overview');
});
test('Produção: site e Área do Aluno no domínio; a compra e os cursos usam a mesma sessão',async()=>{
 for(const path of ['/','/cursos','/cursos/excel-basico','/carrinho','/checkout?itens=excel-basico','/aluno','/entrar?next=%2Fcheckout%3Fitens%3Dexcel-basico','/entrar?next=%2Faluno%23cursos','/cadastro?next=%2Fcarrinho','/certificado'])
  assert.equal(await prod(site+path),'200 página '+new URL(site+path).pathname);
 assert.equal(await prod(site+'/api/v1/catalog'),'200 api /api/v1/catalog');
 assert.equal((await production.fetch(new Request(site+'/api/v1/account/login',{method:'POST',headers:{Origin:site}}),page)).status,200);
 assert.equal((await production.fetch(new Request(site+'/api/v1/account/login',{method:'POST',headers:{Origin:admin}}),page)).status,403);
});
test('Produção: Administração só no endereço próprio, com entrada própria',async()=>{
 assert.equal(await prod(site+'/gestao'),'302 '+admin+'/gestao');
 assert.equal(await prod(site+'/gestao.html'),'302 '+admin+'/gestao.html');
 assert.equal(await prod(site+'/gestao#vendas'),'302 '+admin+'/gestao');
 assert.equal(await prod(site+'/entrar?next=%2Fgestao%23vendas'),'302 '+admin+'/entrar?next=%2Fgestao%23vendas');
 assert.equal(await prod(admin+'/'),'302 /gestao');
 for(const path of ['/gestao','/entrar?next=%2Fgestao','/recuperar-senha','/redefinir-senha'])assert.equal(await prod(admin+path),'200 página '+new URL(admin+path).pathname);
 // Páginas do site abertas no endereço da Administração voltam ao domínio.
 assert.equal(await prod(admin+'/cursos?x=1'),'302 '+site+'/cursos?x=1');
 assert.equal(await prod(admin+'/aluno'),'302 '+site+'/aluno');
 // A API da equipe não responde no domínio do site.
 assert.equal(await prod(site+'/api/v1/admin/overview'),'404 {"error":"Recurso não encontrado"}');
 assert.equal(await prod(admin+'/api/v1/admin/overview'),'200 api /api/v1/admin/overview');
 // www leva ao domínio principal.
 assert.equal(await prod('https://www.nexocursos.net.br/cursos?x=1'),'301 '+site+'/cursos?x=1');
});
// No Pages, o _worker.js só recebe os caminhos listados em _routes.json; os demais são servidos direto como arquivo.
const routes=JSON.parse(readFileSync(new URL('../apps/public/_routes.json',import.meta.url),'utf8'));
const pattern=rule=>new RegExp('^'+rule.split('*').map(part=>part.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*')+'$');
const reaches=path=>routes.include.some(r=>pattern(r).test(path))&&!routes.exclude.some(r=>pattern(r).test(path));
test('O roteamento do Pages entrega ao _worker.js os caminhos que mudam de endereço',async()=>{
 assert.equal(routes.version,1);
 assert.ok(routes.include.length+routes.exclude.length<=100,'limite de regras do Pages');
 for(const path of ['/student','/student.html','/student/','/gestao','/gestao.html','/entrar','/','/aluno','/api/v1/health'])assert.ok(reaches(path),path);
 // Arquivos estáticos e páginas de venda não passam pelo _worker.js.
 for(const path of ['/nexo.css','/student.js','/assets/images/hero-1920.webp','/cursos','/cursos/excel-basico','/checkout'])assert.ok(!reaches(path),path);
});
