// Prioridade 20: painel comercial com dez indicadores. Cada indicador informa fonte, período, fórmula, critérios de
// inclusão e data de atualização (cálculo na hora, a partir do banco); distingue zero ("0") de ausência de dados ("Sem
// dados no período") e compara com o período anterior de mesma duração. Filtros: período, curso e canal de origem.
// Ficam de fora contas da equipe, contas de teste e de exemplo (endereços reservados para teste, como .invalid e
// example.com, e as contas marcadas pela esteira), avaliações de exemplo e a prévia de avaliações criada por IA.
// Todas as leituras de um período vão num único lote (o D1 conta o lote como uma consulta).
import { COURSES } from '../education/content/index.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
export const CHANNELS = { direto: 'Acesso direto', busca: 'Busca', redes_sociais: 'Redes sociais', email: 'E-mail', anuncios: 'Anúncios',
  campanha: 'Campanha', outros_sites: 'Outros sites', desconhecida: 'Origem desconhecida' };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const BRT = 3 * 3600; // horário de Brasília (UTC−3, sem horário de verão)
const STOP_DAYS = 14;
const start = day => Date.parse(day + 'T00:00:00Z') / 1000 + BRT;
const iso = seconds => new Date((seconds - BRT) * 1000).toISOString().slice(0, 10);
const brl = cents => 'R$ ' + (Number(cents) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pct = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
const num = n => Number(n || 0);

// Conta que entra nos indicadores: aluno, fora dos endereços reservados para teste e não marcada como teste.
const REAL = `u.role = 'student' AND u.email NOT LIKE '%.invalid' AND u.email NOT LIKE '%.test' AND u.email NOT LIKE '%.example'
  AND u.email NOT LIKE '%@example.com' AND u.email NOT LIKE '%@example.org' AND u.email NOT LIKE '%@example.net'
  AND NOT EXISTS (SELECT 1 FROM analytics_exclusions x WHERE x.user_id = u.id)`;
const CHANNEL = `coalesce((SELECT a.channel FROM account_origins a WHERE a.user_id = u.id), 'desconhecida')`;
// Pedido que contém o curso filtrado (itens do pedido; pedidos antigos sem itens, pela versão do curso).
const HAS_COURSE = `(?3 IS NULL OR EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id AND i.slug = ?3)
  OR (NOT EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id) AND EXISTS (SELECT 1 FROM course_versions v JOIN course_versions v0 ON v0.course_id = v.course_id
    JOIN catalog_courses cc ON cc.version_id = v0.id WHERE v.id = o.version_id AND cc.slug = ?3)))`;
// Pedidos pagos no período ?1–?2 (confirmação do pagamento), com os filtros de curso (?3), canal (?4) e testes (?5).
const PAID = `FROM financial_orders o JOIN financial_receipts f ON f.order_id = o.id JOIN users u ON u.id = o.user_id
  WHERE o.status = 'confirmed' AND f.confirmed_at >= ?1 AND f.confirmed_at < ?2 AND ${REAL} AND (?5 = 0 OR o.provider <> 'pix_test')
  AND (?4 IS NULL OR ${CHANNEL} = ?4) AND ${HAS_COURSE}`;
// Valor do pedido no filtro: sem curso, o total pago; com curso, a parte do curso no rateio do pedido.
const AMOUNT = `CASE WHEN ?3 IS NULL THEN o.amount_cents ELSE coalesce((SELECT sum(i.paid_cents) FROM order_items i WHERE i.order_id = o.id AND i.slug = ?3), o.amount_cents) END`;

function reads(db, p) {
  const args = [p.from, p.to, p.course, p.channel, p.production ? 1 : 0];
  const days = [iso(p.from), iso(p.to - 1)];
  const q = (sql, extra = []) => db.prepare(sql).bind(...args, ...extra);
  return [
    // 0. Pedidos pagos, receita bruta e estornos desses pedidos.
    q(`SELECT count(*) AS orders, coalesce(sum(${AMOUNT}), 0) AS gross,
        coalesce(sum((SELECT coalesce(sum(r.amount_cents), 0) FROM financial_refunds r WHERE r.order_id = o.id)), 0) AS refunded,
        count(DISTINCT o.user_id) AS buyers,
        count(DISTINCT CASE WHEN EXISTS (SELECT 1 FROM financial_orders o2 JOIN financial_receipts f2 ON f2.order_id = o2.id
          WHERE o2.user_id = o.user_id AND o2.status = 'confirmed' AND (f2.confirmed_at < f.confirmed_at OR (f2.confirmed_at = f.confirmed_at AND o2.rowid < o.rowid)))
          THEN o.user_id END) AS repeaters
      ${PAID}`),
    // 1. Estornos registrados no período (data do estorno), dos pedidos no filtro.
    q(`SELECT count(*) AS n, coalesce(sum(r.amount_cents), 0) AS cents FROM financial_refunds r JOIN financial_orders o ON o.id = r.order_id
      JOIN users u ON u.id = o.user_id WHERE r.created_at >= ?1 AND r.created_at < ?2 AND ${REAL} AND (?5 = 0 OR o.provider <> 'pix_test')
      AND (?4 IS NULL OR ${CHANNEL} = ?4) AND ${HAS_COURSE}`),
    // 2. Funil próprio: visualizações, inclusões no carrinho e cursos mais vistos (dias ?6–?7, ambiente ?8).
    q(`SELECT slug, event, sum(n) AS n FROM funnel_daily WHERE env = ?8 AND day >= ?6 AND day <= ?7 AND (?3 IS NULL OR slug = ?3)
      AND (?4 IS NULL OR channel = ?4) AND event IN ('view', 'cart_add') GROUP BY slug, event`, [...days, p.env]),
    // 3. Itens comprados (cursos dos pedidos pagos no período).
    q(`SELECT count(*) AS n FROM order_items i JOIN financial_orders o ON o.id = i.order_id JOIN financial_receipts f ON f.order_id = o.id
      JOIN users u ON u.id = o.user_id WHERE o.status = 'confirmed' AND f.confirmed_at >= ?1 AND f.confirmed_at < ?2 AND ${REAL}
      AND (?5 = 0 OR o.provider <> 'pix_test') AND (?4 IS NULL OR ${CHANNEL} = ?4) AND (?3 IS NULL OR i.slug = ?3)`),
    // 4. Pix gerados no período: ainda pendentes (válidos) e vencidos ou cancelados sem pagamento.
    q(`SELECT count(DISTINCT CASE WHEN o.status = 'pending' AND p.expires_ms > unixepoch() * 1000 THEN o.id END) AS pending,
        count(DISTINCT CASE WHEN o.status = 'cancelled' THEN o.id END) AS expired,
        coalesce(sum(CASE WHEN o.status = 'pending' AND p.expires_ms > unixepoch() * 1000 AND i.order_id IS NOT NULL AND (?3 IS NULL OR i.slug = ?3) THEN 1 ELSE 0 END), 0) AS pendingItems
      FROM financial_orders o JOIN pix_checkouts p ON p.order_id = o.id JOIN users u ON u.id = o.user_id LEFT JOIN order_items i ON i.order_id = o.id
      WHERE p.reserved_at >= ?1 AND p.reserved_at < ?2 AND ${REAL} AND (?5 = 0 OR o.provider <> 'pix_test') AND (?4 IS NULL OR ${CHANNEL} = ?4) AND ${HAS_COURSE}`),
    // 5. Carrinhos de contas que passaram do prazo de inatividade sem compra (decisão registrada no período).
    q(`SELECT count(*) AS n FROM cart_reminders r JOIN users u ON u.id = r.user_id WHERE r.status <> 'comprado' AND r.created_at >= ?1 AND r.created_at < ?2
      AND ${REAL} AND (?4 IS NULL OR ${CHANNEL} = ?4) AND (?3 IS NULL OR EXISTS (SELECT 1 FROM json_each(r.items) j WHERE j.value = ?3)) AND ?5 = ?5`),
    // 6. Conclusão: matrículas de compras confirmadas no período e quantas já têm certificado de conclusão.
    q(`SELECT count(*) AS base, coalesce(sum(done), 0) AS done FROM (
        SELECT DISTINCT o.user_id, i.slug, EXISTS (SELECT 1 FROM course_certificates c WHERE c.user_id = o.user_id AND c.slug = i.slug AND c.revoked_at IS NULL) AS done
        FROM financial_orders o JOIN financial_receipts f ON f.order_id = o.id JOIN order_items i ON i.order_id = o.id JOIN users u ON u.id = o.user_id
        WHERE o.status = 'confirmed' AND f.confirmed_at >= ?1 AND f.confirmed_at < ?2 AND ${REAL} AND (?5 = 0 OR o.provider <> 'pix_test')
          AND (?4 IS NULL OR ${CHANNEL} = ?4) AND (?3 IS NULL OR i.slug = ?3) AND i.slug IS NOT NULL)`),
    // 7. Satisfação: notas das avaliações aprovadas de alunos (sem exemplos nem a prévia criada por IA).
    q(`SELECT count(*) AS n, avg(r.rating) AS avg FROM course_reviews r JOIN users u ON u.id = r.user_id WHERE r.status = 'approved'
      AND r.created_at >= ?1 AND r.created_at < ?2 AND ${REAL} AND (?3 IS NULL OR r.slug = ?3) AND (?4 IS NULL OR ${CHANNEL} = ?4) AND ?5 = ?5`),
    // 8. Origem dos clientes que pagaram no período.
    q(`SELECT ${CHANNEL} AS channel, count(DISTINCT o.user_id) AS n ${PAID} GROUP BY 1 ORDER BY 2 DESC`),
    // 9. Abandono por aula: alunos sem atividade há 14 dias ou mais, cuja última atividade caiu no período, sem certificado.
    q(`SELECT e.user_id AS u, cc.slug,
        (SELECT group_concat(l.lesson_id) FROM learning_lessons l WHERE l.user_id = e.user_id AND l.slug = cc.slug) AS done,
        max(coalesce((SELECT max(l.completed_at) FROM learning_lessons l WHERE l.user_id = e.user_id AND l.slug = cc.slug), 0),
            coalesce((SELECT p.updated_at FROM learning_position p WHERE p.user_id = e.user_id AND p.slug = cc.slug), 0),
            coalesce((SELECT max(q.updated_at) FROM lesson_positions q WHERE q.user_id = e.user_id AND q.slug = cc.slug), 0)) AS last
      FROM enrollments e JOIN course_versions v ON v.id = e.version_id JOIN course_versions v0 ON v0.course_id = v.course_id
      JOIN catalog_courses cc ON cc.version_id = v0.id JOIN users u ON u.id = e.user_id
      WHERE ${REAL} AND (?3 IS NULL OR cc.slug = ?3) AND (?4 IS NULL OR ${CHANNEL} = ?4) AND ?5 = ?5 AND ?1 = ?1 AND ?2 = ?2
        AND NOT EXISTS (SELECT 1 FROM course_certificates c WHERE c.user_id = e.user_id AND c.slug = cc.slug AND c.revoked_at IS NULL)`)
  ];
}

// Ponto de parada: primeira aula do curso (na ordem do conteúdo) que o aluno ainda não concluiu.
function stops(rows, p, titles) {
  const limit = Math.floor(Date.now() / 1000) - STOP_DAYS * 86400;
  const out = new Map();
  let learners = 0, stopped = 0;
  for (const r of rows) {
    if (!r.last) continue;
    learners++;
    if (r.last > limit || r.last < p.from || r.last >= p.to) continue;
    const course = COURSES[r.slug];
    if (!course) continue;
    const done = new Set(String(r.done || '').split(',').filter(Boolean));
    const lessons = course.modules.flatMap(m => m.lessons.map(l => ({ id: l.id, title: l.title, module: m.title })));
    const next = lessons.find(l => !done.has(l.id));
    if (!next) continue;
    stopped++;
    const key = r.slug + ':' + next.id;
    const item = out.get(key) || { label: (titles[r.slug] || r.slug) + ' › ' + next.title, n: 0 };
    item.n++;
    out.set(key, item);
  }
  return { learners, stopped, top: [...out.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label)).slice(0, 5) };
}

async function period(db, p, titles) {
  const res = await db.batch(reads(db, p));
  const [orders, refunds, funnel, items, pix, carts, completion, reviews, origins, learning] = res.map(r => r.results || []);
  const o = orders[0] || {};
  const sum = ev => funnel.filter(r => r.event === ev).reduce((s, r) => s + num(r.n), 0);
  const views = funnel.filter(r => r.event === 'view').sort((a, b) => num(b.n) - num(a.n));
  return { orders: num(o.orders), gross: num(o.gross), refunded: num(o.refunded), buyers: num(o.buyers), returning: num(o.repeaters),
    refundsInPeriod: { n: num(refunds[0]?.n), cents: num(refunds[0]?.cents) }, views: sum('view'), cartAdds: sum('cart_add'),
    topViews: views.slice(0, 5).map(r => ({ slug: r.slug, label: titles[r.slug] || r.slug, n: num(r.n) })),
    items: num(items[0]?.n), pending: num(pix[0]?.pending), expired: num(pix[0]?.expired), pendingItems: num(pix[0]?.pendingItems),
    abandonedCarts: num(carts[0]?.n), completion: { base: num(completion[0]?.base), done: num(completion[0]?.done) },
    reviews: { n: num(reviews[0]?.n), avg: reviews[0]?.avg === null || reviews[0]?.avg === undefined ? null : Number(reviews[0].avg) },
    origins: origins.map(r => ({ channel: r.channel, label: CHANNELS[r.channel] || r.channel, n: num(r.n) })), stops: stops(learning, p, titles) };
}

// Indicadores a partir dos números de um período. value null = sem dados; status distingue "não se aplica".
function indicators(c, prev, ctx) {
  const ratio = (a, b) => b ? Math.round(a * 1000 / b) / 10 : null;
  const list = [];
  const add = (key, title, unit, value, previous, extra) => list.push({ key, title, unit, value, previous,
    status: extra.status || (value === null ? 'sem_dados' : 'ok'), ...extra });
  const conv = x => ratio(x.orders, x.views);
  add('conversao', 'Taxa de conversão', 'percent', conv(c), conv(prev), {
    empty: 'Sem visualizações de cursos no período',
    source: 'Funil próprio (visualizações das páginas de curso, sem cookies) e pedidos pagos.',
    formula: 'Pedidos pagos no período ÷ visualizações de páginas de curso no período × 100.',
    criteria: 'Visualização conta uma vez por curso em cada sessão do navegador; pedidos de contas de teste ficam de fora.',
    details: [['Pedidos pagos', c.orders], ['Visualizações de cursos', c.views]] });
  const aband = x => x.cartAdds ? Math.round(Math.max(0, x.cartAdds - x.items - x.pendingItems) * 1000 / x.cartAdds) / 10 : null;
  add('abandono', 'Abandono de carrinho', 'percent', aband(c), aband(prev), {
    empty: 'Nenhum curso incluído no carrinho no período',
    source: 'Funil próprio (inclusões no carrinho), pedidos pagos, Pix gerados e carrinhos salvos nas contas.',
    formula: '(cursos incluídos no carrinho − cursos comprados − cursos em Pix ainda válido) ÷ cursos incluídos × 100.',
    criteria: 'Pix pendente e ainda válido não conta como abandono e aparece à parte; Pix vencido sem pagamento aparece à parte.',
    details: [['Cursos incluídos no carrinho', c.cartAdds], ['Cursos comprados', c.items], ['Pix pendentes e válidos (pedidos)', c.pending],
      ['Pix vencidos ou cancelados sem pagamento (pedidos)', c.expired], ['Carrinhos de contas que passaram do prazo sem compra', c.abandonedCarts]] });
  const ticket = x => x.orders ? Math.round(x.gross / x.orders) : null;
  add('ticket', 'Ticket médio', 'currency', ticket(c), ticket(prev), {
    empty: 'Nenhum pedido pago no período',
    source: 'Pedidos pagos (confirmação do Pix) e estornos registrados.',
    formula: 'Receita bruta dos pedidos pagos ÷ pedidos pagos. Ticket líquido = (receita bruta − estornos desses pedidos) ÷ pedidos pagos.',
    criteria: 'Com filtro de curso, usa a parte do curso no rateio do desconto do combo, centavo a centavo.',
    details: [['Receita bruta', brl(c.gross)], ['Estornos destes pedidos', brl(c.refunded)],
      ['Ticket líquido', c.orders ? brl(Math.round((c.gross - c.refunded) / c.orders)) : 'Sem dados'],
      ['Estornos registrados no período', c.refundsInPeriod.n + ' (' + brl(c.refundsInPeriod.cents) + ')']] });
  const top = x => x.topViews[0]?.n ?? null;
  add('mais_vistos', 'Cursos mais visualizados', 'count', c.views ? top(c) : null, prev.views ? (prev.topViews.find(t => t.slug === c.topViews[0]?.slug)?.n ?? 0) : null, {
    empty: 'Sem visualizações de cursos no período',
    lead: c.topViews[0] ? c.topViews[0].label : null,
    source: 'Funil próprio (visualizações das páginas de curso).',
    formula: 'Visualizações por curso no período, em ordem decrescente (valor: visualizações do primeiro).',
    criteria: 'Uma visualização por curso em cada sessão do navegador; visitas com "Não rastrear" não são contadas.',
    list: c.topViews.map(t => [t.label, t.n]) });
  const done = x => ratio(x.completion.done, x.completion.base);
  add('conclusao', 'Taxa de conclusão', 'percent', done(c), done(prev), {
    empty: 'Nenhuma matrícula de compra confirmada no período',
    source: 'Matrículas de pedidos pagos e certificados de conclusão.',
    formula: 'Matrículas de compras confirmadas no período que já têm certificado de conclusão ÷ matrículas de compras confirmadas no período × 100.',
    criteria: 'Coorte pela data da compra; certificado revogado não conta. Matrículas liberadas sem compra ficam de fora.',
    details: [['Matrículas da coorte', c.completion.base], ['Com certificado', c.completion.done]] });
  add('abandono_aula', 'Abandono por aula', 'count', c.stops.learners ? c.stops.stopped : null, prev.stops.learners ? prev.stops.stopped : null, {
    empty: 'Nenhum aluno com atividade de estudo',
    lead: c.stops.top[0] ? c.stops.top[0].label : null,
    source: 'Aulas concluídas, posição na aula e vídeos (atividade de estudo de cada aluno).',
    formula: 'Alunos sem atividade há ' + STOP_DAYS + ' dias ou mais, cuja última atividade caiu no período, contados na primeira aula que ainda não concluíram.',
    criteria: 'Só matrículas sem certificado; valor = alunos que pararam; a lista mostra as aulas onde mais pararam.',
    list: c.stops.top.map(t => [t.label, t.n]) });
  add('recorrente', 'Receita recorrente', 'currency', null, null, { status: 'nao_aplicavel',
    empty: 'Não aplicável: a NeXo não vende assinaturas; todas as vendas são de pagamento único no Pix.',
    source: 'Modelo de venda (pagamento único).', formula: 'Receita de assinaturas ativas no mês.', criteria: 'Sem assinaturas cadastradas.' });
  const again = x => ratio(x.returning, x.buyers);
  add('recompra', 'Taxa de recompra', 'percent', again(c), again(prev), {
    empty: 'Nenhum cliente com pedido pago no período',
    source: 'Pedidos pagos por cliente.',
    formula: 'Clientes com pedido pago no período que já tinham outro pedido pago antes ÷ clientes com pedido pago no período × 100.',
    criteria: 'Cliente = conta de aluno que não é de teste.',
    details: [['Clientes no período', c.buyers], ['Clientes que voltaram a comprar', c.returning]] });
  const known = x => { const total = x.origins.reduce((s, r) => s + r.n, 0); return total ? ratio(total - (x.origins.find(r => r.channel === 'desconhecida')?.n || 0), total) : null; };
  add('origem', 'Origem dos clientes', 'percent', known(c), known(prev), {
    empty: 'Nenhum cliente com pedido pago no período',
    lead: c.origins[0] ? c.origins[0].label : null,
    source: 'Canal da primeira visita guardado no cadastro (site de origem ou parâmetros utm_).',
    formula: 'Clientes com pedido pago no período, por canal (valor: percentual com origem conhecida).',
    criteria: 'Contas criadas antes do registro da origem, ou sem origem informada pelo navegador, aparecem como "Origem desconhecida".',
    list: c.origins.map(r => [r.label, r.n]) });
  add('satisfacao', 'Satisfação dos alunos', 'rating', c.reviews.n ? Math.round(c.reviews.avg * 10) / 10 : null, prev.reviews.n ? Math.round(prev.reviews.avg * 10) / 10 : null, {
    empty: 'Sem avaliações no período',
    source: 'Avaliações dos cursos enviadas pelos alunos e aprovadas na moderação.',
    formula: 'Média das notas (1 a 5) das avaliações aprovadas no período.',
    criteria: 'Ficam de fora avaliações de exemplo e a prévia de avaliações criada por IA.',
    details: [['Avaliações aprovadas', c.reviews.n]] });
  for (const i of list) {
    i.display = show(i.unit, i.value, i.status, i.empty);
    i.previousDisplay = i.status === 'nao_aplicavel' ? 'Não aplicável' : show(i.unit, i.previous, i.previous === null ? 'sem_dados' : 'ok', 'Sem dados');
    i.change = i.value === null || i.previous === null ? null : Math.round((i.value - i.previous) * 10) / 10;
    i.changeDisplay = i.change === null ? 'Sem comparação' : (i.change > 0 ? '+' : i.change < 0 ? '−' : '') + show(i.unit === 'percent' ? 'pp' : i.unit, Math.abs(i.change), 'ok');
    i.period = ctx.label;
  }
  return list;
}
function show(unit, value, status, empty) {
  if (status === 'nao_aplicavel') return empty || 'Não aplicável';
  if (value === null || value === undefined) return empty || 'Sem dados';
  if (unit === 'percent') return pct(value);
  if (unit === 'pp') return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' p.p.';
  if (unit === 'currency') return brl(value);
  if (unit === 'rating') return value.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' de 5';
  return Number(value).toLocaleString('pt-BR');
}

export function filtersOf(url, now = Date.now()) {
  const q = new URL(url).searchParams;
  const today = new Date(now - BRT * 1000).toISOString().slice(0, 10);
  const to = DAY.test(q.get('ate') || '') ? q.get('ate') : today;
  const from = DAY.test(q.get('de') || '') ? q.get('de') : new Date(Date.parse(to + 'T00:00:00Z') - 29 * 864e5).toISOString().slice(0, 10);
  const course = /^[a-z0-9-]{3,80}$/.test(q.get('curso') || '') ? q.get('curso') : null;
  const channel = Object.hasOwn(CHANNELS, q.get('canal') || '') ? q.get('canal') : null;
  const fromTs = start(from), toTs = start(to) + 86400;
  if (!(toTs > fromTs) || toTs - fromTs > 366 * 86400) return { error: 'Escolha um período de 1 a 366 dias, com a data inicial antes da final.' };
  return { from: fromTs, to: toTs, fromDay: from, toDay: to, course, channel };
}

export async function commercialPanel(env, f) {
  const db = env.DB;
  const titles = Object.fromEntries((await db.prepare('SELECT slug, title FROM catalog_courses').all()).results.map(r => [r.slug, r.title]));
  const scope = ['homologacao', 'production'].includes(env.NEXO_ENV) ? env.NEXO_ENV : 'test';
  const base = { course: f.course, channel: f.channel, production: env.NEXO_ENV === 'production', env: scope };
  const length = f.to - f.from;
  const current = await period(db, { ...base, from: f.from, to: f.to }, titles);
  const previous = await period(db, { ...base, from: f.from - length, to: f.from }, titles);
  const label = f.fromDay.split('-').reverse().join('/') + ' a ' + f.toDay.split('-').reverse().join('/');
  const prevLabel = iso(f.from - length).split('-').reverse().join('/') + ' a ' + iso(f.from - 1).split('-').reverse().join('/');
  return { period: { from: f.fromDay, to: f.toDay, label, previous: prevLabel }, filters: { course: f.course, courseTitle: f.course ? titles[f.course] || f.course : null,
      channel: f.channel, channelLabel: f.channel ? CHANNELS[f.channel] : null },
    updatedAt: Math.floor(Date.now() / 1000), environment: scope,
    excluded: 'Contas da equipe, contas de teste e de exemplo (endereços reservados para teste, como .invalid, .test e example.com, e contas marcadas como teste), avaliações de exemplo e a prévia de avaliações criada por IA.' +
      (env.NEXO_ENV === 'production' ? ' Pedidos do Pix simulado também ficam de fora.' : ' Na homologação, o Pix é simulado: compras de contas que não são de teste contam como demonstração.'),
    courses: Object.entries(titles).map(([slug, title]) => ({ slug, title })).sort((a, b) => a.title.localeCompare(b.title)),
    channels: Object.entries(CHANNELS).map(([key, label]) => ({ key, label })),
    indicators: indicators(current, previous, { label }) };
}

const cell = v => { const s = String(v ?? ''); return /[;"\n\r]/.test(s) || /^[=+\-@\t]/.test(s) ? '"' + (/^[=+\-@\t]/.test(s) ? "'" : '') + s.replace(/"/g, '""') + '"' : s; };
export function commercialCsv(data) {
  const when = new Date(data.updatedAt * 1000).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const lines = [['Indicador', 'Valor', 'Período anterior', 'Variação', 'Situação', 'Período', 'Filtros', 'Fonte', 'Fórmula', 'Critérios', 'Atualizado em']];
  const filters = [data.filters.courseTitle ? 'Curso: ' + data.filters.courseTitle : 'Todos os cursos', data.filters.channelLabel ? 'Canal: ' + data.filters.channelLabel : 'Todos os canais'].join(' · ');
  for (const i of data.indicators)
    lines.push([i.title, i.display, i.previousDisplay, i.changeDisplay, i.status === 'ok' ? 'Com dados' : i.status === 'nao_aplicavel' ? 'Não aplicável' : 'Sem dados',
      data.period.label, filters, i.source, i.formula, i.criteria, when]);
  for (const i of data.indicators) {
    const rows = [...(i.details || []), ...(i.list || [])];
    if (!rows.length) continue;
    lines.push([]);
    lines.push([i.title + ' (detalhe)', 'Valor']);
    for (const [k, v] of rows) lines.push([k, v]);
  }
  lines.push([]);
  lines.push(['Fora dos indicadores', data.excluded]);
  return '\ufeff' + lines.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

export async function commercialAdmin(req, env) {
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  const f = filtersOf(req.url);
  if (f.error) return reply({ error: f.error }, 400);
  const data = await commercialPanel(env, f);
  if (new URL(req.url).pathname.endsWith('.csv'))
    return new Response(commercialCsv(data), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'attachment; filename="nexo-painel-comercial-' + data.period.from + '-a-' + data.period.to + '.csv"' } });
  return reply(data);
}
