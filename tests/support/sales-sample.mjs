// Amostra sintética de vendas (1 a 7 de dezembro de 2026, horário de Brasília) para conferir a Central de
// Relatórios com os mesmos números do modelo de planilha: 12 pedidos, 8 pagos, 2 expirados, 1 cancelado e
// 1 pendente; 15 itens vendidos; R$ 254,20 recebidos; R$ 24,90 devolvidos; R$ 229,30 de saldo.
// Só existe no banco em memória dos testes: nenhum pedido, pagamento ou estorno real é criado.
import { createHash, randomUUID } from 'node:crypto';

const at = (day, time) => Date.parse(`2026-12-${String(day).padStart(2, '0')}T${time}:00-03:00`) / 1000;
export const SAMPLE_ORDERS = [
  // referência, dia, hora, aluno, cursos, situação, minutos até pagar, estorno {dia, hora, centavos, item}
  ['PV-0001', 1, '09:00', 1, ['excel-basico'], 'pago', 3],
  ['PV-0002', 1, '13:15', 2, ['excel-basico', 'excel-intermediario'], 'pago', 6],
  ['PV-0003', 2, '10:02', 3, ['ia-do-zero-na-pratica', 'automacoes-sem-codigo', 'assistente-de-trabalho'], 'pago', 4],
  ['PV-0004', 2, '14:20', 4, ['rota-de-transicao-de-carreira'], 'expirado'],
  ['PV-0005', 3, '11:14', 5, ['rota-de-transicao-de-carreira'], 'pago', 3, { day: 4, time: '09:20', cents: 1990, item: 1 }],
  ['PV-0006', 3, '20:00', 6, ['ia-do-zero-na-pratica', 'automacoes-sem-codigo'], 'pago', 2, { day: 4, time: '09:20', cents: 500, item: 1 }],
  ['PV-0007', 4, '15:03', 7, ['excel-basico', 'excel-intermediario', 'excel-avancado'], 'pago', 1],
  ['PV-0008', 4, '16:00', 8, ['excel-basico', 'ia-do-zero-na-pratica'], 'cancelado'],
  ['PV-0009', 5, '09:10', 9, ['ia-do-zero-na-pratica'], 'pago', 2, null, 'sem-matricula'],
  ['PV-0010', 6, '12:00', 10, ['excel-basico', 'excel-intermediario', 'excel-avancado'], 'expirado'],
  ['PV-0011', 7, '15:17', 4, ['rota-de-transicao-de-carreira', 'curriculo-linkedin-entrevistas-ia'], 'pago', 8],
  ['PV-0012', 7, '23:55', 11, ['rota-de-transicao-de-carreira'], 'pendente']
];
const TIER = { 1: 1990, 2: 3490, 3: 4490 };
// Rateio do combo em centavos, como na compra: o resto vai para os primeiros itens do desconto.
const split = (total, n) => { const base = Math.floor(total / n), rest = total - base * n; return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0)); };

export function openVersions(sql) {
  const versions = {};
  for (const { slug, title } of sql.prepare('SELECT slug, title FROM catalog_courses').all()) {
    const course = randomUUID(), version = randomUUID();
    sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, title + ' (teste)');
    sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(version, slug);
    versions[slug] = version;
  }
  return versions;
}

export function seedSales(sql, { versions = openVersions(sql), orders = SAMPLE_ORDERS, provider = 'pix_test' } = {}) {
  const students = {}, created = [];
  const student = n => {
    if (students[n]) return students[n];
    const id = randomUUID();
    sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").run(id, `demo-${String(n).padStart(3, '0')}-${id.slice(0, 6)}@example.invalid`);
    return (students[n] = id);
  };
  for (const [reference, day, time, who, slugs, state, minutes, refund, flag] of orders) {
    const id = randomUUID(), user = student(who), n = slugs.length, reserved = at(day, time);
    const list = 1990 * n, amount = TIER[n], discount = list - amount;
    const status = state === 'pago' ? 'confirmed' : state === 'pendente' ? 'pending' : 'cancelled';
    // O pedido nasce pendente, como no fluxo real, e muda de situação depois.
    sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,currency,status) VALUES (?,?,?,?,?,?,'BRL','pending')")
      .run(id, user, versions[slugs[0]], provider, reference, amount);
    const paid = split(amount, n), off = paid.map(p => 1990 - p);
    // Itens e combo entram antes de a cobrança ser emitida, como no fluxo real.
    sql.prepare('INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents,reserved_at,issued_ms,expires_ms) VALUES (?,?,?,?,?,NULL,NULL)')
      .run(id, createHash('sha256').update(reference).digest('hex'), list, discount, reserved);
    if (n > 1) sql.prepare('INSERT INTO order_combos(order_id,size,list_cents,combo_discount_cents,coupon_discount_cents,preset) VALUES (?,?,?,?,0,NULL)').run(id, n, list, discount);
    slugs.forEach((slug, i) => sql.prepare('INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents) VALUES (?,?,?,?,?,?,?)')
      .run(id, i + 1, versions[slug], slug, 1990, off[i], paid[i]));
    sql.prepare('UPDATE pix_checkouts SET issued_ms=?, expires_ms=? WHERE order_id=?').run(reserved * 1000, (reserved + 900) * 1000, id);
    if (status === 'confirmed') {
      sql.prepare('INSERT INTO financial_receipts(order_id,provider,event_id,confirmed_at) VALUES (?,?,?,?)').run(id, provider, 'evt-' + reference, reserved + minutes * 60);
      sql.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=?").run(id);
      if (flag !== 'sem-matricula') for (const slug of slugs) sql.prepare('INSERT OR IGNORE INTO enrollments VALUES (?,?,?)').run(randomUUID(), user, versions[slug]);
    } else if (status === 'cancelled') {
      sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE id=?").run(id);
      sql.prepare('INSERT INTO audit_events(id,action,entity_id) VALUES (?,?,?)').run(randomUUID(), state === 'expirado' ? 'pix.expired' : 'pix.cancelled', id);
    }
    if (refund) {
      const fid = randomUUID(), when = at(refund.day, refund.time);
      sql.prepare('INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents,created_at) VALUES (?,?,?,?,?)').run(fid, id, 'ref-' + reference, refund.cents, when);
      sql.prepare('INSERT INTO refund_items(refund_id,order_id,position,amount_cents) VALUES (?,?,?,?)').run(fid, id, refund.item, refund.cents);
    }
    created.push({ id, reference, user, status });
  }
  return { versions, students, orders: created };
}
