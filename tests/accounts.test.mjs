import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { passwordProblem, normalizeEmail } from '../services/api/accounts.mjs';

const origin = 'https://example.test';
function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', ...extra };
  const call = async (path, body, cookie, ip = '203.0.113.10') => {
    const headers = { 'CF-Connecting-IP': ip };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await worker.fetch(new Request(origin + path, {
      method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body)
    }), env);
    return { status: response.status, data: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  };
  const mail = to => db.sql.prepare('SELECT subject,body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
  const link = (to, path) => mail(to).map(m => m.body.match(new RegExp(path + '#([a-f0-9]{64})'))?.[1]).filter(Boolean).at(-1);
  return { ...db, env, call, mail, link };
}
const account = { name: 'Ana Teste', email: 'Ana.Teste@Example.Invalid ', password: 'planilha2026x', acceptTerms: true };

test('Cadastro cria aluno não confirmado, e a confirmação de uso único libera a entrada', async () => {
  const s = setup();
  assert.equal((await s.call('/api/v1/account/register', account)).status, 202);
  const user = s.sql.prepare("SELECT id,role FROM users WHERE email='ana.teste@example.invalid'").get();
  assert.equal(user.role, 'student');
  const login = { email: 'ana.teste@example.invalid', password: account.password };
  const early = await s.call('/api/v1/account/login', login);
  assert.equal(early.status, 403);
  assert.equal(early.data.code, 'unverified');
  const token = s.link('ana.teste@example.invalid', '/confirmar-email');
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM account_tokens WHERE token_hash=?').get(token).n, 0, 'só o hash fica guardado');
  assert.equal((await s.call('/api/v1/account/verify', { token })).status, 200);
  assert.equal((await s.call('/api/v1/account/verify', { token })).status, 400, 'link não pode ser reutilizado');
  const ok = await s.call('/api/v1/account/login', login);
  assert.equal(ok.status, 200);
  const me = await s.call('/api/v1/me', undefined, ok.cookie);
  assert.deepEqual(me.data, { id: user.id, role: 'student', name: 'Ana Teste' });
  const actions = s.sql.prepare('SELECT action FROM audit_events WHERE entity_id=? ORDER BY rowid').all(user.id).map(r => r.action);
  assert.deepEqual(actions, ['account.register', 'account.verify', 'account.login']);
});

test('E-mail já usado recebe aviso, sem nova conta, sem senha para administrador e com a mesma resposta', async () => {
  const s = setup();
  const admin = await s.identity('admin', 'equipe@example.invalid');
  const response = await s.call('/api/v1/account/register', { ...account, email: 'equipe@example.invalid' });
  assert.equal(response.status, 202);
  assert.deepEqual(response.data, { status: 'pending' });
  assert.equal(s.sql.prepare('SELECT count(*) n FROM users').get().n, 1);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM account_credentials').get().n, 0);
  assert.match(s.mail('equipe@example.invalid')[0].subject, /já tem cadastro/);
  assert.throws(() => s.sql.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at)
    VALUES (?,?,?,?,100000,unixepoch())`).run(admin.id, 'Equipe', 'a'.repeat(64), 'b'.repeat(32)), /apenas para alunos/);
  assert.equal((await s.call('/api/v1/account/login', { email: 'equipe@example.invalid', password: account.password })).status, 401);
});

test('Validação do cadastro indica o campo e exige aceite dos termos', async () => {
  const s = setup();
  for (const [change, field] of [[{ email: 'sem-arroba' }, 'email'], [{ name: 'A' }, 'name'],
    [{ password: 'curta1' }, 'password'], [{ password: 'somenteletrasaqui' }, 'password'],
    [{ password: 'ana.teste2026' }, 'password'], [{ acceptTerms: false }, 'acceptTerms']]) {
    const r = await s.call('/api/v1/account/register', { ...account, ...change });
    assert.equal(r.status, 400, JSON.stringify(change));
    assert.equal(r.data.field, field);
  }
  assert.equal(s.sql.prepare('SELECT count(*) n FROM users').get().n, 0);
  assert.equal(passwordProblem('Senha forte 123'), null);
  assert.equal(normalizeEmail('  X@Y.COM '), 'x@y.com');
});

test('Cinco senhas erradas bloqueiam o e-mail por 15 minutos, mesmo com a senha certa', async () => {
  const s = setup();
  await s.call('/api/v1/account/register', account);
  await s.call('/api/v1/account/verify', { token: s.link('ana.teste@example.invalid', '/confirmar-email') });
  for (let i = 0; i < 5; i++)
    assert.equal((await s.call('/api/v1/account/login', { email: 'ana.teste@example.invalid', password: 'errada12345' })).status, 401);
  const r = await s.call('/api/v1/account/login', { email: 'ana.teste@example.invalid', password: account.password });
  assert.equal(r.status, 429);
  assert.equal(r.cookie, undefined);
});

test('Cadastros repetidos do mesmo IP são limitados', async () => {
  const s = setup();
  const results = [];
  for (let i = 0; i < 12; i++) results.push((await s.call('/api/v1/account/register', { ...account, email: `a${i}@example.invalid` })).status);
  assert.deepEqual(results.slice(0, 10), Array(10).fill(202));
  assert.deepEqual(results.slice(10), [429, 429]);
});

test('Redefinição de senha é genérica, de uso único e encerra as sessões abertas', async () => {
  const s = setup();
  await s.call('/api/v1/account/register', account);
  await s.call('/api/v1/account/verify', { token: s.link('ana.teste@example.invalid', '/confirmar-email') });
  const old = await s.call('/api/v1/account/login', { email: 'ana.teste@example.invalid', password: account.password });
  const unknown = await s.call('/api/v1/account/forgot', { email: 'ninguem@example.invalid' });
  const known = await s.call('/api/v1/account/forgot', { email: 'ana.teste@example.invalid' });
  assert.deepEqual([unknown.status, unknown.data], [known.status, known.data]);
  assert.equal(s.mail('ninguem@example.invalid').length, 0);
  const token = s.link('ana.teste@example.invalid', '/redefinir-senha');
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'curta' })).status, 400);
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'novaSenha2027' })).status, 200);
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'outraSenha2028' })).status, 400);
  assert.equal((await s.call('/api/v1/me', undefined, old.cookie)).status, 401, 'sessão antiga encerrada');
  assert.equal((await s.call('/api/v1/account/login', { email: 'ana.teste@example.invalid', password: account.password })).status, 401);
  assert.equal((await s.call('/api/v1/account/login', { email: 'ana.teste@example.invalid', password: 'novaSenha2027' })).status, 200);
});

test('Sem provedor de e-mail configurado o cadastro e a recuperação ficam fechados', async () => {
  for (const extra of [{ MAIL_MODE: undefined }, { NEXO_ENV: 'production' }]) {
    const s = setup(extra);
    assert.equal((await s.call('/api/v1/account/register', account)).status, 503);
    assert.equal((await s.call('/api/v1/account/forgot', { email: 'ana@example.invalid' })).status, 503);
    assert.equal(s.sql.prepare('SELECT count(*) n FROM users').get().n, 0);
  }
});

test('Caixa de saída simulada é exclusiva da equipe', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const student = await s.identity('student');
  await s.call('/api/v1/account/register', account);
  const staff = await s.call('/api/v1/login', { code: admin.code });
  const pupil = await s.call('/api/v1/login', { code: student.code });
  assert.equal((await s.call('/api/v1/admin/mail', undefined, pupil.cookie)).status, 403);
  const list = await s.call('/api/v1/admin/mail', undefined, staff.cookie);
  assert.equal(list.status, 200);
  assert.equal(list.data.items[0].to_email, 'ana.teste@example.invalid');
});
