import test from 'node:test';
import assert from 'node:assert/strict';
import pages from '../apps/public/_worker.js';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { simulatedPix } from './support/pix-provider.mjs';

const origin = 'https://qa.example.invalid';
const callback = 'pix/webhook/pix';

async function setup(t) {
  const { DB, sql, identity, offer } = database();
  t.after(() => {
    assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
    sql.close();
  });
  const pix = simulatedPix(data => 'data:image/svg+xml;base64,' + btoa('<svg><title>' + data + '</title></svg>'));
  const env = { DB, PIX_MODE: 'simulated', NEXO_ENV: 'test', TEST_PROVIDER: pix.provider };
  const versionId = offer();
  const run = (path, init) => pages.fetch(new Request(origin + '/api/v1/' + path, init), {
    NEXO_API: { fetch: req => worker.fetch(req, env) }
  });
  async function login(user) {
    const Cookie = user.cookie;
    return (path, data) => run(path, { headers: { Cookie, Origin: origin, 'Content-Type': 'application/json' },
      method: data === undefined ? 'GET' : 'POST', body: JSON.stringify(data) });
  }
  const call = await login(await identity('student'));
  const [item] = (await (await call('qa/checkout')).json()).items;
  const request = { requestId: crypto.randomUUID(), versionId, quote: item.quote };
  const issue = (body = request) => call('pix/orders', body);
  async function current() {
    const response = await issue();
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.status, 'pending');
    const [ref] = pix.charges.keys();
    return { data, ref, charge: pix.charges.get(ref), sync: 'pix/orders/' + data.orderId + '/sync' };
  }
  const count = table => sql.prepare('SELECT count(*) n FROM ' + table).get().n;
  const notify = (ref, extra) => run(callback, pix.notification(ref, extra));
  return { sql, env, pix, issue, call, run, current, request, offer, login, identity, count, notify };
}

test('Pix ignora preço do navegador, rejeita cotação desatualizada e bloqueia rascunhos', async t => {
  const { sql, issue, request, call, count, pix } = await setup(t);
  assert.equal((await issue({ ...request, amountCents: 1 })).status, 400);
  sql.exec('UPDATE pix_offers SET discount_until=unixepoch()');
  assert.equal((await issue()).status, 409);
  const [item] = (await (await call('qa/checkout')).json()).items;
  assert.equal(item.amountCents, 2500);
  sql.exec("UPDATE course_versions SET status='draft'");
  assert.equal((await issue({ ...request, quote: item.quote })).status, 409);
  assert.equal(count('financial_orders'), 0);
  assert.equal(pix.charges.size, 0);
});

test('Pix mantém reserva, txid e QR únicos sob repetição e abas concorrentes', async t => {
  const { count, issue, pix, request, offer, call } = await setup(t);
  const responses = await Promise.all([issue(), issue(), issue({ ...request, requestId: crypto.randomUUID() })]);
  const data = await Promise.all(responses.map(r => { assert.equal(r.status, 200); return r.json(); }));
  assert.deepEqual(data[1], data[0]);
  assert.deepEqual(data[2], data[0]);
  assert.equal(data[0].amountCents, 1990);
  assert.equal(count('financial_orders'), 1);
  const other = offer('Outro curso');
  const item = (await (await call('qa/checkout')).json()).items.find(i => i.versionId === other);
  const second = { ...request, versionId: other, quote: item.quote };
  assert.equal((await issue(second)).status, 409);
  const newOrder = await (await issue({ ...second, requestId: crypto.randomUUID() })).json();
  assert.notEqual(newOrder.copyPaste, data[0].copyPaste);
  assert.notEqual(newOrder.qrImage, data[0].qrImage);
  assert.equal(pix.charges.size, 2);
});

test('Pix recupera resposta perdida sem novo pedido nem vazamento do erro', async t => {
  const { pix, issue, count, current } = await setup(t);
  const create = pix.provider.create;
  pix.provider.create = async order => { await create(order); throw Error('detalhe privado'); };
  const response = await issue();
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /privado/);
  pix.provider.create = create;
  await current();
  assert.equal(count('financial_orders'), 1);
  assert.equal(pix.charges.size, 1);
});

test('Pix exige aluno proprietário e não aceita estado fornecido pelo navegador', async t => {
  const { identity, login, run, request, current, call, count } = await setup(t);
  const { sync } = await current();
  const other = await login(await identity('student', 'outra@example.invalid'));
  const admin = await login(await identity('admin'));
  assert.equal((await other(sync, {})).status, 404);
  assert.equal((await admin('pix/orders', request)).status, 403);
  assert.equal((await run('pix/orders', { method: 'POST', headers: { Origin: origin } })).status, 401);
  assert.equal((await call(sync, { status: 'confirmed' })).status, 400);
  assert.equal(count('financial_receipts'), 0);
});

test('Webhook rejeita origem, sessão e assinatura adulterada antes da consulta', async t => {
  const { pix, current, run, call, count } = await setup(t);
  const { ref } = await current();
  let lookups = 0;
  pix.provider.lookup = () => { lookups++; throw Error(); };
  const signal = pix.notification(ref);
  assert.equal((await run(callback, { ...signal, body: signal.body + ' ' })).status, 403);
  assert.equal((await run(callback, { ...signal, headers: { ...signal.headers, Origin: origin } })).status, 403);
  assert.equal((await call(callback, { pix: [{ txid: ref }] })).status, 403);
  assert.equal(lookups, 0);
  assert.equal(count('enrollments'), 0);
});

test('Webhook assinado apenas dispara nova consulta. Divergências impedem liquidação', async t => {
  const { current, notify, count, pix } = await setup(t);
  const { ref, charge } = await current();
  assert.equal((await notify(ref, { status: 'confirmed', valor: '19.90' })).status, 204);
  assert.equal(count('enrollments'), 0);
  pix.paid(ref);
  for (const [name, wrong] of Object.entries({
    reference: 'outra', currency: 'USD', provider: 'outro', amountCents: 1, paidMs: charge.expiresMs,
    expiresMs: charge.expiresMs + 1, eventId: '', refunds: [{ id: 'bad', amountCents: 1991 }]
  })) {
    const original = charge[name];
    charge[name] = wrong;
    assert.equal((await notify(ref)).status, 503, name);
    charge[name] = original;
  }
  assert.equal(count('financial_receipts'), 0);
  assert.equal(count('enrollments'), 0);
});

test('Pix liquida uma vez com webhooks concorrentes, atualiza matrícula e indicadores', async t => {
  const { current, notify, count, pix, sql, call, identity, login, issue, request } = await setup(t);
  const { ref } = await current();
  pix.paid(ref);
  const both = await Promise.all([notify(ref), notify(ref)]);
  assert.deepEqual(both.map(r => r.status), [204, 204]);
  assert.equal((await notify(ref)).status, 204);
  assert.equal(count('financial_receipts'), 1);
  assert.equal(count('enrollments'), 1);
  assert.equal(sql.prepare("SELECT count(*) n FROM audit_events WHERE action='payment.confirm'").get().n, 1);
  const admin = await login(await identity('admin'));
  const totals = (await (await admin('admin/finance?provider=pix_test&status=confirmed')).json()).totals;
  assert.deepEqual(totals, { orders: 1, received_cents: 1990, refunded_cents: 0, net_cents: 1990 });
  assert.equal((await (await call('enrollments')).json()).items.length, 1);
  assert.equal((await issue({ ...request, requestId: crypto.randomUUID() })).status, 409);
});

test('Cancelamento confirmado pelo provedor é terminal e nunca libera matrícula', async t => {
  const { current, notify, count, pix, sql } = await setup(t);
  const { ref, charge } = await current();
  charge.status = 'cancelled';
  assert.equal((await notify(ref)).status, 204);
  pix.paid(ref);
  await notify(ref);
  assert.equal(sql.prepare('SELECT status FROM financial_orders').get().status, 'cancelled');
  assert.equal(count('enrollments'), 0);
  assert.equal(sql.prepare("SELECT count(*) n FROM audit_events WHERE action='pix.cancelled'").get().n, 1);
});

test('Código vencido fica indisponível e um novo pedido recebe outra referência', async t => {
  const { issue, request, pix, count } = await setup(t);
  const create = pix.provider.create;
  pix.provider.create = async order => {
    const c = await create(order);
    return { ...c, issuedMs: Date.now() - 2000, expiresMs: Date.now() - 1000, status: 'expired' };
  };
  const response = await (await issue()).json();
  assert.equal(response.status, 'expired');
  assert.equal(response.copyPaste, undefined);
  pix.provider.create = create;
  const next = await (await issue({ ...request, requestId: crypto.randomUUID() })).json();
  assert.equal(next.status, 'pending');
  assert.notEqual(next.orderId, response.orderId);
  assert.equal(count('enrollments'), 0);
});

test('Estornos externos verificados preservam histórico e saldo sem duplicação', async t => {
  const { current, notify, count, pix, sql } = await setup(t);
  const { ref, charge } = await current();
  pix.paid(ref);
  await notify(ref);
  charge.refunds.push({ id: 'R1', amountCents: 490 });
  assert.equal((await notify(ref)).status, 204);
  assert.equal(sql.prepare('SELECT net_cents FROM financial_reconciliation').get().net_cents, 1500);
  charge.refunds.push({ id: 'R2', amountCents: 1500 });
  await notify(ref);
  await notify(ref);
  assert.equal(count('financial_refunds'), 2);
  assert.equal(sql.prepare('SELECT net_cents FROM financial_reconciliation').get().net_cents, 0);
  assert.equal(count('enrollments'), 1);
  charge.refunds[0].amountCents = 1;
  assert.equal((await notify(ref)).status, 503);
  assert.equal(count('financial_refunds'), 2);
});

test('QR ou Copia e Cola de pedido anterior, inclusive cancelado, nunca é exibido no próximo', async t => {
  const { current, pix, notify, issue, request, sql, count } = await setup(t);
  const { ref, charge } = await current();
  charge.status = 'cancelled';
  await notify(ref);
  const create = pix.provider.create;
  const second = { ...request, requestId: crypto.randomUUID() };
  for (const key of ['copyPaste', 'qrImage']) {
    pix.provider.create = async order => ({ ...await create(order), [key]: charge[key] });
    const result = await issue(second);
    assert.equal(result.status, 503);
    assert.doesNotMatch(await result.text(), /data:image|NEXO-TESTE/);
    assert.equal(count('pix_codes'), 1);
  }
  pix.provider.create = create;
  assert.equal((await issue(second)).status, 200);
  assert.equal(count('pix_codes'), 2);
  assert.throws(() => sql.exec("UPDATE pix_codes SET payload_hash=lower(hex(randomblob(32)))"));
  assert.throws(() => sql.exec('DELETE FROM pix_codes'));
});

test('Consulta do mesmo pedido recusa alterações do código e nunca grava o QR em claro', async t => {
  const { current, sql, call, count } = await setup(t);
  const { sync, charge } = await current();
  const row = sql.prepare('SELECT * FROM pix_codes').get();
  assert.match(row.payload_hash, /^[a-f0-9]{64}$/);
  assert.match(row.image_hash, /^[a-f0-9]{64}$/);
  assert.doesNotMatch(JSON.stringify(row), /data:image|NEXO-TESTE/);
  charge.copyPaste += '-alterado';
  assert.equal((await call(sync, {})).status, 503);
  assert.equal(count('financial_receipts'), 0);
  assert.equal(count('enrollments'), 0);
});

test('A expiração conciliada e o próximo Pix no mesmo segundo chegam ao painel pelo Worker', async t => {
  const { issue, request, pix, notify, identity, login, sql } = await setup(t);
  const admin = await login(await identity('admin'));
  const dashboard = async () => (await admin('admin/overview')).json();
  // Relógio da reserva com precisão de segundos, emissão e vencimento com milissegundos.
  const second = Math.floor(Date.now()/1000) - 1;
  sql.function('unixepoch', () => second);
  const create = pix.provider.create;
  pix.provider.create = async order => ({
    ...await create(order), issuedMs:second*1000-1000, expiresMs:second*1000+120, status:'expired'
  });
  assert.equal((await (await issue()).json()).status,'expired');
  assert.equal((await dashboard()).expired,1);
  pix.provider.create = async order => {
    await create(order);
    const charge = pix.charges.get(order.reference);
    charge.issuedMs = second*1000+300;
    charge.expiresMs = charge.issuedMs+900000;
    return structuredClone(charge);
  };
  const next = await (await issue({ ...request, requestId:crypto.randomUUID() })).json();
  assert.equal(next.status,'pending');
  assert.equal((await dashboard()).recovered,0);
  const ref = next.orderId.replaceAll('-','');
  pix.paid(ref);
  assert.equal((await notify(ref)).status,204);
  assert.equal((await notify(ref)).status,204);
  const result = await dashboard();
  assert.deepEqual([result.checkouts,result.expired,result.paid,result.recovered,result.enrollments],[2,1,1,1,1]);
});

// Prioridade 03: pagamento sem notificação. A rotina agendada consulta os Pix pendentes no provedor e confirma a
// matrícula, o recibo e os avisos uma única vez; um Pix vencido sem pagamento é encerrado sem liberar acesso.
test('Rotina agendada confirma pagamento sem notificação e encerra Pix vencido, sem duplicar nada', async t => {
  const { env, pix, current, count, sql } = await setup(t);
  const { ref, data } = await current();
  pix.paid(ref);
  // Nenhuma notificação chega; o aluno também não consulta. A rotina agendada resolve.
  await worker.scheduled({}, env);
  assert.equal(sql.prepare('SELECT status FROM financial_orders WHERE id=?').get(data.orderId).status, 'confirmed');
  assert.equal(count('enrollments'), 1);
  assert.equal(count('financial_receipts'), 1);
  assert.deepEqual(sql.prepare("SELECT template FROM mail_messages WHERE ref=? ORDER BY template").all(data.orderId).map(r => r.template), ['liberacao', 'pagamento']);
  // Outra rodada (ou a notificação atrasada) não repete matrícula, recibo nem e-mail.
  await worker.scheduled({}, env);
  assert.equal(count('enrollments'), 1);
  assert.equal(count('financial_receipts'), 1);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM mail_messages WHERE ref=?').get(data.orderId).n, 2);
});

test('Rotina agendada encerra Pix vencido sem pagamento e não libera acesso', async t => {
  const { env, pix, current, count, sql } = await setup(t);
  const { data } = await current();
  // Relógio 16 minutos à frente: o Pix (15 minutos) venceu sem pagamento.
  const real = Date.now;
  Date.now = () => real() + 16 * 60 * 1000;
  try { await worker.scheduled({}, env); } finally { Date.now = real; }
  assert.equal(sql.prepare('SELECT status FROM financial_orders WHERE id=?').get(data.orderId).status, 'cancelled');
  assert.equal(count('enrollments'), 0);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM mail_messages').get().n, 0);
});
