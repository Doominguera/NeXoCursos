import { test } from 'node:test';
import assert from 'node:assert/strict';
import { database } from './support/database.mjs';
import { support } from '../services/api/support.mjs';
import worker from '../services/api/worker.mjs';

const requestId = () => crypto.randomUUID();
const ticket = () => ({ subject: 'Atividades', message: 'Como acompanhar a atividade?', requestId: requestId() });
const reply = (revision = 1) => ({ revision, requestId: requestId(), action: 'reply', message: 'Em Meus cursos.' });
const close = revision => ({ revision, requestId: requestId(), action: 'close' });

async function setup(t) {
  const { DB, sql, identity, offer } = database();
  t.after(() => {
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    sql.close();
  });
  const admin = await identity('admin');
  const student = await identity('student');
  const other = await identity('student', 'outro@example.invalid');
  const env = { DB, NEXO_ENV: 'test' };
  const url = 'https://qa.example.invalid/api/v1/';
  const send = async (user, path, data, config = env) => {
    const req = new Request(url + path, data ? { method: 'POST', body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json' } } : {});
    const res = await support(req, config, user);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    return { status: res.status, ...await res.json() };
  };
  const open = () => send(student, 'support', ticket());
  return { admin, student, other, env, url, send, open, sql, offer };
}

test('Atendimento e contatos exigem sessão, homologação e perfil correto', async t => {
  const { env, url, admin, student, send } = await setup(t);
  for (const path of ['support','admin/contacts']) {
    assert.equal((await worker.fetch(new Request(url + path), env)).status, 401);
    assert.equal((await send(admin, path, null, { ...env, NEXO_ENV: 'production' })).status, 404);
  }
  assert.equal((await send(student, 'admin/contacts')).status, 403);
  assert.equal((await send(admin, 'support', ticket())).status, 403);
  assert.equal((await send(admin, 'admin/contacts', {})).status, 405);
});

test('Atendimento limita os campos, impede atribuir outro autor e rejeita corpo excessivo', async t => {
  const { send, student, sql } = await setup(t);
  for (const patch of [{ message: ' ' }, { message: 'a'.repeat(13000) }, { requestId: '..' },
    { subject: 'a\nb' }, { subject: 'a'.repeat(101) }, { role: 'admin' }, { action: 'close' }]) {
    assert.equal((await send(student, 'support', { ...ticket(), ...patch })).status, 400);
  }
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM support_events').get().n, 0);
});

test('Chamado pertence ao aluno da sessão e só a equipe vê o contato', async t => {
  const { send, student, other, admin, open, sql } = await setup(t);
  const { id } = await open();
  const path = 'support/' + id;
  assert.deepEqual((await send(other, 'support')).items, []);
  for (const body of [null, reply(), close(1)]) assert.equal((await send(other, path, body)).status, 404);
  assert.equal((await send(student, 'support')).items[0].contact, null);
  assert.equal((await send(admin, 'support')).items[0].contact, 'student@example.invalid');
  assert.throws(() => sql.prepare(`INSERT INTO support_events
    (id,ticket_id,revision,actor_id,author,request_id,action,message)
    VALUES (?,?,2,?,'student',?,'reply','falsa')`).run(requestId(), id, other.id, requestId()));
  assert.equal((await send(admin, path)).items.length, 1);
});

test('Repetir criação ou resposta em paralelo registra uma única ação e uma auditoria', async t => {
  const { student, admin, sql, send } = await setup(t);
  const input = ticket();
  const both = (who, path, data) => Promise.all([send(who, path, data), send(who, path, data)]);
  const pair = await both(student, 'support', input);
  assert.deepEqual(pair.map(x => x.status).sort(), [200,201]);
  assert.equal(pair[0].id, pair[1].id);
  assert.equal((await send(student, 'support', { ...input, message: 'outra' })).status, 409);
  const path = 'support/' + pair[0].id;
  assert.deepEqual((await both(admin, path, reply())).map(x => x.status).sort(), [200,201]);
  assert.equal((await send(student, path)).thread.status, 'answered');
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action LIKE 'support.%'").get().n, 2);
});

test('Concorrência entre atendentes, resposta do aluno e encerramento preservam o histórico', async t => {
  const { admin, student, sql, open, send } = await setup(t);
  const path = 'support/' + (await open()).id;
  const results = await Promise.all([send(admin, path, reply()), send(admin, path, reply())]);
  assert.deepEqual(results.map(x => x.status).sort(), [201,409]);
  assert.equal((await send(student, path, reply(2))).status, 201);
  assert.equal((await send(admin, path)).thread.status, 'waiting_staff');
  assert.equal((await send(admin, path, close(2))).status, 409);
  assert.equal((await send(student, path, close(3))).status, 201);
  assert.equal((await send(admin, path, reply(4))).status, 409);
  assert.equal((await send(admin, path)).thread.status, 'closed');
  assert.throws(() => sql.exec("UPDATE support_events SET message='editada'"));
  assert.throws(() => sql.exec('DELETE FROM support_events'));
});

test('Indicadores por aluno não multiplicam pedidos por chamados ou matrículas', async t => {
  const { admin, student, sql, open, send, offer } = await setup(t);
  const first = await open();
  await open();
  const version = offer();
  sql.prepare("INSERT INTO enrollments VALUES ('e',?,?)").run(student.id, version);
  sql.prepare(`INSERT INTO financial_orders (id,user_id,version_id,provider,reference,amount_cents)
    VALUES ('p',?,?,'pix_test','qa',2000)`).run(student.id, version);
  const read = async () => (await send(admin, 'admin/contacts')).items.find(x => x.id === student.id);
  const entry = { id: student.id, email: 'student@example.invalid', enrollments: 1, pending: 1, waiting: 2 };
  assert.deepEqual(await read(), entry);
  await send(admin, 'support/' + first.id, reply());
  assert.deepEqual(await read(), { ...entry, waiting: 1 });
});

test('Fila e mensagens têm paginação ordenada, sem omissões na mudança de página', async t => {
  const { admin, student, open, send } = await setup(t);
  for (let i = 0; i < 51; i++) await open();
  const first = await send(admin, 'support');
  const next = await send(admin, 'support?cursor=' + first.next);
  assert.equal(first.items.length, 50);
  assert.equal(next.next, null);
  assert.equal(new Set([...first.items, ...next.items].map(r => r.id)).size, 51);
  const path = 'support/' + next.items[0].id;
  for (let i = 1; i <= 50; i++) await send(admin, path, reply(i));
  const recent = await send(student, path);
  assert.equal(recent.items.length, 50);
  const older = await send(student, path + '?cursor=' + recent.next);
  assert.deepEqual(older.items.map(r => r.action), ['open']);
  assert.equal((await send(student, 'support?cursor=-1')).status, 400);
});
