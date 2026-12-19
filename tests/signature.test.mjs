// Assinaturas digitais por setor (pedido de 19/12/2026). O modelo dos disparos e os sete arquivos do Outlook saem
// iguais aos do kit; cada e-mail leva a assinatura inteira uma única vez, antes do descadastro; o perfil do setor só
// vale depois de confirmado; a resposta vai para o e-mail mostrado na assinatura; a conta de envio não muda com a
// edição do texto.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { signatureHtml, signatureText, outlookFile, letter, profileProblems, PROFILES, LOGO_CID, SLOGAN, SITE, FALLBACK } from '../services/api/signature.mjs';
import { LOGO_PNG_BASE64 } from '../services/api/brand-logo.mjs';
import { fromFor, TEMPLATE_SENDER } from '../services/api/senders.mjs';
import { transport } from '../services/api/mail.mjs';

const KIT = 'producao/assinaturas/';
const ORIGIN = 'https://nexo.example.test';
const EMAILS = Object.values(PROFILES).map(p => p.email);
// Tudo o que forma a assinatura inteira, sem abreviação.
function whole(html, { name, email, role }) {
  assert.match(html, new RegExp('<img src="cid:' + LOGO_CID.replace(/\./g, '\\.') + '" alt="N" width="34" height="34"'));
  assert.ok(html.includes('>NeXo Cursos</span></a>'), 'nome da marca');
  assert.ok(html.includes('>' + SLOGAN[0] + '</span><br>' + SLOGAN[1] + '</td>'), 'slogan nas duas linhas');
  assert.ok(html.includes('border-top:1px solid #0E3354'), 'divisória');
  assert.ok(html.includes('>' + name + '</td>'), 'quem assina');
  if (role) assert.ok(html.includes('>' + role + '</td>'), 'cargo');
  assert.ok(html.includes('<a href="mailto:' + email + '"') && html.includes('>' + email + '</span></a>'), 'e-mail visível e no link');
  assert.ok(html.includes('<a href="' + SITE + '"') && html.includes('>nexocursos.net.br</span></a>'), 'site');
  assert.ok(!/\{\{|\}\}/.test(html), 'sem variáveis pendentes');
}

test('Kit: o modelo dos disparos, os sete arquivos do Outlook, os perfis e o símbolo saem iguais aos de referência', () => {
  assert.equal(signatureHtml({ name: '{{nome_remetente}}', email: '{{email_remetente}}' }), readFileSync(KIT + 'Disparos/assinatura.html', 'utf8'));
  for (const key of Object.keys(PROFILES)) assert.equal(outlookFile(PROFILES[key]), readFileSync(KIT + 'Outlook/NeXo-' + key + '.htm', 'utf8'), key);
  const kit = JSON.parse(readFileSync(KIT + 'Disparos/remetentes.json', 'utf8'));
  assert.deepEqual(Object.keys(kit), Object.keys(PROFILES));
  for (const [key, p] of Object.entries(kit)) assert.deepEqual([p.setor, p.nome_remetente, p.email_remetente], [PROFILES[key].sector, PROFILES[key].name, PROFILES[key].email]);
  const png = Buffer.from(LOGO_PNG_BASE64, 'base64');
  assert.deepEqual(png, readFileSync(KIT + 'Marca/NeXo.png'));
  assert.equal(createHash('sha256').update(png).digest('hex'), '525b2e449c29ab4bff67ff2a13f61bd455d140b5959ee6fe04074259879b758f');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [136, 136]);
});

test('Assinatura inteira para cada setor, com cargo opcional, valores escapados e alternativa em texto completa', () => {
  for (const p of Object.values(PROFILES)) {
    whole(signatureHtml(p), p);
    const text = signatureText(p);
    assert.equal(text, 'NeXo Cursos\n' + SLOGAN[0] + ' ' + SLOGAN[1] + '\n\n' + p.name + '\n' + p.email + '\n' + SITE);
  }
  // Pessoa que assina pela equipe: nome e linha de cargo; sem cargo, a linha não existe.
  const person = { name: 'Ana Souza', email: 'comercial@nexocursos.net.br', role: 'Consultora comercial' };
  whole(signatureHtml(person), person);
  assert.equal(signatureText(person).split('\n').slice(3).join('|'), 'Ana Souza|Consultora comercial|comercial@nexocursos.net.br|' + SITE);
  assert.ok(!signatureHtml(PROFILES.comercial).includes('padding:0 0 2px 0'), 'sem cargo, sem linha vazia');
  // Nada do que se digita vira marcação.
  const evil = signatureHtml({ name: '<img src=x onerror=alert(1)> & "Equipe"', email: 'a@b.co', role: "<b>Chefe</b>'s" });
  assert.ok(!evil.includes('<img src=x') && !evil.includes('<b>Chefe'));
  assert.ok(evil.includes('&lt;img src=x onerror=alert(1)&gt; &amp; &quot;Equipe&quot;') && evil.includes('&lt;b&gt;Chefe&lt;/b&gt;&#39;s'));
  // Validação dos perfis (mesmos limites do editor do kit).
  assert.deepEqual(profileProblems({ name: 'Equipe Financeira', email: 'financeiro@nexocursos.net.br' }), []);
  assert.deepEqual(profileProblems({ name: 'E', email: 'sem-arroba', role: 'x'.repeat(56) }).map(p => p[0]), ['name', 'email', 'role']);
  assert.deepEqual(profileProblems({ name: 'Equipe', email: 'nome @nexocursos.net.br' }).map(p => p[0]), ['email']);
});

test('E-mail completo: texto, assinatura uma vez, avisos depois dela; HTML pequeno o bastante para não ser cortado', () => {
  const profile = { ...PROFILES.comercial, role: '' };
  const legal = 'Você recebe esta mensagem porque aceitou receber ofertas da NeXo Cursos.\nPara cancelar a qualquer momento: https://nexo.example.test/descadastro#abc';
  const m = letter({ subject: 'Seus cursos continuam no carrinho', body: 'Olá, Maria.\n\nContinue em https://nexo.example.test/carrinho?c=1.\n\n123456', legal, profile });
  whole(m.html, profile);
  assert.equal((m.html.match(/cid:marca-nexo@nexocursos\.net\.br/g) || []).length, 1, 'uma assinatura');
  assert.ok(m.html.indexOf('Equipe Comercial') < m.html.indexOf('Para cancelar'), 'assinatura antes do descadastro');
  assert.ok(m.html.indexOf('Olá, Maria.') < m.html.indexOf('Equipe Comercial'));
  assert.ok(m.html.includes('<a href="https://nexo.example.test/carrinho?c=1"'), 'link sem o ponto final');
  assert.ok(m.html.includes('letter-spacing:6px;color:#050B12;">123456</p>'), 'código em destaque');
  assert.ok(Buffer.byteLength(m.html) < 102 * 1024 / 4, 'HTML bem abaixo do limite em que o Gmail corta a mensagem');
  assert.equal(m.text, 'Olá, Maria.\n\nContinue em https://nexo.example.test/carrinho?c=1.\n\n123456\n\n' + signatureText(profile) + '\n\n' + legal);
  assert.equal(m.replyTo, 'comercial@nexocursos.net.br');
  assert.deepEqual(m.attachments.map(a => [a.filename, a.type, a.disposition, a.contentId]), [['NeXo.png', 'image/png', 'inline', LOGO_CID]]);
  assert.match(m.html, /^<!doctype html>\n<html lang="pt-BR">/);
  assert.ok(m.html.includes('<meta charset="utf-8">') && m.html.includes('<title>Seus cursos continuam no carrinho</title>'));
});

test('Conta de envio: só troca para o endereço do setor com perfil confirmado e conta autorizada no ambiente', () => {
  const env = { MAIL_FROM: 'acesso@nexocursos.net.br', MAIL_SENDERS: 'acesso@nexocursos.net.br, comercial@nexocursos.net.br' };
  const comercial = { ...PROFILES.comercial, key: 'comercial', confirmed: true, fallback: false };
  assert.equal(fromFor(env, comercial), 'comercial@nexocursos.net.br');
  assert.equal(fromFor(env, { ...comercial, confirmed: false }), 'acesso@nexocursos.net.br', 'sem confirmação');
  assert.equal(fromFor(env, { ...comercial, email: 'outro@nexocursos.net.br' }), 'acesso@nexocursos.net.br', 'editar o e-mail não muda a conta de envio');
  assert.equal(fromFor({ MAIL_FROM: 'acesso@nexocursos.net.br' }, comercial), 'acesso@nexocursos.net.br', 'sem lista de contas autorizadas');
  assert.equal(fromFor(env, { ...comercial, fallback: true }), 'acesso@nexocursos.net.br');
});

test('Provedores: HTML, texto, símbolo inline e resposta vão juntos; recusa do HTML segue só em texto; destinatário recusado não repete', async () => {
  const m = letter({ subject: 'Pagamento confirmado', body: 'Olá.', profile: { ...PROFILES.financeiro } });
  const calls = [];
  const ok = { MAIL_FROM: 'acesso@nexocursos.net.br', EMAIL: { send: async p => { calls.push(p); return { messageId: 'm-1' }; } } };
  const r = await transport(ok, { to: 'aluno@example.org', ...m, from: 'acesso@nexocursos.net.br' });
  assert.equal(r.status, 'sent');
  assert.deepEqual(calls[0].from, { email: 'acesso@nexocursos.net.br', name: 'NeXo Cursos' });
  assert.equal(calls[0].replyTo, 'financeiro@nexocursos.net.br');
  assert.equal(calls[0].html, m.html);
  assert.equal(calls[0].text, m.text);
  assert.deepEqual(calls[0].attachments, [{ content: LOGO_PNG_BASE64, filename: 'NeXo.png', type: 'image/png', disposition: 'inline', contentId: LOGO_CID }]);
  // HTML recusado por outro motivo: uma nova tentativa só com o texto (que também tem a assinatura inteira).
  const tries = [];
  const picky = { MAIL_FROM: 'acesso@nexocursos.net.br', EMAIL: { send: async p => { tries.push(p); if (p.html) throw Object.assign(Error('x'), { code: 'E_VALIDATION_ERROR' }); return { messageId: 'm-2' }; } } };
  const again = await transport(picky, { to: 'aluno@example.org', ...m });
  assert.deepEqual([again.status, again.errorCode, tries.length, 'html' in tries[1], tries[1].text.includes('Equipe Financeira')], ['sent', 'E_HTML_VALIDATION_ERROR', 2, false, true]);
  const blocked = [];
  const plan = { MAIL_FROM: 'acesso@nexocursos.net.br', EMAIL: { send: async p => { blocked.push(p); throw Object.assign(Error('x'), { code: 'E_RECIPIENT_PLAN_RESTRICTED' }); } } };
  const refused = await transport(plan, { to: 'aluno@example.org', ...m });
  assert.deepEqual([refused.status, refused.restricted, blocked.length], ['failed', true, 1]);
  // Resend: mesmos campos no formato da API (content_id e content_type).
  const real = globalThis.fetch, sent = [];
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: 're-1' }), { status: 200 }); };
  try {
    const out = await transport({ NEXO_ENV: 'test', MAIL_FROM: 'acesso@nexocursos.net.br', RESEND_API_KEY: 're_' + 'x'.repeat(20), MAIL_PROVIDER: 'resend' }, { to: 'aluno@example.org', ...m });
    assert.equal(out.status, 'sent');
  } finally { globalThis.fetch = real; }
  assert.equal(sent[0].from, 'NeXo Cursos <acesso@nexocursos.net.br>');
  assert.equal(sent[0].reply_to, 'financeiro@nexocursos.net.br');
  assert.equal(sent[0].html, m.html);
  assert.deepEqual(sent[0].attachments, [{ content: LOGO_PNG_BASE64, filename: 'NeXo.png', content_type: 'image/png', content_id: LOGO_CID }]);
});

async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', SITE_URL: ORIGIN, MAIL_TEST_TO: 'caixa.teste@example.org' };
  const admin = await db.identity('admin'), student = await db.identity('student');
  const call = async (path, body, who = admin) => {
    const r = await worker.fetch(new Request(ORIGIN + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json',
      Cookie: who.cookie, 'CF-Connecting-IP': '203.0.113.40' }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    return { status: r.status, data: await r.json() };
  };
  const last = to => db.sql.prepare('SELECT subject, body, html, reply_to AS replyTo FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC LIMIT 1').get(to);
  const login = () => worker.fetch(new Request(ORIGIN + '/api/v1/account/login', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.41' },
    body: JSON.stringify({ email: student.email, password: student.password }) }), env);
  return { ...db, env, admin, student, call, last, login };
}

test('Perfis na Administração: sete setores, só o Atendimento confirmado de saída, edição validada, confirmação registrada e permissões', async () => {
  const s = await setup();
  const list = await s.call('/api/v1/admin/mail/remetentes');
  assert.equal(list.status, 200);
  assert.deepEqual(list.data.profiles.map(p => [p.key, p.sector, p.name, p.email, p.confirmed]),
    Object.entries(PROFILES).map(([k, p]) => [k, p.sector, p.name, p.email, k === FALLBACK]));
  assert.deepEqual(Object.fromEntries(list.data.templates.map(t => [t.key, t.sender])), TEMPLATE_SENDER);
  const comercial = list.data.profiles.find(p => p.key === 'comercial');
  // Validação e versão.
  const bad = await s.call('/api/v1/admin/mail/remetentes/comercial', { name: 'Equipe Comercial', email: 'comercial@', version: comercial.version });
  assert.deepEqual([bad.status, bad.data.field], [400, 'email']);
  assert.equal((await s.call('/api/v1/admin/mail/remetentes/comercial', { name: 'Equipe Comercial', email: 'comercial@nexocursos.net.br', version: 99 })).status, 409);
  // Pessoa que assina pela equipe, com cargo, e confirmação da caixa.
  const saved = await s.call('/api/v1/admin/mail/remetentes/comercial', { name: 'Ana Souza', email: 'comercial@nexocursos.net.br', role: 'Consultora comercial',
    confirmed: true, version: comercial.version });
  assert.equal(saved.status, 200);
  assert.deepEqual([saved.data.profile.name, saved.data.profile.role, saved.data.profile.confirmed], ['Ana Souza', 'Consultora comercial', true]);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='mail.sender.confirm' AND entity_id='comercial'").get().n, 1);
  // Trocar o e-mail sem confirmar de novo deixa o perfil aguardando.
  const moved = await s.call('/api/v1/admin/mail/remetentes/comercial', { name: 'Ana Souza', email: 'vendas@nexocursos.net.br', role: 'Consultora comercial',
    version: saved.data.profile.version });
  assert.deepEqual([moved.status, moved.data.profile.email, moved.data.profile.confirmed], [200, 'vendas@nexocursos.net.br', false]);
  // Aluno não vê nada; o perfil Atendimento monta a assinatura para o Outlook, mas não muda remetentes.
  assert.equal((await s.call('/api/v1/admin/mail/remetentes', undefined, s.student)).status, 403);
  const desk = await s.identity('admin', 'atendente@example.invalid', 'Rita Alves', 'atendimento');
  assert.equal((await s.call('/api/v1/admin/mail/remetentes', undefined, desk)).status, 200);
  const outlook = await s.call('/api/v1/admin/mail/assinatura', { name: 'Rita Alves', email: 'suporteNeXo@outlook.com', role: 'Atendimento ao aluno' }, desk);
  assert.equal(outlook.status, 200);
  assert.ok(outlook.data.html.includes('src="data:image/png;base64,iVBOR') && outlook.data.html.includes('Atenciosamente,') && outlook.data.html.includes('>Rita Alves</td>'));
  assert.ok(outlook.data.file.startsWith('\uFEFF<!doctype html>') && outlook.data.text.includes('Rita Alves\nAtendimento ao aluno\nsuporteNeXo@outlook.com'));
  const draft = await s.call('/api/v1/admin/mail/assinatura', { name: 'Rita', email: 'rita@', greeting: false }, desk);
  assert.deepEqual([draft.data.file, draft.data.problems.map(p => p[0]), draft.data.html.includes('Atenciosamente')], [null, ['email'], false]);
  assert.equal((await s.call('/api/v1/admin/mail/remetentes/suporte', { name: 'Equipe de Suporte', email: 'suporte@nexocursos.net.br', version: 1 }, desk)).status, 403);
});

test('Envio real: perfil sem confirmação sai com o Atendimento; confirmado, o setor assina e recebe as respostas', async () => {
  const s = await setup();
  assert.equal((await s.login()).status, 202);
  let mail = s.last(s.student.email);
  whole(mail.html, PROFILES.atendimento);
  assert.equal(mail.replyTo, 'suporteNeXo@outlook.com');
  assert.ok(mail.body.endsWith(signatureText(PROFILES.atendimento)), 'texto termina com a assinatura (código não tem descadastro)');
  assert.match(mail.body, /^Olá, Aluno Teste\.\n\nSeu código de acesso à NeXo Cursos é:\n\n\d{6}\n\nEle vale por 10 minutos/);
  const acesso = (await s.call('/api/v1/admin/mail/remetentes')).data.profiles.find(p => p.key === 'acesso');
  await s.call('/api/v1/admin/mail/remetentes/acesso', { name: 'Equipe de Acesso', email: 'acesso@nexocursos.net.br', confirmed: true, version: acesso.version });
  s.sql.prepare('DELETE FROM login_challenges').run();
  s.sql.prepare('DELETE FROM auth_attempts').run();
  assert.equal((await s.login()).status, 202);
  mail = s.last(s.student.email);
  whole(mail.html, PROFILES.acesso);
  assert.equal(mail.replyTo, 'acesso@nexocursos.net.br');
  for (const other of EMAILS.filter(e => e !== 'acesso@nexocursos.net.br')) assert.ok(!mail.html.includes(other) && !mail.body.includes(other), other);
});

test('Prévias: carrinho assinado pelo Comercial e pagamento pelo Financeiro, só com os contatos do setor e o que vale hoje', async () => {
  const s = await setup();
  const cart = await s.call('/api/v1/admin/mail/previa', { key: 'carrinho' });
  assert.equal(cart.status, 200);
  assert.deepEqual([cart.data.sender.key, cart.data.sender.name, cart.data.sender.confirmed], ['comercial', 'Equipe Comercial', false]);
  assert.deepEqual([cart.data.live.key, cart.data.live.fallback], ['atendimento', true], 'até a confirmação, o envio usa o Atendimento');
  const pay = await s.call('/api/v1/admin/mail/previa', { key: 'pagamento' });
  assert.deepEqual([pay.data.sender.key, pay.data.sender.name], ['financeiro', 'Equipe Financeira']);
  for (const [preview, key] of [[cart.data, 'comercial'], [pay.data, 'financeiro']]) {
    const p = PROFILES[key];
    whole(preview.html.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/, 'cid:' + LOGO_CID), p);
    for (const other of EMAILS.filter(e => e !== p.email)) assert.ok(!preview.html.includes(other) && !preview.text.includes(other), key + ' sem ' + other);
    assert.ok(preview.text.includes(signatureText(p)));
    assert.ok(!/\{\{|\}\}/.test(preview.text + preview.html));
    assert.ok(preview.html.includes('Educação que conecta você ao futuro.') && preview.text.includes('Educação que conecta você ao futuro.'));
  }
  assert.ok(cart.data.text.indexOf(signatureText(PROFILES.comercial)) < cart.data.text.indexOf('Para cancelar a qualquer momento'), 'descadastro depois da assinatura');
  assert.ok(cart.data.html.indexOf('Equipe Comercial') < cart.data.html.indexOf('Para cancelar a qualquer momento'));
  assert.ok(!pay.data.text.includes('Dúvidas:'), 'sem o rodapé antigo repetindo contato');
});
