import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { simulatedPix } from './support/pix-provider.mjs';
import { allocate } from '../services/finance/combos.mjs';

const origin = 'https://example.test';
const SLUGS = ['excel-basico', 'excel-intermediario', 'excel-avancado', 'ia-do-zero-na-pratica'];

// Catálogo com quatro cursos vendáveis a R$ 19,90, como a homologação fica depois do seed.
async function setup(mode = 'test') {
  const db = database();
  const pix = simulatedPix(data => 'data:image/svg+xml;base64,' + btoa('<svg><title>' + data + '</title></svg>'));
  const env = mode === 'test'
    ? { DB: db.DB, NEXO_ENV: 'test', PIX_MODE: 'simulated', TEST_PROVIDER: pix.provider }
    : { DB: db.DB, NEXO_ENV: 'homologacao', PIX_MODE: 'simulated' };
  const versions = {};
  for (const slug of SLUGS) {
    const course = crypto.randomUUID(), version = crypto.randomUUID();
    db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (homologação)');
    db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    db.sql.prepare('INSERT INTO pix_offers(version_id,price_cents,discount_cents,enabled) VALUES (?,1990,0,1)').run(version);
    db.sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(version, slug);
    versions[slug] = version;
  }
  const session = async user => {
    const cookie = user.cookie;
    return async (path, body) => {
      const response = await worker.fetch(new Request(origin + '/api/v1/' + path, {
        method: body === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) }), env);
      const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await response.arrayBuffer());
      return { status: response.status, data: text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
    };
  };
  const admin = await session(await db.identity('admin'));
  const student = await session(await db.identity('student'));
  const ids = slugs => slugs.map(s => versions[s]);
  const quote = (slugs, extra = {}, who = student) => who('pix/quote', { items: ids(slugs), ...extra });
  const buy = async (slugs, extra = {}, who = student) => {
    const q = await quote(slugs, extra, who);
    if (q.status !== 200) return q;
    return who('pix/orders', { items: ids(slugs), requestId: crypto.randomUUID(), quote: q.data.quote, ...extra });
  };
  return { ...db, env, pix, versions, admin, student, session, ids, quote, buy };
}
const ref = (s, id) => s.sql.prepare('SELECT reference FROM financial_orders WHERE id=?').get(id).reference;

test('Rateio em centavos: a soma dos itens é sempre o total, sem item zerado', () => {
  assert.deepEqual(allocate([1990, 1990, 1990], 4490).map(i => i.paidCents), [1496, 1497, 1497]);
  assert.deepEqual(allocate([1990, 1990], 3490).map(i => i.paidCents), [1745, 1745]);
  assert.deepEqual(allocate([1990], 1990).map(i => i.discountCents), [0]);
  for (let n = 0; n < 500; n++) {
    const list = Array.from({ length: 1 + (n % 3) }, (_, i) => 100 + ((n * 37 + i * 101) % 20000));
    const sum = list.reduce((a, b) => a + b, 0);
    const total = Math.max(list.length, Math.floor(sum * ((n % 97) + 1) / 100));
    const out = allocate(list, total);
    assert.equal(out.reduce((a, i) => a + i.paidCents, 0), total);
    assert.ok(out.every(i => i.paidCents >= 1 && i.paidCents === i.listCents - i.discountCents));
  }
  assert.throws(() => allocate([1990], 2000), /Rateio/);
});

test('Preços aprovados: R$ 19,90 avulso, R$ 34,90 por dois e R$ 44,90 por três, calculados no servidor', async () => {
  const s = await setup();
  const one = await s.quote(['excel-basico']);
  assert.deepEqual([one.status, one.data.amountCents, one.data.savingsCents, one.data.label], [200, 1990, 0, 'Individual']);
  const two = await s.quote(['excel-basico', 'ia-do-zero-na-pratica']);
  // Carga somada pelo nível: dois iniciantes, 20 h + 20 h.
  assert.deepEqual([two.data.amountCents, two.data.comboDiscountCents, two.data.savingsPercent, two.data.hours], [3490, 490, 12.31, 40]);
  const three = await s.quote(['excel-basico', 'excel-intermediario', 'excel-avancado']);
  assert.deepEqual([three.data.amountCents, three.data.savingsCents, three.data.savingsPercent, three.data.hours, three.data.label],
    [4490, 1480, 24.79, 120, 'Combo Triplo']); // 20 h + 40 h + 60 h
  assert.deepEqual(three.data.items.map(i => i.paidCents), [1496, 1497, 1497]);
  assert.equal((await s.quote(['excel-basico', 'excel-basico'])).status, 400, 'curso duplicado');
  assert.equal((await s.quote([...SLUGS])).status, 400, 'mais de três cursos');
  assert.equal((await s.student('pix/quote', { items: [s.versions['excel-basico']], extra: 1 })).status, 400);
  const shop = await (await worker.fetch(new Request(origin + '/api/v1/combos'), s.env)).json();
  assert.deepEqual(shop.tiers.map(t => [t.size, t.priceCents]), [[2, 3490], [3, 4490]]);
  assert.equal(shop.couponStack, false);
  assert.equal(shop.presets.length, 6);
  assert.deepEqual(shop.presets[0].courses, ['excel-basico', 'excel-intermediario', 'excel-avancado']);
});

test('Combo gera um pedido, um Pix e todas as matrículas na confirmação, com itens imutáveis', async () => {
  const s = await setup();
  const o = await s.buy(['excel-basico', 'excel-intermediario', 'excel-avancado'], { preset: 'excel-completo' });
  assert.equal(o.status, 200);
  assert.equal(o.data.status, 'pending');
  assert.equal(o.data.amountCents, 4490);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 1);
  const items = s.sql.prepare('SELECT position, list_cents, discount_cents, paid_cents FROM order_items ORDER BY position').all();
  assert.deepEqual(items.map(i => i.paid_cents), [1496, 1497, 1497]);
  assert.deepEqual({ ...s.sql.prepare('SELECT size, list_cents, combo_discount_cents, coupon_discount_cents, preset FROM order_combos').get() },
    { size: 3, list_cents: 5970, combo_discount_cents: 1480, coupon_discount_cents: 0, preset: 'excel-completo' });
  assert.throws(() => s.sql.prepare('UPDATE order_items SET paid_cents=1').run(), /immutable order item/);
  assert.throws(() => s.sql.prepare('DELETE FROM order_items').run(), /immutable order item/);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM order_item_locks').get().n, 3);
  s.pix.paid(ref(s, o.data.orderId));
  const done = await s.student('pix/orders/' + o.data.orderId + '/sync', {});
  assert.equal(done.data.status, 'confirmed');
  const enrolled = s.sql.prepare('SELECT version_id FROM enrollments ORDER BY version_id').all().map(r => r.version_id);
  assert.deepEqual(enrolled, s.ids(['excel-basico', 'excel-intermediario', 'excel-avancado']).sort());
  assert.equal(s.sql.prepare('SELECT count(*) n FROM order_item_locks').get().n, 0, 'travas liberadas');
  // Notificação repetida não cria matrícula nem recibo a mais.
  const again = await worker.fetch(new Request(origin + '/api/v1/pix/webhook/pix', s.pix.notification(ref(s, o.data.orderId))), s.env);
  assert.equal(again.status, 204);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 3);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_receipts').get().n, 1);
  const history = await s.student('pix/orders');
  assert.deepEqual(history.data.items[0].courses.map(c => c.paidCents), [1496, 1497, 1497]);
  // Cursos já adquiridos não entram em novo pedido.
  const owned = await s.quote(['excel-basico', 'ia-do-zero-na-pratica']);
  assert.deepEqual([owned.status, owned.data.reason, owned.data.versionId], [409, 'enrolled', s.versions['excel-basico']]);
});

test('Duplicidade: o mesmo curso não fica em dois Pix pendentes, nem sozinho nem em combo', async () => {
  const s = await setup();
  const first = await s.buy(['excel-basico', 'ia-do-zero-na-pratica']);
  assert.equal(first.status, 200);
  const blocked = await s.quote(['ia-do-zero-na-pratica', 'excel-avancado']);
  assert.deepEqual([blocked.status, blocked.data.reason], [409, 'pending']);
  const single = await s.student('pix/quote', { items: [s.versions['excel-basico']] });
  assert.equal(single.status, 409);
  // Mesmo com uma cotação antiga, a gravação confere a trava na mesma transação.
  const stale = await s.quote(['excel-avancado', 'excel-intermediario']);
  assert.equal(stale.status, 200);
  s.sql.prepare("INSERT INTO order_item_locks SELECT user_id, ?, provider, id FROM financial_orders").run(s.versions['excel-intermediario']);
  const race = await s.student('pix/orders', { items: s.ids(['excel-avancado', 'excel-intermediario']), requestId: crypto.randomUUID(), quote: stale.data.quote });
  assert.equal(race.status, 409);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 1, 'nenhum pedido parcial');
  assert.equal(s.sql.prepare("SELECT count(*) n FROM order_items WHERE version_id=?").get(s.versions['excel-avancado']).n, 0);
  // Repetir a mesma requisição devolve o mesmo pedido, sem segunda cobrança.
  const q = await s.quote(['excel-avancado']);
  const body = { items: s.ids(['excel-avancado']), requestId: crypto.randomUUID(), quote: q.data.quote };
  const a = await s.student('pix/orders', body), b = await s.student('pix/orders', body);
  assert.equal(a.data.orderId, b.data.orderId);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 2);
});

test('Expiração e cancelamento liberam os cursos; pagamento após o vencimento não matricula', async () => {
  const s = await setup();
  const create = s.pix.provider.create;
  s.pix.provider.create = async order => ({ ...await create(order), issuedMs: Date.now() - 2000, expiresMs: Date.now() - 1000, status: 'expired' });
  const o = await s.buy(['excel-basico', 'excel-intermediario']);
  s.pix.provider.create = create;
  assert.equal(o.data.status, 'expired');
  const expired = await s.student('pix/orders/' + o.data.orderId + '/sync', {});
  assert.equal(expired.data.status, 'cancelled', 'pedido vencido fica cancelado');
  assert.equal(s.sql.prepare("SELECT status FROM financial_orders").get().status, 'cancelled');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM order_item_locks').get().n, 0);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 0);
  s.pix.paid(ref(s, o.data.orderId));
  assert.equal((await s.student('pix/orders/' + o.data.orderId + '/sync', {})).data.status, 'cancelled');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 0, 'pagamento tardio não matricula');
  const retry = await s.buy(['excel-basico', 'excel-intermediario']);
  assert.equal(retry.status, 200, 'novo Pix depois do vencimento');
  assert.notEqual(retry.data.orderId, o.data.orderId);
});

test('Cupom não acumula com combo por padrão; acumulação só depois de liberada pela gestão', async () => {
  const s = await setup();
  const now = Math.floor(Date.now() / 1000);
  assert.equal((await s.admin('admin/coupons', { code: 'GERAL10', kind: 'percent', value: 10, versionId: null,
    startsAt: now - 60, endsAt: now + 3600, maxUses: null, maxPerUser: 1 })).status, 201);
  const denied = await s.quote(['excel-basico', 'excel-avancado'], { coupon: 'geral10' });
  assert.deepEqual([denied.status, denied.data.field, denied.data.error], [422, 'coupon', 'Cupons não se acumulam com o desconto do combo.']);
  const single = await s.quote(['excel-basico'], { coupon: 'geral10' });
  assert.deepEqual([single.status, single.data.amountCents], [200, 1791]);
  assert.equal((await s.student('admin/combos/settings', { couponStack: true })).status, 403);
  assert.equal((await s.admin('admin/combos/settings', { couponStack: true })).status, 200);
  const stacked = await s.buy(['excel-basico', 'excel-avancado'], { coupon: 'GERAL10' });
  assert.equal(stacked.status, 200);
  assert.equal(stacked.data.amountCents, 3141);
  assert.equal(s.sql.prepare('SELECT sum(paid_cents) n FROM order_items').get().n, 3141);
  assert.deepEqual({ ...s.sql.prepare('SELECT combo_discount_cents, coupon_discount_cents FROM order_combos').get() },
    { combo_discount_cents: 490, coupon_discount_cents: 349 });
});

test('Gestão altera faixas e combos com validação, histórico e reflexo imediato na cotação', async () => {
  const s = await setup();
  assert.equal((await s.student('admin/combos')).status, 403);
  assert.equal((await s.admin('admin/combos/tiers', { size: 2, priceCents: 4490, enabled: true })).status, 400, 'combo duplo não pode custar o mesmo que o triplo');
  assert.equal((await s.admin('admin/combos/tiers', { size: 2, priceCents: 3980, enabled: true })).status, 400, 'não pode custar o mesmo que avulso');
  assert.equal((await s.admin('admin/combos/tiers', { size: 2, priceCents: 2990, enabled: true })).status, 200);
  assert.equal((await s.quote(['excel-basico', 'excel-avancado'])).data.amountCents, 2990);
  assert.equal((await s.admin('admin/combos/tiers', { size: 2, priceCents: 2990, enabled: false })).status, 200);
  assert.equal((await s.quote(['excel-basico', 'excel-avancado'])).data.amountCents, 3980, 'sem faixa ativa, soma dos avulsos');
  assert.equal((await s.admin('admin/combos/presets/excel-completo', { title: 'Excel', summary: 'Curto demais?', courses: ['excel-basico'], order: 1, featured: true, active: true })).status, 400);
  assert.equal((await s.admin('admin/combos/presets/excel-completo', { title: 'Trilha Excel', summary: 'Os três cursos de Excel em sequência.',
    courses: ['excel-basico', 'excel-intermediario', 'excel-avancado'], order: 5, featured: true, active: false })).status, 200);
  const shop = await (await worker.fetch(new Request(origin + '/api/v1/combos'), s.env)).json();
  assert.equal(shop.presets.some(p => p.slug === 'excel-completo'), false);
  const admin = await s.admin('admin/combos');
  assert.deepEqual(admin.data.history.map(h => h.target).slice(0, 3), ['preset:excel-completo', 'tier:2', 'tier:2']);
  assert.ok(admin.data.history.every(h => h.actor === 'admin@example.invalid'));
  assert.throws(() => s.sql.prepare('DELETE FROM combo_history').run(), /immutable history/);
});

test('Indicadores de vendas por modalidade, curso e combinação, com CSV para Excel', async () => {
  const s = await setup();
  const pay = async slugs => { const o = await s.buy(slugs); s.pix.paid(ref(s, o.data.orderId)); await s.student('pix/orders/' + o.data.orderId + '/sync', {}); };
  await pay(['excel-basico']);
  await pay(['excel-intermediario', 'excel-avancado', 'ia-do-zero-na-pratica']);
  assert.equal((await s.student('admin/sales')).status, 403);
  const r = await s.admin('admin/sales?dias=30');
  assert.deepEqual(r.data.modality.map(m => [m.size, m.orders, m.revenueCents]), [[1, 1, 1990], [2, 0, 0], [3, 1, 4490]]);
  assert.deepEqual([r.data.totals.orders, r.data.totals.revenueCents, r.data.totals.ticketCents, r.data.totals.coursesPerOrder, r.data.totals.comboShare],
    [2, 6480, 3240, 2, 50]);
  assert.equal(r.data.totals.comboDiscountsCents, 1480);
  assert.equal(r.data.courses.reduce((a, c) => a + c.revenueCents, 0), 6480, 'receita por curso após rateio fecha com o total');
  assert.equal(r.data.combos[0].combo, 'excel-avancado + excel-intermediario + ia-do-zero-na-pratica');
  const csv = await s.admin('admin/sales.csv?dias=30');
  assert.match(csv.data, /^\uFEFFSeção;Item;/);
  assert.match(csv.data, /Combo Triplo;1;44,90;44,90/);
});

test('Soma dos itens diferente do valor do pedido impede a confirmação no banco', async () => {
  const s = await setup();
  const o = await s.buy(['excel-basico', 'excel-avancado']);
  s.sql.exec('DROP TRIGGER order_item_no_update');
  s.sql.prepare('UPDATE order_items SET discount_cents=discount_cents+1, paid_cents=paid_cents-1 WHERE position=2').run();
  assert.throws(() => s.sql.prepare("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES (?,'pix_test','x')").run(o.data.orderId),
    /order items do not match amount/);
});

test('Estorno por curso respeita o valor pago de cada item', async () => {
  const s = await setup();
  const o = await s.buy(['excel-basico', 'excel-avancado']);
  s.pix.paid(ref(s, o.data.orderId));
  await s.student('pix/orders/' + o.data.orderId + '/sync', {});
  s.sql.prepare("INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents) VALUES ('r1',?,'e1',1745)").run(o.data.orderId);
  s.sql.prepare("INSERT INTO refund_items(refund_id,order_id,position,amount_cents) VALUES ('r1',?,1,1745)").run(o.data.orderId);
  assert.throws(() => s.sql.prepare("INSERT INTO refund_items(refund_id,order_id,position,amount_cents) VALUES ('r1',?,2,1)").run(o.data.orderId), /invalid refund item/);
  s.sql.prepare("INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents) VALUES ('r2',?,'e2',100)").run(o.data.orderId);
  assert.throws(() => s.sql.prepare("INSERT INTO refund_items(refund_id,order_id,position,amount_cents) VALUES ('r2',?,1,1)").run(o.data.orderId), /invalid refund item/);
});

test('Na homologação, a gestão aprova o Pix simulado do combo e as três matrículas saem juntas', async () => {
  const s = await setup('homologacao');
  const o = await s.buy(['excel-basico', 'excel-intermediario', 'excel-avancado']);
  assert.equal(o.status, 200);
  const list = await s.admin('admin/pix/simulated');
  assert.match(list.data.items[0].title, /excel-basico \(homologação\)|Excel Básico/);
  assert.match(list.data.items[0].title, / \+ /);
  assert.equal((await s.admin('admin/pix/simulated/' + o.data.orderId + '/approve', {})).data.status, 'confirmed');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 3);
});

test('Pagamento recebido depois do vencimento: registrado para conciliação, sem matrícula, com decisão rastreável', async () => {
  const s = await setup();
  const o = await s.buy(['excel-basico', 'excel-avancado']);
  // O Pix venceu e o pedido foi cancelado; o banco confirma o pagamento feito no último segundo.
  const charge = s.pix.charges.get(ref(s, o.data.orderId));
  const issued = s.sql.prepare('SELECT issued_ms, expires_ms FROM pix_checkouts').get();
  s.sql.prepare("UPDATE financial_orders SET status='cancelled'").run();
  assert.equal(s.sql.prepare('SELECT count(*) n FROM order_item_locks').get().n, 0);
  Object.assign(charge, { status: 'confirmed', paidMs: Math.max(issued.issued_ms, Date.now() - 5), eventId: 'tardio_1', refunds: [] });
  // A tela do aluno não consulta o provedor para pedidos cancelados; a notificação, sim.
  assert.equal((await s.student('pix/orders/' + o.data.orderId + '/sync', {})).data.late, undefined);
  const hook = await worker.fetch(new Request(origin + '/api/v1/pix/webhook/pix', s.pix.notification(ref(s, o.data.orderId))), s.env);
  assert.equal(hook.status, 204);
  const again = await worker.fetch(new Request(origin + '/api/v1/pix/webhook/pix', s.pix.notification(ref(s, o.data.orderId))), s.env);
  assert.equal(again.status, 204);
  assert.deepEqual({ ...s.sql.prepare('SELECT event_id, amount_cents, resolution FROM late_payments').get() }, { event_id: 'tardio_1', amount_cents: 3490, resolution: null });
  assert.equal(s.sql.prepare("SELECT count(*) n FROM audit_events WHERE action='pix.late_payment'").get().n, 1, 'uma ocorrência só');
  assert.equal(s.sql.prepare('SELECT count(*) n FROM enrollments').get().n, 0);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_receipts').get().n, 0);
  assert.equal(s.sql.prepare('SELECT status FROM financial_orders').get().status, 'cancelled', 'histórico preservado');
  assert.equal((await s.student('pix/orders/' + o.data.orderId + '/sync', {})).data.late, true, 'aluno vê o aviso');
  // Gestão consulta, filtra e registra a decisão uma única vez.
  const list = await s.admin('admin/pix/late');
  assert.deepEqual([list.data.items.length, list.data.items[0].courses.length, list.data.items[0].resolution], [1, 2, null]);
  const late = await s.admin('admin/orders?dias=30&situacao=late');
  assert.deepEqual([late.data.items.length, late.data.items[0].late, late.data.totals.late], [1, true, 1]);
  assert.equal((await s.admin('admin/pix/late/' + o.data.orderId + '/resolve', { resolution: 'estorno', note: 'x' })).status, 400);
  assert.equal((await s.student('admin/pix/late/' + o.data.orderId + '/resolve', { resolution: 'estorno', note: 'Estornar' })).status, 403);
  assert.equal((await s.admin('admin/pix/late/' + o.data.orderId + '/resolve', { resolution: 'estorno', note: 'Estornar pelo provedor; política em aprovação.' })).status, 200);
  assert.equal((await s.admin('admin/pix/late/' + o.data.orderId + '/resolve', { resolution: 'matricula', note: 'Outra decisão' })).status, 409);
  assert.throws(() => s.sql.prepare('DELETE FROM late_payments').run(), /immutable late payment/);
  const csv = await s.admin('admin/orders.csv?dias=30&situacao=todos');
  assert.match(csv.data, /^\uFEFFPedido;Criado em;Aluno;Cursos;/);
  assert.match(csv.data, /;34,90;;Cancelado ou vencido;;0;Sim\r\n/);
});

test('Preço alterado durante a compra: o pedido antigo é recusado com aviso e a nova cotação mostra o valor atual', async () => {
  const s = await setup();
  const q = await s.quote(['excel-basico', 'excel-avancado']);
  assert.equal(q.data.amountCents, 3490);
  assert.equal((await s.admin('admin/combos/tiers', { size: 2, priceCents: 2990, enabled: true })).status, 200);
  const stale = await s.student('pix/orders', { items: s.ids(['excel-basico', 'excel-avancado']), requestId: crypto.randomUUID(), quote: q.data.quote });
  assert.deepEqual([stale.status, stale.data.changed], [409, true]);
  assert.match(stale.data.error, /mudou/);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 0);
  assert.equal((await s.quote(['excel-basico', 'excel-avancado'])).data.amountCents, 2990);
});

test('Falha de conexão: repetir o mesmo pedido devolve a mesma cobrança, sem pedido duplicado', async () => {
  const s = await setup();
  const q = await s.quote(['excel-intermediario']);
  const body = { items: s.ids(['excel-intermediario']), requestId: crypto.randomUUID(), quote: q.data.quote };
  const first = await s.student('pix/orders', body);
  const retry = await s.student('pix/orders', body);
  assert.equal(first.data.orderId, retry.data.orderId);
  assert.equal(first.data.copyPaste, retry.data.copyPaste);
  // Outra aba com outro identificador também não abre uma segunda cobrança para o mesmo curso.
  const other = await s.student('pix/orders', { ...body, requestId: crypto.randomUUID() });
  assert.equal(other.status, 409);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM financial_orders').get().n, 1);
  assert.equal(s.pix.charges.size, 1);
});

test('Gestão consulta pedidos por situação e período, com cursos, cupom e matrículas', async () => {
  const s = await setup();
  const paid = await s.buy(['excel-basico', 'ia-do-zero-na-pratica', 'excel-avancado']);
  s.pix.paid(ref(s, paid.data.orderId));
  await s.student('pix/orders/' + paid.data.orderId + '/sync', {});
  await s.buy(['excel-intermediario']);
  assert.equal((await s.student('admin/orders')).status, 403);
  assert.equal((await s.admin('admin/orders?situacao=xyz')).status, 400);
  const all = await s.admin('admin/orders?dias=30&situacao=todos');
  assert.deepEqual([all.data.totals.all, all.data.totals.confirmed, all.data.totals.pending], [2, 1, 1]);
  const done = all.data.items.find(i => i.status === 'confirmed');
  assert.deepEqual([done.size, done.amountCents, done.enrolled, done.courses.length], [3, 4490, 3, 3]);
  assert.equal((await s.admin('admin/orders?dias=7&situacao=pending')).data.items.length, 1);
});

test('Minhas compras: o pedido do combo traz o nome do combo e a capa de cada curso, sem dados pessoais', async () => {
  const s = await setup();
  const combo = await s.buy(['excel-basico', 'excel-intermediario', 'excel-avancado'], { preset: 'excel-completo' });
  assert.equal(combo.status, 200);
  const single = await s.buy(['ia-do-zero-na-pratica']);
  assert.equal(single.status, 200);
  const { data } = await s.student('pix/orders');
  const byId = Object.fromEntries(data.items.map(o => [o.orderId, o]));
  const c = byId[combo.data.orderId], one = byId[single.data.orderId];
  assert.deepEqual([c.preset, c.comboTitle], ['excel-completo', 'Combo Excel Completo']);
  assert.deepEqual(c.courses.map(x => [x.slug, x.cover]), [['excel-basico', 'excel-basico'], ['excel-intermediario', 'excel-intermediario'], ['excel-avancado', 'excel-avancado']]);
  assert.ok(c.courses.every(x => x.hours > 0));
  assert.deepEqual([one.preset, one.comboTitle, one.courses.length, one.courses[0].cover], [null, null, 1, 'ia-do-zero-na-pratica']);
  // A lista é do próprio aluno e não traz e-mail, nome, CPF nem referência do pagamento.
  const text = JSON.stringify(data);
  for (const key of ['email', 'cpf', 'name', 'reference', 'copyPaste']) assert.ok(!text.includes('"' + key + '"'), key);
});
