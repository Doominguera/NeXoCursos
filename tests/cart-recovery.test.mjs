// Prioridade 09: carrinho salvo na conta, lembrete por e-mail e recuperação por link. Casos do aceite: recuperação em
// outro dispositivo, link vencido, compra concluída antes do lembrete, cupom expirado e Pix pendente; sem mensagens ou
// cobranças duplicadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { simulatedPix } from './support/pix-provider.mjs';
import { scanCarts, selection, changesSince } from '../services/finance/carts.mjs';
import { dispatch } from '../services/api/mail-center.mjs';

const SITE = 'https://nexo.example.test';
const SLUGS = ['excel-basico', 'excel-intermediario', 'excel-avancado', 'ia-do-zero-na-pratica'];

async function setup({ env: extra = {} } = {}) {
  const db = database();
  const pix = simulatedPix(data => 'data:image/svg+xml;base64,' + btoa('<svg><title>' + data + '</title></svg>'));
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', PIX_MODE: 'simulated', TEST_PROVIDER: pix.provider, SITE_URL: SITE, ...extra };
  const versions = {};
  for (const slug of SLUGS) {
    const course = randomUUID(), version = randomUUID();
    db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug);
    db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    db.sql.prepare('INSERT INTO pix_offers(version_id,price_cents,discount_cents,enabled) VALUES (?,1990,0,1)').run(version);
    db.sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(version, slug);
    versions[slug] = version;
  }
  const admin = await db.identity('admin');
  const student = await db.identity('student', 'carrinho@example.invalid', 'Carla Souza Mendes');
  const call = async (path, body, cookie) => {
    const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' };
    if (cookie) headers.Cookie = cookie;
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const text = await r.text();
    return { status: r.status, data: text && r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
  };
  // Outra sessão da mesma conta (outro dispositivo).
  const device = async user => {
    const token = randomBytes(32).toString('hex');
    db.sql.prepare(`INSERT INTO sessions(token_hash,user_id,expires_at,absolute_at,created_at,last_seen_at)
      VALUES (?,?,unixepoch()+3600,unixepoch()+7200,unixepoch(),unixepoch())`).run(createHash('sha256').update(token).digest('hex'), user.id);
    return '__Host-nexo=' + token;
  };
  const optIn = (user, offers = 1) => db.sql.prepare(`INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email)
    VALUES (?, (SELECT coalesce(max(revision),0)+1 FROM comm_preferences WHERE user_id=?), 1, 1, ?)`).run(user.id, user.id, offers);
  const settings = (on = 1, hours = 1, linkHours = 72, coupon = null) =>
    db.sql.prepare('UPDATE cart_settings SET reminders=?, inactivity_hours=?, link_hours=?, offer_coupon=? WHERE id=1').run(on, hours, linkHours, coupon);
  // Envelhece o carrinho: a última alteração passa a ter "hours" horas.
  const age = (user, hours = 2) => db.sql.prepare('UPDATE carts SET updated_at=unixepoch()-? WHERE user_id=?').run(hours * 3600, user.id);
  const inbox = to => db.sql.prepare('SELECT subject, body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
  const reminders = user => db.sql.prepare('SELECT revision, status, reason FROM cart_reminders WHERE user_id=? ORDER BY revision').all(user.id).map(r => ({ ...r }));
  const messages = () => db.sql.prepare("SELECT status, reason FROM mail_messages WHERE template='carrinho' ORDER BY rowid").all().map(r => ({ ...r }));
  const title = slug => db.sql.prepare('SELECT title FROM catalog_courses WHERE slug=?').get(slug).title;
  // Pix gerado há "ago" segundos e ainda válido por "valid" segundos (o provedor real pode dar prazos longos).
  const pending = (user, slugs, ago = 7200, valid = 3600) => {
    const id = randomUUID(), now = Math.floor(Date.now() / 1000);
    db.sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES (?,?,?,'pix_test',?,?)`)
      .run(id, user.id, versions[slugs[0]], randomUUID().replaceAll('-', ''), 1990 * slugs.length);
    db.sql.prepare(`INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents,reserved_at) VALUES (?,?,?,0,?)`)
      .run(id, randomBytes(32).toString('hex'), 1990 * slugs.length, now - ago);
    slugs.forEach((slug, n) => {
      db.sql.prepare('INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents) VALUES (?,?,?,?,1990,0,1990)').run(id, n + 1, versions[slug], slug);
      db.sql.prepare("INSERT INTO order_item_locks(user_id,version_id,provider,order_id) VALUES (?,?,'pix_test',?)").run(user.id, versions[slug], id);
    });
    db.sql.prepare('UPDATE pix_checkouts SET issued_ms=?, expires_ms=? WHERE order_id=?').run((now - ago) * 1000, (now + valid) * 1000, id);
    return id;
  };
  const tokenOf = body => body.match(/\/carrinho#retomar=([a-f0-9]{64})/)?.[1];
  const enroll = (user, slug) => db.sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(randomUUID(), user.id, versions[slug]);
  const run = async () => { const scan = await scanCarts(env, { limit: 5 }); const sent = await dispatch(env, { limit: 5 }); return { scan, sent }; };
  return { ...db, env, pix, versions, admin, student, call, device, optIn, settings, age, inbox, reminders, messages, tokenOf, enroll, run, title, pending };
}

test('Carrinho salvo na conta aparece em outro dispositivo; cada conta vê só o seu; visitante e equipe não usam a rota', async () => {
  const s = await setup();
  const first = await s.call('/api/v1/carrinho', { items: ['excel-basico', 'ia-do-zero-na-pratica'], preset: null, mode: 2 }, s.student.cookie);
  assert.equal(first.status, 200);
  assert.deepEqual(first.data.items, ['excel-basico', 'ia-do-zero-na-pratica']);
  assert.equal(first.data.mode, 2);
  assert.equal(first.data.totalCents, 3490, 'combo duplo calculado no servidor');
  assert.equal(first.data.revision, 1);
  // Outro dispositivo, mesma conta: a seleção volta igual e com a mesma marca de dono.
  const other = await s.device(s.student);
  const again = await s.call('/api/v1/carrinho', undefined, other);
  assert.deepEqual(again.data.items, first.data.items);
  assert.equal(again.data.owner, first.data.owner);
  assert.deepEqual(again.data.changes, []);
  // Salvar a mesma seleção não cria nova versão (nada de reiniciar o prazo à toa).
  assert.equal((await s.call('/api/v1/carrinho', { items: ['excel-basico', 'ia-do-zero-na-pratica'], mode: 2 }, other)).data.revision, 1);
  assert.equal((await s.call('/api/v1/carrinho', { items: ['excel-basico'], mode: 1 }, other)).data.revision, 2);
  // Outra conta não vê nada desta.
  const someone = await s.identity('student', 'outra@example.invalid');
  const theirs = await s.call('/api/v1/carrinho', undefined, someone.cookie);
  assert.deepEqual(theirs.data.items, []);
  assert.notEqual(theirs.data.owner, first.data.owner);
  assert.equal((await s.call('/api/v1/carrinho', undefined, s.admin.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/carrinho')).status, 401);
  // Validação: no máximo 3 cursos, sem repetição, só cursos do catálogo e sem campos extras.
  for (const bad of [{ items: ['excel-basico', 'excel-basico'] }, { items: SLUGS }, { items: ['nao-existe'] }, { items: [], extra: 1 }, { items: 'excel-basico' }])
    assert.equal((await s.call('/api/v1/carrinho', bad, s.student.cookie)).status, 400, JSON.stringify(bad));
  // Mudança de preço depois de montar: aparece na retomada da conta, antes do pagamento.
  s.sql.prepare('UPDATE pix_offers SET price_cents=2490 WHERE version_id=?').run(s.versions['excel-basico']);
  const changed = await s.call('/api/v1/carrinho', undefined, other);
  assert.deepEqual(changed.data.changes, ['O valor de ' + s.title('excel-basico') + ' mudou de R$ 19,90 para R$ 24,90.']);
});

test('Lembrete: sai uma vez para quem aceitou ofertas, com link que recupera a seleção em outro dispositivo sem entrar na conta', async () => {
  const s = await setup();
  s.optIn(s.student);
  s.settings(1, 1);
  await s.call('/api/v1/carrinho', { items: ['excel-basico', 'excel-intermediario'], preset: null, mode: 2 }, s.student.cookie);
  // Dentro do prazo: nada acontece.
  assert.deepEqual((await s.run()).scan.verificados, 0);
  s.age(s.student, 2);
  const { scan } = await s.run();
  assert.equal(scan.agendados, 1);
  const mail = s.inbox('carrinho@example.invalid');
  assert.equal(mail.length, 1);
  assert.equal(mail[0].subject, 'Seus cursos continuam no carrinho');
  assert.match(mail[0].body, /Olá, Carla Souza Mendes\./);
  assert.ok(mail[0].body.includes('• ' + s.title('excel-basico') + ' (R$ 19,90)\n• ' + s.title('excel-intermediario') + ' (R$ 19,90)'));
  assert.match(mail[0].body, /Valor no Pix hoje: R\$ 34,90 com o desconto do Combo Duplo\./);
  assert.match(mail[0].body, /use o link abaixo até \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/);
  assert.match(mail[0].body, /Para cancelar a qualquer momento: https:\/\/nexo\.example\.test\/descadastro#[a-f0-9]{64}/);
  assert.doesNotMatch(mail[0].body, /Oferta para você/);
  const token = s.tokenOf(mail[0].body);
  assert.ok(token, 'link de recuperação no e-mail');
  // Só o resumo do token fica no banco.
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM cart_links WHERE token_hash=?').get(createHash('sha256').update(token).digest('hex')).n, 1);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM cart_links WHERE token_hash=?").get(token).n, 0);
  // Sem duplicidade: novas rodadas não criam outro lembrete para a mesma versão do carrinho.
  await s.run(); await s.run();
  assert.equal(s.inbox('carrinho@example.invalid').length, 1);
  assert.deepEqual(s.reminders(s.student).map(r => r.status), ['agendado']);
  // Outro dispositivo, sem sessão: o link devolve a seleção conferida (não cria sessão nem cookie).
  const back = await worker.fetch(new Request(SITE + '/api/v1/carrinho/retomar', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token }) }), s.env);
  assert.equal(back.status, 200);
  assert.equal(back.headers.get('set-cookie'), null);
  const data = await back.json();
  assert.deepEqual(data.items, ['excel-basico', 'excel-intermediario']);
  assert.equal(data.totalCents, 3490);
  assert.deepEqual(data.changes, []);
  assert.equal(data.pixPending, false);
  assert.equal(s.sql.prepare('SELECT opens FROM cart_links').get().opens, 1);
  // Mais de 7 dias de intervalo entre lembretes da mesma pessoa: nova versão logo depois não gera outro e-mail.
  await s.call('/api/v1/carrinho', { items: ['excel-avancado'], mode: 1 }, s.student.cookie);
  s.age(s.student, 2);
  await s.run();
  assert.deepEqual(s.reminders(s.student).map(r => [r.status, r.reason]), [['agendado', null], ['nao_enviado', 'lembrete recente (no máximo um a cada 7 dias)']]);
  assert.equal(s.inbox('carrinho@example.invalid').length, 1);
});

test('Sem lembrete: compra concluída antes, carrinho esvaziado, sem aceite de ofertas, descadastro e lembrete desligado', async () => {
  const s = await setup();
  s.settings(1, 1);
  const people = {};
  for (const name of ['comprou', 'parcial', 'esvaziou', 'semaceite', 'descadastrou']) {
    people[name] = await s.identity('student', name + '@example.invalid');
    if (name !== 'semaceite') s.optIn(people[name]);
  }
  for (const p of Object.values(people)) await s.call('/api/v1/carrinho', { items: ['excel-basico', 'excel-avancado'] }, p.cookie);
  s.enroll(people.comprou, 'excel-basico'); s.enroll(people.comprou, 'excel-avancado');
  s.enroll(people.parcial, 'excel-basico');
  await s.call('/api/v1/carrinho', { items: [] }, people.esvaziou.cookie);
  s.sql.prepare('INSERT INTO mail_optout(user_id, offers, notes) VALUES (?,0,1)').run(people.descadastrou.id);
  s.sql.prepare('UPDATE carts SET updated_at=unixepoch()-7200').run();
  await s.run();
  const decided = Object.fromEntries(Object.entries(people).map(([k, p]) => [k, s.reminders(p).map(r => r.status + ': ' + r.reason).join()]));
  assert.deepEqual(decided, {
    comprou: 'comprado: cursos já comprados', parcial: 'nao_enviado: compra concluída depois do carrinho', esvaziou: '',
    semaceite: 'nao_enviado: sem permissão de contato', descadastrou: 'nao_enviado: descadastrado de ofertas' });
  assert.equal(s.sql.prepare("SELECT state FROM carts WHERE user_id=?").get(people.comprou.id).state, 'comprado');
  assert.equal(s.sql.prepare("SELECT state FROM carts WHERE user_id=?").get(people.esvaziou.id).state, 'esvaziado');
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM mail_simulated").get().n, 0);
  // Lembrete desligado: o abandono fica registrado, sem e-mail (e ligar depois não dispara lembretes antigos).
  const quieto = await s.identity('student', 'quieto@example.invalid');
  s.optIn(quieto);
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, quieto.cookie);
  s.settings(0, 1); s.age(quieto, 2);
  await s.run();
  s.settings(1, 1);
  await s.run();
  assert.deepEqual(s.reminders(quieto).map(r => r.reason), ['lembretes desligados']);
  assert.equal(s.inbox('quieto@example.invalid').length, 0);
});

test('Compra concluída depois do agendamento e antes do envio: o e-mail não sai', async () => {
  const s = await setup();
  s.optIn(s.student); s.settings(1, 1);
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, s.student.cookie);
  s.age(s.student, 2);
  assert.equal((await scanCarts(s.env)).agendados, 1);
  s.enroll(s.student, 'excel-basico');
  await dispatch(s.env, { limit: 5 });
  assert.deepEqual(s.messages(), [{ status: 'ignorado', reason: 'cursos já comprados' }]);
  assert.equal(s.inbox('carrinho@example.invalid').length, 0);
  // Esvaziar o carrinho depois de comprar tudo fica registrado como compra, não como desistência.
  await s.call('/api/v1/carrinho', { items: [] }, s.student.cookie);
  assert.equal(s.sql.prepare('SELECT state FROM carts WHERE user_id=?').get(s.student.id).state, 'comprado');
});

test('Pix pendente não é abandono: sem lembrete enquanto vale, retomada leva ao mesmo pedido e o Pix vencido volta a contar', async () => {
  const s = await setup();
  s.settings(1, 1);
  // Pix gerado agora: a atividade conta a partir dele, e o carrinho envelhecido ainda não passou do prazo.
  const agora = await s.identity('student', 'agora@example.invalid');
  s.optIn(agora);
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, agora.cookie);
  const q1 = await s.call('/api/v1/pix/quote', { items: [s.versions['excel-basico']] }, agora.cookie);
  const o1 = await s.call('/api/v1/pix/orders', { items: [s.versions['excel-basico']], requestId: randomUUID(), quote: q1.data.quote }, agora.cookie);
  assert.equal(o1.data.status, 'pending');
  s.age(agora, 2);
  assert.equal((await scanCarts(s.env)).verificados, 0);
  s.sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE id=?").run(o1.data.orderId);
  // Pix gerado há 2 horas e ainda válido (prazo longo do provedor): passou do prazo, mas não é abandono.
  s.optIn(s.student);
  await s.call('/api/v1/carrinho', { items: ['excel-basico', 'excel-avancado'] }, s.student.cookie);
  const ids = [s.versions['excel-basico'], s.versions['excel-avancado']];
  s.age(s.student, 3);
  s.pending(s.student, ['excel-basico', 'excel-avancado']);
  const scan = await scanCarts(s.env);
  assert.equal(scan.pixPendente, 1);
  assert.deepEqual(s.reminders(s.student), []);
  // Gestão: o carrinho aparece como Pix pendente, separado dos abandonados.
  const panel = await s.call('/api/v1/admin/carrinhos', undefined, s.admin.cookie);
  assert.deepEqual(panel.data.items.map(i => i.situation).sort(), ['Ativo', 'Pix pendente']);
  assert.equal(panel.data.totals.pixPendente, 1);
  assert.equal(panel.data.totals.abandonados, 0);
  // Nova cotação para os mesmos cursos: o servidor aponta o pedido existente (nenhuma cobrança nova).
  const again = await s.call('/api/v1/pix/quote', { items: ids }, s.student.cookie);
  assert.equal(again.status, 409);
  assert.equal(again.data.reason, 'pending');
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM financial_orders WHERE user_id=?").get(s.student.id).n, 1);
  // O Pix venceu e foi conciliado: o carrinho volta a ser abandono e o lembrete sai, uma vez.
  s.sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE user_id=?").run(s.student.id);
  const later = await s.run();
  assert.equal(later.scan.agendados, 1);
  await s.run();
  assert.equal(s.inbox('carrinho@example.invalid').length, 1);
});

test('Retomada: link vencido, inválido, cupom expirado, preço alterado, curso fechado e Pix pendente informados antes do pagamento', async () => {
  const s = await setup();
  s.optIn(s.student);
  const now = Math.floor(Date.now() / 1000);
  s.sql.prepare(`INSERT INTO coupons(code,kind,value,version_id,starts_at,ends_at,max_uses,max_per_user,enabled,created_by)
    VALUES ('VOLTA10','percent',10,NULL,?,?,NULL,1,1,?)`).run(now - 3600, now + 86400, s.admin.id);
  s.settings(1, 1, 48, 'VOLTA10');
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, s.student.cookie);
  s.age(s.student, 2);
  await s.run();
  const body = s.inbox('carrinho@example.invalid')[0].body;
  assert.match(body, /Oferta para você: use o cupom VOLTA10 e ganhe 10% de desconto \(válido até \d{2}\/\d{2}\/\d{4}\)\./);
  const token = s.tokenOf(body);
  const redeem = t => s.call('/api/v1/carrinho/retomar', { token: t });
  const ok = await redeem(token);
  assert.deepEqual(ok.data.coupon, { code: 'VOLTA10', valid: true, discountCents: 199, endsAt: now + 86400 });
  // Cupom expirado depois do envio: a retomada avisa e segue sem ele.
  s.sql.prepare('UPDATE coupons SET ends_at=? WHERE code=?').run(now - 60, 'VOLTA10');
  s.sql.prepare('UPDATE pix_offers SET price_cents=2490 WHERE version_id=?').run(s.versions['excel-basico']);
  const later = await redeem(token);
  assert.equal(later.data.coupon.valid, false);
  assert.deepEqual(later.data.changes, ['O valor de ' + s.title('excel-basico') + ' mudou de R$ 19,90 para R$ 24,90.',
    'O cupom VOLTA10 não vale mais: este cupom expirou. O pagamento segue sem ele.']);
  // Curso fechado para inscrições: sai da seleção, com o aviso.
  s.sql.prepare("UPDATE catalog_courses SET open=0 WHERE slug='excel-basico'").run();
  const closed = await redeem(token);
  assert.deepEqual(closed.data.items, []);
  assert.deepEqual(closed.data.changes.slice(0, 1), [s.title('excel-basico') + ' não está com inscrições abertas no momento e saiu da seleção.']);
  s.sql.prepare("UPDATE catalog_courses SET open=1 WHERE slug='excel-basico'").run();
  // Pix pendente para os mesmos cursos: a retomada avisa que o pedido existente continua valendo.
  const q = await s.call('/api/v1/pix/quote', { items: [s.versions['excel-basico']] }, s.student.cookie);
  await s.call('/api/v1/pix/orders', { items: [s.versions['excel-basico']], requestId: randomUUID(), quote: q.data.quote }, s.student.cookie);
  assert.equal((await redeem(token)).data.pixPending, true);
  // Compra concluída depois do lembrete: o curso sai da seleção.
  s.sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE user_id=?").run(s.student.id);
  s.enroll(s.student, 'excel-basico');
  const owned = await redeem(token);
  assert.deepEqual(owned.data.items, []);
  assert.equal(owned.data.bought, 1);
  assert.equal(owned.data.changes[0], 'Você já tem ' + s.title('excel-basico') + '. O curso saiu da seleção.');
  // Link vencido (enviado há 3 dias com validade de 48 horas) e link inválido. A validade de um link não muda depois de criado.
  assert.throws(() => s.sql.prepare('UPDATE cart_links SET expires_at=created_at+1').run(), /immutable cart link/);
  const old = randomBytes(32).toString('hex');
  s.sql.prepare(`INSERT INTO cart_links(token_hash,user_id,revision,items,preset,prices,total_cents,coupon,created_at,expires_at)
    SELECT ?, user_id, revision, items, preset, prices, total_cents, coupon, unixepoch()-259200, unixepoch()-86400 FROM cart_links LIMIT 1`)
    .run(createHash('sha256').update(old).digest('hex'));
  const expired = await redeem(old);
  assert.equal(expired.status, 410);
  assert.match(expired.data.error, /^Este link de recuperação venceu em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}\./);
  assert.equal(s.sql.prepare('SELECT opens FROM cart_links WHERE token_hash=?').get(createHash('sha256').update(old).digest('hex')).opens, 0);
  assert.equal((await redeem('a'.repeat(64))).status, 404);
  assert.equal((await redeem('curto')).status, 400);
  assert.equal((await s.call('/api/v1/carrinho/retomar', { token, extra: 1 })).status, 400);
});

test('Homologação com provedor real: lembrete só para a lista de testes; o painel mostra a decisão de cada carrinho', async () => {
  const sent = [];
  const EMAIL = { async send(m) { sent.push(m); return { messageId: 'teste-' + sent.length }; } };
  const s = await setup({ env: { NEXO_ENV: 'homologacao', EMAIL, MAIL_FROM: 'acesso@nexo.test', MAIL_TEST_TO: 'lista.testes@example.org', TEST_PROVIDER: undefined } });
  s.settings(1, 1);
  const fora = s.student, dentro = await s.identity('student', 'lista.testes@example.org', 'Pessoa da Lista');
  for (const p of [fora, dentro]) { s.optIn(p); await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, p.cookie); }
  s.sql.prepare('UPDATE carts SET updated_at=unixepoch()-7200').run();
  await s.run();
  assert.deepEqual(s.reminders(fora).map(r => r.reason), ['homologação: destinatário fora da lista de testes']);
  assert.deepEqual(s.reminders(dentro).map(r => r.status), ['agendado']);
  assert.deepEqual(sent.map(m => m.to), ['lista.testes@example.org']);
  const panel = await s.call('/api/v1/admin/carrinhos?dias=7', undefined, s.admin.cookie);
  assert.equal(panel.status, 200);
  assert.equal(panel.data.sandboxed, true);
  assert.deepEqual(panel.data.items.map(i => i.situation).sort(), ['Abandonado (sem lembrete)', 'Lembrete enviado']);
  assert.ok(panel.data.items.every(i => /•••@/.test(i.who)), 'e-mails mascarados');
  assert.equal(panel.data.totals.abandonados, 2);
  assert.equal(panel.data.totals.lembretes, 1);
  assert.equal(panel.data.totals.aceitos, 1);
});

test('Administração: regras validadas, permissão de Vendas e rodada manual sem duplicar envios', async () => {
  const s = await setup();
  const save = (body, cookie = s.admin.cookie) => s.call('/api/v1/admin/carrinhos/configuracao', body, cookie);
  assert.equal((await save({ reminders: true, inactivityHours: 0, linkHours: 24, offerCoupon: null })).status, 400);
  assert.equal((await save({ reminders: true, inactivityHours: 6, linkHours: 400, offerCoupon: null })).status, 400);
  assert.equal((await save({ reminders: true, inactivityHours: 6, linkHours: 24, offerCoupon: 'NAOEXISTE' })).status, 400);
  const ok = await save({ reminders: true, inactivityHours: 6, linkHours: 24, offerCoupon: null });
  assert.equal(ok.status, 200);
  assert.deepEqual([ok.data.settings.reminders, ok.data.settings.inactivityHours, ok.data.settings.linkHours], [true, 6, 24]);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='cart.settings'").get().n, 1);
  // Perfil sem Vendas (Editor de aulas) não consulta; Atendimento só consulta; Financeiro consulta e altera.
  const editor = await s.identity('admin', 'editor@example.invalid', 'Equipe Aulas', 'editor-aulas');
  assert.equal((await s.call('/api/v1/admin/carrinhos', undefined, editor.cookie)).status, 403);
  const support = await s.identity('admin', 'atendimento@example.invalid', 'Equipe Atendimento', 'atendimento');
  assert.equal((await s.call('/api/v1/admin/carrinhos', undefined, support.cookie)).status, 200);
  const finance = await s.identity('admin', 'financeiro@example.invalid', 'Equipe Financeiro', 'financeiro');
  assert.equal((await save({ reminders: true, inactivityHours: 6, linkHours: 24, offerCoupon: null }, finance.cookie)).status, 200);
  assert.equal((await save({ reminders: false, inactivityHours: 6, linkHours: 24, offerCoupon: null }, support.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/carrinhos/processar', {}, support.cookie)).status, 403);
  s.optIn(s.student);
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, s.student.cookie);
  s.age(s.student, 7);
  const first = await s.call('/api/v1/admin/carrinhos/processar', {}, s.admin.cookie);
  assert.equal(first.data.scan.agendados, 1);
  assert.equal(first.data.sent.aceito, 1);
  const second = await s.call('/api/v1/admin/carrinhos/processar', {}, s.admin.cookie);
  assert.equal(second.data.scan.verificados, 0);
  assert.equal(s.inbox('carrinho@example.invalid').length, 1);
});

test('Seleção e mudanças: combo, curso inexistente e total alterado', async () => {
  const s = await setup();
  const sel = await selection(s.env.DB, ['excel-basico', 'excel-avancado', 'nao-existe']);
  assert.deepEqual(sel.items.map(i => [i.slug, i.exists, i.available]), [['excel-basico', true, true], ['excel-avancado', true, true], ['nao-existe', false, false]]);
  assert.equal(sel.totalCents, 3490);
  assert.equal(sel.label, 'Combo Duplo');
  assert.deepEqual(changesSince({ prices: { 'excel-basico': 1990, 'excel-avancado': 1990 }, totalCents: 3490 }, sel),
    ['nao-existe não está com inscrições abertas no momento e saiu da seleção.']);
  // Preço do combo alterado pela gestão: os cursos mantêm o valor, e o total explica a mudança.
  s.sql.prepare('UPDATE combo_tiers SET price_cents=3290 WHERE size=2').run();
  assert.deepEqual(changesSince({ prices: { 'excel-basico': 1990, 'excel-avancado': 1990 }, totalCents: 3490 }, await selection(s.env.DB, ['excel-basico', 'excel-avancado'])),
    ['O total da seleção passou de R$ 34,90 para R$ 32,90 (com o desconto do Combo Duplo).']);
});

test('Migração 0041 é reversível: guarda carrinhos e lembretes, devolve a central de e-mails anterior e aplica de novo', async () => {
  const s = await setup();
  s.optIn(s.student); s.settings(1, 1);
  await s.call('/api/v1/carrinho', { items: ['excel-basico'] }, s.student.cookie);
  s.age(s.student, 2);
  await s.run();
  const before = s.sql.prepare("SELECT count(*) AS n FROM mail_messages WHERE template<>'carrinho'").get().n;
  // Reversão na ordem inversa: a 0047 (jornada do aluno) reconstrói as mesmas tabelas de e-mail e sai antes.
  s.sql.exec(readFileSync('database/rollback/0047_mail_journeys.down.sql', 'utf8'));
  s.sql.exec(readFileSync('database/rollback/0041_cart_recovery.down.sql', 'utf8'));
  const names = s.sql.prepare("SELECT name FROM sqlite_master WHERE type='table' AND (name LIKE 'cart%')").all().map(r => r.name).sort();
  assert.deepEqual(names, ['cart_links_0041', 'cart_reminders_0041', 'cart_settings_0041', 'carts_0041']);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM carts_0041').get().n, 1);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_messages_0041').get().n, 1);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM mail_messages').get().n, before);
  assert.deepEqual(s.sql.prepare('SELECT key FROM mail_templates ORDER BY key').all().map(r => r.key),
    ['cadastro', 'certificado', 'codigo', 'liberacao', 'oferta', 'pagamento', 'recado', 'senha']);
  assert.deepEqual(s.sql.prepare('PRAGMA foreign_key_check').all(), []);
  s.sql.exec(readFileSync('database/migrations/0041_cart_recovery.sql', 'utf8'));
  s.sql.exec(readFileSync('database/migrations/0047_mail_journeys.sql', 'utf8'));
  s.sql.exec("INSERT INTO carts SELECT * FROM carts_0041");
  assert.equal((await s.call('/api/v1/carrinho', undefined, s.student.cookie)).data.items[0], 'excel-basico');
});
