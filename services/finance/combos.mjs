// Combos: preço por quantidade de cursos, rateio do desconto em centavos e pedido único com vários
// cursos. Todo valor é calculado aqui; o navegador só informa quais cursos e qual cupom.
import { hash } from '../api/auth.mjs';
import { applyCoupon, couponOpen, normalizeCode } from './coupons.mjs';

export const MAX_ITEMS = 3;

export async function comboRules(db) {
  const [{ results: tiers }, settings] = await Promise.all([
    db.prepare('SELECT size, price_cents AS priceCents, label, enabled FROM combo_tiers ORDER BY size').all(),
    db.prepare('SELECT coupon_stack AS couponStack FROM combo_settings WHERE id=1').first()
  ]);
  return { tiers: tiers.map(t => ({ ...t, enabled: !!t.enabled })), couponStack: !!settings?.couponStack };
}

// Rateio proporcional ao preço de tabela, pelo maior resto: a soma dos valores pagos é exatamente o total.
export function allocate(listCents, totalCents) {
  const sum = listCents.reduce((a, b) => a + b, 0);
  if (!listCents.length || totalCents <= 0 || totalCents > sum) throw Error('Rateio inválido');
  const discount = sum - totalCents;
  const exact = listCents.map(l => discount * l / sum);
  const share = exact.map(Math.floor);
  let rest = discount - share.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - share[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) { if (!rest) break; share[i]++; rest--; }
  const paid = listCents.map((l, i) => l - share[i]);
  if (paid.some(p => p < 1) || paid.reduce((a, b) => a + b, 0) !== totalCents) throw Error('Rateio inválido');
  return paid.map((p, i) => ({ listCents: listCents[i], discountCents: share[i], paidCents: p }));
}

const cartHash = (items, comboTotal, code, couponCents) =>
  hash(JSON.stringify(['cart', items.map(i => [i.versionId, i.priceCents, i.offerDiscountCents]), comboTotal, code || '', couponCents || 0]));

// Cursos do carrinho com preço vigente e situação no catálogo.
async function loadItems(db, versionIds) {
  const rows = await Promise.all(versionIds.map(v => db.prepare(`SELECT a.version_id AS versionId, a.title AS courseTitle,
    a.price_cents AS priceCents, a.discount_cents AS offerDiscountCents, c.slug, c.title, c.hours, c.cover, c.combo_eligible AS eligible,
    c.open AS catalogOpen FROM active_pix_offers a LEFT JOIN catalog_courses c ON c.version_id=a.version_id WHERE a.version_id=?`).bind(v).first()));
  return rows;
}

// Cotação do carrinho. Retorna { error, status, field? } ou o resumo completo com o hash de conferência.
export async function cartQuote(db, provider, userId, versionIds, rawCode, preset) {
  if (!Array.isArray(versionIds) || versionIds.length < 1 || versionIds.length > MAX_ITEMS ||
      versionIds.some(v => typeof v !== 'string' || !v || v.length > 100) || new Set(versionIds).size !== versionIds.length)
    return { error: 'Escolha de 1 a 3 cursos diferentes.', status: 400 };
  const rows = await loadItems(db, versionIds);
  const missing = rows.findIndex(r => !r);
  if (missing >= 0) return { error: 'Um dos cursos não está disponível para matrícula.', status: 404, versionId: versionIds[missing] };
  const size = rows.length;
  if (size > 1 && rows.some(r => !r.slug || !r.eligible || !r.catalogOpen))
    return { error: 'Um dos cursos não participa de combos.', status: 422 };
  for (const r of rows) {
    if (await db.prepare('SELECT 1 FROM enrollments WHERE user_id=? AND version_id=?').bind(userId, r.versionId).first())
      return { error: 'Você já está matriculado em ' + (r.title || r.courseTitle) + '.', status: 409, versionId: r.versionId, reason: 'enrolled' };
    const lock = await db.prepare('SELECT order_id FROM order_item_locks WHERE user_id=? AND version_id=? AND provider=?')
      .bind(userId, r.versionId, provider.name).first();
    if (lock) return { error: (r.title || r.courseTitle) + ' já está em um Pix pendente. Conclua ou aguarde o vencimento.', status: 409,
      versionId: r.versionId, reason: 'pending', orderId: lock.order_id };
  }
  const rules = await comboRules(db);
  const tier = rules.tiers.find(t => t.size === size && t.enabled);
  const regular = rows.reduce((s, r) => s + r.priceCents, 0);
  const effective = rows.reduce((s, r) => s + r.priceCents - r.offerDiscountCents, 0);
  const comboTotal = tier ? Math.min(effective, tier.priceCents) : effective;
  const comboDiscount = effective - comboTotal;
  const code = normalizeCode(rawCode);
  let coupon = null;
  if (code) {
    if (comboDiscount > 0 && !rules.couponStack) return { error: 'Cupons não se acumulam com o desconto do combo.', status: 422, field: 'coupon' };
    const applied = await applyCoupon(db, code, userId, rows[0].versionId, comboTotal);
    if (applied.error) return { error: applied.error, status: 422, field: 'coupon' };
    if (size > 1 && applied.coupon.version_id) return { error: 'Este cupom vale só para um curso específico.', status: 422, field: 'coupon' };
    coupon = { code, discountCents: applied.discountCents };
  }
  const amountCents = comboTotal - (coupon?.discountCents ?? 0);
  const split = allocate(rows.map(r => r.priceCents), amountCents);
  const presetSlug = typeof preset === 'string' && /^[a-z0-9-]{3,80}$/.test(preset) &&
    await db.prepare('SELECT 1 FROM combo_presets WHERE slug=? AND active=1').bind(preset).first() ? preset : null;
  return {
    size, preset: presetSlug, label: size === 1 ? 'Individual' : tier?.label || 'Cursos avulsos',
    items: rows.map((r, i) => ({ versionId: r.versionId, slug: r.slug, title: r.title || r.courseTitle, hours: r.hours ?? null, cover: r.cover,
      priceCents: r.priceCents, offerDiscountCents: r.offerDiscountCents, ...split[i] })),
    regularCents: regular, effectiveCents: effective, comboCents: comboTotal, comboDiscountCents: comboDiscount,
    promoDiscountCents: regular - effective, coupon, amountCents, savingsCents: regular - amountCents,
    savingsPercent: regular - amountCents ? Math.round((regular - amountCents) * 10000 / regular) / 100 : 0,
    hours: rows.reduce((s, r) => s + (r.hours ?? 0), 0),
    quote: await cartHash(rows, comboTotal, coupon?.code, coupon?.discountCents)
  };
}

const orderBase = `SELECT o.id, o.reference, o.provider, o.status, o.user_id, o.version_id,
  o.amount_cents AS amountCents, o.currency, p.issued_ms AS issuedMs, p.expires_ms AS expiresMs,
  p.reserved_at, p.request_hash, p.price_cents, p.discount_cents
  FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id WHERE o.provider=? AND `;

// Reserva de um pedido com 1 a 3 cursos: confere tudo de novo no instante da gravação, na mesma transação.
export async function reserveCart(db, provider, userId, body) {
  const requestHash = await hash(JSON.stringify([provider.name, userId, body.requestId]));
  const byKey = () => db.prepare(orderBase + 'p.request_hash=? AND o.user_id=?').bind(provider.name, requestHash, userId).first();
  const replay = await byKey();
  if (replay) return replay.version_id === body.items[0] ? { order: replay } : { error: 'Pedido já registrado com outros cursos.', status: 409 };
  const q = await cartQuote(db, provider, userId, body.items, body.coupon, body.preset);
  if (q.error) return q;
  if (q.quote !== body.quote) return { error: 'O preço, o combo ou o cupom mudou. Confira o resumo atualizado.', status: 409, changed: true };
  const id = crypto.randomUUID();
  const ref = id.replaceAll('-', '');
  const rules = await comboRules(db);
  const tier = rules.tiers.find(t => t.size === q.size && t.enabled);
  const offerCheck = q.items.map(() => `EXISTS(SELECT 1 FROM active_pix_offers WHERE version_id=? AND price_cents=? AND discount_cents=?)
    AND NOT EXISTS(SELECT 1 FROM enrollments WHERE user_id=? AND version_id=?)`).join(' AND ');
  const offerBinds = q.items.flatMap(i => [i.versionId, i.priceCents, i.offerDiscountCents, userId, i.versionId]);
  const tierCheck = q.size > 1 ? (tier ? ' AND EXISTS(SELECT 1 FROM combo_tiers WHERE size=? AND price_cents=? AND enabled=1)'
    : ' AND NOT EXISTS(SELECT 1 FROM combo_tiers WHERE size=? AND enabled=1)') : '';
  const tierBinds = q.size > 1 ? (tier ? [q.size, tier.priceCents] : [q.size]) : [];
  const code = q.coupon?.code;
  const statements = [
    db.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents)
      SELECT ?,?,?,?,?,? WHERE ${offerCheck}${tierCheck}
      AND NOT EXISTS(SELECT 1 FROM pix_checkouts WHERE request_hash=?)` +
      (code ? ` AND EXISTS(SELECT 1 FROM coupons c WHERE c.code=? AND ${couponOpen})` : '') + ' ON CONFLICT DO NOTHING')
      .bind(id, userId, q.items[0].versionId, provider.name, ref, q.amountCents, ...offerBinds, ...tierBinds, requestHash,
        ...(code ? [code, q.items[0].versionId, userId] : [])),
    db.prepare(`INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents)
      SELECT id,?,?,? FROM financial_orders WHERE id=?`).bind(requestHash, q.regularCents, q.regularCents - q.amountCents, id),
    ...q.items.map((i, n) => db.prepare(`INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents)
      SELECT id,?,?,?,?,?,? FROM financial_orders WHERE id=?`).bind(n + 1, i.versionId, i.slug, i.listCents, i.discountCents, i.paidCents, id)),
    db.prepare(`INSERT INTO order_combos(order_id,size,list_cents,combo_discount_cents,coupon_discount_cents,preset)
      SELECT id,?,?,?,?,? FROM financial_orders WHERE id=?`)
      .bind(q.size, q.regularCents, q.comboDiscountCents, q.coupon?.discountCents ?? 0, q.preset, id),
    ...(code ? [db.prepare(`INSERT INTO coupon_redemptions(order_id,code,user_id,discount_cents)
      SELECT id,?,user_id,? FROM financial_orders WHERE id=?`).bind(code, q.coupon.discountCents, id)] : []),
    ...q.items.map(i => db.prepare(`INSERT INTO order_item_locks(user_id,version_id,provider,order_id)
      SELECT user_id,?,provider,id FROM financial_orders WHERE id=?`).bind(i.versionId, id)),
    db.prepare(`INSERT INTO audit_events(id,actor_id,action,entity_id)
      SELECT ?,user_id,'pix.reserve',id FROM financial_orders WHERE id=?`).bind(crypto.randomUUID(), id)
  ];
  try { await db.batch(statements); }
  catch {
    // Outra aba reservou um dos cursos ao mesmo tempo: a transação inteira foi desfeita.
    return { error: 'Um dos cursos acabou de entrar em outro Pix pendente. Atualize a página.', status: 409 };
  }
  const saved = await byKey();
  return saved ? { order: saved } : { error: 'Oferta indisponível. Atualize a página.', status: 409, changed: true };
}

// Cursos de cada pedido, para o histórico do aluno e para a gestão.
export async function itemsOf(db, orderIds) {
  if (!orderIds.length) return {};
  // Em grupos de 90 pedidos: o banco aceita até 100 valores por consulta.
  const map = {};
  for (let at = 0; at < orderIds.length; at += 90) {
    const ids = orderIds.slice(at, at + 90);
    const { results } = await db.prepare(`SELECT i.order_id, i.position, i.version_id AS versionId, i.slug, i.list_cents AS listCents,
      i.discount_cents AS discountCents, i.paid_cents AS paidCents, COALESCE(cc.title, c.title) AS title, cc.hours, cc.cover
      FROM order_items i JOIN course_versions v ON v.id=i.version_id JOIN courses c ON c.id=v.course_id
      LEFT JOIN catalog_courses cc ON cc.slug=i.slug
      WHERE i.order_id IN (${ids.map(() => '?').join(',')}) ORDER BY i.order_id, i.position`).bind(...ids).all();
    for (const r of results) (map[r.order_id] ??= []).push(r);
  }
  return map;
}
