// Prioridade 02: central de e-mails. Oito modelos (nove com o lembrete de carrinho da prioridade 09) editáveis com variáveis, rodapé de segurança fixo, prévia e teste
// só para destinatários autorizados; avisos de pagamento e liberação uma única vez por pedido; recados e ofertas com
// público contado antes da confirmação, preferências, descadastro e registro sem códigos ou links sensíveis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { settleVerifiedPayment } from '../services/finance/settlement.mjs';
import { problems, dispatch, TEMPLATES } from '../services/api/mail-center.mjs';

const SITE = 'https://nexo.example.test';
async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: SITE, MAIL_TEST_TO: 'caixa.teste@example.org' };
  const admin = await db.identity('admin'), student = await db.identity('student');
  const call = async (path, body, cookie = admin.cookie) => {
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie, 'CF-Connecting-IP': '203.0.113.30' },
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json() };
  };
  const inbox = to => db.sql.prepare('SELECT subject, body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
  return { ...db, env, admin, student, call, inbox };
}
// Curso do catálogo com versão publicada e alunos matriculados.
function course(s, slug = 'excel-basico') {
  const cv = s.sql.prepare('SELECT version_id AS v FROM catalog_courses WHERE slug=?').get(slug);
  if (cv?.v) return cv.v;
  const c = randomUUID(), v = randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(c, 'Curso ' + slug);
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, c);
  s.sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(v, slug);
  return v;
}
const enroll = (s, user, v) => s.sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(randomUUID(), user.id, v);

test('Os quatorze modelos existem (carrinho na prioridade 09 e as cinco automações da jornada em 19/12), aceitam só as variáveis previstas e protegem os campos de acesso', async () => {
  const s = await setup();
  const r = await s.call('/api/v1/admin/mail/templates');
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.templates.map(t => t.key), ['cadastro', 'codigo', 'senha', 'pagamento', 'liberacao', 'certificado', 'recado', 'oferta', 'carrinho',
    'boasvindas', 'retomar', 'incentivo', 'conclusao', 'avaliacao']);
  assert.deepEqual(r.data.templates.filter(t => t.group === 'estudo').map(t => [t.key, t.sender.key]),
    [['retomar', 'suporte'], ['incentivo', 'suporte'], ['conclusao', 'contato'], ['avaliacao', 'contato']]);
  for (const t of r.data.templates) assert.ok(t.subject && t.body && t.version >= 1, 'texto inicial de ' + t.key);
  assert.equal(r.data.templates.find(t => t.key === 'carrinho').group, 'campanha');
  assert.match(problems('carrinho', 'Seu carrinho', 'Olá, {{nome}}. Volte quando quiser.').join(), /precisa conter \{\{link\}\}/);
  assert.match(TEMPLATES.carrinho.legal, /\{\{descadastro\}\}/);
  assert.ok(r.data.templates.every(t => t.subject && t.body && t.version === 1));
  assert.match(problems('codigo', 'Seu acesso', 'Olá, {{nome}}. Entre agora.').join(), /precisa conter \{\{codigo\}\}/);
  assert.match(problems('senha', 'Nova senha', 'Olá, {{nome}}, troque a senha.').join(), /precisa conter \{\{link\}\}/);
  assert.match(problems('codigo', 'Código {{codigo}}', 'Olá {{nome}} {{codigo}}').join(), /não pode ir no assunto/);
  assert.match(problems('pagamento', 'Pago', 'Olá {{nome}}, {{senha}} confirmado').join(), /desconhecida: \{\{senha\}\}/);
  assert.deepEqual(problems('oferta', 'Promoção', 'Olá, {{nome}}! Veja {{link}}.'), []);
  // O texto de segurança e o descadastro são do servidor: o texto editável não consegue retirá-los.
  assert.match(TEMPLATES.codigo.note, /a equipe da NeXo nunca pede códigos/);
  assert.match(TEMPLATES.oferta.legal, /\{\{descadastro\}\}/);
  // Cada modelo informa o setor que assina (assinaturas de 19/12/2026).
  assert.deepEqual(Object.fromEntries(r.data.templates.map(t => [t.key, t.sender.key])), { cadastro: 'acesso', codigo: 'acesso', senha: 'acesso',
    pagamento: 'financeiro', liberacao: 'contato', certificado: 'certificados', recado: 'suporte', oferta: 'comercial', carrinho: 'comercial',
    boasvindas: 'contato', retomar: 'suporte', incentivo: 'suporte', conclusao: 'contato', avaliacao: 'contato' });
});

test('Edição com versão, histórico e restauração; o código de acesso usa o modelo e o registro não guarda o código', async () => {
  const s = await setup();
  const before = (await s.call('/api/v1/admin/mail/templates')).data.templates.find(t => t.key === 'codigo');
  const body = 'Oi, {{nome}}! Seu código NeXo:\n\n{{codigo}}';
  assert.equal((await s.call('/api/v1/admin/mail/templates/codigo', { subject: 'Seu código NeXo', body, version: 9 })).status, 409);
  const saved = await s.call('/api/v1/admin/mail/templates/codigo', { subject: 'Seu código NeXo', body, version: before.version });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.version, 2);
  assert.equal((await s.call('/api/v1/admin/mail/templates/codigo', { subject: 'X', body: 'sem código', version: 2 })).status, 400);
  // Entrada do aluno: o e-mail sai com o texto novo e o rodapé fixo.
  const login = await worker.fetch(new Request(SITE + '/api/v1/account/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.31' },
    body: JSON.stringify({ email: s.student.email, password: s.student.password }) }), s.env);
  assert.equal(login.status, 202);
  const mail = s.inbox(s.student.email).at(-1);
  assert.equal(mail.subject, 'Seu código NeXo');
  assert.match(mail.body, /^Oi, Aluno Teste! Seu código NeXo:\n\n\d{6}\n\nEle vale por 10 minutos/);
  assert.match(mail.body, /a equipe da NeXo nunca pede códigos/);
  const code = mail.body.match(/\n\n(\d{6})\n\n/)[1];
  const logged = s.sql.prepare("SELECT * FROM mail_messages WHERE template='codigo'").all();
  assert.equal(logged.length, 1);
  assert.equal(logged[0].status, 'aceito');
  assert.match(logged[0].destination, /^st•••@example\.invalid$/);
  assert.ok(!JSON.stringify(logged).includes(code), 'o registro não guarda o código');
  // Restaurar a versão 1 cria a versão 3 com o texto original.
  assert.equal((await s.call('/api/v1/admin/mail/templates/codigo/restaurar', { from: 1 })).status, 200);
  const now = (await s.call('/api/v1/admin/mail/templates')).data.templates.find(t => t.key === 'codigo');
  assert.equal(now.version, 3);
  assert.equal(now.body, before.body);
  assert.equal(now.history.length, 3);
});

test('Prévia com dados de exemplo e teste só para destinatários autorizados', async () => {
  const s = await setup();
  const prev = await s.call('/api/v1/admin/mail/previa', { key: 'pagamento' });
  assert.equal(prev.status, 200);
  assert.match(prev.data.text, /Maria Silva/);
  assert.match(prev.data.text, /NX-EXEMPLO/);
  assert.equal((await s.call('/api/v1/admin/mail/teste', { key: 'oferta', to: 'qualquer@example.com' })).status, 403);
  const ok = await s.call('/api/v1/admin/mail/teste', { key: 'oferta', to: 'caixa.teste@example.org' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.status, 'aceito');
  const sent = s.inbox('caixa.teste@example.org').at(-1);
  assert.match(sent.subject, /^\[TESTE\] /);
  assert.match(sent.body, /descadastro#exemplo/);
  const own = await s.call('/api/v1/admin/mail/teste', { key: 'codigo', to: s.admin.email });
  assert.equal(own.status, 200);
  assert.match(s.inbox(s.admin.email).at(-1).body, /000000/);
  // Aluno e visitante não usam a central.
  assert.equal((await s.call('/api/v1/admin/mail/templates', undefined, s.student.cookie)).status, 403);
});

test('Pagamento confirmado gera um aviso de pagamento e um de liberação por pedido, mesmo com notificações repetidas', async () => {
  const s = await setup();
  const v = course(s, 'excel-basico');
  s.sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES ('pedido-1',?,?,'pix_test','REF-1',1990)").run(s.student.id, v);
  const payment = { provider: 'pix_test', reference: 'REF-1', currency: 'BRL', eventId: 'evt-1', status: 'confirmed', amountCents: 1990 };
  assert.equal(await settleVerifiedPayment(s.DB, payment), true);
  assert.equal(await settleVerifiedPayment(s.DB, payment), false);
  assert.equal(await settleVerifiedPayment(s.DB, { ...payment, eventId: 'evt-2' }), false);
  assert.deepEqual(s.sql.prepare("SELECT template, status FROM mail_messages ORDER BY template").all().map(r => r.template + ':' + r.status), ['liberacao:pendente', 'pagamento:pendente']);
  const r1 = await dispatch(s.env, { limit: 5 });
  assert.equal(r1.aceito, 2);
  const r2 = await dispatch(s.env, { limit: 5 });
  assert.equal(r2.aceito, 0);
  const mails = s.inbox(s.student.email);
  assert.equal(mails.length, 2);
  assert.match(mails.find(m => m.subject.startsWith('Pagamento confirmado')).body, /pedido REF-1, no valor de R\$ 19,90/);
  assert.match(mails.find(m => m.subject === 'Seu acesso está liberado').body, /\/aluno#curso\/excel-basico/);
});

test('Recado por curso: quantidade antes da confirmação, preferências, envio sem duplicar e descadastro pelo link', async () => {
  const s = await setup();
  const v = course(s, 'excel-basico');
  const ana = await s.identity('student', 'ana@example.invalid', 'Ana'), bia = await s.identity('student', 'bia@example.invalid', 'Bia'),
    caio = await s.identity('student', 'caio@example.invalid', 'Caio');
  for (const u of [s.student, ana, bia, caio]) enroll(s, u, v);
  // Caio desligou os avisos de matrícula; Bia aceitou ofertas.
  s.sql.prepare('INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email) VALUES (?,1,1,0,0)').run(caio.id);
  s.sql.prepare('INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email) VALUES (?,1,1,1,1)').run(bia.id);
  const count = await s.call('/api/v1/admin/mail/publico?tipo=recado&publico=curso&alvo=excel-basico');
  assert.deepEqual(count.data, { total: 3, excluded: { 'avisos desligados pelo aluno': 1 } });
  const offers = await s.call('/api/v1/admin/mail/publico?tipo=oferta&publico=curso&alvo=excel-basico');
  assert.equal(offers.data.total, 1);
  const draft = await s.call('/api/v1/admin/mail/campanhas', { kind: 'recado', subject: 'Aula extra de {{curso}}', body: 'Olá, {{nome}}! Teremos aula extra.', audience: 'curso', target: 'excel-basico' });
  assert.equal(draft.status, 201);
  assert.equal(draft.data.total, 3);
  assert.equal((await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 4 })).status, 409);
  const sent = await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 3 });
  assert.equal(sent.status, 200);
  assert.equal(sent.data.status, 'concluida');
  assert.equal((await s.call('/api/v1/admin/mail/campanhas/' + draft.data.id + '/enviar', { confirm: 3 })).status, 409);
  const anaMail = s.inbox('ana@example.invalid');
  assert.equal(anaMail.length, 1);
  assert.equal(anaMail[0].subject, 'Aula extra de Excel Básico — Domínio da Rotina sem Medo de Errar');
  assert.match(anaMail[0].body, /^Olá, Ana! Teremos aula extra\./);
  assert.equal(s.inbox('caio@example.invalid').length, 0);
  // Descadastro pelo link do e-mail: só o resumo do token fica no banco.
  const token = anaMail[0].body.match(/\/descadastro#([a-f0-9]{64})/)[1];
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_optout_tokens WHERE token_hash=?').get(token).n, 0);
  const out = await worker.fetch(new Request(SITE + '/api/v1/mail/descadastro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, tipo: 'recados' }) }), s.env);
  assert.equal(out.status, 200);
  assert.deepEqual(await out.json(), { status: 'ok', ofertas: true, recados: false });
  const again = await s.call('/api/v1/admin/mail/publico?tipo=recado&publico=curso&alvo=excel-basico');
  assert.deepEqual(again.data, { total: 2, excluded: { 'avisos desligados pelo aluno': 1, 'descadastrado de recados': 1 } });
  const bad = await worker.fetch(new Request(SITE + '/api/v1/mail/descadastro', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'a'.repeat(64), tipo: 'tudo' }) }), s.env);
  assert.equal(bad.status, 404);
  // Registro sem conteúdo: só modelo, destino mascarado e situação.
  const log = (await s.call('/api/v1/admin/mail/registro?modelo=recado')).data.messages;
  assert.equal(log.filter(m => m.status === 'aceito').length, 3);
  assert.ok(log.every(m => m.destination.includes('•••') && !('body' in m) && !('subject' in m)));
});

test('Reversão da migração 0034: as tabelas novas saem e os dados anteriores continuam; reaplicar volta ao estado inicial', async () => {
  const s = await setup();
  const users = s.sql.prepare('SELECT count(*) AS n FROM users').get().n;
  s.sql.exec(readFileSync('database/rollback/0034_mail_center.down.sql', 'utf8'));
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE 'mail_templates%' OR name LIKE 'mail_messages%' OR name LIKE 'mail_campaigns%' OR name LIKE 'mail_optout%'").get().n, 0);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM users').get().n, users);
  assert.ok(readdirSync('database/migrations').includes('0034_mail_center.sql'));
  s.sql.exec(readFileSync('database/migrations/0034_mail_center.sql', 'utf8'));
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_templates').get().n, 8);
});

test('Cupom: edição de validade e limites preserva tipo, valor e histórico, e não aceita limite abaixo do já usado', async () => {
  const s = await setup();
  const now = Math.floor(Date.now() / 1000);
  const created = await s.call('/api/v1/admin/coupons', { code: 'VERAO', kind: 'percent', value: 10, startsAt: now - 60, endsAt: now + 3600, maxUses: 5, maxPerUser: 1 });
  assert.equal(created.status, 201);
  const v = course(s, 'excel-basico');
  s.sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,status) VALUES ('p1',?,?,'pix_test','R1',1791,'pending')").run(s.student.id, v);
  s.sql.prepare("INSERT INTO coupon_redemptions(code,order_id,user_id,discount_cents) VALUES ('VERAO','p1',?,199)").run(s.student.id);
  assert.equal((await s.call('/api/v1/admin/coupons/VERAO/edit', { endsAt: now + 86400, maxUses: 0, maxPerUser: 1 })).status, 400);
  assert.equal((await s.call('/api/v1/admin/coupons/VERAO/edit', { endsAt: now - 10, maxUses: 3, maxPerUser: 1 })).status, 400);
  const ok = await s.call('/api/v1/admin/coupons/VERAO/edit', { endsAt: now + 86400, maxUses: 3, maxPerUser: 2 });
  assert.equal(ok.status, 200);
  const row = s.sql.prepare('SELECT kind, value, ends_at, max_uses, max_per_user FROM coupons WHERE code=?').get('VERAO');
  assert.deepEqual({ ...row }, { kind: 'percent', value: 10, ends_at: now + 86400, max_uses: 3, max_per_user: 2 });
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='coupon.edit'").get().n, 1);
  assert.deepEqual(s.sql.prepare('SELECT old_max_uses, new_max_uses, old_max_per_user, new_max_per_user FROM coupon_changes').all().map(r => ({ ...r })),
    [{ old_max_uses: 5, new_max_uses: 3, old_max_per_user: 1, new_max_per_user: 2 }]);
  assert.throws(() => s.sql.prepare("UPDATE coupons SET value=50 WHERE code='VERAO'").run(), /immutable coupon/);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM coupon_redemptions').get().n, 1);
  assert.equal((await s.call('/api/v1/admin/coupons/VERAO/edit', { endsAt: now + 86400, maxUses: 3, maxPerUser: 2 }, s.student.cookie)).status, 403);
});
