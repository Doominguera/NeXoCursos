// Automação de e-mails (roteiro de 19/12/2026): jornada do aluno (boas-vindas, retomar estudos, incentivo à conclusão,
// conclusão do curso e pedido de avaliação), pausa por automação, reserva da mensagem antes do envio, chave de
// idempotência do Resend, lista de testes da homologação, retorno do provedor por webhook assinado (entregue,
// devolução definitiva, reclamação), endereços bloqueados e o histórico filtrado por período.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { COURSES } from '../services/education/content/index.mjs';
import { dispatch, idempotencyKey, queue } from '../services/api/mail-center.mjs';
import { scanJourneys, decide, IDLE, REVIEW_WAIT } from '../services/api/mail-journeys.mjs';
import { transport } from '../services/api/mail.mjs';
import { signature, verified } from '../services/api/mail-events.mjs';
import { SUPPORT } from '../services/api/signature.mjs';

const SITE = 'https://nexo.example.test', SLUG = 'excel-basico';
const DAY = 86400, now = () => Math.floor(Date.now() / 1000);
async function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: SITE, MAIL_TEST_TO: 'caixa.teste@example.org', ...extra };
  const admin = await db.identity('admin'), student = await db.identity('student', 'aluna@example.invalid', 'Ana Paula Souza');
  const call = async (path, body, cookie = admin.cookie, headers = {}) => {
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie,
      'CF-Connecting-IP': '203.0.113.31', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json() };
  };
  const inbox = to => db.sql.prepare('SELECT subject, body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
  const enroll = (user, slug = SLUG) => {
    let v = db.sql.prepare('SELECT version_id AS v FROM catalog_courses WHERE slug=?').get(slug)?.v;
    if (!v) {
      const c = randomUUID(); v = randomUUID();
      db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(c, slug + ' (teste)');
      db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, c);
      db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
    }
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), user.id, v);
  };
  const lessons = (slug = SLUG) => COURSES[slug].modules.filter(m => m.status === 'developed').flatMap(m => m.lessons);
  // Marca as primeiras n aulas como concluídas no horário "at" (e a posição de retomada na última delas).
  const study = (user, n, at, slug = SLUG) => {
    for (const l of lessons(slug).slice(0, n))
      db.sql.prepare('INSERT OR REPLACE INTO learning_lessons(user_id,slug,lesson_id,completed_at) VALUES (?,?,?,?)').run(user.id, slug, l.id, at);
    db.sql.prepare('INSERT OR REPLACE INTO learning_position(user_id,slug,lesson_id,updated_at) VALUES (?,?,?,?)').run(user.id, slug, lessons(slug)[Math.max(0, n - 1)].id, at);
  };
  // Conclui o conteúdo: todas as aulas, atividades e questionários dos módulos, no horário "at".
  const finish = (user, at, slug = SLUG) => {
    study(user, lessons(slug).length, at, slug);
    for (const m of COURSES[slug].modules) {
      db.sql.prepare('INSERT OR REPLACE INTO learning_activities(user_id,slug,module_id,completed_at) VALUES (?,?,?,?)').run(user.id, slug, m.id, at);
      db.sql.prepare('INSERT INTO learning_quizzes(id,user_id,slug,module_id,answers_json,correct,total,created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(randomUUID(), user.id, slug, m.id, '[]', 1, Math.max(1, m.quiz.length), at);
    }
  };
  const turnOn = (key, at) => db.sql.prepare('UPDATE mail_automations SET active=1, enabled_at=? WHERE key=?').run(at, key);
  return { ...db, env, admin, student, call, inbox, enroll, lessons, study, finish, turnOn };
}
const messages = (s, template) => s.sql.prepare('SELECT template, status, reason, dedupe, ref, attempts FROM mail_messages WHERE template=? ORDER BY rowid').all(template);

test('Regras da jornada: só o que acontece depois da ativação, 75% uma vez, conclusão, avaliação após 2 dias e um lembrete por período parado', () => {
  const t = 1_800_000_000, on = Object.fromEntries(['retomar', 'incentivo', 'conclusao', 'avaliacao'].map(k => [k, { active: true, enabledAt: t }]));
  const base = { slug: SLUG, total: 40, done: 30, percent: 75, concluded: false, concludedAt: null, crossed75At: t + 10, lastActivity: t + 10,
    next: { id: 'm4-l1', title: 'Aula seguinte' }, approved: false, certificate: null };
  assert.deepEqual(decide(base, on, t + 20).send.map(x => x.template), ['incentivo']);
  assert.equal(decide(base, on, t + 20).nextCheck, t + 10 + IDLE, 'confere de novo quando completar 7 dias parado');
  assert.deepEqual(decide({ ...base, crossed75At: t - 10 }, on, t + 20).send, [], 'passou dos 75% antes de ligar: nada retroativo');
  const idle = decide(base, on, t + 10 + IDLE);
  assert.deepEqual(idle.send.map(x => [x.template, x.dedupe, x.ref]), [['incentivo', 'incentivo:' + SLUG, undefined], ['retomar', 'retomar:' + SLUG + ':' + (t + 10), SLUG + '|' + (t + 10)]]);
  assert.deepEqual(decide({ ...base, lastActivity: t - IDLE - 5, crossed75At: null }, on, t + 20).send, [], 'parado desde antes da ativação: sem lembrete retroativo');
  const done = { ...base, done: 40, percent: 100, concluded: true, concludedAt: t + 50, next: null };
  assert.deepEqual(decide(done, on, t + 60).send.map(x => x.template), ['conclusao'], 'concluído: parabéns, sem incentivo nem lembrete');
  assert.equal(decide(done, on, t + 60).nextCheck, t + 50 + REVIEW_WAIT);
  assert.deepEqual(decide(done, on, t + 50 + REVIEW_WAIT).send.map(x => x.template), ['conclusao', 'avaliacao']);
  assert.deepEqual(decide(done, on, t + 50 + REVIEW_WAIT, { reviewedAlready: true }).send.map(x => x.template), ['conclusao'], 'quem já avaliou não recebe o pedido');
  assert.deepEqual(decide(done, { ...on, conclusao: { active: false, enabledAt: t } }, t + 60).send, [], 'automação pausada');
});

test('Boas-vindas e lembretes de estudo saem pela fila com o setor certo, uma única vez, e respeitam pausa e avisos desligados', async () => {
  const s = await setup();
  s.enroll(s.student);
  const t0 = now() - 30 * DAY;
  for (const k of ['boasvindas', 'retomar', 'incentivo', 'conclusao', 'avaliacao']) s.turnOn(k, t0);
  s.sql.prepare('UPDATE account_credentials SET email_verified_at=? WHERE user_id=?').run(t0 + 60, s.student.id);
  // 75% das aulas há 10 dias e nada depois: incentivo (primeira passagem) e lembrete de retomada.
  const need = Math.ceil(s.lessons().length * 0.75);
  s.study(s.student, need, now() - 10 * DAY);
  let r = await scanJourneys(s.env, { limit: 5 });
  assert.deepEqual([r.agendadas, r.conferidos], [3, 1]);
  await dispatch(s.env, { limit: 10 });
  const mail = s.inbox(s.student.email);
  const pct = Math.floor(need * 100 / s.lessons().length);
  assert.deepEqual(mail.map(m => m.subject), ['Boas-vindas à NeXo Cursos', 'Você já fez ' + pct + '% do curso Excel Básico — Domínio da Rotina sem Medo de Errar',
    'Vamos retomar o curso Excel Básico — Domínio da Rotina sem Medo de Errar?']);
  assert.match(mail[0].body, /Seu cadastro na NeXo Cursos está confirmado/);
  assert.match(mail[0].body, new RegExp(SITE + '/aluno'));
  assert.doesNotMatch(mail[0].body, /descadastro/, 'boas-vindas é aviso da conta, sem descadastro');
  const next = s.lessons()[need];
  assert.match(mail[1].body, new RegExp('A próxima aula é: ' + next.title.replace(/[()]/g, '.')));
  assert.match(mail[1].body, new RegExp(SITE + '/aluno#curso/' + SLUG + '/' + next.id));
  assert.match(mail[2].body, /Faz 10 dias que você não estuda/);
  assert.match(mail[2].body, /Para não receber mais lembretes de estudo e recados da equipe por e-mail: https:\/\/nexo\.example\.test\/descadastro#[a-f0-9]{64}/);
  const from = s.sql.prepare('SELECT subject, from_email AS f, reply_to AS r FROM mail_simulated ORDER BY rowid').all();
  assert.deepEqual(from.map(m => m.r), [SUPPORT, SUPPORT, SUPPORT],
    'setores sem caixa confirmada assinam pelo Atendimento ao aluno');
  // Nova rodada sem atividade nova: nada se repete.
  r = await scanJourneys(s.env, { limit: 5 });
  assert.equal(r.agendadas, 0);
  // Conclui o curso agora: parabéns sem citar certificado (ainda não emitido); o pedido de avaliação espera 2 dias.
  s.finish(s.student, now());
  r = await scanJourneys(s.env, { limit: 5 });
  assert.equal(r.agendadas, 1);
  await dispatch(s.env, { limit: 10 });
  const done = s.inbox(s.student.email).at(-1);
  assert.equal(done.subject, 'Parabéns: você concluiu as aulas de Excel Básico — Domínio da Rotina sem Medo de Errar');
  assert.match(done.body, /A avaliação final já está liberada/);
  assert.doesNotMatch(done.body, /certificado/i, 'o certificado só é citado quando já está disponível');
  assert.equal(s.sql.prepare('SELECT next_check_at AS n FROM mail_journey_state WHERE user_id=?').get(s.student.id).n >= now() + REVIEW_WAIT - 5, true);
  // Dois dias depois (simulado): pedido de avaliação com o link que abre o formulário.
  s.sql.prepare('UPDATE learning_lessons SET completed_at=completed_at-3*86400 WHERE user_id=?').run(s.student.id);
  s.sql.prepare('UPDATE learning_activities SET completed_at=completed_at-3*86400 WHERE user_id=?').run(s.student.id);
  s.sql.prepare('UPDATE learning_quizzes SET created_at=created_at-3*86400 WHERE user_id=?').run(s.student.id);
  s.sql.prepare('UPDATE learning_position SET updated_at=updated_at-3*86400 WHERE user_id=?').run(s.student.id);
  s.sql.prepare('UPDATE mail_journey_state SET last_activity=last_activity-3*86400, next_check_at=next_check_at-3*86400 WHERE user_id=?').run(s.student.id);
  r = await scanJourneys(s.env, { limit: 5 });
  assert.equal(r.agendadas, 1);
  await dispatch(s.env, { limit: 10 });
  const ask = s.inbox(s.student.email).at(-1);
  assert.equal(ask.subject, 'Como foi o curso Excel Básico — Domínio da Rotina sem Medo de Errar?');
  assert.match(ask.body, new RegExp(SITE + '/aluno#avaliar/' + SLUG));
  assert.match(ask.body, /Toda opinião é bem-vinda, com qualquer nota/);
  assert.equal(s.inbox(s.student.email).length, 5);
  assert.deepEqual(s.sql.prepare("SELECT template, count(*) AS n FROM mail_messages WHERE user_id=? GROUP BY template ORDER BY template").all(s.student.id)
    .map(x => [x.template, x.n]), [['avaliacao', 1], ['boasvindas', 1], ['conclusao', 1], ['incentivo', 1], ['retomar', 1]]);
  // Painel: as cinco automações e o carrinho, com o que saiu nos últimos 30 dias.
  const panel = await s.call('/api/v1/admin/mail/automacoes');
  assert.equal(panel.status, 200);
  assert.deepEqual(panel.data.automations.map(a => [a.key, a.active]), [['boasvindas', true], ['retomar', true], ['incentivo', true], ['conclusao', true], ['avaliacao', true], ['carrinho', false]]);
  assert.deepEqual(panel.data.automations[0].last30, { aceito: 1 });
  assert.equal(panel.data.webhook.url, SITE + '/api/v1/mail/eventos');
  // O aluno não vê nem muda as automações.
  assert.equal((await s.call('/api/v1/admin/mail/automacoes', undefined, s.student.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/mail/automacoes/retomar', { ativa: false }, s.student.cookie)).status, 403);
});

test('No envio a situação é conferida de novo: voltou a estudar, pausa e avisos desligados descartam a mensagem com o motivo', async () => {
  const s = await setup();
  s.enroll(s.student);
  s.turnOn('retomar', now() - 30 * DAY);
  s.study(s.student, 3, now() - 9 * DAY);
  await scanJourneys(s.env);
  assert.equal(messages(s, 'retomar').length, 1);
  // Antes do envio, o aluno volta a estudar: o lembrete daquele período não sai.
  s.study(s.student, 4, now() - 60);
  await dispatch(s.env, { limit: 5 });
  assert.deepEqual(messages(s, 'retomar').map(m => [m.status, m.reason]), [['ignorado', 'o aluno voltou a estudar']]);
  assert.equal(s.inbox(s.student.email).length, 0);
  // Novo período parado: outro lembrete, que fica na fila e é descartado ao pausar a automação.
  s.sql.prepare('UPDATE learning_lessons SET completed_at=? WHERE user_id=?').run(now() - 8 * DAY, s.student.id);
  s.sql.prepare('UPDATE learning_position SET updated_at=? WHERE user_id=?').run(now() - 8 * DAY, s.student.id);
  await scanJourneys(s.env);
  assert.equal(messages(s, 'retomar').length, 2);
  assert.equal((await s.call('/api/v1/admin/mail/automacoes/retomar', { ativa: false })).data.automation.active, false);
  await dispatch(s.env, { limit: 5 });
  assert.deepEqual(messages(s, 'retomar').at(-1).status + ' · ' + messages(s, 'retomar').at(-1).reason, 'ignorado · automação pausada');
  // Ligada de novo, a contagem recomeça: o período parado anterior não gera mensagem retroativa.
  assert.equal((await s.call('/api/v1/admin/mail/automacoes/retomar', { ativa: true })).data.automation.active, true);
  s.sql.prepare('UPDATE learning_position SET updated_at=? WHERE user_id=?').run(now() - 8 * DAY - 30, s.student.id);
  assert.equal((await scanJourneys(s.env)).agendadas, 0);
  // Avisos de matrícula desligados pelo aluno: lembrete de estudo descartado.
  const other = await s.identity('student', 'outro@example.invalid', 'Bruno Lima Costa');
  s.enroll(other);
  s.sql.prepare('INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email) VALUES (?,1,1,0,0)').run(other.id);
  s.study(other, Math.ceil(s.lessons().length * 0.75), now() - 60);
  s.turnOn('incentivo', now() - DAY);
  await scanJourneys(s.env, { limit: 5 });
  await dispatch(s.env, { limit: 5 });
  assert.deepEqual(messages(s, 'incentivo').map(m => [m.status, m.reason]), [['ignorado', 'avisos desligados pelo aluno']]);
  assert.deepEqual(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action IN ('mail.automation.on','mail.automation.off')").get().n, 2);
});

test('Homologação com provedor real: só a equipe e a lista de testes recebem; os demais ficam registrados sem envio', async () => {
  const s = await setup({ NEXO_ENV: 'homologacao', MAIL_MODE: undefined, MAIL_FROM: 'acesso@nexocursos.net.br', RESEND_API_KEY: 're_' + 'x'.repeat(24) });
  const tester = await s.identity('student', 'caixa.teste@example.org', 'Caixa de Teste');
  for (const u of [s.student, tester]) { s.enroll(u); s.study(u, 2, now() - 8 * DAY); }
  s.turnOn('retomar', now() - DAY);
  const r = await scanJourneys(s.env, { limit: 5 });
  assert.deepEqual([r.agendadas, r.ignoradas], [1, 1]);
  assert.deepEqual(s.sql.prepare("SELECT u.email, m.status, m.reason FROM mail_messages m JOIN users u ON u.id=m.user_id ORDER BY u.email").all()
    .map(x => [x.email, x.status, x.reason]), [['aluna@example.invalid', 'ignorado', 'homologação: destinatário fora da lista de testes'], ['caixa.teste@example.org', 'pendente', null]]);
  // O Resend também recusa, antes de chamar a API, qualquer endereço fora da lista (inclusive códigos de acesso).
  const real = globalThis.fetch, calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, headers: init.headers, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ id: 're-' + calls.length }), { status: 200 }); };
  try {
    const refused = await transport(s.env, { to: 'cliente@example.com', subject: 'Código', text: 'x' });
    assert.deepEqual([refused.status, refused.errorCode, refused.restricted, calls.length], ['failed', 'E_RECIPIENT_TEST_LIST', true, 0]);
    await dispatch(s.env, { limit: 5 });
    assert.equal(calls.length, 1);
    const m = s.sql.prepare("SELECT id, status, provider_id AS pid, sent_at AS sentAt, attempts FROM mail_messages WHERE status <> 'ignorado'").get();
    assert.deepEqual([m.status, m.pid, m.attempts], ['aceito', 're-1', 1]);
    assert.ok(m.sentAt >= now() - 5);
    // A chave de idempotência acompanha a mensagem (com link novo a cada tentativa, acompanha também a tentativa).
    assert.equal(calls[0].headers['Idempotency-Key'], 'nexo-' + m.id + '-t1');
    assert.equal(idempotencyKey({ id: 'abc', template: 'pagamento', attempts: 2 }), 'nexo-abc', 'aviso sem link novo: mesma chave em todas as tentativas');
  } finally { globalThis.fetch = real; }
});

test('Reserva antes do envio: duas rotinas ao mesmo tempo não enviam a mesma mensagem; reserva esquecida volta à fila', async () => {
  const s = await setup();
  s.enroll(s.student);
  s.turnOn('boasvindas', now() - DAY);
  s.sql.prepare('UPDATE account_credentials SET email_verified_at=? WHERE user_id=?').run(now() - 60, s.student.id);
  await scanJourneys(s.env);
  const [a, b] = await Promise.all([dispatch(s.env, { limit: 5 }), dispatch(s.env, { limit: 5 })]);
  assert.equal(a.aceito + b.aceito, 1);
  assert.equal(s.inbox(s.student.email).length, 1);
  // Uma mensagem presa em "enviando" há mais de 10 minutos (rotina interrompida) volta para a fila.
  const id = randomUUID();
  s.sql.prepare("INSERT INTO mail_messages(id,template,user_id,ref,dedupe,status,updated_at) VALUES (?,'boasvindas',?,NULL,?,'enviando',unixepoch()-900)").run(id, s.admin.id, 'boasvindas:x');
  await dispatch(s.env, { limit: 5 });
  assert.equal(s.sql.prepare('SELECT status FROM mail_messages WHERE id=?').get(id).status, 'aceito', 'voltou à fila e saiu na rodada seguinte');
  assert.equal(s.inbox(s.admin.email).length, 1);
});

test('Retorno do provedor: assinatura conferida, repetição descartada, entrega, devolução definitiva bloqueia o endereço e reclamação descadastra', async () => {
  const secret = 'whsec_' + Buffer.from('segredo-de-teste-do-webhook-nexo').toString('base64');
  const s = await setup({ RESEND_WEBHOOK_SECRET: secret });
  const ids = {};
  for (const [k, email] of [['a', s.student.email], ['b', 'bruno@example.invalid'], ['c', 'carla@example.invalid']]) {
    const u = k === 'a' ? s.student : await s.identity('student', email, 'Pessoa ' + k.toUpperCase() + ' Silva');
    ids[k] = randomUUID();
    s.sql.prepare("INSERT INTO mail_messages(id,template,user_id,status,provider,provider_id,sent_at) VALUES (?,'pagamento',?,'aceito','resend',?,unixepoch())").run(ids[k], u.id, 're-' + k);
  }
  const post = async (type, data, { id = randomUUID(), ts = now(), sig = null } = {}) => {
    const body = JSON.stringify({ type, created_at: new Date().toISOString(), data });
    return s.call('/api/v1/mail/eventos', body, undefined, { 'svix-id': id, 'svix-timestamp': String(ts), 'svix-signature': sig ?? 'v1,' + await signature(secret, id, ts, body) });
  };
  assert.equal((await post('email.delivered', { email_id: 're-a' }, { sig: 'v1,assinaturaerrada' })).status, 401);
  assert.equal((await post('email.delivered', { email_id: 're-a' }, { ts: now() - 600 })).status, 401, 'fora da janela de 5 minutos');
  const id = randomUUID();
  assert.deepEqual((await post('email.delivered', { email_id: 're-a' }, { id })).data, { status: 'aplicado' });
  assert.deepEqual((await post('email.delivered', { email_id: 're-a' }, { id })).data, { status: 'repetido' });
  assert.deepEqual((await post('email.bounced', { email_id: 're-b', to: ['bruno@example.invalid'], bounce: { type: 'Permanent' } })).data, { status: 'aplicado' });
  assert.deepEqual((await post('email.complained', { email_id: 're-c', to: ['carla@example.invalid'] })).data, { status: 'aplicado' });
  assert.deepEqual((await post('email.opened', { email_id: 're-a' })).data, { status: 'ignorado' }, 'aberturas não são registradas');
  assert.deepEqual((await post('email.delivered', { email_id: 're-desconhecido' })).data, { status: 'sem_mensagem' });
  assert.deepEqual(['a', 'b', 'c'].map(k => s.sql.prepare('SELECT status, reason FROM mail_messages WHERE id=?').get(ids[k])).map(m => m.status + (m.reason ? ' · ' + m.reason : '')),
    ['entregue', 'devolvido · devolução definitiva', 'reclamacao · marcada como spam pelo destinatário']);
  assert.deepEqual(s.sql.prepare('SELECT email, reason FROM mail_suppressions ORDER BY email').all().map(r => [r.email, r.reason]),
    [['bruno@example.invalid', 'devolucao'], ['carla@example.invalid', 'reclamacao']]);
  const carla = s.sql.prepare("SELECT o.offers, o.notes FROM mail_optout o JOIN users u ON u.id=o.user_id WHERE u.email='carla@example.invalid'").get();
  assert.deepEqual([carla.offers, carla.notes], [0, 0]);
  // O cálculo da cota continua contando as mensagens entregues, devolvidas e com reclamação.
  const templates = await s.call('/api/v1/admin/mail/templates');
  assert.equal(templates.data.quota.used.day, 3);
  // Endereço bloqueado não recebe nada, nem aviso da conta; a equipe vê a lista mascarada e libera.
  const blocked = await transport(s.env, { to: 'bruno@example.invalid', subject: 'Aviso', text: 'Texto' });
  assert.deepEqual([blocked.status, blocked.errorCode], ['failed', 'E_RECIPIENT_SUPPRESSED']);
  const list = await s.call('/api/v1/admin/mail/bloqueios');
  assert.deepEqual(list.data.blocked.map(b => b.destination).sort(), ['br•••@example.invalid', 'ca•••@example.invalid']);
  assert.ok(list.data.blocked.every(b => /^[a-f0-9]{64}$/.test(b.id) && !JSON.stringify(b).includes('bruno@')));
  const bruno = list.data.blocked.find(b => b.destination.startsWith('br'));
  assert.equal((await s.call('/api/v1/admin/mail/bloqueios/' + bruno.id + '/liberar', {}, s.student.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/mail/bloqueios/' + bruno.id + '/liberar', {})).status, 200);
  assert.equal((await transport(s.env, { to: 'bruno@example.invalid', subject: 'Aviso', text: 'Texto' })).status, 'sent');
  // Sem o segredo configurado, nada é processado.
  const plain = await setup();
  assert.equal((await plain.call('/api/v1/mail/eventos', '{}', undefined, { 'svix-id': 'x', 'svix-timestamp': String(now()), 'svix-signature': 'v1,x' })).status, 503);
  assert.equal(await verified({ RESEND_WEBHOOK_SECRET: secret }, new Headers({}), '{}'), false);
});

test('Histórico filtrado por período (datas de Brasília) e pelas situações novas', async () => {
  const s = await setup();
  const at = d => Math.floor(Date.parse(d + 'T12:00:00-03:00') / 1000);
  for (const [d, status] of [['2026-12-10', 'entregue'], ['2026-12-15', 'devolvido'], ['2026-12-18', 'aceito']])
    s.sql.prepare("INSERT INTO mail_messages(id,template,user_id,status,created_at,updated_at) VALUES (?,'pagamento',?,?,?,?)").run(randomUUID(), s.student.id, status, at(d), at(d));
  const list = async q => (await s.call('/api/v1/admin/mail/registro?' + new URLSearchParams(q))).data.messages.map(m => m.status);
  assert.deepEqual(await list({ desde: '2026-12-12', ate: '2026-12-18' }), ['aceito', 'devolvido']);
  assert.deepEqual(await list({ desde: '2026-12-10', ate: '2026-12-10' }), ['entregue']);
  assert.deepEqual(await list({ situacao: 'devolvido' }), ['devolvido']);
});

test('Migração 0047 reversível: guarda automações, eventos, bloqueios e mensagens da jornada; devolve as situações anteriores e aplica de novo', async () => {
  const s = await setup();
  s.turnOn('retomar', now());
  const keep = randomUUID();
  s.sql.prepare("INSERT INTO mail_messages(id,template,user_id,status,provider,provider_id) VALUES (?,'pagamento',?,'entregue','resend','re-9')").run(keep, s.student.id);
  s.sql.prepare("INSERT INTO mail_messages(id,template,user_id,status,dedupe) VALUES (?,'retomar',?,'pendente','retomar:x')").run(randomUUID(), s.student.id);
  s.sql.prepare("INSERT INTO mail_webhook_events(id,type,provider_id,outcome) VALUES ('evt-1','email.bounced','re-9','aplicado')").run();
  s.sql.prepare("INSERT INTO mail_suppressions(email,reason,event_id) VALUES ('x@example.invalid','devolucao','evt-1')").run();
  s.sql.exec(readFileSync('database/rollback/0047_mail_journeys.down.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT status FROM mail_messages WHERE id=?').get(keep).status, 'aceito');
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM mail_messages WHERE template='retomar'").get?.()?.n ?? 0, 0);
  for (const t of ['mail_automations_0047', 'mail_webhook_events_0047', 'mail_suppressions_0047', 'mail_templates_0047'])
    assert.ok(s.sql.prepare('SELECT count(*) AS n FROM ' + t).get().n >= 1, t);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM mail_messages_0047 WHERE template='retomar'").get().n, 1);
  assert.deepEqual(s.sql.prepare('PRAGMA foreign_key_check').all(), []);
  s.sql.exec(readFileSync('database/migrations/0047_mail_journeys.sql', 'utf8'));
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM mail_templates WHERE key IN ('boasvindas','retomar','incentivo','conclusao','avaliacao')").get().n, 5);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_automations WHERE active=0').get().n, 5, 'reaplicada, tudo começa desligado de novo');
});

test('Campanha agendada em horário de Brasília: entra na fila com o horário, não sai antes, respeita o descadastro feito depois e conclui', async () => {
  const s = await setup();
  const brt = secs => new Date((now() + secs) * 1000 - 3 * 3600e3).toISOString().slice(0, 16);
  const draft = await s.call('/api/v1/admin/mail/campanhas', { kind: 'recado', subject: 'Aula ao vivo na sexta', body: 'Olá, {{nome}}. Teremos uma aula ao vivo.', audience: 'aluno', target: s.student.email });
  assert.equal(draft.status, 201);
  assert.equal((await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 1, agendar: brt(60) })).status, 400, 'menos de 5 minutos à frente');
  assert.match((await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 1, agendar: brt(70 * 86400) })).data.error, /até 60 dias/);
  const sent = await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 1, agendar: brt(2 * 86400) });
  assert.deepEqual([sent.status, sent.data.status, sent.data.pending], [200, 'agendada', 1]);
  const at = sent.data.scheduledAt;
  assert.ok(Math.abs(at - (now() + 2 * 86400)) < 90, 'horário de Brasília convertido');
  assert.equal(s.sql.prepare('SELECT next_at AS n FROM mail_messages WHERE campaign_id=?').get(draft.data.id).n, at);
  await dispatch(s.env, { limit: 10 });
  assert.equal(s.inbox(s.student.email).length, 0, 'nada sai antes do horário');
  const list = await s.call('/api/v1/admin/mail/campanhas');
  assert.equal(list.data.campaigns[0].scheduledAt, at);
  // O aluno se descadastra dos recados depois do agendamento: na hora, a mensagem é descartada com o motivo.
  s.sql.prepare('INSERT INTO mail_optout(user_id,offers,notes) VALUES (?,1,0)').run(s.student.id);
  s.sql.prepare('UPDATE mail_messages SET next_at=unixepoch()-1 WHERE campaign_id=?').run(draft.data.id);
  await dispatch(s.env, { limit: 10 });
  assert.deepEqual({ ...s.sql.prepare('SELECT status, reason FROM mail_messages WHERE campaign_id=?').get(draft.data.id) }, { status: 'ignorado', reason: 'descadastrado de recados' });
  const { finishCampaigns } = await import('../services/api/mail-center.mjs');
  await finishCampaigns(s.DB);
  assert.equal(s.sql.prepare('SELECT status FROM mail_campaigns WHERE id=?').get(draft.data.id).status, 'concluida');
  // Agendada e cancelada antes da hora: todas as mensagens são descartadas.
  const bia = await s.identity('student', 'bia@example.invalid', 'Bia Ramos Lima');
  const other = await s.call('/api/v1/admin/mail/campanhas', { kind: 'recado', subject: 'Outro recado', body: 'Olá, {{nome}}. Outro recado.', audience: 'aluno', target: bia.email });
  assert.equal((await s.call('/api/v1/admin/mail/campanhas/' + other.data.id + '/enviar', { confirm: 1, agendar: brt(86400) })).data.status, 'agendada');
  assert.equal((await s.call('/api/v1/admin/mail/campanhas/' + other.data.id + '/cancelar', {})).data.status, 'cancelada');
  assert.deepEqual({ ...s.sql.prepare('SELECT status, reason FROM mail_messages WHERE campaign_id=?').get(other.data.id) }, { status: 'ignorado', reason: 'campanha cancelada' });
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='mail.campaign.schedule'").get().n, 2);
});
