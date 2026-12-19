// Combos na vitrine e na gestão: faixas de preço, regra de cupom, combos recomendados, histórico
// e indicadores de vendas por modalidade. O preço de cada pedido continua sendo do servidor.
import { readBody } from './json-body.mjs';
import { comboRules } from '../finance/combos.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const int = v => Number.isSafeInteger(v);
const day = (offset = 0) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);

async function presets(db, all = false) {
  const { results } = await db.prepare(`SELECT slug, title, summary, courses_json, sort_order AS sortOrder, featured, active
    FROM combo_presets ${all ? '' : 'WHERE active=1'} ORDER BY sort_order, title`).all();
  return results.map(p => ({ slug: p.slug, title: p.title, summary: p.summary, courses: JSON.parse(p.courses_json),
    order: p.sortOrder, featured: !!p.featured, active: !!p.active }));
}

// Vitrine: faixas, regra de cupom e combos recomendados ativos. Sem dados de alunos.
export async function publicCombos(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const rules = await comboRules(env.DB);
  return reply({ ...rules, presets: await presets(env.DB) });
}

async function body(req) {
  try { const b = JSON.parse(await readBody(req, 4096)); return b && typeof b === 'object' && !Array.isArray(b) ? b : null; } catch { return null; }
}
const history = (db, target, snapshot, actor) => db.prepare('INSERT INTO combo_history(id,target,snapshot_json,actor_id) VALUES (?,?,?,?)')
  .bind(crypto.randomUUID(), target, JSON.stringify(snapshot), actor);

export async function combosAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, url = new URL(req.url), path = url.pathname;
  if (path === '/api/v1/admin/combos') {
    if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
    const { results: changes } = await db.prepare(`SELECT h.target, h.snapshot_json, h.created_at AS at, u.email AS actor
      FROM combo_history h LEFT JOIN users u ON u.id=h.actor_id ORDER BY h.created_at DESC, h.rowid DESC LIMIT 50`).all();
    return reply({ ...await comboRules(db), presets: await presets(db, true),
      history: changes.map(h => ({ target: h.target, at: h.at, actor: h.actor, snapshot: JSON.parse(h.snapshot_json) })) });
  }
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  const b = await body(req);
  if (!b) return reply({ error: 'Dados inválidos' }, 400);

  if (path === '/api/v1/admin/combos/tiers') {
    const known = ['size', 'priceCents', 'enabled', 'label'];
    if (Object.keys(b).some(k => !known.includes(k)) || ![2, 3].includes(b.size) || !int(b.priceCents) || b.priceCents < 100 || b.priceCents > 1e8 ||
        typeof b.enabled !== 'boolean' || (b.label !== undefined && (typeof b.label !== 'string' || b.label.trim().length < 3 || b.label.length > 40)))
      return reply({ error: 'Faixa inválida: preço entre R$ 1,00 e R$ 1.000.000,00.', field: 'priceCents' }, 400);
    const rules = await comboRules(db);
    const other = rules.tiers.find(t => t.size !== b.size);
    if (other?.enabled && b.enabled && (b.size === 3 ? b.priceCents <= other.priceCents : b.priceCents >= other.priceCents))
      return reply({ error: 'O combo de 3 cursos precisa custar mais que o de 2.', field: 'priceCents' }, 400);
    const { min } = await db.prepare('SELECT min(price_cents) AS min FROM catalog_courses WHERE combo_eligible=1 AND price_cents IS NOT NULL').first() ?? {};
    if (min && b.priceCents >= min * b.size) return reply({ error: 'O combo precisa custar menos que os cursos avulsos (' + b.size + ' × menor preço).', field: 'priceCents' }, 400);
    await db.batch([
      db.prepare('UPDATE combo_tiers SET price_cents=?, enabled=?, label=COALESCE(?,label), updated_by=?, updated_at=unixepoch() WHERE size=?')
        .bind(b.priceCents, b.enabled ? 1 : 0, b.label?.trim() ?? null, user.id, b.size),
      history(db, 'tier:' + b.size, { priceCents: b.priceCents, enabled: b.enabled, label: b.label ?? null }, user.id),
      db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'combo.tier',?)").bind(crypto.randomUUID(), user.id, 'tier:' + b.size)
    ]);
    return reply(await comboRules(db));
  }
  if (path === '/api/v1/admin/combos/settings') {
    if (Object.keys(b).join() !== 'couponStack' || typeof b.couponStack !== 'boolean') return reply({ error: 'Dados inválidos' }, 400);
    await db.batch([
      db.prepare('UPDATE combo_settings SET coupon_stack=?, updated_by=?, updated_at=unixepoch() WHERE id=1').bind(b.couponStack ? 1 : 0, user.id),
      history(db, 'settings', { couponStack: b.couponStack }, user.id)
    ]);
    return reply(await comboRules(db));
  }
  const slug = path.match(/^\/api\/v1\/admin\/combos\/presets\/([a-z0-9-]{3,80})$/)?.[1];
  if (slug) {
    const known = ['title', 'summary', 'courses', 'order', 'featured', 'active'];
    if (Object.keys(b).some(k => !known.includes(k)) || typeof b.title !== 'string' || b.title.trim().length < 3 || b.title.length > 80 ||
        typeof b.summary !== 'string' || b.summary.trim().length < 10 || b.summary.length > 240 || !int(b.order) || b.order < 0 || b.order > 10000 ||
        typeof b.featured !== 'boolean' || typeof b.active !== 'boolean' || !Array.isArray(b.courses) || b.courses.length < 2 || b.courses.length > 3 ||
        new Set(b.courses).size !== b.courses.length || b.courses.some(c => typeof c !== 'string'))
      return reply({ error: 'Combo inválido: nome, descrição e 2 ou 3 cursos diferentes.' }, 400);
    const { n } = await db.prepare(`SELECT count(*) AS n FROM catalog_courses WHERE combo_eligible=1 AND slug IN (${b.courses.map(() => '?').join(',')})`)
      .bind(...b.courses).first();
    if (n !== b.courses.length) return reply({ error: 'Todos os cursos precisam estar no catálogo e participar de combos.', field: 'courses' }, 400);
    const snapshot = { title: b.title.trim(), summary: b.summary.trim(), courses: b.courses, order: b.order, featured: b.featured, active: b.active };
    await db.batch([
      db.prepare(`INSERT INTO combo_presets(slug,title,summary,courses_json,sort_order,featured,active,updated_by,updated_at)
        VALUES (?,?,?,?,?,?,?,?,unixepoch()) ON CONFLICT(slug) DO UPDATE SET title=excluded.title, summary=excluded.summary,
        courses_json=excluded.courses_json, sort_order=excluded.sort_order, featured=excluded.featured, active=excluded.active,
        updated_by=excluded.updated_by, updated_at=excluded.updated_at`)
        .bind(slug, snapshot.title, snapshot.summary, JSON.stringify(b.courses), b.order, b.featured ? 1 : 0, b.active ? 1 : 0, user.id),
      history(db, 'preset:' + slug, snapshot, user.id)
    ]);
    return reply({ presets: await presets(db, true) });
  }
  return reply({ error: 'Não encontrado' }, 404);
}

// Indicadores de vendas por modalidade, curso e combinação, a partir dos pedidos confirmados.
export async function salesAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const url = new URL(req.url);
  const days = Number(url.searchParams.get('dias') ?? 30);
  if (![7, 30, 90].includes(days)) return reply({ error: 'Período inválido' }, 400);
  const since = Math.floor(Date.parse(day(days - 1) + 'T00:00:00Z') / 1000);
  const db = env.DB;
  const [{ results: bySize }, totals, { results: courses }, { results: combos }, created] = await Promise.all([
    db.prepare(`SELECT k.size, count(*) AS orders, sum(o.amount_cents) AS revenue
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id JOIN order_combos k ON k.order_id=o.id
      WHERE o.status='confirmed' AND p.reserved_at>=? GROUP BY k.size ORDER BY k.size`).bind(since).all(),
    db.prepare(`SELECT count(*) AS orders, COALESCE(sum(o.amount_cents),0) AS revenue, COALESCE(sum(p.discount_cents),0) AS discounts,
      COALESCE(sum(k.combo_discount_cents),0) AS comboDiscounts, COALESCE(sum(k.coupon_discount_cents),0) AS couponDiscounts,
      COALESCE(sum(k.size),0) AS courses
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id LEFT JOIN order_combos k ON k.order_id=o.id
      WHERE o.status='confirmed' AND p.reserved_at>=?`).bind(since).first(),
    db.prepare(`SELECT COALESCE(i.slug, '') AS slug, COALESCE(cc.title, c.title) AS title, count(*) AS sold,
      sum(i.paid_cents) AS revenue, sum(k.size>1) AS inCombos
      FROM order_items i JOIN financial_orders o ON o.id=i.order_id JOIN pix_checkouts p ON p.order_id=o.id
      JOIN order_combos k ON k.order_id=o.id JOIN course_versions v ON v.id=i.version_id JOIN courses c ON c.id=v.course_id
      LEFT JOIN catalog_courses cc ON cc.slug=i.slug
      WHERE o.status='confirmed' AND p.reserved_at>=? GROUP BY i.version_id ORDER BY sold DESC, revenue DESC LIMIT 20`).bind(since).all(),
    db.prepare(`SELECT combo, count(*) AS orders, sum(amount) AS revenue FROM (
      SELECT o.id, o.amount_cents AS amount, (SELECT group_concat(slug, ' + ') FROM (SELECT COALESCE(slug, version_id) AS slug FROM order_items
        WHERE order_id=o.id ORDER BY slug)) AS combo
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id JOIN order_combos k ON k.order_id=o.id
      WHERE o.status='confirmed' AND k.size>1 AND p.reserved_at>=?) GROUP BY combo ORDER BY orders DESC LIMIT 10`).bind(since).all(),
    db.prepare(`SELECT count(*) AS all_orders, sum(o.status='cancelled') AS abandoned, sum(o.status='pending') AS pending
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id WHERE p.reserved_at>=?`).bind(since).first()
  ]);
  const modality = [1, 2, 3].map(size => {
    const r = bySize.find(x => x.size === size) ?? { orders: 0, revenue: 0 };
    return { size, label: size === 1 ? 'Individual' : size === 2 ? 'Combo Duplo' : 'Combo Triplo', orders: r.orders, revenueCents: r.revenue ?? 0,
      ticketCents: r.orders ? Math.round((r.revenue ?? 0) / r.orders) : 0 };
  });
  const combosPaid = modality.filter(m => m.size > 1).reduce((s, m) => s + m.orders, 0);
  const report = {
    days, since, modality,
    totals: { orders: totals.orders, revenueCents: totals.revenue, ticketCents: totals.orders ? Math.round(totals.revenue / totals.orders) : 0,
      coursesPerOrder: totals.orders ? Math.round(totals.courses * 100 / totals.orders) / 100 : 0, discountsCents: totals.discounts,
      comboDiscountsCents: totals.comboDiscounts, couponDiscountsCents: totals.couponDiscounts,
      comboShare: totals.orders ? Math.round(combosPaid * 10000 / totals.orders) / 100 : null,
      created: created.all_orders ?? 0, abandoned: created.abandoned ?? 0, pending: created.pending ?? 0,
      abandonRate: created.all_orders ? Math.round((created.abandoned ?? 0) * 10000 / created.all_orders) / 100 : null },
    courses: courses.map(c => ({ slug: c.slug, title: c.title, sold: c.sold, inCombos: c.inCombos, revenueCents: c.revenue })),
    combos: combos.map(c => ({ combo: c.combo, orders: c.orders, revenueCents: c.revenue }))
  };
  if (url.pathname.endsWith('.csv')) {
    const money = c => (c / 100).toFixed(2).replace('.', ',');
    const cell = v => /[;"\r\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
    const rows = [['Seção', 'Item', 'Pedidos ou vendas', 'Receita (R$)', 'Ticket médio (R$)']];
    for (const m of modality) rows.push(['Modalidade', m.label, m.orders, money(m.revenueCents), money(m.ticketCents)]);
    rows.push(['Total', 'Pedidos pagos', report.totals.orders, money(report.totals.revenueCents), money(report.totals.ticketCents)]);
    rows.push(['Total', 'Descontos concedidos', '', money(report.totals.discountsCents), '']);
    rows.push(['Total', 'Cursos por pedido', String(report.totals.coursesPerOrder).replace('.', ','), '', '']);
    rows.push(['Total', 'Pedidos abandonados (Pix vencido ou cancelado)', report.totals.abandoned, '', '']);
    for (const c of report.courses) rows.push(['Curso (receita após rateio)', c.title, c.sold, money(c.revenueCents), '']);
    for (const c of report.combos) rows.push(['Combinação', c.combo, c.orders, money(c.revenueCents), '']);
    return new Response('\uFEFF' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n', { headers: {
      'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="nexo-vendas-combos.csv"',
      'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  return reply(report);
}
