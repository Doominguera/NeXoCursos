import { readBody } from '../api/json-body.mjs';
import { cartQuote, reserveCart, itemsOf } from './combos.mjs';
import { providerFor, offers, reserve, reconcile, ownedOrder, notifiedOrder, orderById, priceQuote, pendingToCheck } from './pix.mjs';
import { dispatch } from '../api/mail-center.mjs';

// Pagamento confirmado: envia na hora os avisos que a confirmação colocou na fila (pagamento e liberação); o que
// falhar fica para a rotina agendada. Nenhum erro de e-mail desfaz a matrícula.
async function confirmed(env, result, userId) {
  if (result?.status === 'confirmed' && userId) { try { await dispatch(env, { limit: 2, userId }); } catch { /* fila segue pendente */ } }
  return result;
}

const reply = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});
const missing = () => reply({ error: 'Não encontrado' }, 404);
const invalid = () => reply({ error: 'Dados inválidos' }, 400);
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][0-9a-f]{3}-[a-f0-9]{12}$/;

export async function qaCheckout(req, env, user) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (user?.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  return reply({
    mode: provider.name === 'pix_test' ? 'simulation' : 'sandbox',
    items: await offers(env.DB, provider, user.id)
  });
}

// Vitrine pública: ofertas ativas com preço e promoção vigentes. Sem dados de alunos.
export async function publicOffers(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const provider = providerFor(env);
  if (!provider) return reply({ items: [], mode: 'disabled' });
  const { results } = await env.DB.prepare(`SELECT a.version_id AS versionId, a.title, a.price_cents AS priceCents,
    a.discount_cents AS discountCents, CASE WHEN a.discount_cents>0 THEN o.discount_until END AS discountUntil
    FROM active_pix_offers a JOIN pix_offers o ON o.version_id=a.version_id ORDER BY a.title LIMIT 100`).all();
  return reply({ items: results, mode: provider.simulated ? 'simulation' : provider.name === 'pix_test' ? 'test' : 'sandbox' });
}

export async function checkoutQuote(req, env, user) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (user?.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let body;
  try { body = JSON.parse(await readBody(req, 1024)); } catch { return invalid(); }
  if (body && typeof body === 'object' && !Array.isArray(body) && 'items' in body) {
    // Carrinho com 1 a 3 cursos: preço, combo, cupom e rateio calculados no servidor.
    if (Object.keys(body).some(k => !['items', 'coupon', 'preset'].includes(k)) ||
        (body.coupon !== undefined && (typeof body.coupon !== 'string' || body.coupon.length > 40)) ||
        (body.preset !== undefined && typeof body.preset !== 'string')) return invalid();
    const q = await cartQuote(env.DB, provider, user.id, body.items, body.coupon, body.preset);
    return q.error ? reply({ error: q.error, field: q.field, versionId: q.versionId, reason: q.reason }, q.status) : reply(q);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      typeof body.versionId !== 'string' || !body.versionId || body.versionId.length > 100 ||
      (body.coupon !== undefined && (typeof body.coupon !== 'string' || body.coupon.length > 40))) return invalid();
  const result = await priceQuote(env.DB, user.id, body.versionId, body.coupon);
  return result.error ? reply({ error: result.error, field: result.field }, result.status) : reply(result);
}

export async function checkoutOrder(req, env, user) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (user?.role !== 'student') return reply({ error: 'Acesso negado' }, 403);
  const url = new URL(req.url);
  if (req.method === 'GET' && url.pathname === '/api/v1/pix/orders' && !url.search) {
    // Histórico de compras do próprio aluno.
    const { results } = await env.DB.prepare(`SELECT o.id AS orderId, o.version_id AS versionId, c.title, o.status, o.amount_cents AS amountCents,
      p.price_cents AS priceCents, p.discount_cents AS discountCents, p.reserved_at AS createdAt, p.expires_ms AS expiresMs,
      r.code AS coupon, f.confirmed_at AS confirmedAt,
      CASE WHEN l.order_id IS NULL THEN 0 ELSE 1 END AS late, l.resolution AS lateResolution,
      oc.preset, cp.title AS comboTitle
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id LEFT JOIN late_payments l ON l.order_id=o.id
      JOIN course_versions v ON v.id=o.version_id JOIN courses c ON c.id=v.course_id
      LEFT JOIN coupon_redemptions r ON r.order_id=o.id LEFT JOIN financial_receipts f ON f.order_id=o.id
      LEFT JOIN order_combos oc ON oc.order_id=o.id LEFT JOIN combo_presets cp ON cp.slug=oc.preset
      WHERE o.user_id=? AND o.provider=? ORDER BY p.reserved_at DESC, o.id LIMIT 50`).bind(user.id, provider.name).all();
    const items = await itemsOf(env.DB, results.map(r => r.orderId));
    // Cada curso do pedido vem com o slug e a capa do catálogo: a tela Minhas compras mostra a capa do curso ou, no
    // combo, as capas dos cursos juntas com o nome do combo.
    return reply({ items: results.map(r => ({ ...r, courses: (items[r.orderId] ?? []).map(i => ({ versionId: i.versionId, slug: i.slug, title: i.title, cover: i.cover ?? null, hours: i.hours ?? null, paidCents: i.paidCents })) })),
      simulation: !!provider.simulated });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  if (url.search) return invalid();
  let body;
  try { body = JSON.parse(await readBody(req, 1024)); } catch { return invalid(); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid();
  if (url.pathname === '/api/v1/pix/orders' && 'items' in body) {
    if (Object.keys(body).some(k => !['items', 'requestId', 'quote', 'coupon', 'preset'].includes(k)) ||
        !Array.isArray(body.items) || body.items.length < 1 || body.items.length > 3 || body.items.some(v => typeof v !== 'string' || !v || v.length > 100) ||
        (body.coupon !== undefined && (typeof body.coupon !== 'string' || !/^[A-Za-z0-9 ]{3,30}$/.test(body.coupon))) ||
        (body.preset !== undefined && (typeof body.preset !== 'string' || !/^[a-z0-9-]{3,80}$/.test(body.preset))) ||
        typeof body.requestId !== 'string' || !uuid.test(body.requestId) ||
        typeof body.quote !== 'string' || !/^[a-f0-9]{64}$/.test(body.quote)) return invalid();
    const result = await reserveCart(env.DB, provider, user.id, body);
    if (result.error) return reply({ error: result.error, changed: !!result.changed }, result.status);
    return reply(await confirmed(env, await reconcile(env.DB, provider, result.order, { issue: true }), user.id));
  }
  if (url.pathname === '/api/v1/pix/orders') {
    const keys = Object.keys(body).sort().join();
    if (!['quote,requestId,versionId', 'coupon,quote,requestId,versionId'].includes(keys) ||
        (body.coupon !== undefined && (typeof body.coupon !== 'string' || !/^[A-Za-z0-9 ]{3,30}$/.test(body.coupon))) ||
        typeof body.versionId !== 'string' || !body.versionId || body.versionId.length > 100 ||
        typeof body.requestId !== 'string' || !uuid.test(body.requestId) ||
        typeof body.quote !== 'string' || !/^[a-f0-9]{64}$/.test(body.quote)) return invalid();
    const order = await reserve(env.DB, provider, user.id, body);
    if (!order) return reply({ error: 'Oferta indisponível. Atualize a página.' }, 409);
    return reply(await confirmed(env, await reconcile(env.DB, provider, order, { issue: true }), user.id));
  }
  const [, id] = url.pathname.match(/^\/api\/v1\/pix\/orders\/([^/]+)\/sync$/) ?? [];
  if (!id || !uuid.test(id)) return missing();
  if (Object.keys(body).length) return invalid();
  const order = await ownedOrder(env.DB, provider, user, id);
  if (!order) return missing();
  return reply(await confirmed(env, await reconcile(env.DB, provider, order, { issue: true }), user.id));
}

// Aprovação de Pix simulado: só a gestão, só na homologação com provedor simulado. O aluno não tem
// nenhum mecanismo para confirmar o próprio pagamento; a matrícula continua saindo de reconcile().
export async function simulatedApprovals(req, env, user) {
  const provider = providerFor(env);
  if (!provider?.simulated) return missing();
  if (user?.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const url = new URL(req.url);
  if (url.search) return invalid();
  if (url.pathname === '/api/v1/admin/pix/simulated') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const { results } = await env.DB.prepare(`SELECT o.id AS orderId,
      COALESCE((SELECT group_concat(COALESCE(cc.title, cx.title), ' + ') FROM order_items i JOIN course_versions vx ON vx.id=i.version_id
        JOIN courses cx ON cx.id=vx.course_id LEFT JOIN catalog_courses cc ON cc.slug=i.slug WHERE i.order_id=o.id), c.title) AS title,
      u.email, o.amount_cents AS amountCents,
      p.reserved_at AS createdAt, p.expires_ms AS expiresMs, r.code AS coupon
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id JOIN users u ON u.id=o.user_id
      JOIN course_versions v ON v.id=o.version_id JOIN courses c ON c.id=v.course_id
      LEFT JOIN coupon_redemptions r ON r.order_id=o.id
      WHERE o.provider=? AND o.status='pending' AND p.issued_ms IS NOT NULL AND p.expires_ms>?
      ORDER BY p.reserved_at DESC, o.id LIMIT 50`).bind(provider.name, Date.now()).all();
    return reply({ items: results });
  }
  // Pagamento no limite do vencimento: só para pedidos já cancelados por vencimento, para testar a conciliação.
  const lateId = url.pathname.match(/^\/api\/v1\/admin\/pix\/simulated\/([^/]+)\/late$/)?.[1];
  if (lateId) {
    if (!uuid.test(lateId)) return missing();
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    let lb;
    try { lb = JSON.parse(await readBody(req, 64)); } catch { return invalid(); }
    if (!lb || typeof lb !== 'object' || Array.isArray(lb) || Object.keys(lb).length) return invalid();
    const order = await orderById(env.DB, provider, lateId);
    if (!order) return missing();
    if (order.status !== 'cancelled' || order.issuedMs === null) return reply({ error: 'Só para Pix já vencido e cancelado.' }, 409);
    await provider.payAtDeadline(order.reference);
    const result = await reconcile(env.DB, provider, order, { late: true });
    if (!result.late) return reply({ error: 'A cobrança simulada não pôde ser marcada como paga no limite.' }, 409);
    await env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'pix.simulated_late',?)")
      .bind(crypto.randomUUID(), user.id, order.id).run();
    return reply(result);
  }
  const id = url.pathname.match(/^\/api\/v1\/admin\/pix\/simulated\/([^/]+)\/approve$/)?.[1];
  if (!id || !uuid.test(id)) return missing();
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let body;
  try { body = JSON.parse(await readBody(req, 64)); } catch { return invalid(); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length) return invalid();
  const order = await orderById(env.DB, provider, id);
  if (!order) return missing();
  if (order.status !== 'pending' || order.issuedMs === null) return reply({ error: 'Pedido sem cobrança pendente.' }, 409);
  await provider.pay(order.reference);
  const result = await confirmed(env, await reconcile(env.DB, provider, order), order.userId ?? order.user_id);
  if (result.status !== 'confirmed') return reply({ error: 'O código Pix venceu antes da aprovação.' }, 409);
  await env.DB.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'pix.simulated_payment',?)")
    .bind(crypto.randomUUID(), user.id, order.id).run();
  return reply(result);
}

export async function pixWebhook(req, env) {
  const provider = providerFor(env);
  if (!provider) return missing();
  if (req.method !== 'POST' || ['origin', 'cookie', 'authorization'].some(h => req.headers.has(h)))
    return reply({ error: 'Acesso negado' }, 403);
  const raw = await readBody(req, 32768);
  if (!raw) return invalid();
  if (!await provider.authenticate(req, raw)) return reply({ error: 'Acesso negado' }, 403);
  let pix;
  try { pix = JSON.parse(raw)?.pix; } catch { return invalid(); }
  if (!Array.isArray(pix) || !pix.length || pix.length > 10 ||
      pix.some(p => typeof p?.txid !== 'string' || !/^[a-f0-9]{32}$/.test(p.txid))) return invalid();
  for (const ref of new Set(pix.map(p => p.txid))) {
    const order = await notifiedOrder(env.DB, provider, ref);
    if (order) await confirmed(env, await reconcile(env.DB, provider, order, { late: true }), order.userId ?? order.user_id);
  }
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

// Conciliação agendada dos Pix pendentes (pagamento sem notificação e vencimentos). Cada pedido é tratado à parte:
// uma falha na consulta de um não impede os outros.
export async function reconcilePending(env, limit = 5) {
  const provider = providerFor(env), done = { checked: 0, confirmed: 0, cancelled: 0, failed: 0 };
  for (const order of await pendingToCheck(env.DB, provider, limit)) {
    try {
      const r = await confirmed(env, await reconcile(env.DB, provider, order), order.user_id);
      done.checked++;
      if (r?.status === 'confirmed') done.confirmed++;
      if (r?.status === 'cancelled') done.cancelled++;
    } catch { done.failed++; }
  }
  return done;
}
