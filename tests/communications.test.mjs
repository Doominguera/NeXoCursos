import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from './support/database.mjs';
import { communications, processDue, templates } from '../services/api/communications.mjs';
import worker from '../services/api/worker.mjs';
import { settleVerifiedPayment } from '../services/finance/settlement.mjs';

const day = 86400, startTime = 1800000000;
const uuid = () => crypto.randomUUID();

async function setup(t, consent = true) {
  const { DB, sql, identity, offer } = database();
  let now = startTime;
  sql.function('unixepoch', () => now);
  t.after(() => {
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    sql.close();
  });
  const env = { DB, NEXO_ENV: 'test' };
  const student = await identity('student'), admin = await identity('admin');
  const other = await identity('student', 'outra@example.invalid');
  const versionId = offer();
  async function call(actor, path, body, staff = actor === admin) {
    const request = new Request('https://qa.example.invalid/api/v1/' + (staff ? 'admin/' : '') +
      'communications' + path, body === undefined ? {} : {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
    const result = await communications(request, env, actor);
    assert.equal(result.headers.get('cache-control'), 'no-store');
    return { status: result.status, ...await result.json() };
  }
  const save = (patch = {}) => call(student, '/preferences', {
    revision: 0, learning: true, support: true, simulatedEmail: true, ...patch
  });
  if (consent) assert.equal((await save()).status, 200);
  const send = (patch = {}) => call(admin, '/mail', {
    requestId: uuid(), userId: student.id, versionId, body: 'Conheça o conteúdo do curso.', ...patch
  });
  const change = (id, kind, revision = id, extra = {}) => call(kind === 'reply' ? student : admin,
    '/mail/' + id, { kind, requestId: uuid(), revision,
      ...(['reply','answer'].includes(kind) ? { body: 'Informações sobre o curso.' } : {}), ...extra });
  const block = blocked => call(admin,'/suppression',{ userId: student.id, blocked, requestId: uuid() });
  const tick = (days, seconds = 0) => { now = startTime + days * day + seconds; };
  const run = async () => (await worker.scheduled({}, env)).processed;
  const inbox = () => call(student, '');
  const queue = () => call(admin, '');
  const log = () => sql.prepare('SELECT kind FROM comm_events ORDER BY seq').all().map(e => e.kind);
  return { sql, DB, env, versionId, admin, student, other, offer, call, save, send, change, block, tick, run, inbox, queue, log };
}

test('Comunicações exigem sessão, perfil correto e ambiente de QA, inclusive na rotina periódica', async t => {
  const { env, student, admin, call, send, run, tick } = await setup(t);
  for (const prefix of ['','admin/']) {
    const req = new Request('https://qa.example.invalid/api/v1/' + prefix + 'communications');
    assert.equal((await worker.fetch(req, env)).status, 401);
  }
  assert.equal((await call(student,'/contacts',undefined,true)).status, 403);
  assert.equal((await call(admin,'/preferences',undefined,false)).status, 403);
  await send();
  tick(2);
  env.NEXO_ENV = 'production';
  assert.equal((await call(admin,'')).status, 404);
  assert.equal(await run(), 0);
});

test('Aceite comercial inicia desligado, fica no histórico e não aceita substituição de titular', async t => {
  const { student, other, call, sql, save, send } = await setup(t, false);
  const pref = await call(student, '/preferences');
  assert.deepEqual([pref.support,pref.learning,pref.simulatedEmail,pref.revision], [1,1,0,0]);
  assert.equal((await send()).status, 409);
  assert.equal((await save({ userId: other.id })).status, 400);
  assert.equal((await save({ simulatedEmail: 1 })).status, 400);
  assert.equal((await save()).revision, 1);
  assert.equal((await call(other, '/preferences')).simulatedEmail, 0);
  assert.throws(() => sql.exec('DELETE FROM comm_preferences'));
});

test('Abas concorrentes não sobrescrevem a preferência mais recente e repetir é seguro', async t => {
  const { save, sql } = await setup(t, false);
  const results = await Promise.all([save(),save()]);
  assert.deepEqual(results.map(row => row.revision), [1,1]);
  assert.equal((await save({ support: false })).status, 409);
  assert.equal((await save({ revision: 1, learning: false })).revision, 2);
  assert.equal((await save()).status, 409);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM comm_preferences').get().n, 2);
});

test('Corpo comercial rejeita destinatário livre, data, papel, URL de entrega e conteúdo inválido', async t => {
  const { send, log, call, admin } = await setup(t);
  for (const patch of [{ to: 'a@example.invalid' }, { created_at: 1 }, { actor: 'admin' }, { url: 'https://example.invalid' },
    { body: ' ' }, { body: 'x'.repeat(1501) }, { body: 'b'.repeat(9000) }, { body: 'A\u0000B' }, { requestId: '0' }]) {
    assert.equal((await send(patch)).status, 400);
  }
  assert.equal((await call(admin, '/run', { now: startTime + day * 7 })).status, 400);
  assert.deepEqual(log(), []);
});

test('A simulação só aceita versão publicada e aluno elegível sem matrícula correspondente', async t => {
  const { student, admin, sql, versionId, send } = await setup(t);
  assert.equal((await send({ userId: admin.id })).status, 409);
  sql.prepare("UPDATE course_versions SET status='draft' WHERE id=?").run(versionId);
  assert.equal((await send()).status, 409);
  sql.prepare("UPDATE course_versions SET status='published' WHERE id=?").run(versionId);
  sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(uuid(),student.id,versionId);
  assert.equal((await send()).status, 409);
});

test('Iniciar a mesma comunicação em paralelo cria somente um envio simulado', async t => {
  const { send, log } = await setup(t);
  const requestId = uuid();
  const pair = await Promise.all([send({ requestId }),send({ requestId })]);
  assert.deepEqual(pair.map(r => r.status).sort(), [200,201]);
  assert.equal(pair[0].id, pair[1].id);
  assert.equal((await send({ requestId, body: 'outro conteúdo' })).status, 409);
  assert.deepEqual(log(), ['sent']);
});

test('Lembretes seguem exatamente 48, 120 e 168 horas a partir do primeiro envio', async t => {
  const { send, tick, run, inbox, queue } = await setup(t);
  await send();
  for (const n of [2,5,7]) {
    tick(n,-1);
    assert.equal(await run(), 0);
    assert.equal((await queue()).items[0].due_at, startTime + n*day);
    tick(n);
    assert.equal((await queue()).metrics.due, 1);
    assert.equal(await run(), 1);
    const latest = (await inbox()).items[0];
    assert.equal(latest.stage,n);
    assert.equal(latest.body,templates[n]);
    assert.equal(await run(),0);
  }
  tick(15);
  assert.equal(await run(),0);
  assert.equal((await queue()).items[0].state, 'finished');
});

test('Recuperação de atraso seleciona só o marco mais recente e preserva 24 horas de intervalo', async t => {
  const { send, tick, run, inbox } = await setup(t);
  await send();
  tick(6, 500);
  assert.equal(await run(), 1);
  assert.equal((await inbox()).items[0].stage, 5);
  tick(7, 499);
  assert.equal(await run(), 0);
  tick(7, 500);
  assert.equal(await run(), 1);
  assert.deepEqual((await inbox()).items.map(row => row.stage), [7,5,0]);
});

test('Cron e processamento administrativo concorrentes não duplicam o mesmo marco', async t => {
  const { send, tick, run, call, admin, log } = await setup(t);
  await send();
  tick(2);
  const [processed, manual] = await Promise.all([run(), call(admin,'/run',{})]);
  assert.equal(processed + manual.processed, 1);
  assert.deepEqual(log(), ['sent','reminder']);
});

test('Limite de frequência é por aluno inclusive quando duas ofertas estão vencidas', async t => {
  const { send, tick, run, offer, inbox } = await setup(t);
  const versionId = offer('Outra oferta');
  await send();
  tick(1,-1);
  assert.equal((await send({ versionId })).status, 409);
  tick(1);
  assert.equal((await send({ versionId })).status, 201);
  tick(3);
  assert.equal(await run(),1);
  assert.equal(await run(),0);
  tick(4);
  assert.equal(await run(),1);
  assert.equal((await inbox()).items.filter(row => row.kind === 'reminder').length,2);
});

test('Uma resposta do aluno retira a conversa da agenda e habilita a resposta da equipe', async t => {
  const { send, tick, run, change, queue, inbox } = await setup(t);
  const { id } = await send();
  assert.equal((await change(id,'answer')).status,409);
  const reply = await change(id,'reply');
  assert.equal(reply.status,201);
  assert.equal((await queue()).metrics.replies,1);
  assert.equal((await change(id,'answer',reply.id)).status,201);
  tick(7);
  assert.equal(await run(),0);
  assert.deepEqual((await inbox()).items.map(r => r.kind), ['answer','sent']);
});

test('Falha de entrega não é ausência de resposta e não dispara cobrança ou novo e-mail', async t => {
  const { send, change, tick, run, queue, log } = await setup(t);
  const { id } = await send();
  assert.equal((await change(id,'failed')).status,201);
  tick(5);
  assert.equal(await run(),0);
  const { metrics } = await queue();
  assert.equal(metrics.failed,1);
  assert.equal(metrics.waiting,0);
  assert.deepEqual(log(),['sent','failed']);
});

test('Descadastro cancela os acompanhamentos e um novo aceite não reativa a conversa', async t => {
  const { save, send, tick, run, queue, change } = await setup(t);
  const { id } = await send();
  await save({ revision: 1, simulatedEmail: false });
  await save({ revision: 2 });
  tick(2);
  assert.equal(await run(),0);
  assert.equal((await queue()).items[0].state,'withdrawn');
  assert.equal((await change(id,'reply')).status,409);
});

test('Bloqueio administrativo sobrepõe aceite e desbloqueio não restaura ações anteriores', async t => {
  const { send, tick, run, block, log, queue } = await setup(t);
  await send();
  assert.equal((await block(true)).status,201);
  tick(5);
  assert.equal((await send()).status,409);
  assert.equal((await block(false)).status,201);
  assert.equal(await run(),0);
  assert.equal((await queue()).items[0].state,'suppressed');
  assert.deepEqual(log(),['sent','block','suppressed','allow']);
});

test('O arquivamento interrompe a conversa mesmo se o curso voltar ao catálogo', async t => {
  const { send, sql, tick, run, queue } = await setup(t);
  await send();
  sql.exec("UPDATE course_versions SET status='archived'; UPDATE course_versions SET status='published';");
  tick(7);
  assert.equal(await run(),0);
  assert.equal((await queue()).items[0].state,'archived');
});

test('Liquidação confirmada interrompe apenas a oferta correspondente e notifica uma vez', async t => {
  const { student, versionId, sql, DB, queue, offer, send, tick, run, inbox } = await setup(t);
  await send();
  tick(1);
  await send({ versionId: offer('Outra trilha') });
  const payment = { status:'confirmed', provider:'pix_test', reference:uuid(), eventId:uuid(), currency:'BRL', amountCents:1990 };
  sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents)
    VALUES (?,?,?,'pix_test',?,1990)`).run(uuid(),student.id,versionId,payment.reference);
  assert.equal(await settleVerifiedPayment(DB,payment),true);
  assert.equal(await settleVerifiedPayment(DB,payment),false);
  tick(3);
  assert.equal(await run(),1);
  assert.equal((await queue()).metrics.converted,1);
  assert.equal((await inbox()).items.filter(e => e.kind==='learning').length,1);
});

test('Falha de liquidação reverte conjuntamente a notificação, a matrícula e a interrupção comercial', async t => {
  const { student, versionId, sql, DB, send, log } = await setup(t);
  await send();
  sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents)
    VALUES ('order',?,?,'pix_test','ref',1990)`).run(student.id,versionId);
  sql.exec(`CREATE TRIGGER forced_rollback BEFORE INSERT ON audit_events WHEN NEW.action='payment.confirm'
    BEGIN SELECT RAISE(ABORT,'rollback de QA'); END;`);
  await assert.rejects(settleVerifiedPayment(DB,{ provider:'pix_test', reference:'ref', currency:'BRL',
    eventId:'receipt', status:'confirmed', amountCents:1990 }),/rollback de QA/);
  assert.deepEqual(log(),['sent']);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM enrollments').get().n,0);
});

test('Outro aluno não pode ler, marcar nem responder mensagens de uma conversa alheia', async t => {
  const { send, other, call, sql } = await setup(t);
  const { id } = await send();
  assert.deepEqual((await call(other,'')).items,[]);
  assert.equal((await call(other,'/mail/'+id)).status,404);
  assert.equal((await call(other,'/read/'+id,{})).status,404);
  assert.equal((await call(other,'/mail/'+id,{ requestId:uuid(),body:'oi',kind:'reply',revision:id })).status,404);
  assert.throws(() => sql.prepare('INSERT INTO comm_reads(event_id,user_id) VALUES (?,?)').run(id,other.id));
});

test('Leitura tem comprovante único e não interfere na espera de resposta', async t => {
  const { student, send, sql, call, tick, run, inbox } = await setup(t);
  const { id } = await send();
  const first = await call(student,'/read/'+id,{});
  tick(1);
  assert.equal((await call(student,'/read/'+id,{})).read_at,first.read_at);
  assert.equal((await inbox()).unread,0);
  assert.throws(() => sql.exec('DELETE FROM comm_reads'));
  tick(2);
  assert.equal(await run(),1);
  assert.equal((await inbox()).unread,1);
});

test('As preferências de matrícula e atendimento são independentes e valem para novos eventos', async t => {
  const { student, admin, versionId, save, sql, log } = await setup(t);
  await save({ revision:1,learning:false });
  sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(uuid(),student.id,versionId);
  const first = uuid();
  const add = sql.prepare(`INSERT INTO support_events
    (id,ticket_id,revision,actor_id,author,request_id,action,subject,message) VALUES (?,?,?,?,?,?,?,?,?)`);
  add.run(first,first,1,student.id,'student',uuid(),'open','Assunto','Pergunta');
  add.run(uuid(),first,2,admin.id,'admin',uuid(),'reply','','Resposta');
  await save({ revision:2,support:false });
  add.run(uuid(),first,3,admin.id,'admin',uuid(),'close','','');
  assert.deepEqual(log(),['support']);
});

test('Paginação e filtro da caixa preservam ordem e total de não lidas sem marcar por GET', async t => {
  const { student, sql, offer, call, inbox } = await setup(t);
  for (let i=0; i<26; i++) sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(uuid(),student.id,offer('Curso '+i));
  const first = await inbox();
  const rest = await call(student,'?before='+first.next);
  assert.equal(first.items.length,25);
  assert.equal(rest.items.length,1);
  assert.equal(rest.unread,26);
  assert.equal(new Set([...first.items,...rest.items].map(row => row.seq)).size,26);
  await call(student,'/read/'+first.items[0].seq,{});
  assert.equal((await call(student,'?unread=1')).next,null);
  assert.equal((await call(student,'?before=-1')).status,400);
  assert.equal((await call(student,'?unread=1&unread=1')).status,400);
});

test('Condição de envio é verificada novamente se o aluno sair entre a seleção e a escrita', async t => {
  const { send, tick, DB, env, log, save } = await setup(t);
  await send();
  tick(2);
  const wrapped = { prepare(sql) {
    const query = DB.prepare(sql);
    if (!sql.startsWith('SELECT id,revision,reached')) return query;
    return { async all() {
      const result = query.all();
      assert.equal(result.results.length,1);
      await save({ revision:1, simulatedEmail:false });
      return result;
    } };
  } };
  assert.equal((await processDue({ ...env,DB:wrapped })).processed,0);
  assert.deepEqual(log(),['sent','withdrawn']);
});

test('A última tentativa com falha fica somente na gestão e não aumenta as não lidas', async t => {
  const { send, change, tick, run, inbox, student, admin, call } = await setup(t);
  const { id } = await send();
  await call(student,'/read/'+id,{});
  tick(2);
  await run();
  const follow = (await inbox()).items[0].seq;
  await change(id,'failed',follow);
  assert.equal((await inbox()).unread,0);
  assert.equal((await call(student,'/read/'+follow,{})).status,404);
  const visible = await call(student,'/mail/'+id);
  assert.deepEqual(visible.items.map(x => x.kind),['failed','sent']);
  const history = await call(admin,'/mail/'+id);
  assert.deepEqual(history.items.map(x => x.kind),['failed','reminder','sent']);
  assert.equal(history.items.at(-1).read_at,startTime);
});

test('Cancelamento rejeita revisões antigas e preserva mensagens e auditoria histórica', async t => {
  const { send, tick, run, change, queue, sql, log } = await setup(t);
  const { id } = await send();
  tick(2);
  await run();
  assert.equal((await change(id,'cancel')).status,409);
  const revision = (await queue()).items[0].revision;
  const requestId = uuid();
  assert.equal((await change(id,'cancel',revision,{requestId})).status,201);
  assert.equal((await change(id,'cancel',revision,{requestId})).status,200);
  assert.throws(() => sql.exec("UPDATE comm_events SET body='alteração'"));
  assert.throws(() => sql.exec('DELETE FROM comm_events'));
  tick(7);
  assert.equal(await run(),0);
  assert.deepEqual(log(),['sent','reminder','cancel']);
});
