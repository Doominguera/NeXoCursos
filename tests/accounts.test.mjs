// Contas e acesso: cadastro, entrada com senha e código enviado ao e-mail, sessões persistentes, saída,
// revogação, troca de senha e ausência total de convites. Cada regra é conferida contra a API real e o D1 de teste.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { passwordProblem, normalizeEmail, CODE } from '../services/api/accounts.mjs';
import { LIFETIME } from '../services/api/sessions.mjs';

const origin = 'https://example.test';
function setup(extra = {}) {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', NEXO_ADMIN_EMAIL: 'NeXoCursos@outlook.com', ...extra };
  const jar = {};
  // Navegador de teste: guarda os cookies recebidos por nome, como o navegador faria.
  const call = async (path, body, cookie, ip = '203.0.113.10') => {
    const headers = { 'CF-Connecting-IP': ip };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (cookie) headers.Cookie = cookie;
    const response = await worker.fetch(new Request(origin + path, {
      method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body)
    }), env);
    const set = response.headers.getSetCookie();
    return { status: response.status, data: await response.json(), set,
      cookie: set.find(c => c.startsWith('__Host-nexo='))?.split(';')[0],
      challenge: set.find(c => c.startsWith('__Host-nexo-desafio='))?.split(';')[0] };
  };
  const mail = to => db.sql.prepare('SELECT subject,body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
  const lastCode = to => mail(to).map(m => m.body.match(/\n\n(\d{6})\n\n/)?.[1]).filter(Boolean).at(-1);
  const link = (to, path) => mail(to).map(m => m.body.match(new RegExp(path + '#([a-f0-9]{64})'))?.[1]).filter(Boolean).at(-1);
  // Entrada completa: senha certa, código do e-mail e sessão.
  async function signIn(email, password, ip) {
    const first = await call('/api/v1/account/login', { email, password }, undefined, ip);
    assert.equal(first.status, 202, JSON.stringify(first.data));
    const done = await call('/api/v1/account/code', { code: lastCode(email.trim().toLowerCase()) }, first.challenge, ip);
    assert.equal(done.status, 200, JSON.stringify(done.data));
    return done;
  }
  return { ...db, env, call, mail, lastCode, link, signIn, jar };
}
const account = { name: 'Ana Teste', email: 'Ana.Teste@Example.Invalid ', password: 'planilha2026x', acceptTerms: true };
const ana = 'ana.teste@example.invalid';

test('Cadastro abre a etapa "Confirme seu e-mail" e só o código correto abre a sessão', async () => {
  const s = setup();
  const r = await s.call('/api/v1/account/register', account);
  assert.equal(r.status, 202);
  assert.equal(r.data.status, 'code');
  assert.equal(r.data.destination, 'an•••@example.invalid');
  assert.deepEqual([r.data.resendIn, r.data.expiresIn], [CODE.resendAfter, CODE.seconds]);
  assert.equal(r.cookie, undefined, 'nenhuma sessão antes do código');
  assert.match(r.set.find(c => c.startsWith('__Host-nexo-desafio=')), /; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=1800$/);
  const user = s.sql.prepare("SELECT id,role FROM users WHERE email=?").get(ana);
  assert.equal(user.role, 'student');
  const code = s.lastCode(ana);
  assert.match(code, /^\d{6}$/);
  // O código só existe no e-mail: no banco ficam hashes e o destino mascarado.
  const stored = JSON.stringify(s.sql.prepare('SELECT * FROM login_challenges').all()) + JSON.stringify(s.sql.prepare('SELECT * FROM mail_deliveries').all());
  assert.ok(!new RegExp('(?<![0-9a-f])' + code + '(?![0-9a-f])').test(stored) && !stored.includes(ana));
  const done = await s.call('/api/v1/account/code', { code }, r.challenge);
  assert.equal(done.status, 200);
  assert.deepEqual(done.data, { status: 'ok', role: 'student' });
  assert.match(done.set.find(c => c.startsWith('__Host-nexo=')), new RegExp('^__Host-nexo=[a-f0-9]{64}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + LIFETIME.student.absolute + '$'));
  assert.ok(done.set.some(c => /^__Host-nexo-desafio=; .*Max-Age=0$/.test(c)), 'a etapa de confirmação é encerrada');
  const me = await s.call('/api/v1/me', undefined, done.cookie);
  assert.deepEqual(me.data, { id: user.id, role: 'student', name: 'Ana Teste', email: ana });
  assert.equal(s.sql.prepare('SELECT email_verified_at IS NOT NULL v FROM account_credentials WHERE user_id=?').get(user.id).v, 1);
  // Código reutilizado não vale.
  assert.equal((await s.call('/api/v1/account/code', { code }, r.challenge)).data.restart, true);
  const actions = s.sql.prepare('SELECT action FROM audit_events WHERE entity_id=? ORDER BY rowid').all(user.id).map(x => x.action);
  assert.deepEqual(actions, ['account.register', 'account.login']);
});

test('Senha errada não envia código; senha certa envia código só ao e-mail da própria conta', async () => {
  const s = setup();
  const student = await s.identity('student', 'aluna@example.invalid');
  const wrong = await s.call('/api/v1/account/login', { email: student.email, password: 'errada12345' });
  const unknown = await s.call('/api/v1/account/login', { email: 'ninguem@example.invalid', password: 'errada12345' });
  assert.deepEqual([wrong.status, wrong.data], [401, { error: 'E-mail ou senha incorretos.' }]);
  assert.deepEqual([unknown.status, unknown.data], [wrong.status, wrong.data]);
  assert.equal(s.mail(student.email).length, 0);
  const ok = await s.call('/api/v1/account/login', { email: ' ALUNA@example.invalid', password: student.password });
  assert.equal(ok.status, 202);
  assert.equal(ok.cookie, undefined);
  assert.equal(s.mail(student.email).length, 1);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM mail_simulated').get().n, 1, 'nenhum outro destinatário');
});

test('Código errado, expirado, reutilizado e reenviado é recusado; tentativas e reenvios são limitados', async () => {
  const s = setup();
  const student = await s.identity('student', 'beto@example.invalid');
  const login = () => s.call('/api/v1/account/login', { email: student.email, password: student.password });
  let r = await login();
  const first = s.lastCode(student.email);
  const other = String((Number(first) + 1) % 1000000).padStart(6, '0');
  let wrong = await s.call('/api/v1/account/code', { code: other }, r.challenge);
  assert.equal(wrong.status, 400);
  assert.equal(wrong.data.remaining, CODE.attempts - 1);
  assert.equal((await s.call('/api/v1/account/code', { code: '12a' }, r.challenge)).data.field, 'code', 'formato inválido não gasta tentativa');
  // Reenvio antes de 60 segundos é recusado; depois, o código anterior deixa de valer.
  const early = await s.call('/api/v1/account/code/resend', {}, r.challenge);
  assert.equal(early.status, 429);
  assert.ok(early.data.resendIn > 0);
  s.sql.prepare('UPDATE login_challenges SET sent_at=sent_at-61').run();
  const again = await s.call('/api/v1/account/code/resend', {}, r.challenge);
  assert.equal(again.status, 202);
  const second = s.lastCode(student.email);
  assert.notEqual(second, first);
  wrong = await s.call('/api/v1/account/code', { code: first }, r.challenge);
  assert.equal(wrong.status, 400, 'o código anterior foi invalidado pelo reenvio');
  // Código expirado.
  s.sql.prepare('UPDATE login_challenges SET expires_at=unixepoch()-1').run();
  const expired = await s.call('/api/v1/account/code', { code: second }, r.challenge);
  assert.deepEqual([expired.status, expired.data.expired], [400, true]);
  // Limite de reenvios: três por tentativa de entrada.
  for (let i = 0; i < 2; i++) {
    s.sql.prepare('UPDATE login_challenges SET sent_at=sent_at-61').run();
    assert.equal((await s.call('/api/v1/account/code/resend', {}, r.challenge)).status, 202);
  }
  s.sql.prepare('UPDATE login_challenges SET sent_at=sent_at-61').run();
  const limit = await s.call('/api/v1/account/code/resend', {}, r.challenge);
  assert.deepEqual([limit.status, limit.data.restart], [429, true]);
  // Nova entrada: cinco códigos errados cancelam a tentativa, mesmo que o sexto fosse o certo.
  r = await login();
  const right = s.lastCode(student.email);
  const bad = String((Number(right) + 7) % 1000000).padStart(6, '0');
  for (let i = 0; i < CODE.attempts - 1; i++) assert.equal((await s.call('/api/v1/account/code', { code: bad }, r.challenge)).data.remaining, CODE.attempts - 1 - i);
  assert.equal((await s.call('/api/v1/account/code', { code: bad }, r.challenge)).data.restart, true);
  const late = await s.call('/api/v1/account/code', { code: right }, r.challenge);
  assert.deepEqual([late.status, late.data.restart, late.cookie], [400, true, undefined]);
  // Sem a etapa de confirmação (cookie), nenhum código é aceito.
  assert.equal((await s.call('/api/v1/account/code', { code: right })).data.restart, true);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM audit_events WHERE action='account.login'").get().n, 0);
});

test('Nova entrada invalida a etapa anterior; "Corrigir e-mail" encerra a tentativa', async () => {
  const s = setup();
  const student = await s.identity('student', 'cris@example.invalid');
  const a = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
  const codeA = s.lastCode(student.email);
  const b = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
  assert.equal((await s.call('/api/v1/account/code', { code: codeA }, a.challenge)).data.restart, true);
  const info = await s.call('/api/v1/account/challenge', undefined, b.challenge);
  assert.equal(info.status, 200);
  assert.equal(info.data.destination, 'cr•••@example.invalid');
  assert.equal((await s.call('/api/v1/account/challenge/cancel', {}, b.challenge)).status, 200);
  assert.equal((await s.call('/api/v1/account/challenge', undefined, b.challenge)).status, 404);
  assert.equal((await s.call('/api/v1/account/code', { code: s.lastCode(student.email) }, b.challenge)).data.restart, true);
});

test('Cadastro com e-mail já usado ou reservado mostra a mesma tela, sem conta nova, sem código e sem acesso administrativo', async () => {
  const s = setup();
  const student = await s.identity('student', 'dani@example.invalid');
  const used = await s.call('/api/v1/account/register', { ...account, email: student.email });
  assert.equal(used.status, 202);
  assert.equal(used.data.status, 'code');
  assert.match(s.mail(student.email)[0].subject, /já tem cadastro/);
  assert.equal(s.lastCode(student.email), undefined, 'nenhum código para quem tentou cadastrar e-mail alheio');
  assert.equal((await s.call('/api/v1/account/code', { code: '123456' }, used.challenge)).status, 400);
  // O endereço da conta administrativa não pode ser cadastrado, nem antes de a conta existir.
  const reserved = await s.call('/api/v1/account/register', { ...account, email: 'nexocursos@OUTLOOK.com' });
  assert.equal(reserved.status, 202);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM users WHERE email='nexocursos@outlook.com'").get().n, 0);
  assert.equal(s.mail('nexocursos@outlook.com').length, 0);
  // Cadastro público cria apenas alunos; um aluno com senha não vira administrador nem por alteração direta.
  assert.throws(() => s.sql.prepare("UPDATE users SET role='admin' WHERE id=?").run(student.id), /não pode virar administrador/);
});

test('Aluno nunca alcança a Administração: menu, URL ou API; a permissão vem do servidor em cada operação', async () => {
  const s = setup();
  const student = await s.identity('student');
  const admin = await s.identity('admin');
  for (const path of ['/api/v1/admin/students', '/api/v1/admin/courses', '/api/v1/admin/finance', '/api/v1/admin/overview',
    '/api/v1/admin/catalog', '/api/v1/admin/orders', '/api/v1/admin/reviews', '/api/v1/admin/learning/content', '/api/v1/admin/certificates', '/api/v1/admin/settings'])
    assert.equal((await s.call(path, undefined, student.cookie)).status, 403, path);
  assert.equal((await s.call('/api/v1/admin/students/sessions', { userId: student.id }, student.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/students', undefined, admin.cookie)).status, 200);
  assert.deepEqual((await s.call('/api/v1/session', undefined, student.cookie)).data.role, 'student');
});

test('Não existe convite: rotas, emissão e resgate retornam 404 e convites antigos não concedem nada', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const student = await s.identity('student');
  // Convite antigo, ainda dentro do prazo, gravado no histórico.
  const legacy = 'a'.repeat(64);
  s.sql.prepare('INSERT INTO login_invites VALUES (?,?,unixepoch()+600,NULL)').run(await (await import('../services/api/auth.mjs')).hash(legacy), student.id);
  const r = await s.call('/api/v1/login', { code: legacy });
  assert.equal(r.status, 401, 'rota inexistente pede autenticação e não abre sessão');
  assert.equal(r.cookie, undefined);
  assert.equal((await s.call('/api/v1/admin/invites', { userId: student.id }, admin.cookie)).status, 404);
  assert.equal((await s.call('/api/v1/account/verify', { token: legacy })).status, 404);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM sessions WHERE user_id=?').get(student.id).n, 1, 'só a sessão de teste preexistente');
});

test('Sessão persistente: renova com o uso, respeita prazo final e não amplia permissão', async () => {
  const s = setup();
  const student = await s.identity('student');
  const session = await s.signIn(student.email, student.password);
  const row = () => s.sql.prepare('SELECT expires_at-unixepoch() idle, absolute_at-unixepoch() abs FROM sessions s WHERE revoked_at IS NULL AND created_at IS NOT NULL ORDER BY rowid DESC LIMIT 1').get();
  assert.ok(Math.abs(row().idle - LIFETIME.student.idle) <= 2);
  assert.ok(Math.abs(row().abs - LIFETIME.student.absolute) <= 2);
  // Uso depois de horas renova o prazo por inatividade.
  s.sql.prepare('UPDATE sessions SET expires_at=expires_at-7200 WHERE created_at IS NOT NULL').run();
  assert.equal((await s.call('/api/v1/me', undefined, session.cookie)).status, 200);
  assert.ok(row().idle > LIFETIME.student.idle - 5);
  // Prazo por inatividade vencido ou prazo final vencido exigem nova entrada.
  s.sql.prepare('UPDATE sessions SET expires_at=unixepoch()-1 WHERE created_at IS NOT NULL').run();
  assert.equal((await s.call('/api/v1/me', undefined, session.cookie)).status, 401);
  const again = await s.signIn(student.email, student.password);
  s.sql.prepare('UPDATE sessions SET absolute_at=unixepoch()-1 WHERE created_at IS NOT NULL AND revoked_at IS NULL').run();
  assert.equal((await s.call('/api/v1/me', undefined, again.cookie)).status, 401);
  // A conta administrativa tem prazos menores.
  const admin = await s.identity('admin', 'equipe@example.invalid');
  const staff = await s.signIn(admin.email, admin.password);
  assert.match(staff.set.find(c => c.startsWith('__Host-nexo=')), new RegExp('Max-Age=' + LIFETIME.admin.absolute + '$'));
});

test('Sair encerra no servidor; sair de todos os aparelhos, revogação e troca de senha encerram todas as sessões', async () => {
  const s = setup();
  const student = await s.identity('student', 'eva@example.invalid');
  const admin = await s.identity('admin');
  const one = await s.signIn(student.email, student.password);
  const two = await s.signIn(student.email, student.password, '198.51.100.7');
  const out = await s.call('/api/v1/logout', {}, one.cookie);
  assert.equal(out.status, 200);
  assert.ok(out.set.some(c => /^__Host-nexo=; .*Max-Age=0$/.test(c)));
  assert.equal((await s.call('/api/v1/me', undefined, one.cookie)).status, 401);
  assert.equal((await s.call('/api/v1/me', undefined, two.cookie)).status, 200, 'o outro aparelho continua');
  assert.equal((await s.call('/api/v1/logout/all', {}, two.cookie)).status, 200);
  assert.equal((await s.call('/api/v1/me', undefined, two.cookie)).status, 401);
  assert.equal((await s.call('/api/v1/me', undefined, student.cookie)).status, 401, 'todas as sessões da conta');
  // Revogação pela Administração.
  const three = await s.signIn(student.email, student.password);
  const revoked = await s.call('/api/v1/admin/students/sessions', { userId: student.id }, admin.cookie);
  assert.deepEqual([revoked.status, revoked.data.revoked], [200, 1]);
  assert.equal((await s.call('/api/v1/me', undefined, three.cookie)).status, 401);
  // Troca de senha pelo link: encerra sessões e etapas de confirmação abertas.
  const four = await s.signIn(student.email, student.password);
  const pending = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
  assert.equal((await s.call('/api/v1/account/forgot', { email: student.email })).status, 202);
  const token = s.link(student.email, '/redefinir-senha');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM account_tokens WHERE token_hash=?').get(token).n, 0, 'só o hash do link fica guardado');
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'curta' })).status, 400);
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'novaSenha2027' })).status, 200);
  assert.equal((await s.call('/api/v1/account/reset', { token, password: 'outraSenha2028' })).status, 400, 'link de uso único');
  assert.equal((await s.call('/api/v1/me', undefined, four.cookie)).status, 401);
  assert.equal((await s.call('/api/v1/account/code', { code: s.lastCode(student.email) }, pending.challenge)).data.restart, true);
  assert.equal((await s.call('/api/v1/account/login', { email: student.email, password: student.password })).status, 401);
  await s.signIn(student.email, 'novaSenha2027');
  const actions = s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'session.%' OR action='account.reset' ORDER BY rowid").all().map(x => x.action);
  assert.deepEqual(actions, ['session.logout', 'session.revoke_all', 'session.admin_revoke', 'account.reset']);
});

test('Esqueci minha senha responde igual para qualquer e-mail e não envia nada a quem não existe', async () => {
  const s = setup();
  const student = await s.identity('student', 'fabi@example.invalid');
  s.sql.prepare("INSERT INTO users VALUES ('11111111-2222-4333-8444-555555555555','semsenha@example.invalid','student')").run();
  const unknown = await s.call('/api/v1/account/forgot', { email: 'ninguem@example.invalid' });
  const known = await s.call('/api/v1/account/forgot', { email: student.email });
  const noPassword = await s.call('/api/v1/account/forgot', { email: 'semsenha@example.invalid' });
  assert.deepEqual([unknown.status, unknown.data], [known.status, known.data]);
  assert.deepEqual([noPassword.status, noPassword.data], [known.status, known.data]);
  assert.equal(s.mail('ninguem@example.invalid').length, 0);
  assert.match(s.mail('semsenha@example.invalid')[0].subject, /Crie sua senha/);
  // Quem foi cadastrado pela equipe cria a senha em "Criar conta" e confirma o código.
  const claim = await s.call('/api/v1/account/register', { ...account, email: 'semsenha@example.invalid' });
  assert.equal(claim.status, 202);
  const done = await s.call('/api/v1/account/code', { code: s.lastCode('semsenha@example.invalid') }, claim.challenge);
  assert.equal(done.status, 200);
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
  const student = await s.identity('student', 'gil@example.invalid');
  for (let i = 0; i < 5; i++)
    assert.equal((await s.call('/api/v1/account/login', { email: student.email, password: 'errada12345' })).status, 401);
  const r = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
  assert.equal(r.status, 429);
  assert.equal(r.challenge, undefined);
  assert.equal(s.mail(student.email).length, 0);
});

test('Cadastros repetidos do mesmo IP são limitados', async () => {
  const s = setup();
  const results = [];
  for (let i = 0; i < 12; i++) results.push((await s.call('/api/v1/account/register', { ...account, email: `a${i}@example.invalid` })).status);
  assert.deepEqual(results.slice(0, 10), Array(10).fill(202));
  assert.deepEqual(results.slice(10), [429, 429]);
});

test('Sem serviço de envio, a entrada fica protegida: nenhum código fixo, atalho ou sessão', async () => {
  for (const extra of [{ MAIL_MODE: undefined }, { NEXO_ENV: 'homologacao' }, { NEXO_ENV: 'production' }]) {
    const s = setup(extra);
    const student = await s.identity('student', 'hel@example.invalid');
    assert.equal((await s.call('/api/v1/account/register', account)).status, 503);
    assert.equal((await s.call('/api/v1/account/forgot', { email: student.email })).status, 503);
    const r = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
    assert.deepEqual([r.status, r.data.code, r.cookie, r.challenge], [503, 'mail_unavailable', undefined, undefined]);
    assert.equal((await s.call('/api/v1/account/login', { email: student.email, password: 'errada12345' })).status, 401);
    assert.equal(s.sql.prepare('SELECT count(*) n FROM mail_simulated').get().n, 0, 'nada fica guardado fora dos testes');
    assert.equal(s.sql.prepare('SELECT count(*) n FROM users').get().n, 1);
  }
});

test('Provedor Cloudflare: envia pelo binding, registra só o identificador e trata falha sem abrir sessão', async () => {
  const sent = [];
  const EMAIL = { async send(message) { sent.push(message); if (message.to === 'falha@example.invalid') throw Object.assign(Error('x'), { code: 'E_RECIPIENT_PLAN_RESTRICTED' }); return { messageId: 'msg-' + sent.length }; } };
  const s = setup({ NEXO_ENV: 'homologacao', MAIL_MODE: 'simulated', EMAIL, MAIL_FROM: 'acesso@nexo.example' });
  const student = await s.identity('student', 'ivo@example.invalid');
  const r = await s.call('/api/v1/account/login', { email: student.email, password: student.password });
  assert.equal(r.status, 202);
  assert.equal(sent[0].to, student.email);
  assert.deepEqual(sent[0].from, { email: 'acesso@nexo.example', name: 'NeXo Cursos' });
  assert.equal(sent[0].replyTo, 'suporteNeXo@outlook.com');
  const code = sent[0].text.match(/\n\n(\d{6})\n\n/)[1];
  assert.equal((await s.call('/api/v1/account/code', { code }, r.challenge)).status, 200);
  assert.deepEqual(s.sql.prepare('SELECT kind,destination,provider,provider_id,status FROM mail_deliveries').all().map(x => ({ ...x })),
    [{ kind: 'code', destination: 'iv•••@example.invalid', provider: 'cloudflare', provider_id: 'msg-1', status: 'sent' }]);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM mail_simulated').get().n, 0);
  const failing = await s.identity('student', 'falha@example.invalid');
  const f = await s.call('/api/v1/account/login', { email: failing.email, password: failing.password });
  assert.deepEqual([f.status, f.challenge], [503, undefined]);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM login_challenges WHERE used_at IS NULL AND user_id=?").get(failing.id).n, 0);
  // Homologação no plano gratuito: o provedor só entrega para endereços verificados, e quem testa vê o motivo.
  assert.equal(f.data.code, 'mail_restricted');
  assert.match(f.data.error, /destinatários verificados/);
  assert.deepEqual({ ...s.sql.prepare("SELECT status,error_code FROM mail_deliveries WHERE destination='fa•••@example.invalid'").get() },
    { status: 'failed', error_code: 'E_RECIPIENT_PLAN_RESTRICTED' });
});

test('Destinatário recusado pelo provedor: explicação só na homologação e cadastro que pode ser repetido', async () => {
  let verified = false;
  const sent = [];
  const EMAIL = { async send(message) {
    if (message.to === 'nova@example.invalid' && !verified) throw Object.assign(Error('x'), { code: 'E_RECIPIENT_PLAN_RESTRICTED' });
    if (message.to === 'pane@example.invalid') throw Error('falha sem código do provedor');
    sent.push(message); return { messageId: 'msg-' + sent.length };
  } };
  const nova = { ...account, email: 'nova@example.invalid' };
  const s = setup({ NEXO_ENV: 'homologacao', EMAIL, MAIL_FROM: 'acesso@nexo.example' });
  const refused = await s.call('/api/v1/account/register', nova);
  assert.deepEqual([refused.status, refused.data.code, refused.challenge], [503, 'mail_restricted', undefined]);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM account_credentials c JOIN users u ON u.id=c.user_id WHERE u.email='nova@example.invalid'").get().n, 0,
    'a senha de um cadastro cujo código não saiu não fica gravada');
  assert.equal((await s.call('/api/v1/account/login', { email: nova.email, password: nova.password })).status, 401, 'sem código confirmado não há conta para entrar');
  // Depois que o endereço é verificado no provedor, o mesmo cadastro funciona e o código chega.
  verified = true;
  const again = await s.call('/api/v1/account/register', nova);
  assert.equal(again.status, 202, JSON.stringify(again.data));
  const code = sent.at(-1).text.match(/\n\n(\d{6})\n\n/)[1];
  assert.equal(sent.at(-1).to, 'nova@example.invalid');
  const done = await s.call('/api/v1/account/code', { code }, again.challenge);
  assert.deepEqual([done.status, done.data.role], [200, 'student']);
  assert.equal(s.sql.prepare("SELECT count(*) n FROM users WHERE email='nova@example.invalid'").get().n, 1, 'um único registro para o mesmo e-mail');
  // Falha sem relação com a lista de destinatários continua com a resposta genérica.
  const pane = await s.call('/api/v1/account/register', { ...account, email: 'pane@example.invalid' });
  assert.deepEqual([pane.status, pane.data.code], [503, 'mail_unavailable']);
  assert.equal(s.sql.prepare("SELECT error_code FROM mail_deliveries WHERE destination='pa•••@example.invalid'").get().error_code, null);
  // Fora da homologação, o motivo do provedor nunca aparece para quem está na tela.
  verified = false;
  const prod = setup({ NEXO_ENV: 'production', EMAIL, MAIL_FROM: 'acesso@nexo.example' });
  const hidden = await prod.call('/api/v1/account/register', nova);
  assert.deepEqual([hidden.status, hidden.data.code], [503, 'mail_unavailable']);
  assert.doesNotMatch(hidden.data.error, /verificad|Cloudflare|Homologação/);
});

test('Favoritos ficam na conta, somam os do navegador ao entrar e só aceitam cursos do catálogo', async () => {
  const s = setup();
  const student = await s.identity('student');
  const slug = s.sql.prepare('SELECT slug FROM catalog_courses ORDER BY slug LIMIT 1').get().slug;
  assert.deepEqual((await s.call('/api/v1/favorites', undefined, student.cookie)).data, { items: [] });
  assert.deepEqual((await s.call('/api/v1/favorites', { slug, on: true }, student.cookie)).data.items, [slug]);
  assert.equal((await s.call('/api/v1/favorites', { slug: 'nao-existe', on: true }, student.cookie)).status, 404);
  const merged = await s.call('/api/v1/favorites', { merge: [slug, 'excel-basico', 'inexistente-x'] }, student.cookie);
  assert.deepEqual(merged.data.items.sort(), [...new Set([slug, 'excel-basico'])].sort());
  assert.deepEqual((await s.call('/api/v1/favorites', { slug, on: false }, student.cookie)).data.items, slug === 'excel-basico' ? [] : ['excel-basico']);
  assert.equal((await s.call('/api/v1/favorites')).status, 401);
});
