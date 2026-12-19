// Funil de inscrição com mecanismo próprio e compatível com a privacidade: o navegador envia só
// { evento, curso, canal }; o servidor soma +1 no dia. Pedidos, cupons, pagamentos e matrículas vêm das
// tabelas financeiras, sem rastrear pessoas. Cada ambiente tem os seus números.
import { readBody } from './json-body.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const EVENTS = ['view', 'enroll_click', 'checkout_view', 'cart_add', 'cart_remove', 'combo_view'];
// Canal da visita (prioridade 20), calculado no navegador a partir da página de origem e dos parâmetros utm_.
const CHANNELS = ['direto', 'busca', 'redes_sociais', 'email', 'anuncios', 'campanha', 'outros_sites'];
const envOf = env => ['homologacao', 'production'].includes(env.NEXO_ENV) ? env.NEXO_ENV : 'test';
// Dia pelo horário de Brasília (UTC−3), o mesmo dos relatórios e do painel comercial.
const day = (offset = 0) => new Date(Date.now() - 3 * 3600e3 - offset * 864e5).toISOString().slice(0, 10);

export async function funnelEvent(req, env) {
  if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
  let body;
  try { body = JSON.parse(await readBody(req, 256)); } catch { return reply({ error: 'Dados inválidos' }, 400); }
  const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body).sort().join() : '';
  if (!['event,slug', 'canal,event,slug'].includes(keys) || !EVENTS.includes(body.event) || typeof body.slug !== 'string' ||
      !/^[a-z0-9-]{3,80}$/.test(body.slug) || (keys.startsWith('canal') && !CHANNELS.includes(body.canal)))
    return reply({ error: 'Dados inválidos' }, 400);
  await env.DB.prepare(`INSERT INTO funnel_daily(day,env,slug,event,channel,n) SELECT ?,?,slug,?,?,1 FROM catalog_courses WHERE slug=?
    ON CONFLICT(day,env,slug,event,channel) DO UPDATE SET n=n+1`).bind(day(), envOf(env), body.event, body.canal || 'desconhecida', body.slug).run();
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

export async function funnelAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const days = Number(new URL(req.url).searchParams.get('dias') ?? 30);
  if (![7, 30, 90].includes(days)) return reply({ error: 'Período inválido' }, 400);
  const since = day(days - 1), sinceTs = Math.floor(Date.parse(since + 'T00:00:00Z') / 1000);
  const db = env.DB, scope = envOf(env);
  const [{ results: counts }, { results: orders }, accounts] = await Promise.all([
    db.prepare('SELECT slug,event,sum(n) AS n FROM funnel_daily WHERE env=? AND day>=? GROUP BY slug,event').bind(scope, since).all(),
    db.prepare(`SELECT c.slug, count(*) AS orders, sum(o.status='confirmed') AS paid, sum(o.status='cancelled') AS abandoned,
      sum(CASE WHEN o.status='confirmed' THEN o.amount_cents ELSE 0 END) AS revenue,
      count(r.order_id) AS coupons, count(DISTINCT e.id) AS enrollments
      FROM catalog_courses c JOIN financial_orders o ON o.version_id=c.version_id JOIN pix_checkouts p ON p.order_id=o.id
      LEFT JOIN coupon_redemptions r ON r.order_id=o.id
      LEFT JOIN enrollments e ON o.status='confirmed' AND e.user_id=o.user_id AND e.version_id=o.version_id
      WHERE p.reserved_at>=? GROUP BY c.slug`).bind(sinceTs).all(),
    db.prepare('SELECT count(*) AS created, sum(email_verified_at IS NOT NULL) AS verified FROM account_credentials WHERE created_at>=?').bind(sinceTs).first()
  ]);
  const { results: courses } = await db.prepare('SELECT slug,title FROM catalog_courses ORDER BY sort_order,title').all();
  const items = courses.map(c => {
    const ev = Object.fromEntries(EVENTS.map(e => [e, counts.find(r => r.slug === c.slug && r.event === e)?.n ?? 0]));
    const o = orders.find(r => r.slug === c.slug) ?? {};
    const paid = o.paid ?? 0;
    return { slug: c.slug, title: c.title, views: ev.view, enrollClicks: ev.enroll_click, checkouts: ev.checkout_view,
      cartAdds: ev.cart_add, cartRemoves: ev.cart_remove,
      orders: o.orders ?? 0, paid, abandoned: o.abandoned ?? 0, coupons: o.coupons ?? 0, enrollments: o.enrollments ?? 0,
      revenueCents: o.revenue ?? 0, conversion: ev.view ? Math.round(paid * 10000 / ev.view) / 100 : null };
  });
  return reply({ env: scope, days, since, accounts: { created: accounts?.created ?? 0, verified: accounts?.verified ?? 0 }, items });
}
