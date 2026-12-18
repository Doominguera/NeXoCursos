import { hash } from '../api/auth.mjs';
import { settleVerifiedPayment } from './settlement.mjs';
import { efiSandbox } from './efi-sandbox.mjs';
import { simulatedHomologation } from './simulated.mjs';
import { applyCoupon, couponOpen, normalizeCode } from './coupons.mjs';

export function providerFor(env) {
  if (env.NEXO_ENV === 'test' && env.PIX_MODE === 'simulated' &&
      env.TEST_PROVIDER?.name === 'pix_test') return env.TEST_PROVIDER;
  return simulatedHomologation(env) ?? efiSandbox(env);
}

const base = `SELECT o.id, o.reference, o.provider, o.status, o.user_id, o.version_id,
  o.amount_cents AS amountCents, o.currency, p.issued_ms AS issuedMs, p.expires_ms AS expiresMs,
  p.reserved_at, p.request_hash, p.price_cents, p.discount_cents
  FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id WHERE o.provider=? AND `;
const find = (db, provider, field, ...args) => db.prepare(base + field).bind(provider.name, ...args).first();
// Sem cupom, a cotação mantém o formato original; com cupom, inclui o código e o desconto calculado.
const quoteOf = (versionId, price, discount, code = '', couponCents = 0) =>
  hash(JSON.stringify(code ? [versionId, price, discount, code, couponCents] : [versionId, price, discount]));
const quote = row => quoteOf(row.version_id, row.price_cents, row.discount_cents);

// Resumo do pedido calculado pelo servidor, com cupom opcional.
export async function priceQuote(db, userId, versionId, rawCode) {
  const offer = await db.prepare('SELECT * FROM active_pix_offers WHERE version_id=?').bind(versionId).first();
  if (!offer) return { error: 'Curso indisponível para matrícula.', status: 404 };
  const enrolled = await db.prepare('SELECT 1 FROM enrollments WHERE user_id=? AND version_id=?').bind(userId, versionId).first();
  if (enrolled) return { error: 'Você já está matriculado neste curso.', status: 409 };
  const base = offer.price_cents - offer.discount_cents;
  const code = normalizeCode(rawCode);
  let coupon = null;
  if (code) {
    const applied = await applyCoupon(db, code, userId, versionId, base);
    if (applied.error) return { error: applied.error, status: 422, field: 'coupon' };
    coupon = { code, discountCents: applied.discountCents };
  }
  const amountCents = base - (coupon?.discountCents ?? 0);
  return { versionId, title: offer.title, priceCents: offer.price_cents, offerDiscountCents: offer.discount_cents,
    coupon, amountCents, quote: await quoteOf(versionId, offer.price_cents, offer.discount_cents, coupon?.code, coupon?.discountCents) };
}

export async function offers(db, provider, userId) {
  const rows = await db.prepare(`SELECT a.* FROM active_pix_offers a WHERE NOT EXISTS
    (SELECT 1 FROM enrollments WHERE user_id=? AND version_id=a.version_id)
    ORDER BY a.title LIMIT 100`).bind(userId).all();
  const pending = await db.prepare(`SELECT o.id, o.version_id, c.title
    FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id
    JOIN course_versions v ON v.id=o.version_id JOIN courses c ON c.id=v.course_id
    WHERE o.user_id=? AND o.provider=? AND o.status='pending' LIMIT 100`).bind(userId, provider.name).all();
  const items = await Promise.all(rows.results.filter(r => !pending.results.some(p => p.version_id === r.version_id))
    .map(async r => ({
      versionId: r.version_id, title: r.title, quote: await quote(r),
      amountCents: r.price_cents - r.discount_cents, discountCents: r.discount_cents
    })));
  return [...pending.results.map(p => ({ orderId: p.id, title: p.title })), ...items];
}

export async function reserve(db, provider, userId, body) {
  const requestHash = await hash(JSON.stringify([provider.name, userId, body.requestId]));
  const byKey = () => find(db, provider, 'p.request_hash=? AND o.user_id=?', requestHash, userId);
  const replay = await byKey();
  if (replay) return replay.version_id === body.versionId ? replay : null;
  const offer = await db.prepare('SELECT * FROM active_pix_offers WHERE version_id=?').bind(body.versionId).first();
  if (!offer) return null;
  const code = normalizeCode(body.coupon);
  let couponCents = 0;
  if (code) {
    const applied = await applyCoupon(db, code, userId, body.versionId, offer.price_cents - offer.discount_cents);
    if (applied.error) return null;
    couponCents = applied.discountCents;
  }
  if (await quoteOf(offer.version_id, offer.price_cents, offer.discount_cents, code, couponCents) !== body.quote) return null;
  const amount = offer.price_cents - offer.discount_cents - couponCents;
  const id = crypto.randomUUID();
  const ref = id.replaceAll('-', '');
  // Conferir preço, desconto, cupom e matrícula novamente no instante da escrita.
  const insert = db.prepare(`INSERT INTO financial_orders
    (id,user_id,version_id,provider,reference,amount_cents)
    SELECT ?,?,version_id,?,?,? FROM active_pix_offers
    WHERE version_id=? AND price_cents=? AND discount_cents=?
    AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=? AND version_id=?)
    AND NOT EXISTS(SELECT 1 FROM pix_checkouts WHERE request_hash=?)` +
    (code ? ` AND EXISTS(SELECT 1 FROM coupons c WHERE c.code=? AND ${couponOpen})` : '') +
    ' ON CONFLICT DO NOTHING').bind(id, userId, provider.name, ref, amount, body.versionId, offer.price_cents,
      offer.discount_cents, userId, body.versionId, requestHash, ...(code ? [code, body.versionId, userId] : []));
  const statements = [
    insert,
    db.prepare(`INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents)
      SELECT id,?,?,? FROM financial_orders WHERE id=?`).bind(requestHash, offer.price_cents, offer.discount_cents + couponCents, id),
    ...(code ? [db.prepare(`INSERT INTO coupon_redemptions(order_id,code,user_id,discount_cents)
      SELECT id,?,user_id,? FROM financial_orders WHERE id=?`).bind(code, couponCents, id)] : []),
    // Mesmo modelo dos combos: um item, dados do pedido e trava do curso enquanto o Pix estiver pendente.
    db.prepare(`INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents)
      SELECT id,1,version_id,(SELECT slug FROM catalog_courses WHERE version_id=?),?,?,? FROM financial_orders WHERE id=?`)
      .bind(body.versionId, offer.price_cents, offer.discount_cents + couponCents, amount, id),
    db.prepare(`INSERT INTO order_combos(order_id,size,list_cents,combo_discount_cents,coupon_discount_cents)
      SELECT id,1,?,0,? FROM financial_orders WHERE id=?`).bind(offer.price_cents, couponCents, id),
    db.prepare(`INSERT INTO order_item_locks(user_id,version_id,provider,order_id)
      SELECT user_id,version_id,provider,id FROM financial_orders WHERE id=?`).bind(id),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,entity_id)
      SELECT ?,user_id,'pix.reserve',id FROM financial_orders WHERE id=?`).bind(crypto.randomUUID(), id)
  ];
  try { await db.batch(statements); }
  catch { /* O curso está em um combo pendente: a transação inteira foi desfeita. */ }
  const saved = await byKey();
  if (saved) return saved.version_id === body.versionId ? saved : null;
  // Aba concorrente com outra chave. Não abrir uma segunda cobrança.
  return find(db, provider, "o.user_id=? AND o.version_id=? AND o.status='pending' AND o.amount_cents=?",
    userId, body.versionId, amount);
}

function check(value) {
  if (!value) throw Error('Conciliação Pix inconsistente');
}
function validate(order, charge) {
  check(charge && charge.provider === order.provider && charge.reference === order.reference &&
    charge.amountCents === order.amountCents && charge.currency === order.currency &&
    Number.isSafeInteger(charge.issuedMs) && Number.isSafeInteger(charge.expiresMs) &&
    charge.issuedMs >= order.reserved_at * 1000 - 60000 && charge.issuedMs <= Date.now() + 60000 &&
    charge.expiresMs > charge.issuedMs && charge.expiresMs - charge.issuedMs <= 3600000 &&
    (order.issuedMs === null || (order.issuedMs === charge.issuedMs && order.expiresMs === charge.expiresMs)));
  if (charge.status === 'pending') {
    check(typeof charge.copyPaste === 'string' && charge.copyPaste.length > 0 && charge.copyPaste.length <= 2048 &&
      typeof charge.qrImage === 'string' && charge.qrImage.length <= 250000 &&
      /^data:image\/(?:png|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(charge.qrImage));
  } else if (charge.status === 'confirmed') {
    check(typeof charge.eventId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(charge.eventId) &&
      Number.isSafeInteger(charge.paidMs) && charge.paidMs >= charge.issuedMs &&
      charge.paidMs <= Date.now() + 60000 && charge.paidMs < charge.expiresMs);
    const ids = new Set();
    let sum = 0;
    check(Array.isArray(charge.refunds));
    for (const refund of charge.refunds) {
      check(typeof refund.id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(refund.id) &&
        !ids.has(refund.id) && Number.isSafeInteger(refund.amountCents) && refund.amountCents > 0);
      ids.add(refund.id);
      sum += refund.amountCents;
    }
    check(sum <= charge.amountCents);
  } else {
    check(charge.status === 'cancelled' || (charge.status === 'expired' && Date.now() >= charge.expiresMs));
  }
}

// Vincular antes de exibir. A unicidade no SQLite/D1 também cobre duas emissões concorrentes.
async function bindCode(db, orderId, charge) {
  const [payload, image] = await Promise.all([hash(charge.copyPaste), hash(charge.qrImage)]);
  await db.prepare(`INSERT INTO pix_codes(order_id,payload_hash,image_hash)
    VALUES (?,?,?) ON CONFLICT(order_id) DO NOTHING`).bind(orderId, payload, image).run();
  const bound = await db.prepare(`SELECT 1 FROM pix_codes WHERE order_id=?
    AND payload_hash=? AND image_hash=?`).bind(orderId, payload, image).first();
  check(bound);
}

async function recordRefunds(db, order, charge) {
  const previous = await db.prepare(`SELECT provider_event_id, amount_cents FROM financial_refunds
    WHERE order_id=?`).bind(order.id).all();
  for (const old of previous.results) {
    check(charge.refunds.some(r => r.id === old.provider_event_id && r.amountCents === old.amount_cents));
  }
  for (const refund of charge.refunds) {
    const id = crypto.randomUUID();
    await db.batch([
      db.prepare(`INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents)
        SELECT ?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM financial_refunds
        WHERE order_id=? AND provider_event_id=? AND amount_cents=?)`)
        .bind(id, order.id, refund.id, refund.amountCents, order.id, refund.id, refund.amountCents),
      db.prepare(`INSERT INTO audit_events(id,action,entity_id)
        SELECT ?,'pix.refund',id FROM financial_refunds WHERE id=?`).bind(crypto.randomUUID(), id)
    ]);
  }
}

async function confirm(db, order, charge) {
  if (order.status === 'pending') {
    try {
      await settleVerifiedPayment(db, charge);
    } catch (err) {
      // Uma notificação concorrente só é equivalente se gravou o mesmo recibo.
      const prior = await db.prepare('SELECT event_id FROM financial_receipts WHERE order_id=?').bind(order.id).first();
      if (prior?.event_id !== charge.eventId) throw err;
    }
  }
  const receipt = await db.prepare(`SELECT event_id FROM financial_receipts WHERE order_id=? AND provider=?`)
    .bind(order.id, order.provider).first();
  check(receipt?.event_id === charge.eventId);
  await recordRefunds(db, order, charge);
}

// Só o adaptador consulta a fonte financeira. Nenhum campo monetário vem do webhook ou do aluno.
// Pedido já cancelado: só uma notificação do provedor (ou a conciliação da gestão) consulta a cobrança.
// Se ela foi paga, a ocorrência é registrada para análise, sem recibo nem matrícula automática.
async function lateCheck(db, provider, order, late) {
  const known = () => db.prepare('SELECT 1 FROM late_payments WHERE order_id=?').bind(order.id).first();
  if (!late || order.issuedMs === null) return { orderId: order.id, status: 'cancelled', ...(await known() ? { late: true } : {}) };
  const charge = await provider.lookup(order.reference);
  validate(order, charge);
  if (charge.status === 'confirmed') {
    await db.batch([
      db.prepare(`INSERT INTO late_payments(order_id,provider,event_id,amount_cents,paid_ms) VALUES (?,?,?,?,?)
        ON CONFLICT DO NOTHING`).bind(order.id, order.provider, charge.eventId, charge.amountCents, charge.paidMs),
      db.prepare(`INSERT INTO audit_events(id,action,entity_id) SELECT ?,'pix.late_payment',? WHERE changes()=1`)
        .bind(crypto.randomUUID(), order.id)
    ]);
  }
  return { orderId: order.id, status: 'cancelled', ...(await known() ? { late: true } : {}) };
}

export async function reconcile(db, provider, order, { issue = false, late = false } = {}) {
  if (order.status === 'cancelled') return lateCheck(db, provider, order, late);
  const charge = issue && order.issuedMs === null
    ? await provider.create({ reference: order.reference, amountCents: order.amountCents })
    : await provider.lookup(order.reference);
  validate(order, charge);
  if (charge.status === 'pending' && charge.expiresMs > Date.now()) {
    await bindCode(db, order.id, charge);
  }
  if (order.issuedMs === null) {
    await db.prepare(`UPDATE pix_checkouts SET issued_ms=?,expires_ms=?
      WHERE order_id=? AND issued_ms IS NULL`).bind(charge.issuedMs, charge.expiresMs, order.id).run();
    const current = await find(db, provider, 'o.id=?', order.id);
    validate(current, charge);
  }
  let status = charge.status;
  if (status === 'pending' && Date.now() >= charge.expiresMs) status = 'expired';
  if (status === 'confirmed') {
    await confirm(db, order, charge);
  } else if (status === 'cancelled' || status === 'expired') {
    await db.batch([
      db.prepare("UPDATE financial_orders SET status='cancelled' WHERE id=? AND status='pending'").bind(order.id),
      db.prepare(`INSERT INTO audit_events(id,action,entity_id)
        SELECT ?,?,? WHERE changes()=1`).bind(crypto.randomUUID(), 'pix.' + status, order.id)
    ]);
  }
  const updated = await find(db, provider, 'o.id=?', order.id);
  if (updated.status !== 'cancelled' || status !== 'expired') status = updated.status;
  return {
    orderId: order.id, status, amountCents: order.amountCents, expiresMs: charge.expiresMs,
    ...(status === 'pending' ? { copyPaste: charge.copyPaste, qrImage: charge.qrImage } : {})
  };
}

export const ownedOrder = (db, provider, user, id) => find(db, provider, 'o.id=? AND o.user_id=?', id, user.id);
export const notifiedOrder = (db, provider, ref) => find(db, provider, 'o.reference=?', ref);
export const orderById = (db, provider, id) => find(db, provider, 'o.id=?', id);

// Rotina agendada (prioridade 03): pedidos com Pix emitido e ainda pendentes são consultados no provedor, do mais
// antigo para o mais novo. Cobre o pagamento sem notificação (webhook perdido ou atrasado) e o vencimento: o resultado
// passa pelo mesmo reconcile da notificação e da consulta do aluno, sem duplicar matrícula, recibo ou e-mail.
export async function pendingToCheck(db, provider, limit = 5) {
  if (!provider) return [];
  const rows = (await db.prepare(`SELECT o.id FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id
    WHERE o.provider=? AND o.status='pending' AND p.issued_ms IS NOT NULL ORDER BY p.issued_ms LIMIT ?`).bind(provider.name, limit).all()).results;
  const out = [];
  for (const { id } of rows) { const o = await find(db, provider, 'o.id=?', id); if (o) out.push(o); }
  return out;
}
