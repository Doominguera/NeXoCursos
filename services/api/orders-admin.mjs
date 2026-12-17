// Pedidos, pagamentos e pagamentos tardios para a gestão: consulta com filtros, CSV para o Excel e
// registro da decisão sobre pagamentos recebidos depois do vencimento. Nada aqui movimenta dinheiro.
import { readBody } from './json-body.mjs';
import { itemsOf } from '../finance/combos.mjs';

const reply = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const STATUS = ['todos', 'pending', 'confirmed', 'cancelled', 'late'];
const day = (offset = 0) => new Date(Date.now() - offset * 864e5).toISOString().slice(0, 10);

export async function ordersAdmin(req, env, user) {
  if (user.role !== 'admin') return reply({ error: 'Acesso negado' }, 403);
  const db = env.DB, url = new URL(req.url), path = url.pathname;
  const resolve = path.match(/^\/api\/v1\/admin\/pix\/late\/([a-f0-9-]{36})\/resolve$/)?.[1];
  if (resolve) {
    if (req.method !== 'POST') return reply({ error: 'Método não permitido' }, 405);
    let b;
    try { b = JSON.parse(await readBody(req, 1024)); } catch { return reply({ error: 'Dados inválidos' }, 400); }
    if (!b || typeof b !== 'object' || Object.keys(b).sort().join() !== 'note,resolution' || !['estorno', 'matricula', 'outro'].includes(b.resolution) ||
        typeof b.note !== 'string' || b.note.trim().length < 3 || b.note.length > 500) return reply({ error: 'Informe a decisão e uma observação (3 a 500 caracteres).' }, 400);
    const r = await db.prepare(`UPDATE late_payments SET resolution=?, note=?, resolved_by=?, resolved_at=unixepoch()
      WHERE order_id=? AND resolution IS NULL`).bind(b.resolution, b.note.trim(), user.id, resolve).run();
    if (!r.meta.changes) return reply({ error: 'Ocorrência inexistente ou já decidida.' }, 409);
    await db.prepare("INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'pix.late_resolution',?)").bind(crypto.randomUUID(), user.id, resolve).run();
    return reply({ ok: true });
  }
  if (req.method !== 'GET') return reply({ error: 'Método não permitido' }, 405);
  if (path === '/api/v1/admin/pix/late') {
    const { results } = await db.prepare(`SELECT l.order_id AS orderId, u.email, l.amount_cents AS amountCents, l.paid_ms AS paidMs,
      l.detected_at AS detectedAt, l.resolution, l.note, r.email AS resolvedBy, l.resolved_at AS resolvedAt
      FROM late_payments l JOIN financial_orders o ON o.id=l.order_id JOIN users u ON u.id=o.user_id
      LEFT JOIN users r ON r.id=l.resolved_by ORDER BY l.resolution IS NOT NULL, l.detected_at DESC LIMIT 100`).all();
    const items = await itemsOf(db, results.map(r => r.orderId));
    return reply({ items: results.map(r => ({ ...r, courses: (items[r.orderId] ?? []).map(i => i.title) })) });
  }
  // Pedidos: filtro por situação e período; "late" mostra os cancelados com pagamento tardio.
  const days = Number(url.searchParams.get('dias') ?? 30), status = url.searchParams.get('situacao') ?? 'todos';
  if (![7, 30, 90].includes(days) || !STATUS.includes(status)) return reply({ error: 'Filtro inválido' }, 400);
  const since = Math.floor(Date.parse(day(days - 1) + 'T00:00:00Z') / 1000);
  const filter = status === 'todos' ? '' : status === 'late' ? ' AND l.order_id IS NOT NULL' : ' AND o.status=?';
  const { results } = await db.prepare(`SELECT o.id AS orderId, o.status, o.amount_cents AS amountCents, o.provider, u.email,
    p.reserved_at AS createdAt, p.price_cents AS listCents, p.discount_cents AS discountCents, f.confirmed_at AS confirmedAt,
    COALESCE(k.size, 1) AS size, r.code AS coupon, l.order_id IS NOT NULL AS late,
    (SELECT count(*) FROM order_items i JOIN enrollments e ON e.version_id=i.version_id AND e.user_id=o.user_id WHERE i.order_id=o.id) AS enrolled
    FROM financial_orders o JOIN pix_checkouts p ON p.order_id=o.id JOIN users u ON u.id=o.user_id
    LEFT JOIN financial_receipts f ON f.order_id=o.id LEFT JOIN order_combos k ON k.order_id=o.id
    LEFT JOIN coupon_redemptions r ON r.order_id=o.id LEFT JOIN late_payments l ON l.order_id=o.id
    WHERE p.reserved_at>=?${filter} ORDER BY p.reserved_at DESC, o.id LIMIT 200`)
    .bind(since, ...(filter.includes('?') ? [status] : [])).all();
  const items = await itemsOf(db, results.map(r => r.orderId));
  const rows = results.map(r => ({ ...r, late: !!r.late, courses: (items[r.orderId] ?? []).map(i => ({ title: i.title, paidCents: i.paidCents })) }));
  if (path.endsWith('.csv')) {
    const money = c => (c / 100).toFixed(2).replace('.', ',');
    const when = s => s ? new Date(s * 1000).toISOString().replace('T', ' ').slice(0, 16) + ' UTC' : '';
    const label = { pending: 'Pendente', confirmed: 'Pago', cancelled: 'Cancelado ou vencido' };
    const cell = v => /[;"\r\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v);
    const out = [['Pedido', 'Criado em', 'Aluno', 'Cursos', 'Quantidade', 'Valor de tabela (R$)', 'Descontos (R$)', 'Valor (R$)', 'Cupom', 'Situação', 'Pago em', 'Matrículas', 'Pagamento tardio']];
    for (const r of rows) out.push([r.orderId, when(r.createdAt), r.email, r.courses.map(c => c.title).join(' + '), r.size, money(r.listCents), money(r.discountCents),
      money(r.amountCents), r.coupon ?? '', label[r.status], when(r.confirmedAt), r.enrolled, r.late ? 'Sim' : '']);
    return new Response('\uFEFF' + out.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n', { headers: {
      'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="nexo-pedidos.csv"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
  }
  const sum = s => rows.filter(r => r.status === s).length;
  return reply({ days, status, totals: { all: rows.length, pending: sum('pending'), confirmed: sum('confirmed'), cancelled: sum('cancelled'), late: rows.filter(r => r.late).length }, items: rows });
}
