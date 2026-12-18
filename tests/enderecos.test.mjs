// Prioridade 04 e 01: endereços separados na produção. Site e Área do Aluno no domínio, Administração em admin.<domínio>.
// A sessão é presa ao endereço (cookie __Host-): a equipe não entra pelo site e o aluno não entra pela Administração.
// Na homologação (sem ADMIN_HOST) todas as áreas continuam no mesmo endereço.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

const SITE = 'https://nexo.example.test', ADMIN = 'https://admin.nexo.example.test';
async function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', ...extra };
  const call = async (base, path, body, cookie) => {
    const headers = { 'CF-Connecting-IP': '203.0.113.20' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const r = await worker.fetch(new Request(base + path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const set = r.headers.getSetCookie();
    return { status: r.status, data: await r.json(), cookie: set.find(c => c.startsWith('__Host-nexo='))?.split(';')[0],
      challenge: set.find(c => c.startsWith('__Host-nexo-desafio='))?.split(';')[0] };
  };
  const lastCode = to => db.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to)
    .map(m => m.body.match(/\n\n(\d{6})\n\n/)?.[1]).filter(Boolean).at(-1);
  const signIn = async (base, who) => {
    const first = await call(base, '/api/v1/account/login', { email: who.email, password: who.password });
    if (first.status !== 202) return first;
    return call(base, '/api/v1/account/code', { code: lastCode(who.email) }, first.challenge);
  };
  return { ...db, env, call, signIn, admin: await db.identity('admin'), student: await db.identity('student') };
}

test('Produção: a equipe entra só pelo endereço da Administração e o aluno só pelo site', async () => {
  const s = await setup({ ADMIN_HOST: 'admin.nexo.example.test' });
  // Equipe no site: recusada depois da senha correta, sem enviar código.
  const wrongAdmin = await s.signIn(SITE, s.admin);
  assert.equal(wrongAdmin.status, 403);
  assert.match(wrongAdmin.data.error, /endereço da Administração/);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_simulated WHERE to_email=?').get(s.admin.email).n, 0);
  // Aluno na Administração: recusado.
  const wrongStudent = await s.signIn(ADMIN, s.student);
  assert.equal(wrongStudent.status, 403);
  assert.match(wrongStudent.data.error, /exclusivo da equipe/);
  // Cada um no próprio endereço: entra.
  const admin = await s.signIn(ADMIN, s.admin);
  assert.equal(admin.status, 200);
  const student = await s.signIn(SITE, s.student);
  assert.equal(student.status, 200);
  assert.equal((await s.call(ADMIN, '/api/v1/admin/overview', undefined, admin.cookie)).status, 200);
  assert.equal((await s.call(SITE, '/api/v1/me', undefined, student.cookie)).status, 200);
  // A API da equipe não responde no domínio do site, nem com a sessão administrativa.
  assert.equal((await s.call(SITE, '/api/v1/admin/overview', undefined, admin.cookie)).status, 404);
  // Sessão de aluno levada ao endereço da Administração (ou o contrário) não abre a área.
  assert.equal((await s.call(ADMIN, '/api/v1/me', undefined, student.cookie)).status, 403);
  assert.equal((await s.call(SITE, '/api/v1/me', undefined, admin.cookie)).status, 403);
});

test('Homologação e testes: sem ADMIN_HOST, todas as áreas no mesmo endereço', async () => {
  const s = await setup();
  const admin = await s.signIn(SITE, s.admin);
  assert.equal(admin.status, 200);
  assert.equal((await s.call(SITE, '/api/v1/admin/overview', undefined, admin.cookie)).status, 200);
  const student = await s.signIn(SITE, s.student);
  assert.equal(student.status, 200);
});

test('Sair invalida a sessão no servidor e duas contas não enxergam os dados uma da outra', async () => {
  const s = await setup();
  const other = await s.identity('student', 'outra@example.invalid', 'Outra Pessoa');
  const one = await s.signIn(SITE, s.student), two = await s.signIn(SITE, other);
  const me1 = await s.call(SITE, '/api/v1/me', undefined, one.cookie), me2 = await s.call(SITE, '/api/v1/me', undefined, two.cookie);
  assert.equal(me1.data.id, s.student.id);
  assert.equal(me2.data.id, other.id);
  assert.notEqual(one.cookie, two.cookie);
  assert.equal((await s.call(SITE, '/api/v1/logout', {}, one.cookie)).status, 200);
  // O cookie antigo, mesmo guardado, não abre mais nada; a outra conta continua ativa.
  assert.equal((await s.call(SITE, '/api/v1/me', undefined, one.cookie)).status, 401);
  assert.equal((await s.call(SITE, '/api/v1/me', undefined, two.cookie)).status, 200);
  const row = s.sql.prepare('SELECT count(*) AS n FROM sessions WHERE user_id=? AND revoked_at IS NOT NULL').get(s.student.id);
  assert.ok(row.n >= 1);
});
