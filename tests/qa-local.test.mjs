// QA local de ponta a ponta, sem convites: a equipe entra com senha e código do e-mail, cadastra curso e aluno,
// o aluno cria a senha pelo cadastro, e as permissões são conferidas no servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

test('QA local: administração com senha e código, aluno pelo cadastro, sessões e RBAC', async () => {
  const s = database();
  try {
    const env = { DB: s.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated' };
    const call = async (path, method = 'GET', body, cookie) => {
      const r = await worker.fetch(new Request('https://qa.example.invalid/api/v1/' + path, { method,
        headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}) }), env);
      const set = r.headers.getSetCookie();
      return { status: r.status, data: await r.json(), session: set.find(c => c.startsWith('__Host-nexo='))?.split(';')[0],
        challenge: set.find(c => c.startsWith('__Host-nexo-desafio='))?.split(';')[0] };
    };
    const code = to => s.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC LIMIT 1').get(to).body.match(/\n\n(\d{6})\n\n/)[1];
    const admin = await s.identity('admin', 'equipe@example.invalid');
    const step = await call('account/login', 'POST', { email: admin.email, password: admin.password });
    assert.equal(step.status, 202);
    const entered = await call('account/code', 'POST', { code: code(admin.email) }, step.challenge);
    assert.deepEqual([entered.status, entered.data.role], [200, 'admin']);
    const cookie = entered.session;
    assert.equal((await call('admin/courses', 'POST', { title: 'Curso QA' }, cookie)).status, 201);
    const created = await call('admin/students', 'POST', { email: 'student@example.invalid' }, cookie);
    assert.equal(created.status, 201);
    // O aluno cadastrado pela equipe cria a própria senha em "Criar conta" e confirma o código.
    const claim = await call('account/register', 'POST', { name: 'Aluno QA', email: 'student@example.invalid', password: 'estudo2026qa', acceptTerms: true });
    assert.equal(claim.status, 202);
    const pupil = await call('account/code', 'POST', { code: code('student@example.invalid') }, claim.challenge);
    assert.deepEqual([pupil.status, pupil.data.role], [200, 'student']);
    const sc = pupil.session;
    assert.equal((await call('me', 'GET', undefined, sc)).data.id, created.data.id);
    assert.equal((await call('admin/courses', 'GET', undefined, sc)).status, 403);
    assert.equal((await call('admin/students/sessions', 'POST', { userId: created.data.id }, sc)).status, 403);
    assert.equal((await call('admin/students/sessions', 'POST', { userId: created.data.id }, cookie)).data.revoked, 1);
    assert.equal((await call('me', 'GET', undefined, sc)).status, 401);
    assert.equal((await call('logout', 'POST', {}, cookie)).status, 200);
    assert.equal((await call('me', 'GET', undefined, cookie)).status, 401);
    assert.equal(s.sql.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally { s.sql.close(); }
});
