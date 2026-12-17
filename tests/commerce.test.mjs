import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { simulatedPix } from './support/pix-provider.mjs';

const origin = 'https://example.test';
async function setup(mode = 'test') {
  const db = database();
  const pix = simulatedPix(data => 'data:image/svg+xml;base64,' + btoa('<svg><title>' + data + '</title></svg>'));
  const env = mode === 'test'
    ? { DB: db.DB, NEXO_ENV: 'test', PIX_MODE: 'simulated', TEST_PROVIDER: pix.provider }
    : { DB: db.DB, NEXO_ENV: 'homologacao', PIX_MODE: 'simulated' };
  const versionId = db.offer();
  const session = async user => {
    const r = await worker.fetch(new Request(origin + '/api/v1/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: user.code }) }), env);
    const cookie = r.headers.get('set-cookie').split(';')[0];
    return async (path, body) => {
      const response = await worker.fetch(new Request(origin + '/api/v1/' + path, {
        method: body === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) }), env);
      return { status: response.status, data: response.status === 204 ? null : await response.json() };
    };
  };
  const admin = await session(await db.identity('admin'));
  const student = await session(await db.identity('student'));
  const now = Math.floor(Date.now() / 1000);
  const coupon = (fields = {}) => admin('admin/coupons', { code: 'TESTE10', kind: 'percent', value: 10, versionId: versionId,
    startsAt: now - 60, endsAt: now + 3600, maxUses: null, maxPerUser: 1, ...fields });
  const order = async (code, s = student) => {
    const q = await s('pix/quote', { versionId, ...(code ? { coupon: code } : {}) });
    if (q.status !== 200) return q;
    return s('pix/orders', { versionId, requestId: crypto.randomUUID(), quote: q.data.quote, ...(code ? { coupon: code } : {}) });
  };
  return { ...db, env, pix, versionId, admin, student, session, coupon, order, now };
}

test('Cupom percentual é calculado pelo servidor, gravado no pedido e limitado por aluno', async () => {
  const s = await setup();
  assert.equal((await s.coupon()).status, 201);
  const q = await s.student('pix/quote', { versionId: s.versionId, coupon: ' teste10 ' });
  assert.equal(q.status, 200);
  // 2500 de preço, 510 de promoção: base 1990; 10% = 199
  assert.deepEqual([q.data.priceCents, q.data.offerDiscountCents, q.data.coupon, q.data.amountCents],
    [2500, 510, { code: 'TESTE10', discountCents: 199 }, 1791]);
  const o = await s.order('TESTE10');
  assert.equal(o.status, 200);
  assert.equal(o.data.amountCents, 1791);
  assert.deepEqual({ ...s.sql.prepare('SELECT code,discount_cents FROM coupon_redemptions').get() }, { code: 'TESTE10', discount_cents: 199 });
  assert.equal(s.sql.prepare('SELECT discount_cents FROM pix_checkouts').get().discount_cents, 709);
  const again = await s.student('pix/quote', { versionId: s.versionId, coupon: 'TESTE10' });
  assert.equal(again.status, 422);
  assert.match(again.data.error, /limite de uso/);
  const history = await s.student('pix/orders');
  assert.equal(history.data.items[0].coupon, 'TESTE10');
  assert.equal(history.data.items[0].status, 'pending');
});

test('Cotação adulterada, cupom de outro curso, expirado ou futuro não geram pedido', async () => {
  const s = await setup();
  const other = s.offer('Outro curso');
  await s.coupon({ code: 'OUTRO', versionId: other });
  await s.coupon({ code: 'FUTURO', startsAt: s.now + 600, endsAt: s.now + 7200 });
  for (const [code, message] of [['OUTRO', /não vale para este curso/], ['FUTURO', /ainda não está valendo/], ['NAOEXISTE', /inválido/]]) {
    const q = await s.student('pix/quote', { versionId: s.versionId, coupon: code });
    assert.equal(q.status, 422, code);
    assert.match(q.data.error, message);
  }
  const plain = await s.student('pix/quote', { versionId: s.versionId });
  await s.coupon();
  const tampered = await s.student('pix/orders', { versionId: s.versionId, requestId: crypto.randomUUID(), quote: plain.data.quote, coupon: 'TESTE10' });
  assert.equal(tampered.status, 409);
  s.sql.prepare("UPDATE coupons SET enabled=0 WHERE code='TESTE10'").run();
  const q = await s.student('pix/quote', { versionId: s.versionId, coupon: 'TESTE10' });
  assert.equal(q.status, 422);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 0);
  assert.throws(() => s.sql.prepare("UPDATE coupons SET value=50 WHERE code='TESTE10'").run(), /immutable coupon/);
});

test('Cupom fixo nunca deixa o pedido abaixo de R$ 1,00 e o limite total conta só pedidos não cancelados', async () => {
  const s = await setup();
  assert.equal((await s.coupon({ code: 'GRANDE', kind: 'fixed', value: 999999, maxUses: 1 })).status, 201);
  const q = await s.student('pix/quote', { versionId: s.versionId, coupon: 'GRANDE' });
  assert.equal(q.data.amountCents, 100);
  assert.equal((await s.order('GRANDE')).status, 200);
  const second = await s.session(await s.identity('student', 'outro@example.invalid'));
  assert.equal((await second('pix/quote', { versionId: s.versionId, coupon: 'GRANDE' })).status, 422);
  s.sql.prepare("UPDATE financial_orders SET status='cancelled'").run();
  assert.equal((await second('pix/quote', { versionId: s.versionId, coupon: 'GRANDE' })).status, 200);
});

test('Gestão comercial: só administradores, oferta ativa exige versão publicada e a vitrine pública reflete o preço', async () => {
  const s = await setup();
  assert.equal((await s.student('admin/offers')).status, 403);
  assert.equal((await s.student('admin/coupons', {})).status, 403);
  const draft = crypto.randomUUID(), course = crypto.randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Rascunho');
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'draft')").run(draft, course);
  assert.equal((await s.admin('admin/offers', { versionId: draft, priceCents: 5000, enabled: true })).status, 409);
  assert.equal((await s.admin('admin/offers', { versionId: draft, priceCents: 5000, enabled: false })).status, 200);
  assert.equal((await s.admin('admin/offers', { versionId: s.versionId, priceCents: 9900, discountCents: 9850, discountUntil: s.now + 60, enabled: true })).status, 400);
  assert.equal((await s.admin('admin/offers', { versionId: s.versionId, priceCents: 9900, discountCents: 1000, discountUntil: s.now + 3600, enabled: true })).status, 200);
  const list = await s.admin('admin/offers');
  assert.equal(list.data.items.length, 2);
  const shop = await worker.fetch(new Request(origin + '/api/v1/offers'), s.env);
  const items = (await shop.json()).items;
  assert.deepEqual(items.map(i => [i.title, i.priceCents, i.discountCents]), [['Planilhas para o trabalho', 9900, 1000]]);
  const actions = s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'offer.%' OR action LIKE 'coupon.%'").all().map(r => r.action);
  assert.deepEqual(actions, ['offer.save', 'offer.save']);
  assert.equal((await s.coupon({ code: 'ab' })).status, 400);
  assert.equal((await s.coupon({ value: 95 })).status, 400);
  assert.equal((await s.coupon()).status, 201);
  assert.equal((await s.coupon()).status, 409);
  assert.equal((await s.admin('admin/coupons/TESTE10/disable', {})).status, 200);
  assert.equal((await s.admin('admin/coupons')).data.items[0].enabled, 0);
});

test('Pix simulado da homologação: aprovação só pela gestão, confirmação pela consulta e matrícula automática', async () => {
  const s = await setup('homologacao');
  const shop = await (await worker.fetch(new Request(origin + '/api/v1/offers'), s.env)).json();
  assert.equal(shop.mode, 'simulation');
  const o = await s.order();
  assert.equal(o.status, 200);
  assert.equal(o.data.status, 'pending');
  assert.match(o.data.copyPaste, /^NEXO-HOMOLOGACAO-SEM-VALOR:[a-f0-9]{32}$/);
  assert.match(o.data.qrImage, /^data:image\/svg\+xml;base64,/);
  // Nenhum caminho público ou do próprio aluno confirma pagamento.
  assert.equal((await s.student('pix/orders/' + o.data.orderId + '/simulate', {})).status, 404);
  const intruder = await s.session(await s.identity('student', 'intruso@example.invalid'));
  assert.equal((await intruder('admin/pix/simulated')).status, 403);
  assert.equal((await intruder('admin/pix/simulated/' + o.data.orderId + '/approve', {})).status, 403);
  assert.equal((await s.student('admin/pix/simulated/' + o.data.orderId + '/approve', {})).status, 403);
  const webhook = await worker.fetch(new Request(origin + '/api/v1/pix/webhook/pix', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pix: [{ txid: s.sql.prepare('SELECT reference FROM financial_orders').get().reference }] }) }), s.env);
  assert.equal(webhook.status, 403);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 0);
  const pending = await s.admin('admin/pix/simulated');
  assert.equal(pending.status, 200);
  assert.deepEqual(pending.data.items.map(i => [i.orderId, i.amountCents]), [[o.data.orderId, o.data.amountCents]]);
  assert.equal((await s.admin('admin/pix/simulated/' + o.data.orderId + '/approve', { extra: 1 })).status, 400);
  const paid = await s.admin('admin/pix/simulated/' + o.data.orderId + '/approve', {});
  assert.equal(paid.status, 200);
  assert.equal(paid.data.status, 'confirmed');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 1);
  assert.equal((await s.admin('admin/pix/simulated/' + o.data.orderId + '/approve', {})).status, 409);
  assert.deepEqual((await s.admin('admin/pix/simulated')).data.items, []);
  const synced = await s.student('pix/orders/' + o.data.orderId + '/sync', {});
  assert.equal(synced.data.status, 'confirmed');
  const actions = s.sql.prepare('SELECT action FROM audit_events WHERE action LIKE ? ORDER BY rowid').all('pix.%').map(r => r.action);
  assert.deepEqual(actions, ['pix.reserve', 'pix.simulated_payment']);
});

test('Simulação de pagamento não existe no ambiente de testes nem em produção', async () => {
  const s = await setup();
  const o = await s.order();
  assert.equal((await s.student('pix/orders/' + o.data.orderId + '/simulate', {})).status, 404);
  assert.equal((await s.admin('admin/pix/simulated')).status, 404);
  assert.equal((await s.admin('admin/pix/simulated/' + o.data.orderId + '/approve', {})).status, 404);
  const prod = { DB: s.DB, NEXO_ENV: 'production', PIX_MODE: 'simulated' };
  const shop = await (await worker.fetch(new Request(origin + '/api/v1/offers'), prod)).json();
  assert.deepEqual(shop, { items: [], mode: 'disabled' });
});
