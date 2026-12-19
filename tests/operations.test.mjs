import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './support/database.mjs';
import { completeCourse } from './support/completion.mjs';
import { checkout } from './support/order.mjs';
import { settleVerifiedPayment } from '../services/finance/settlement.mjs';
import { support } from '../services/api/support.mjs';
import { operations } from '../services/api/operations.mjs';
import { communications } from '../services/api/communications.mjs';

const uuid = () => crypto.randomUUID();
const day = 86400;
async function setup(t) {
  const { DB,sql,identity,offer } = database();
  let now = 1800000000;
  sql.function('unixepoch',() => now);
  t.after(() => {
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(),[]);
    sql.close();
  });
  const student = await identity('student'), admin = await identity('admin');
  const versionId = offer();
  async function request(path,actor=admin,body,mode='test') {
    const dispatch = path.startsWith('support') ? support : path.includes('communications') ? communications : operations;
    const response = await dispatch(new Request('https://qa.example.invalid/api/v1/'+path,body === undefined ? {} : {
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
    }),{ DB,NEXO_ENV:mode },actor);
    assert.equal(response.headers.get('cache-control'),'no-store');
    return response;
  }
  async function call(path,actor,body,expected=200) {
    const r = await request(path,actor,body);
    assert.equal(r.status,expected,path);
    return r.json();
  }
  const details = async id => (await call('support/'+id)).thread;
  const open = async (category='general') => (await call('support',student,
    { requestId:uuid(),subject:'Acesso',message:'Ajuda',category },201)).id;
  const respond = (id,revision,actor=admin,action='reply') => call('support/'+id,actor,
    { action,revision,requestId:uuid(),...(action==='reply'?{message:'Resposta da conversa'}:{}) },201);
  const sort = (id,patch={},status=201) => call('admin/queue/'+id,admin,
    { requestId:uuid(),revision:1,previous:0,high:true,hours:1,...patch },status);
  const crm = segment => call('admin/crm?segment='+segment);
  const metrics = () => call('admin/overview');
  const preference = (simulatedEmail=true,revision=0) => call('communications/preferences',student,
    { simulatedEmail,learning:true,support:true,revision });
  const target = () => ({ userId:student.id, versionId, requestId:uuid() });
  const send = async () => (await call('admin/communications/mail',admin,{ ...target(),body:'Conheça o curso' },201)).id;
  const order = (status='pending',version=versionId,owner=student.id) => checkout(sql,owner,version,status);
  async function pay(version,owner) {
    const { id,reference } = order('pending',version,owner);
    assert.equal(await settleVerifiedPayment(DB,{ provider:'pix_test',reference,eventId:uuid(),
      status:'confirmed',currency:'BRL',amountCents:1990 }),true);
    return id;
  }
  return { DB,sql,student,admin,identity,offer,versionId,call,request,open,details,respond,sort,crm,metrics,
    preference,send,target,order,pay,advance:seconds => { now+=seconds; } };
}

test('Os três relatórios e a fila são exclusivos da administração e desativados fora do QA',async t => {
  const { student,request } = await setup(t);
  for (const path of ['admin/overview','admin/overview.csv','admin/crm','admin/queue']) {
    assert.equal((await request(path,student)).status,403);
    assert.equal((await request(path,undefined,undefined,'production')).status,404);
    assert.equal((await request(path,undefined,{})).status,405);
  }
});

test('Sem base para cálculo, o painel mantém as taxas e os tempos indefinidos',async t => {
  const { metrics } = await setup(t);
  const m = await metrics();
  for (const k of ['conversionRate','completionRate','abandonmentRate','recoveryRate','resolutionRate',
    'firstReplySeconds','longestWaitSeconds','resolutionSeconds']) assert.equal(m[k],null,k);
  assert.equal(m.net,0);
  assert.equal(m.contacts,1);
  assert.equal(m.leads,1);
});

test('Segmentos, filtros e cursores aceitam apenas o vocabulário da API',async t => {
  const { request } = await setup(t);
  for (const query of ['overview?email=x','overview.csv?user=x','crm?segment=constructor','crm?after=a%20b',
    'crm?segment=all&segment=new','queue?category=private','queue?state=open','queue?cursor=6:9:1',
    'queue?state=closed&state=answered','queue?cursor=0:0']) {
    assert.equal((await request('admin/'+query)).status,400,query);
  }
});

test('Abertura repetida conserva protocolo e categoria e impede trocar a categoria com o mesmo pedido',async t => {
  const { call,student,details } = await setup(t);
  const form = { subject:'Dúvida',message:'Ajuda',requestId:uuid(),category:'certificate' };
  const { id } = await call('support',student,form,201);
  assert.equal((await call('support',student,form)).id,id);
  await call('support',student,{...form,category:'payment'},409);
  await call('support',student,{...form,category:'other',requestId:uuid()},400);
  const thread = await details(id);
  assert.equal(thread.protocol,'NX-000001');
  assert.equal(thread.category,'certificate');
  assert.equal((await call('support/'+id,student)).thread.protocol,thread.protocol);
});

test('A fila ordena por vencimento, prioridade, prazo e ordem de chegada',async t => {
  const { open,sort,call,advance } = await setup(t);
  const first = await open(), normal = await open(), soon = await open(), late = await open(), high = await open();
  await sort(soon,{high:false,hours:2});
  await sort(late,{high:false});
  await sort(high,{hours:null});
  advance(3600);
  assert.deepEqual((await call('admin/queue')).items.map(x => x.id),[late,high,soon,first,normal]);
});

test('A combinação de categoria com situação restringe chamados vencidos',async t => {
  const { open,sort,call,advance,metrics } = await setup(t);
  const id = await open('payment');
  await sort(id);
  await sort(await open('access'));
  await open('payment');
  advance(3599);
  assert.equal((await metrics()).overdue,0);
  advance(1);
  assert.equal((await metrics()).overdue,2);
  const queue = await call('admin/queue?category=payment&state=overdue');
  assert.deepEqual(queue.items.map(x => x.id),[id]);
  assert.equal(queue.items[0].wait_seconds,3600);
});

test('Triagem recusa alunos, prazos inválidos e campos desconhecidos',async t => {
  const { open,sort,call,student,sql } = await setup(t);
  const id = await open();
  await call('admin/queue/'+id,student,{},403);
  for (const data of [{hours:0},{hours:721},{hours:1.1},{hours:'2'},{high:1},{previous:-1},{name:'x'}])
    await sort(id,data,400);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM support_triage').get().n,0);
});

test('Repetição da triagem é idempotente e alteração concorrente exige a última decisão',async t => {
  const { sort,open,details } = await setup(t);
  const id = await open(), requestId = uuid();
  const { triage } = await sort(id,{requestId});
  assert.equal((await sort(id,{requestId},200)).triage,triage);
  await sort(id,{requestId,hours:3},409);
  await sort(id,{hours:4},409);
  await sort(id,{previous:triage,hours:null,high:false});
  assert.equal((await details(id)).due_at,null);
  assert.equal((await details(id)).high,0);
});

test('Histórico de prioridade não pode ser adulterado nem atribuído ao aluno',async t => {
  const { sort,open,student,sql } = await setup(t);
  const id = await open();
  assert.throws(() => sql.prepare(`INSERT INTO support_triage(ticket_id,agent_id,request_id,revision,previous,high)
    VALUES (?,?,?,1,0,1)`).run(id,student.id,uuid()),/invalid triage/);
  await sort(id);
  assert.throws(() => sql.exec('UPDATE support_triage SET hours=2'),/keep triage/);
  assert.throws(() => sql.exec('DELETE FROM support_triage'),/keep triage/);
});

test('Enquanto aguarda a equipe o aluno não envia complemento; a espera segue a mesma e a nova interação após a resposta zera a triagem',async t => {
  const { open,student,respond,sort,details,advance,metrics,call } = await setup(t);
  const id = await open();
  await sort(id);
  const before = await details(id);
  advance(800);
  // Regra de 19/12/2026: o aluno volta a escrever só depois do retorno da equipe.
  const early = await call('support/'+id,student,{ action:'reply',revision:1,requestId:crypto.randomUUID(),message:'Complemento antes da resposta' },409);
  assert.equal(early.code,'awaiting_staff');
  assert.equal((await details(id)).due_at,before.due_at);
  assert.equal((await metrics()).longestWaitSeconds,800);
  await respond(id,1);
  await sort(id,{revision:2},409);
  advance(100);
  await respond(id,2,student);
  const next = await details(id);
  assert.equal(next.high,0);
  assert.equal(next.triage,0);
  assert.equal(next.due_at,null);
  assert.equal((await metrics()).longestWaitSeconds,0);
});

test('Resolução exige resposta da equipe e mede do início ao fechamento sem reiniciar a primeira resposta',async t => {
  const { open,student,respond,advance,metrics } = await setup(t);
  const id = await open();
  advance(13);
  await respond(id,1);
  advance(3);
  await respond(id,2,student);
  await respond(id,3);
  advance(14);
  await respond(id,4,student,'close');
  await respond(await open(),1,student,'close');
  const m = await metrics();
  assert.deepEqual([m.tickets,m.resolved,m.closedWithoutReply,m.resolutionRate],[2,1,1,50]);
  assert.deepEqual([m.firstReplySeconds,m.resolutionSeconds,m.longestWaitSeconds],[13,30,null]);
});

test('Paginação da fila com empate de horário não repete protocolos',async t => {
  const { open,call } = await setup(t);
  const ids = [];
  for (let i=0;i<28;i++) ids.push(await open());
  const a = await call('admin/queue'), b = await call('admin/queue?cursor='+a.next);
  assert.equal(a.items.length,25);
  assert.equal(b.next,null);
  assert.deepEqual([...a.items,...b.items].map(x => x.id),ids);
});

test('CRM pagina contatos distintos e exclui administradores',async t => {
  const { identity,call,admin } = await setup(t);
  for (let i=0;i<26;i++) await identity('student','estudante'+i+'@example.invalid');
  const a = await call('admin/crm'), b = await call('admin/crm?after='+a.next);
  assert.equal(a.total,27);
  const ids = new Set([...a.items,...b.items].map(x => x.id));
  assert.equal(ids.size,27);
  assert.equal(ids.has(admin.id),false);
  assert.equal(b.next,null);
});

test('Cadastro recente tem janela inclusiva de sete dias e não implica interação',async t => {
  const { crm,advance } = await setup(t);
  advance(7*day);
  assert.equal((await crm('new')).total,1);
  advance(1);
  assert.equal((await crm('new')).total,0);
  assert.equal((await crm('quiet')).total,1);
  assert.equal((await crm('engaged')).total,0);
});

test('CRM distingue pedido de suporte de autorização comercial',async t => {
  const { crm,open,respond } = await setup(t);
  const id = await open();
  const contact = (await crm('support')).items[0];
  assert.equal(contact.permission,'off');
  assert.equal(contact.action,'Responder ao chamado');
  await respond(id,1);
  assert.equal((await crm('support')).total,0);
  assert.equal((await crm('all')).items[0].action,'Sem ação comercial');
});

test('Leitura e clique são distintos, consultar detalhes duas vezes registra um único interesse',async t => {
  const { preference,send,call,student,metrics,crm } = await setup(t);
  await preference();
  const id = await send();
  await call('communications',student);
  assert.equal((await metrics()).clicks,0);
  assert.equal((await crm('unanswered')).total,1);
  for (let i=0;i<2;i++) {
    const info = await call('communications/interest/'+id,student,{});
    assert.equal(info.title,'Planilhas para o trabalho');
  }
  assert.equal((await metrics()).clicks,1);
  assert.equal((await crm('clickers')).total,1);
  assert.equal((await crm('interested')).total,1);
  assert.equal((await crm('quiet')).total,0);
});

test('Um aluno não registra clique por outro nem escolhe uma versão pelo corpo da requisição',async t => {
  const { preference,send,identity,call,student,metrics } = await setup(t);
  await preference();
  const path = 'communications/interest/'+await send();
  await call(path,await identity('student','outro@example.invalid'),{},404);
  await call(path,student,{versionId:uuid()},400);
  await preference(false,1);
  await call(path,student,{},404);
  assert.equal((await metrics()).clicks,0);
  assert.equal((await call('admin/crm?segment=withdrawn')).total,1);
});

test('O bloqueio por endereço inválido aparece no CRM e a liberação preserva o histórico',async t => {
  const { admin,student,call,preference,crm } = await setup(t);
  await preference();
  const path = 'admin/communications/suppression', data = {userId:student.id,requestId:uuid(),blocked:true};
  await call(path,admin,{...data,invalid:true},201);
  await call(path,admin,data,409);
  assert.equal((await crm('blocked')).items[0].permission,'invalid');
  assert.equal((await crm('invalid')).total,1);
  await call(path,admin,{...data,requestId:uuid(),blocked:false,invalid:true},400);
  await call(path,admin,{...data,requestId:uuid(),blocked:false},201);
  assert.equal((await crm('invalid')).total,0);
  assert.equal((await crm('blocked')).total,0);
});


test('Cancelamento manual e pedido pendente não são expiração reconciliada',async t => {
  const { order,metrics,crm } = await setup(t);
  order('cancelled');
  order();
  const m = await metrics();
  assert.deepEqual([m.checkouts,m.paid,m.expired,m.abandonmentRate,m.opportunities],[2,0,0,0,0]);
  assert.equal((await crm('abandoned')).total,0);
});

test('Expirações repetidas são duas cobranças e somente uma oportunidade de recuperação',async t => {
  const { order,advance,metrics,preference,crm } = await setup(t);
  await preference();
  order('expired');
  advance(3600);
  order('expired');
  const m = await metrics();
  assert.deepEqual([m.expired,m.abandonmentRate,m.opportunities,m.recovered,m.eligible],[2,100,1,0,1]);
  assert.equal((await crm('abandoned')).total,1);
});

test('Compra de outro curso ou por outra pessoa não recupera a oportunidade original',async t => {
  const { order,offer,identity,versionId,pay,metrics } = await setup(t);
  order('expired');
  await pay(offer('Outro curso'));
  await pay(versionId,(await identity('student','terceiro@example.invalid')).id);
  const m = await metrics();
  assert.deepEqual([m.paid,m.expired,m.conversionRate,m.abandonmentRate,m.recoveryRate],[2,1,66.67,33.33,0]);
});

test('Liquidação após expiração recupera o par e exclui a matrícula da fila comercial',async t => {
  const { order,pay,metrics,preference,crm } = await setup(t);
  await preference();
  order('expired');
  await pay();
  const m = await metrics();
  assert.deepEqual([m.recovered,m.recoveryRate,m.conversionRate,m.eligible,m.students,m.enrollments],[1,100,50,0,1,1]);
  assert.equal((await crm('abandoned')).total,0);
  assert.equal((await crm('customers')).items[0].purchases,1);
  assert.equal((await crm('unstarted')).total,1);
  assert.equal((await crm('inactive')).total,0);
});

test('Recuperação é uma única mensagem local e não cria pedido, recibo ou matrícula',async t => {
  const { order,preference,call,admin,target,sql,metrics } = await setup(t);
  order('expired');
  await preference();
  const data = target(), path = 'admin/communications/recover';
  assert.equal((await call(path)).items.length,1);
  const result = await call(path,admin,data,201);
  assert.equal((await call(path,admin,data)).id,result.id);
  await call(path,admin,target(),409);
  const m = await metrics();
  assert.deepEqual([m.simulations,m.eligible,m.conversations,m.checkouts,m.gross,m.enrollments],[1,0,1,1,0,0]);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM financial_receipts').get().n,0);
});

test('A retirada do aceite entre a consulta e a simulação impede a gravação',async t => {
  const { order,preference,call,admin,student,target,metrics } = await setup(t);
  order('expired');
  const path = 'admin/communications/recover';
  await call(path,student,target(),403);
  await call(path,admin,target(),409);
  await preference();
  assert.equal((await metrics()).eligible,1);
  await preference(false,1);
  await call(path,admin,target(),409);
  assert.equal((await metrics()).simulations,0);
});

test('A simulação não compete com uma cobrança pendente nem aceita mensagem arbitrária',async t => {
  const { order,preference,call,admin,target,metrics } = await setup(t);
  await preference();
  order('expired');
  const path = 'admin/communications/recover';
  await call(path,admin,{ ...target(),body:'Texto externo' },400);
  order();
  await call(path,admin,target(),409);
  assert.equal((await metrics()).eligible,0);
});

test('Limite de uma comunicação por dia vale também entre cursos diferentes',async t => {
  const { order,offer,send,preference,metrics,advance } = await setup(t);
  order('expired',offer('Segundo curso'));
  await preference();
  await send();
  advance(day-1);
  assert.equal((await metrics()).eligible,0);
  advance(1);
  assert.equal((await metrics()).eligible,1);
});

test('Recebimentos e devoluções não se multiplicam pelo total de chamados ou interações',async t => {
  const { pay,sql,open,metrics,crm,preference,send,student,call } = await setup(t);
  await preference();
  await call('communications/interest/'+await send(),student,{});
  const id = await pay();
  await open();
  await open();
  for (const amount of [100,325]) sql.prepare(`INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents)
    VALUES (?,?,?,?)`).run(uuid(),id,uuid(),amount);
  const m = await metrics();
  assert.deepEqual([m.sales,m.gross,m.refunds,m.net,m.tickets,m.clickers,m.clicks],[1,1990,425,1565,2,1,1]);
  assert.equal((await crm('interested')).total,0);
  assert.equal((await crm('clickers')).total,1);
});

test('CSV de indicadores usa BOM, vírgula decimal, CRLF e nenhum identificador pessoal',async t => {
  const { pay,open,student,request } = await setup(t);
  await pay();
  const id = await open();
  const r = await request('admin/overview.csv');
  assert.equal(r.status,200);
  assert.match(r.headers.get('content-disposition'),/nexo-indicadores\.csv/);
  const body = Buffer.from(await r.arrayBuffer()).toString('utf8');
  assert.ok(body.startsWith('\uFEFFIndicador;Valor\r\n'));
  assert.ok(body.includes('Saldo líquido (BRL);19,90\r\n'));
  assert.ok(body.includes('Recuperação (%);\r\n'));
  assert.ok(!body.includes('@') && !body.includes(student.id) && !body.includes(id));
});

test('Atividade passa de recente a inativa depois de 30 dias sem novo crédito ou avaliação',async t => {
  const ctx = await setup(t);
  await ctx.pay();
  await completeCourse(ctx,false);
  ctx.advance(30*day);
  assert.equal((await ctx.crm('active')).total,1);
  ctx.advance(1);
  assert.equal((await ctx.crm('active')).total,0);
  assert.equal((await ctx.crm('inactive')).total,1);
  assert.equal((await ctx.crm('unstarted')).total,0);
});

test('Conclusão conta uma matrícula mesmo com vários créditos e não a classifica como abandono dos estudos',async t => {
  const ctx = await setup(t);
  await ctx.pay();
  await completeCourse(ctx);
  ctx.advance(40*day);
  const m = await ctx.metrics();
  assert.deepEqual([m.enrollments,m.completed,m.completionRate,m.certificates],[1,1,100,0]);
  assert.equal((await ctx.crm('completed')).total,1);
  assert.equal((await ctx.crm('inactive')).total,0);
});
