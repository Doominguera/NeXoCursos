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

// Domínio próprio para o site (venda e matrícula); Área do Aluno e Administração no endereço .pages.dev.
const site='https://nexocursos.net.br',app='https://homologacao.nexo-cursos-homologacao.pages.dev';
const page={ASSETS:{async fetch(r){return new Response('página '+new URL(r.url).pathname)}},NEXO_API:{async fetch(){return new Response(null,{status:204})}}};
const go=async(address,init)=>{const r=await worker.fetch(new Request(address,init),page);return r.status===302?r.headers.get('Location'):r.status+' '+await r.text();};
test('No domínio do site, a Área do Aluno e a Administração abrem no endereço .pages.dev',async()=>{
 assert.equal(await go(site+'/student'),app+'/student');
 assert.equal(await go(site+'/gestao?x=1'),app+'/gestao?x=1');
 assert.equal(await go(site+'/student.html'),app+'/student.html');
 assert.equal(await go(site+'/entrar'),app+'/entrar');
 assert.equal(await go(site+'/entrar?next=%2Fstudent%23cursos'),app+'/entrar?next=%2Fstudent%23cursos');
 assert.equal(await go(site+'/entrar?next=%2Fgestao%23vendas'),app+'/entrar?next=%2Fgestao%23vendas');
 assert.equal(await go(site+'/cadastro'),app+'/cadastro');
});
test('Venda e matrícula continuam no domínio do site, inclusive a entrada para comprar',async()=>{
 for(const path of ['/','/cursos','/cursos/excel-basico','/avaliacoes','/carrinho','/checkout?itens=excel-basico','/entrar?next=%2Fcheckout%3Fitens%3Dexcel-basico','/cadastro?next=%2Fcarrinho','/studentes','/gestao-de-tempo'])
  assert.equal(await go(site+path),'200 página '+new URL(site+path).pathname);
 assert.equal(await go(site+'/api/v1/catalog'),'204 ');
 assert.equal((await worker.fetch(new Request(site+'/api/v1/account/login',{method:'POST',headers:{Origin:site}}),page)).status,204);
 assert.equal((await worker.fetch(new Request(site+'/api/v1/account/login',{method:'POST',headers:{Origin:app}}),page)).status,403);
});
// No Pages, o _worker.js só recebe os caminhos listados em _routes.json; os demais são servidos direto como
// arquivo. Este teste percorre o mesmo roteamento: sem a rota incluída, o redirecionamento não acontece.
const routes=JSON.parse(readFileSync(new URL('../apps/public/_routes.json',import.meta.url),'utf8'));
const pattern=rule=>new RegExp('^'+rule.split('*').map(part=>part.replace(/[.+?^${}()|[\]\\]/g,'\\$&')).join('.*')+'$');
const reaches=path=>routes.include.some(r=>pattern(r).test(path))&&!routes.exclude.some(r=>pattern(r).test(path));
const visit=async address=>{
 const url=new URL(address);
 return reaches(url.pathname)?go(address):'200 página '+url.pathname;
};
test('O roteamento do Pages entrega ao _worker.js as páginas que mudam de endereço no domínio do site',async()=>{
 assert.equal(routes.version,1);
 assert.ok(routes.include.length+routes.exclude.length<=100,'limite de regras do Pages');
 assert.equal(await visit(site+'/student'),app+'/student');
 assert.equal(await visit(site+'/gestao'),app+'/gestao');
 assert.equal(await visit(site+'/entrar'),app+'/entrar');
 assert.equal(await visit(site+'/cadastro'),app+'/cadastro');
 assert.equal(await visit(site+'/entrar?next=%2Fstudent%23cursos'),app+'/entrar?next=%2Fstudent%23cursos');
 // A entrada para comprar e as páginas de venda continuam no domínio do site.
 for(const path of ['/entrar?next=%2Fcheckout%3Fitens%3Dexcel-basico','/cadastro?next=%2Fcarrinho','/','/cursos','/cursos/excel-basico','/checkout','/carrinho','/avaliacoes'])
  assert.equal(await visit(site+path),'200 página '+new URL(site+path).pathname);
 // No endereço .pages.dev as mesmas páginas são servidas, sem redirecionar.
 for(const path of ['/student','/gestao','/entrar','/cadastro'])assert.equal(await visit(app+path),'200 página '+path);
 // A API continua passando pelo _worker.js; arquivos estáticos não passam por ele.
 assert.ok(reaches('/api/v1/health'));
 for(const path of ['/nexo.css','/student.js','/assets/images/hero-1920.webp','/exemplos/avaliacoes.json','/cursos','/'])assert.ok(!reaches(path),path);
});
test('O endereço com www leva ao domínio principal e o endereço .pages.dev não é redirecionado',async()=>{
 assert.equal(await go('https://www.nexocursos.net.br/cursos?x=1'),site+'/cursos?x=1');
 assert.equal(await go('https://www.nexocursos.net.br/student'),app+'/student');
 for(const path of ['/','/student','/gestao','/entrar','/cursos'])assert.equal(await go(app+path),'200 página '+path);
 assert.equal(await go('https://qa.example.invalid/student'),'200 página /student');
});
