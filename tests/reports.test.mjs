// Central de Relatórios e Exportações: testes A a F do pedido, com base isolada em memória e dados sintéticos.
// A: rateio do combo e leitura por curso × pedido completo. B: números de 1 a 7 de dezembro de 2026. C: combos duplos
// pagos, prévia igual ao download. D: bordas do período, devolução em outro mês, pedido antigo, denominador zero, cupom,
// matrícula suspensa, pessoa com mais de um curso e certificado reemitido. E: volumes acima dos limites antigos.
// F: permissões, perda de permissão, acentos, "=", seleção vazia, falha de rede e validação do XLSX e do CSV.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { resolvePeriod } from '../services/api/reports.mjs';
import { TABLES, REPORTS, TEMPLATES } from '../services/api/report-tables.mjs';
import { database } from './support/database.mjs';
import { seedSales, openVersions } from './support/sales-sample.mjs';
import { readXlsx } from './support/xlsx-read.mjs';
import '../apps/public/planilha.js';

const P = globalThis.NEXO_PLANILHA;
const origin = 'https://hml.example.test';
const DEC = { ref: 'criacao', preset: 'intervalo', from: '2026-12-01', to: '2026-12-07' };
const at = (iso) => Date.parse(iso) / 1000;

function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'off' };
  const fetchApi = async (who, path, body) => {
    const headers = { Cookie: who.cookie };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const type = res.headers.get('content-type') || '';
    return { status: res.status, ok: res.ok, data: type.includes('json') ? await res.json() : await res.text() };
  };
  const call = (who, path, body) => fetchApi(who, 'admin/reports' + path, body);
  // Mesmo contrato da tela: call(caminho, corpo) → { ok, status, data }.
  const caller = who => (path, body) => call(who, path, body);
  return { ...db, env, api: fetchApi, call, caller };
}
const values = preview => Object.fromEntries(preview.indicators.map(i => [i.key, i.value]));
const column = (preview, key) => preview.columns.findIndex(c => c.key === key);
const cells = (preview, key) => preview.rows.map(r => r[column(preview, key)]);

// Pedido avulso para os casos de borda: nasce pendente, recebe o recibo e só então fica pago (como no fluxo real).
function order(sql, versions, { reference, user, slugs, createdAt, paidAt = null, status = 'confirmed', coupon = null, items = true, refund = null }) {
  const id = randomUUID(), n = slugs.length, list = 1990 * n, amount = { 1: 1990, 2: 3490, 3: 4490 }[n] - (coupon ? coupon.cents : 0);
  sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,currency,status) VALUES (?,?,?,'pix_test',?,?,'BRL','pending')").run(id, user, versions[slugs[0]], reference, amount);
  sql.prepare('INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents,reserved_at,issued_ms,expires_ms) VALUES (?,?,?,?,?,NULL,NULL)')
    .run(id, createHash('sha256').update(reference).digest('hex'), list, list - amount, createdAt);
  if (items) {
    const base = Math.floor(amount / n), rest = amount - base * n;
    slugs.forEach((slug, i) => { const paid = base + (i < rest ? 1 : 0); sql.prepare('INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents) VALUES (?,?,?,?,?,?,?)').run(id, i + 1, versions[slug], slug, 1990, 1990 - paid, paid); });
    if (n > 1) sql.prepare('INSERT INTO order_combos(order_id,size,list_cents,combo_discount_cents,coupon_discount_cents,preset) VALUES (?,?,?,?,?,NULL)').run(id, n, list, list - { 2: 3490, 3: 4490 }[n], coupon ? coupon.cents : 0);
  }
  if (coupon) sql.prepare('INSERT INTO coupon_redemptions(order_id,code,user_id,discount_cents,created_at) VALUES (?,?,?,?,?)').run(id, coupon.code, user, coupon.cents, createdAt);
  sql.prepare('UPDATE pix_checkouts SET issued_ms=?, expires_ms=? WHERE order_id=?').run(createdAt * 1000, (createdAt + 900) * 1000, id);
  if (status === 'confirmed') {
    sql.prepare('INSERT INTO financial_receipts(order_id,provider,event_id,confirmed_at) VALUES (?,?,?,?)').run(id, 'pix_test', 'evt-' + reference, paidAt ?? createdAt + 120);
    sql.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=?").run(id);
  } else if (status === 'cancelled') sql.prepare("UPDATE financial_orders SET status='cancelled' WHERE id=?").run(id);
  if (refund) sql.prepare('INSERT INTO financial_refunds(id,order_id,provider_event_id,amount_cents,created_at) VALUES (?,?,?,?,?)').run(randomUUID(), id, 'ref-' + reference, refund.cents, refund.at);
  return id;
}
const student = (sql, email, name = null) => {
  const id = randomUUID();
  sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").run(id, email);
  if (name) sql.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,email_verified_at,terms_accepted_at) VALUES (?,?,?,?,100000,unixepoch(),unixepoch())`)
    .run(id, name, 'a'.repeat(64), 'b'.repeat(32));
  return id;
};

test('Catálogo: 14 relatórios, 21 tabelas, 13 modelos prontos (com o Relatório geral), períodos e filtros compatíveis com cada tabela', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const cat = await s.call(admin, '');
  assert.equal(cat.status, 200);
  assert.equal(cat.data.reports.length, 14);
  assert.deepEqual(cat.data.reports.map(r => r.id), ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13', '14']);
  assert.equal(Object.keys(cat.data.tables).length, 21);
  assert.equal(cat.data.templates.length, 13);
  assert.equal(cat.data.templates[0].id, 'relatorio-geral');
  assert.deepEqual(cat.data.presets.map(p => p[1]), ['Hoje', 'Ontem', 'Últimos 7 dias', 'Últimos 30 dias', 'Últimos 90 dias', 'Últimos 365 dias', 'Este mês', 'Mês anterior', 'Este ano',
    'Todo o histórico disponível', 'Intervalo personalizado']);
  assert.equal(cat.data.timezone, 'America/Sao_Paulo');
  for (const [key, t] of Object.entries(cat.data.tables)) {
    assert.ok(t.columns.length >= 6, key + ': colunas');
    assert.ok(t.columns.some(c => c.id), key + ': coluna de identificação');
    assert.ok(t.unit.startsWith('Uma linha por '), key + ': unidade da linha');
    assert.equal(t.noun.length, 2, key + ': substantivo do botão de download');
    assert.ok(t.dates.some(d => d.key === t.dateDefault), key + ': data de referência padrão');
    assert.ok(t.criteria.length >= 1, key + ': critérios de cálculo');
    // Todo modelo pronto e toda prévia sem filtros respondem.
    const p = await s.call(admin, '/preview', { table: key });
    assert.equal(p.status, 200, key + ': ' + JSON.stringify(p.data).slice(0, 200));
    assert.equal(p.data.columns.length, t.columns.filter(c => c.standard).length, key + ': colunas padrão');
  }
  for (const t of TEMPLATES) for (const table of t.tables) {
    const p = await s.call(admin, '/preview', { table, date: t.date.ref && TABLES[table].dates[t.date.ref] ? t.date : { ...t.date, ref: TABLES[table].dateDefault },
      filters: Object.fromEntries(Object.entries(t.filters).filter(([k]) => TABLES[table].filters[k])) });
    assert.equal(p.status, 200, t.id + ' / ' + table + ': ' + JSON.stringify(p.data).slice(0, 200));
  }
  assert.deepEqual(REPORTS.flatMap(r => r.tables).sort(), Object.keys(TABLES).sort(), 'toda tabela pertence a um relatório');
  // Dados que nunca saem em exportações: senha, tokens, QR Code, Pix Copia e Cola, documento e dados bancários.
  for (const [key, t] of Object.entries(TABLES)) for (const c of t.cols)
    assert.doesNotMatch(c[0] + ' ' + c[1], /senha|password|token|qr|copia e cola|cpf|documento|banc|hash|salt/i, key + '.' + c[0]);
});

test('Períodos: dias de calendário no horário de Brasília, com hoje incluído e fim exclusivo no início do dia seguinte', () => {
  const now = at('2026-12-18T10:30:00-03:00');
  const p = (preset, extra = {}) => resolvePeriod({ preset, ...extra }, now);
  assert.deepEqual([p('hoje').from, p('hoje').to], ['2026-12-18', '2026-12-18']);
  assert.deepEqual([p('ontem').from, p('ontem').to], ['2026-12-17', '2026-12-17']);
  assert.deepEqual([p('7d').from, p('7d').to], ['2026-12-12', '2026-12-18'], 'sete dias de calendário, incluindo hoje');
  assert.deepEqual([p('30d').from, p('30d').to], ['2026-11-19', '2026-12-18']);
  assert.deepEqual([p('90d').from, p('365d').from], ['2026-09-20', '2025-12-19']);
  assert.deepEqual([p('mes').from, p('mes').to], ['2026-12-01', '2026-12-18']);
  assert.deepEqual([p('mes_anterior').from, p('mes_anterior').to], ['2026-11-01', '2026-11-30']);
  assert.deepEqual([p('ano').from, p('ano').to], ['2026-01-01', '2026-12-18']);
  assert.deepEqual([p('tudo').fromTs, p('tudo').toTs], [null, null]);
  // O dia começa às 00h de Brasília (03h UTC) e termina, exclusive, às 00h do dia seguinte.
  const week = p('intervalo', { from: '2026-12-01', to: '2026-12-07' });
  assert.equal(week.fromTs, at('2026-12-01T00:00:00-03:00'));
  assert.equal(week.toTs, at('2026-12-08T00:00:00-03:00'));
  // Pouco depois da meia-noite UTC ainda é o dia anterior em Brasília.
  assert.equal(resolvePeriod({ preset: 'hoje' }, at('2026-12-19T01:00:00Z')).from, '2026-12-18');
  for (const bad of [{ preset: 'intervalo', from: '2026-12-08', to: '2026-12-01' }, { preset: 'intervalo', from: '2026-02-30', to: '2026-03-01' }, { preset: 'intervalo' }, { preset: 'amanha' }])
    assert.equal(resolvePeriod(bad, now), null, JSON.stringify(bad));
});

test('Teste A: um Combo Triplo de R$ 44,90 é um pedido com três itens (14,97 + 14,97 + 14,96); curso isolado × pedido completo', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const triple = await s.call(admin, '/preview', { table: 'itens', date: DEC, search: 'PV-0003' });
  assert.equal(triple.data.total, 3);
  assert.deepEqual(cells(triple.data, 'recebido'), [1497, 1497, 1496]);
  assert.deepEqual(cells(triple.data, 'item'), ['PV-0003-1', 'PV-0003-2', 'PV-0003-3'], 'cada item tem identificador próprio');
  assert.equal(cells(triple.data, 'recebido').reduce((a, b) => a + b), 4490);
  const whole = await s.call(admin, '/preview', { table: 'pedidos', date: DEC, search: 'pv-0003' });
  assert.equal(whole.data.total, 1, 'um pedido, não três');
  assert.deepEqual([cells(whole.data, 'qtd')[0], cells(whole.data, 'cobrado')[0], cells(whole.data, 'modalidade')[0]], [3, 4490, 'Combo Triplo']);
  // Um único curso: a tabela de itens dá a parcela do curso; a de pedidos, o pedido completo, com o aviso da diferença.
  const course = { curso: ['assistente-de-trabalho'] };
  const share = await s.call(admin, '/preview', { table: 'itens', date: DEC, filters: course });
  assert.equal(share.data.total, 1);
  assert.equal(values(share.data).recebido, 1496, 'parcela do curso no rateio');
  const full = await s.call(admin, '/preview', { table: 'pedidos', date: DEC, filters: course });
  assert.equal(values(full.data).recebido, 4490, 'valor do pedido completo');
  const help = (await s.call(admin, '')).data.tables.pedidos.filters.find(f => f.key === 'curso').help;
  assert.match(help, /pedido uma única vez, pelo valor completo/);
  assert.match(help, /tabela de Itens/);
});

test('Teste B: 1 a 7 de dezembro de 2026 por data de criação fecha com a planilha de referência', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const p = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC })).data;
  const v = values(p);
  assert.equal(p.total, 12);
  assert.deepEqual([v.pedidos, v.pagos, v.expirados, v.cancelados, v.pendentes], [12, 8, 2, 1, 1]);
  assert.deepEqual([v.itens, v.recebido, v.estornado, v.saldo], [15, 25420, 2490, 22930]);
  assert.equal(v.ticket, 3178, 'ticket médio de R$ 31,78 (25.420 centavos ÷ 8, meio centavo para cima)');
  assert.equal(Math.round(v.conversao * 10000), 6667, 'conversão Pix de 66,67%');
  assert.equal(v.combos, 0.625, 'participação dos combos de 62,50%');
  assert.equal(v.acessos_pendentes, 1, 'um item pago pendente de liberação');
  const modes = p.breakdowns.find(b => b.key === 'modalidade');
  assert.deepEqual(modes.rows.map(r => [r[0], r[2]]), [['Individual', 3], ['Combo Duplo', 3], ['Combo Triplo', 2]], 'pagos por modalidade');
  assert.deepEqual(p.breakdowns.find(b => b.key === 'situacao').rows.map(r => r.join(':')).sort(), ['Cancelado:1', 'Expirado:2', 'Pago:8', 'Pendente:1']);
  // As outras leituras do mesmo período fecham com os mesmos totais.
  const itens = values((await s.call(admin, '/preview', { table: 'itens', date: DEC })).data);
  assert.deepEqual([itens.itens, itens.pedidos, itens.recebido, itens.estornado, itens.saldo, itens.pendentes], [15, 8, 25420, 2490, 22930, 1]);
  const pix = values((await s.call(admin, '/preview', { table: 'pix', date: { ...DEC, ref: 'reserva' } })).data);
  assert.deepEqual([pix.cobrancas, Math.round(pix.conversao * 10000), Math.round(pix.expiracao * 10000), pix.cancelamentos, pix.recebido], [12, 6667, 1667, 1, 25420]);
  const mov = (await s.call(admin, '/preview', { table: 'movimentos', date: { ...DEC, ref: 'movimento' } })).data;
  assert.equal(mov.total, 10, 'oito recebimentos e dois estornos, cada um na própria data');
  assert.deepEqual([values(mov).recebido, values(mov).devolvido, values(mov).saldo], [25420, 2490, 22930]);
  const combos = (await s.call(admin, '/preview', { table: 'combos_modalidade', date: DEC })).data;
  assert.deepEqual([values(combos).pedidos, values(combos).cursos, values(combos).recebido, values(combos).ticket], [8, 15, 25420, 3178]);
  const cursos = values((await s.call(admin, '/preview', { table: 'cursos', date: DEC })).data);
  assert.deepEqual([cursos.itens, cursos.receita, cursos.saldo], [15, 25420, 22930], 'a soma das parcelas por curso fecha com o recebido');
  // Duas leituras financeiras: por pedidos criados no período × por movimentações efetivadas no período.
  assert.match(p.reading, /Pedidos criados no período/);
  assert.match(mov.reading, /[Mm]ovimenta/);
});

test('Teste C: combos duplos pagos (com a devolução parcial) dão 3 pedidos, 6 itens, R$ 104,70, R$ 5,00 e R$ 99,70; a prévia confere com o download', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const filters = { modalidade: ['Combo Duplo'], situacao: ['Pago'] };
  const p = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, filters })).data;
  assert.deepEqual([p.total, values(p).itens, values(p).recebido, values(p).estornado, values(p).saldo], [3, 6, 10470, 500, 9970]);
  assert.deepEqual(p.applied.map(a => a.label + ': ' + a.text), ['Modalidade: Combo Duplo', 'Situação do pagamento: Pago']);
  const result = await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: DEC, filters } }, { table: 'itens', body: { date: DEC, filters: { modalidade: ['Combo Duplo'] } } }],
    meta: { title: 'NeXo Cursos · Vendas e pedidos', note: 'Amostra sintética.' } });
  assert.equal(result.parts, 1);
  const [orders, items] = result.packs[0].tables;
  assert.equal(orders.rows.length, p.total, 'o arquivo traz exatamente as linhas da prévia');
  assert.equal(items.rows.length, 6);
  const sum = (t, key) => t.rows.reduce((a, r) => a + r[t.columns.findIndex(c => c.key === key)], 0);
  assert.deepEqual([sum(orders, 'recebido'), sum(orders, 'estornado'), sum(orders, 'saldo')], [10470, 500, 9970]);
  assert.deepEqual([sum(items, 'recebido'), sum(items, 'estornado'), sum(items, 'saldo')], [10470, 500, 9970]);
  // Planilha: os subtotais das linhas visíveis e a conferência do Resumo fecham com os totais da prévia.
  const book = readXlsx(await P.buildXlsx(result.packs[0]));
  assert.deepEqual(book.names, ['Resumo', 'Pedidos', 'Itens', 'Critérios']);
  const sheet = book.sheets.Pedidos.cells;
  assert.equal(sheet.B6.text, 'Linhas visíveis');
  assert.match(sheet.C6.formula, /^SUBTOTAL\(103,B9:B11\)$/);
  assert.equal(sheet.C6.value, 3);
  assert.deepEqual([sheet.D6.text, sheet.F6.text, sheet.H6.text], ['Recebido', 'Estornado', 'Saldo']);
  assert.deepEqual([sheet.E6.value, sheet.G6.value, sheet.I6.value], [104.7, 5, 99.7]);
  assert.match(sheet.E6.formula, /^SUBTOTAL\(109,/);
  assert.equal(book.sheets.Pedidos.table.ref, 'B8:T11');
  assert.equal(book.sheets.Pedidos.freeze, 'C9');
  const resumo = Object.values(book.sheets.Resumo.cells);
  assert.ok(resumo.some(c => c.text === 'Conferência dos totais com a aba Pedidos'));
  assert.ok(resumo.filter(c => /^ROUND\(/.test(c.formula || '')).every(c => c.value === 0), 'diferença zero entre a soma da aba e o total do servidor');
});

test('Teste D: último segundo do período, meia-noite seguinte, devolução em outro mês, pedido antigo sem itens, denominador zero e cupom', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const versions = openVersions(s.sql);
  const u = n => student(s.sql, `d${n}@example.invalid`, 'Aluno D' + n);
  // 23:59:59 do dia 7 entra; 00:00:00 do dia 8 fica fora.
  order(s.sql, versions, { reference: 'PD-ULTIMO', user: u(1), slugs: ['excel-basico'], createdAt: at('2026-12-07T23:59:59-03:00') });
  order(s.sql, versions, { reference: 'PD-MEIANOITE', user: u(2), slugs: ['excel-basico'], createdAt: at('2026-12-08T00:00:00-03:00') });
  const week = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC })).data;
  assert.deepEqual(cells(week, 'pedido'), ['PD-ULTIMO']);
  const next = (await s.call(admin, '/preview', { table: 'pedidos', date: { ...DEC, from: '2026-12-08', to: '2026-12-08' } })).data;
  assert.deepEqual(cells(next, 'pedido'), ['PD-MEIANOITE']);
  // Venda em novembro, devolução em dezembro: por pedidos criados, a devolução acompanha o pedido de novembro; por
  // movimentações, o recebimento fica em novembro e a devolução em dezembro.
  order(s.sql, versions, { reference: 'PD-NOV', user: u(3), slugs: ['excel-basico', 'excel-intermediario'], createdAt: at('2026-11-28T10:00:00-03:00'), refund: { cents: 1745, at: at('2026-12-02T09:00:00-03:00') } });
  const nov = { ref: 'criacao', preset: 'intervalo', from: '2026-11-01', to: '2026-11-30' };
  const byOrder = values((await s.call(admin, '/preview', { table: 'pedidos', date: nov })).data);
  assert.deepEqual([byOrder.recebido, byOrder.estornado, byOrder.saldo], [3490, 1745, 1745]);
  const movNov = values((await s.call(admin, '/preview', { table: 'movimentos', date: { ...nov, ref: 'movimento' } })).data);
  const movDec = (await s.call(admin, '/preview', { table: 'movimentos', date: { ref: 'movimento', preset: 'intervalo', from: '2026-12-01', to: '2026-12-06' } })).data;
  assert.deepEqual([movNov.recebido, movNov.devolvido, movNov.saldo], [3490, 0, 3490]);
  assert.deepEqual([values(movDec).recebido, values(movDec).devolvido, values(movDec).saldo, movDec.total], [0, 1745, -1745, 1]);
  assert.equal(cells(movDec, 'tipo')[0], 'Estorno parcial');
  // Visão geral por mês: novembro com o recebimento, dezembro com o estorno (e o pedido do dia 7).
  const visao = (await s.call(admin, '/preview', { table: 'visao', grain: 'mes', date: { ref: 'movimento', preset: 'intervalo', from: '2026-11-01', to: '2026-12-07' } })).data;
  const month = k => visao.rows.find(r => r[column(visao, 'periodo')] === k);
  assert.equal(month('2026-11-01')[column(visao, 'recebido')], 3490);
  assert.equal(month('2026-12-01')[column(visao, 'estornado')], 1745);
  assert.deepEqual([month('2026-12-01')[column(visao, 'pedidos_criados')], month('2026-12-01')[column(visao, 'recebido')]], [1, 0],
    'agrupado por mês, o intervalo que termina no dia 7 não traz os recebimentos do dia 8');
  assert.deepEqual([values(visao).recebido, values(visao).estornado, values(visao).saldo], [3490, 1745, 1745]);
  const dezembro = (await s.call(admin, '/preview', { table: 'visao', grain: 'mes', date: { ref: 'movimento', preset: 'intervalo', from: '2026-12-01', to: '2026-12-31' } })).data;
  assert.deepEqual([dezembro.total, values(dezembro).recebido, values(dezembro).pagos], [1, 3980, 2], 'o mês inteiro traz os dois pagamentos do dia 8');
  assert.equal(dezembro.comparison.indicators.find(i => i.key === 'recebido').previous, 3490, 'comparação com o período anterior de mesma duração');
  const semana = (await s.call(admin, '/preview', { table: 'visao', grain: 'semana', date: { ref: 'movimento', preset: 'intervalo', from: '2026-12-01', to: '2026-12-08' } })).data;
  assert.deepEqual(cells(semana, 'periodo'), ['2026-11-30', '2026-12-07'], 'semanas de segunda a domingo');
  // Pedido antigo, de antes dos combos, sem linhas de itens: conta como um pedido com um curso, pelo valor do pedido.
  order(s.sql, versions, { reference: 'PD-ANTIGO', user: u(4), slugs: ['excel-basico'], createdAt: at('2026-10-05T12:00:00-03:00'), items: false });
  const oct = { ref: 'criacao', preset: 'intervalo', from: '2026-10-01', to: '2026-10-31' };
  const old = (await s.call(admin, '/preview', { table: 'pedidos', date: oct })).data;
  assert.deepEqual([old.total, cells(old, 'qtd')[0], cells(old, 'cobrado')[0], values(old).itens], [1, 1, 1990, 1]);
  const oldItems = (await s.call(admin, '/preview', { table: 'itens', date: oct })).data;
  assert.deepEqual([oldItems.total, values(oldItems).recebido], [1, 1990]);
  // Sem pedidos pagos não há ticket médio nem participação: "n.d.", com o motivo, e nunca zero ou divisão por zero.
  order(s.sql, versions, { reference: 'PD-PENDENTE', user: u(5), slugs: ['excel-basico'], createdAt: at('2026-09-10T12:00:00-03:00'), status: 'pending' });
  const none = (await s.call(admin, '/preview', { table: 'pedidos', date: { ref: 'criacao', preset: 'intervalo', from: '2026-09-01', to: '2026-09-30' } })).data;
  const ticket = none.indicators.find(i => i.key === 'ticket'), share = none.indicators.find(i => i.key === 'combos');
  assert.deepEqual([ticket.value, ticket.denominator, share.value], [null, 0, null]);
  assert.match(ticket.note, /denominador zero/);
  assert.equal(values(none).conversao, 0, 'com cobranças emitidas e nenhuma paga, a conversão é 0%, não n.d.');
  const empty = (await s.call(admin, '/preview', { table: 'pedidos', date: { ref: 'criacao', preset: 'intervalo', from: '2020-01-01', to: '2020-01-31' } })).data;
  assert.deepEqual([empty.total, values(empty).conversao, values(empty).recebido], [0, null, 0]);
  // Cupom: aparece no pedido, separado do desconto do combo, filtra e agrupa.
  s.sql.prepare("INSERT INTO coupons(code,kind,value,starts_at,ends_at,created_by) VALUES ('BEMVINDO5','fixed',500,0,4102444800,?)").run(admin.id);
  order(s.sql, versions, { reference: 'PD-CUPOM', user: u(6), slugs: ['excel-basico', 'excel-avancado'], createdAt: at('2026-08-03T12:00:00-03:00'), coupon: { code: 'BEMVINDO5', cents: 500 } });
  const aug = { ref: 'criacao', preset: 'intervalo', from: '2026-08-01', to: '2026-08-31' };
  const withCoupon = (await s.call(admin, '/preview', { table: 'pedidos', date: aug, filters: { cupom: ['BEMVINDO5'] }, columns: ['pedido', 'cupom', 'tabela', 'desc_combo', 'desc_cupom', 'cobrado'] })).data;
  assert.deepEqual(withCoupon.rows, [['PD-CUPOM', 'BEMVINDO5', 3980, 490, 500, 2990]]);
  const byCoupon = (await s.call(admin, '/preview', { table: 'combos_cupom', date: aug })).data;
  assert.deepEqual(byCoupon.rows.map(r => [r[column(byCoupon, 'grupo')], r[column(byCoupon, 'pedidos')], r[column(byCoupon, 'desc_cupom')], r[column(byCoupon, 'recebido')]]), [['BEMVINDO5', 1, 500, 2990]]);
  assert.equal((await s.call(admin, '/preview', { table: 'pedidos', date: aug, filters: { cupom: ['OUTRO'] } })).data.total, 0);
});

test('Teste D: matrícula suspensa, pessoa com mais de um curso (uma linha em Alunos, três em Matrículas) e certificado reemitido', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const versions = openVersions(s.sql);
  const ana = student(s.sql, 'ana@example.invalid', 'Ana Martins'), bia = student(s.sql, 'bia@example.invalid', 'Bia Souza');
  const enroll = (user, slug) => { const id = randomUUID(); s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(id, user, versions[slug]); return id; };
  const held = enroll(ana, 'excel-basico'); enroll(ana, 'excel-intermediario'); enroll(ana, 'excel-avancado'); enroll(bia, 'excel-basico');
  s.sql.prepare('INSERT INTO enrollment_holds(enrollment_id,reason,held_by) VALUES (?,?,?)').run(held, 'Estorno em análise', admin.id);
  const all = { preset: 'tudo', nulls: 'incluir' };
  const people = (await s.call(admin, '/preview', { table: 'alunos', columns: ['codigo', 'ativas', 'suspensas', 'situacao'], identify: false })).data;
  assert.equal(people.total, 2, 'uma linha por aluno, mesmo com três cursos');
  const anaRow = people.rows.find(r => r[2] === 1);
  assert.deepEqual(anaRow.slice(1), [2, 1, 'Suspenso']);
  const enrollments = (await s.call(admin, '/preview', { table: 'matriculas', date: all })).data;
  assert.equal(enrollments.total, 4, 'uma linha por matrícula');
  assert.equal(cells(enrollments, 'estado').filter(e => e === 'Suspensa').length, 1);
  const onlyHeld = (await s.call(admin, '/preview', { table: 'matriculas', date: all, filters: { estado: ['Suspensa'] } })).data;
  assert.equal(onlyHeld.total, 1);
  assert.equal(values(enrollments).matriculas, 4);
  // Certificado reemitido: dois documentos no histórico, uma única matrícula certificada.
  const attempt = randomUUID();
  s.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed) VALUES (?,?,'excel-basico',1,'[0,0,0,0,0,0,0,0,0,0]',9,90,70,1)`).run(attempt, bia);
  const cert = (code, extra = {}) => {
    const id = randomUUID();
    s.sql.prepare(`INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,issued_at,pdf,pdf_sha256,revoked_at,revoked_by,revoke_reason,replaces)
      VALUES (?,?,?,'excel-basico',?,1,'Excel Básico','Bia Souza','***.000.000-**',40,90,?,?,?,?,?,?,?,?)`)
      .run(id, code, bia, attempt, at('2026-12-01T10:00:00-03:00'), extra.issued, new Uint8Array(1200), 'c'.repeat(64), extra.revoked ?? null, extra.revoked ? admin.id : null, extra.revoked ? 'Correção do nome' : null, extra.replaces ?? null);
    return id;
  };
  const first = cert('NX-AAAA-2222', { issued: at('2026-12-01T10:05:00-03:00'), revoked: at('2026-12-03T09:00:00-03:00') });
  cert('NX-BBBB-3333', { issued: at('2026-12-03T09:00:00-03:00'), replaces: first });
  const hist = (await s.call(admin, '/preview', { table: 'cert_hist', date: { ref: 'emissao', preset: 'intervalo', from: '2026-12-01', to: '2026-12-07' } })).data;
  const h = values(hist);
  assert.deepEqual([hist.total, h.documentos, h.vigentes, h.revogados, h.certificadas], [2, 2, 1, 1, 1]);
  assert.deepEqual(cells(hist, 'reemissao').sort(), [0, 1]);
  assert.equal(hist.rows.find(r => r[column(hist, 'codigo')] === 'NX-BBBB-3333')[column(hist, 'reemissao_de')], 'NX-AAAA-2222');
  assert.equal((await s.call(admin, '/preview', { table: 'cert_fila' })).data.total, 0, 'a reemissão não devolve o aluno para a fila');
  assert.equal((await s.call(admin, '/preview', { table: 'alunos', columns: ['codigo', 'certificados'] })).data.rows.map(r => r[1]).reduce((a, b) => a + b), 1, 'um certificado vigente');
});

test('Teste E: 5.001 alunos, 2.001 vendas e mais de 201 Pix saem completos, em lotes com chave única, sem repetição e com divisão em partes', { timeout: 120000 }, async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const versions = openVersions(s.sql);
  const now = Math.floor(Date.now() / 1000);
  const users = [];
  s.sql.exec('BEGIN');
  const addUser = s.sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')");
  const addName = s.sql.prepare(`INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,email_verified_at,terms_accepted_at,created_at) VALUES (?,?,?,?,100000,?,?,?)`);
  for (let i = 1; i <= 5001; i++) {
    const id = randomUUID(); users.push(id);
    addUser.run(id, `volume-${String(i).padStart(4, '0')}@example.invalid`);
    addName.run(id, 'Pessoa ' + String(i).padStart(4, '0'), 'a'.repeat(64), 'b'.repeat(32), now - i * 60, now - i * 60, now - i * 60);
  }
  // 2.001 pedidos Pix de um curso, um por minuto para trás; só o mais antigo (o 2.001º) fica pendente.
  const addOrder = s.sql.prepare("INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents,currency,status) VALUES (?,?,?,'pix_test',?,1990,'BRL','pending')");
  const addPix = s.sql.prepare('INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents,reserved_at,issued_ms,expires_ms) VALUES (?,?,1990,0,?,NULL,NULL)');
  const addItem = s.sql.prepare('INSERT INTO order_items(order_id,position,version_id,slug,list_cents,discount_cents,paid_cents) VALUES (?,1,?,?,1990,0,1990)');
  const issue = s.sql.prepare('UPDATE pix_checkouts SET issued_ms=?, expires_ms=? WHERE order_id=?');
  const receipt = s.sql.prepare("INSERT INTO financial_receipts(order_id,provider,event_id,confirmed_at) VALUES (?,'pix_test',?,?)");
  const confirm = s.sql.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=?");
  for (let i = 1; i <= 2001; i++) {
    const id = randomUUID(), ref = 'VL-' + String(i).padStart(4, '0'), when = now - i * 60;
    addOrder.run(id, users[i - 1], versions['excel-basico'], ref);
    addPix.run(id, createHash('sha256').update(ref).digest('hex'), when);
    addItem.run(id, versions['excel-basico'], 'excel-basico');
    issue.run(when * 1000, (when + 900) * 1000 + 86400000 * 3, id);
    if (i < 2001) { receipt.run(id, 'evt-' + ref, when + 30); confirm.run(id); }
  }
  s.sql.exec('COMMIT');
  const all = { preset: 'tudo' };

  // Exportações anteriores (mesmas colunas): não param mais em 200, 2.000 ou 5.000.
  const peopleCsv = await s.api(admin, 'admin/people.csv');
  assert.equal(peopleCsv.data.trim().split('\r\n').length, 5002, 'cabeçalho + 5.001 alunos (antes, 5.000)');
  assert.match(peopleCsv.data, /^Nome;E-mail;Matrícula;Cursos;Último acesso;Cadastro;Situação\r\n/, 'mesmas colunas de antes');
  // O único pedido pendente é mais antigo que os 2.000 mais recentes: antes ficava fora da tela e do CSV.
  const pending = await s.api(admin, 'admin/orders/list?status=pendente&dias=7');
  assert.deepEqual([pending.data.total, pending.data.items.length, pending.data.items[0].reference], [1, 1, 'VL-2001']);
  assert.deepEqual([pending.data.totals.paid, pending.data.totals.waiting, pending.data.totals.gross], [2000, 1, 2000 * 1990], 'totais do período inteiro');
  const listCsv = await s.api(admin, 'admin/orders/list.csv?dias=7');
  assert.equal(listCsv.data.trim().split('\r\n').length, 2002, 'cabeçalho + 2.001 pedidos (antes, 2.000)');
  assert.match(listCsv.data, /^Pedido;Aluno;E-mail;Data;Método;Preço;Desconto;Pago;Situação\r\n/, 'mesmas colunas de antes');
  assert.match(listCsv.data, /\r\nVL-2001;[^\r\n]*;pendente\r\n$/);
  assert.equal((await s.api(admin, 'admin/orders/list.csv?dias=7&status=pendente')).data.trim().split('\r\n').length, 2);
  const paged = await s.api(admin, 'admin/orders/list?dias=7&pagina=201');
  assert.deepEqual([paged.data.total, paged.data.pages, paged.data.items.length, paged.data.items[0].reference], [2001, 201, 1, 'VL-2001']);
  const pixScreen = await s.api(admin, 'admin/orders?dias=7&situacao=todos');
  assert.deepEqual([pixScreen.data.totals.all, pixScreen.data.totals.pending, pixScreen.data.shown, pixScreen.data.items.length], [2001, 1, 200, 200], 'a tela lista 200 e informa o total');
  const pixCsv = await s.api(admin, 'admin/orders.csv?dias=7&situacao=todos');
  assert.equal(pixCsv.data.trim().split('\r\n').length, 2002, 'cabeçalho + 2.001 pedidos Pix (antes, 200)');
  assert.match(pixCsv.data, /^Pedido;Criado em;Aluno;Cursos;Quantidade;Valor de tabela \(R\$\);Descontos \(R\$\);Valor \(R\$\);Cupom;Situação;Pago em;Matrículas;Pagamento tardio\r\n/);
  assert.equal((await s.api(admin, 'admin/orders.csv?dias=7&situacao=pending')).data.trim().split('\r\n').length, 2, 'o pendente além do antigo limite');

  // Central: contagem exata, lotes de 500 com chave de desempate, primeiro e último identificadores, sem repetição.
  const preview = (await s.call(admin, '/preview', { table: 'pedidos', date: all })).data;
  assert.equal(preview.total, 2001);
  const columns = ['pedido', 'situacao', 'recebido'];
  let progress = 0;
  const result = await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: all, columns } }, { table: 'pix', body: { date: all } }], partSize: 800, onProgress: p => { progress = p.done; } });
  const orders = result.packs.flatMap(p => p.tables.filter(t => t.table === 'pedidos').flatMap(t => t.rows));
  assert.equal(orders.length, 2001);
  assert.equal(progress, 4002);
  assert.deepEqual(result.packs[0].tables[0].columns.map(c => c.key), columns, 'só as colunas marcadas, na ordem escolhida');
  assert.ok(orders.every(r => r.length === 3));
  assert.deepEqual([orders[0][0], orders.at(-1)[0]], ['VL-0001', 'VL-2001'], 'do mais recente ao mais antigo');
  assert.equal(new Set(orders.map(r => r[0])).size, 2001, 'nenhum pedido repetido entre os lotes');
  assert.equal(orders.reduce((a, r) => a + r[2], 0), 2000 * 1990, 'soma do recebido');
  assert.equal(orders.filter(r => r[1] === 'Pendente').length, 1);
  assert.equal(values(preview).recebido, 2000 * 1990, 'o total da prévia é o do conjunto completo');
  // Divisão em partes numeradas, com a contagem total e por parte.
  assert.equal(result.parts, 3);
  assert.deepEqual(result.packs.map(p => p.tables.find(t => t.table === 'pedidos').partRows), [800, 800, 401]);
  assert.ok(result.packs.every(p => p.tables.find(t => t.table === 'pedidos').total === 2001 && p.parts === 3));
  assert.deepEqual(result.packs.map(p => P.fileName({ subject: 'Pedidos', ref: 'criacao', period: preview.period, part: p.part, parts: p.parts, extension: 'xlsx' })),
    ['NeXo_Pedidos_criacao_todo-o-historico_parte-01-de-03.xlsx', 'NeXo_Pedidos_criacao_todo-o-historico_parte-02-de-03.xlsx', 'NeXo_Pedidos_criacao_todo-o-historico_parte-03-de-03.xlsx']);
  const part2 = readXlsx(await P.buildXlsx(result.packs[1]));
  assert.equal(part2.sheets.Pedidos.table.ref, 'B8:D808');
  assert.ok(Object.values(part2.sheets['Critérios'].cells).some(c => c.text === 'Parte 2 de 3'));
  assert.ok(Object.values(part2.sheets['Critérios'].cells).some(c => /800 nesta parte, de 2\.001 linhas/.test(c.text || '')));
  const pix = result.packs.flatMap(p => p.tables.filter(t => t.table === 'pix').flatMap(t => t.rows));
  assert.equal(pix.length, 2001, 'todas as cobranças Pix (o limite antigo era 200)');
  assert.equal(new Set(pix.map(r => r[0])).size, 2001);
  // Busca de uma ocorrência além dos antigos limites, e leitura direta de um lote pela posição.
  const found = (await s.call(admin, '/preview', { table: 'pedidos', date: all, search: ' vl-2001 ' })).data;
  assert.deepEqual([found.total, cells(found, 'situacao')[0]], [1, 'Pendente']);
  const firstBatch = await s.call(admin, '/rows', { table: 'pedidos', date: all, columns, asOf: preview.asOf });
  assert.equal(firstBatch.data.rows.length, 500);
  const second = await s.call(admin, '/rows', { table: 'pedidos', date: all, columns, asOf: preview.asOf, cursor: firstBatch.data.next });
  assert.equal(second.data.rows[0][0], 'VL-0501', 'o segundo lote começa logo depois do primeiro');
  // Alunos: 5.001 linhas distintas (o e-mail entra só com seleção explícita).
  const people = await P.collect({ call: s.caller(admin), requests: [{ table: 'alunos', body: { columns: ['codigo', 'email', 'cadastro'], identify: true } }] });
  const rows = people.packs[0].tables[0].rows;
  assert.equal(rows.length, 5001);
  assert.equal(new Set(rows.map(r => r[1])).size, 5001);
  assert.deepEqual([rows[0][1], rows.at(-1)[1]], ['volume-0001@example.invalid', 'volume-5001@example.invalid']);
  assert.equal((await s.call(admin, '/preview', { table: 'alunos', search: 'Pessoa 5001', identify: true, columns: ['codigo', 'nome'] })).data.total, 1);
  // Seleção de 300 registros e filtro com várias opções: as listas seguem em um único valor, porque o banco publicado
  // aceita até 100 valores por consulta (o banco dos testes reproduz esse limite).
  const ids = s.sql.prepare("SELECT id FROM financial_orders WHERE reference LIKE 'VL-%' ORDER BY reference LIMIT 300").all().map(r => r.id);
  const many = (await s.call(admin, '/preview', { table: 'pedidos', date: all, ids, filters: { curso: Object.keys(versions) } })).data;
  assert.equal(many.total, 300);
  const some = await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: all, columns, ids } }] });
  assert.deepEqual([some.packs[0].tables[0].rows.length, some.packs[0].tables[0].rows.at(-1)[0]], [300, 'VL-0300']);
  assert.equal((await s.call(admin, '/preview', { table: 'pedidos', date: all, ids: Array.from({ length: 501 }, (_, i) => 'x' + i) })).status, 400, 'no máximo 500 registros selecionados');
  // Um pedido criado depois da prévia não entra no arquivo: o corte é o horário da prévia.
  const cut = (await s.call(admin, '/preview', { table: 'pedidos', date: all })).data;
  order(s.sql, versions, { reference: 'VL-NOVO', user: users[4000], slugs: ['excel-basico'], createdAt: cut.asOf + 60 });
  const after = await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: all, columns } }], meta: { asOf: cut.asOf } });
  assert.equal(after.packs[0].tables[0].rows.length, 2001, 'o pedido criado depois da prévia fica fora do arquivo');
  assert.ok(!after.packs[0].tables[0].rows.some(r => r[0] === 'VL-NOVO'));
});

test('Teste F: permissões por relatório e por campo conferidas no servidor, inclusive em chamadas diretas', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const editor = await s.identity('admin', 'editor@example.invalid', 'Edu Lima', 'editor-aulas');
  const coord = await s.identity('admin', 'coord@example.invalid', 'Carla Reis', 'coordenacao');
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const loose = await s.identity('admin', 'semperfil@example.invalid', 'Sem Perfil', null);
  const aluno = await s.identity('student', 'aluna@example.invalid', 'Ana Martins');
  for (const who of [aluno, loose]) for (const [path, body] of [['', undefined], ['/preview', { table: 'pedidos' }], ['/rows', { table: 'pedidos', asOf: 1 }], ['/log', { tables: [{ table: 'pedidos' }], result: 'ok' }]])
    assert.equal((await s.call(who, path, body)).status, 403, who.email + ' ' + path);
  // Editor de aulas: só Visão geral (sem valores), avaliações acadêmicas e avaliações dos cursos; nada de vendas, alunos ou atendimento.
  const cat = (await s.call(editor, '')).data;
  assert.deepEqual(Object.keys(cat.tables).sort(), ['opinioes', 'tentativas', 'visao']);
  assert.deepEqual(cat.reports.map(r => r.id), ['01', '09', '14']);
  // O Relatório geral aparece só com as abas que o perfil pode ver; os demais modelos exigem todas as abas.
  assert.deepEqual(cat.templates.map(t => [t.id, t.tables]), [['relatorio-geral', ['visao', 'tentativas']]]);
  assert.ok(!cat.tables.visao.columns.some(c => ['recebido', 'estornado', 'saldo', 'pedidos_pagos', 'descontos'].includes(c.key)), 'sem colunas financeiras');
  const blind = (await s.call(editor, '/preview', { table: 'visao', date: { ref: 'movimento', preset: 'intervalo', from: '2026-12-01', to: '2026-12-07' } })).data;
  assert.deepEqual(blind.indicators.map(i => i.key), ['novos', 'conclusoes', 'certificados']);
  for (const table of ['pedidos', 'itens', 'pix', 'movimentos', 'combos_modalidade', 'alunos', 'matriculas', 'chamados', 'crm_contatos', 'cert_hist']) {
    assert.equal((await s.call(editor, '/preview', { table, date: { preset: 'tudo' } })).status, 403, table);
    assert.equal((await s.call(editor, '/rows', { table, asOf: Math.floor(Date.now() / 1000) })).status, 403, table);
    assert.equal((await s.call(editor, '/log', { tables: [{ table, rows: 1 }], result: 'ok' })).status, 403, table);
  }
  assert.equal((await s.call(editor, '/preview', { table: 'visao', columns: ['periodo', 'recebido'] })).status, 400, 'coluna financeira pedida diretamente');
  // Coordenação consulta alunos, sem valores de compra.
  const people = (await s.call(coord, '')).data.tables.alunos;
  assert.ok(!people.columns.some(c => ['compras', 'total_pago', 'total_estornado', 'saldo'].includes(c.key)));
  assert.ok(!people.filters.some(f => f.key === 'comprou'));
  assert.equal((await s.call(coord, '/preview', { table: 'alunos', columns: ['codigo', 'total_pago'] })).status, 400);
  assert.equal((await s.call(coord, '/preview', { table: 'alunos', filters: { comprou: true } })).status, 400);
  assert.ok(!(await s.call(coord, '/preview', { table: 'alunos' })).data.indicators.some(i => ['pago', 'saldo', 'compradores'].includes(i.key)));
  // Atendimento consulta vendas (perfil padrão), mas um modelo salvo com tabelas fora do perfil não abre.
  assert.equal((await s.call(support, '/preview', { table: 'pedidos', date: DEC })).data.total, 12);
  assert.equal((await s.call(editor, '/models', { name: 'Fechamento', config: { tables: ['pedidos'] } })).status, 403);
  // Perfil só com Vendas: nome e e-mail não existem para ele, nem na busca.
  s.sql.prepare(`INSERT INTO team_roles(id,name,description,permissions,system) VALUES ('so-vendas','Só vendas','Teste','{"vendas":["consultar"]}',0)`).run();
  const seller = await s.identity('admin', 'vendas@example.invalid', 'Vera Dias', 'so-vendas');
  const orders = (await s.call(seller, '')).data.tables.pedidos;
  assert.ok(!orders.columns.some(c => c.personal), 'sem colunas pessoais no catálogo');
  assert.equal(orders.search.personal, false);
  assert.equal((await s.call(seller, '/preview', { table: 'pedidos', date: DEC, columns: ['pedido', 'email'], identify: true })).status, 400);
  assert.equal((await s.call(seller, '/preview', { table: 'pedidos', date: DEC, search: 'example.invalid' })).data.total, 0, 'a busca não alcança o e-mail');
  assert.equal((await s.call(admin, '/preview', { table: 'pedidos', date: DEC, search: 'example.invalid' })).data.total, 12);
});

test('Teste F: dados pessoais só com seleção explícita, com máscara opcional; os códigos são o padrão', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const versions = openVersions(s.sql);
  const ana = student(s.sql, 'ana.martins@example.invalid', 'Ana Martins');
  order(s.sql, versions, { reference: 'PF-0001', user: ana, slugs: ['excel-basico'], createdAt: at('2026-12-02T10:00:00-03:00') });
  const plain = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC })).data;
  assert.ok(!plain.columns.some(c => ['nome', 'email'].includes(c.key)), 'o padrão não traz nome nem e-mail');
  assert.doesNotMatch(JSON.stringify(plain.rows), /ana|example\.invalid/i);
  assert.match(cells(plain, 'aluno')[0], /^NX-[0-9A-F]{6}$/);
  const refused = await s.call(admin, '/preview', { table: 'pedidos', date: DEC, columns: ['pedido', 'nome', 'email'] });
  assert.equal(refused.status, 400);
  assert.match(refused.data.error, /Incluir nome e e-mail dos alunos/);
  const named = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, columns: ['pedido', 'nome', 'email'], identify: true })).data;
  assert.deepEqual(named.rows, [['PF-0001', 'Ana Martins', 'ana.martins@example.invalid']]);
  const masked = (await s.call(admin, '/rows', { table: 'pedidos', date: DEC, columns: ['pedido', 'nome', 'email'], identify: true, mask: true, asOf: named.asOf })).data;
  assert.deepEqual(masked.rows, [['PF-0001', 'Ana M.', 'a***@example.invalid']]);
  // Com a opção marcada, nome e e-mail entram no padrão (pedido de 19/12/2026), também nos relatórios que antes só tinham o código.
  const all = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, identify: true })).data;
  assert.deepEqual([cells(all, 'nome')[0], cells(all, 'email')[0]], ['Ana Martins', 'ana.martins@example.invalid']);
  const items = (await s.call(admin, '/preview', { table: 'itens', date: { ...DEC, ref: 'criacao' }, identify: true })).data;
  assert.deepEqual([cells(items, 'nome')[0], cells(items, 'email')[0]], ['Ana Martins', 'ana.martins@example.invalid']);
  assert.match(cells(items, 'aluno')[0], /^NX-[0-9A-F]{6}$/);
  assert.equal(items.columns.find(c => c.key === 'aluno').label, 'Matrícula do aluno');
  const pix = (await s.call(admin, '/preview', { table: 'pix', date: { preset: 'tudo' }, identify: true })).data;
  assert.equal(cells(pix, 'email')[0], 'ana.martins@example.invalid');
  // Busca por nome também nos relatórios novos com identificação.
  const found = (await s.call(admin, '/preview', { table: 'itens', date: { ...DEC, ref: 'criacao' }, search: 'ana martins', identify: true })).data;
  assert.equal(found.total, 1);
  const codesOnly = (await s.call(admin, '/preview', { table: 'itens', date: { ...DEC, ref: 'criacao' } })).data;
  assert.ok(!codesOnly.columns.some(c => ['nome', 'email'].includes(c.key)), 'sem a opção, só os códigos');
});

test('Teste F: perda de permissão entre a prévia e o download, prévia vencida, seleção vazia e filtros inválidos', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const support = await s.identity('admin', 'atende@example.invalid', 'Thiago Luz', 'atendimento');
  const preview = await s.call(support, '/preview', { table: 'pedidos', date: DEC });
  assert.equal(preview.data.total, 12);
  // O perfil muda depois da prévia: o download é recusado e nenhum arquivo é montado.
  s.sql.prepare("UPDATE team_members SET role_id='editor-aulas' WHERE user_id=?").run(support.id);
  const denied = await s.call(support, '/rows', { table: 'pedidos', date: DEC, asOf: preview.data.asOf });
  assert.equal(denied.status, 403);
  await assert.rejects(P.collect({ call: s.caller(support), requests: [{ table: 'pedidos', body: { date: DEC } }], meta: { asOf: preview.data.asOf } }), e => e.status === 403 && /não tem acesso/.test(e.message));
  // Prévia com mais de duas horas: é preciso conferir de novo.
  const stale = await s.call(admin, '/rows', { table: 'pedidos', date: DEC, asOf: Math.floor(Date.now() / 1000) - 7300 });
  assert.deepEqual([stale.status, stale.data.expired], [409, true]);
  assert.equal((await s.call(admin, '/rows', { table: 'pedidos', date: DEC })).status, 400, 'linhas sem o horário de corte da prévia');
  // Seleção vazia, seleção em tabela agrupada, filtro desconhecido, opção inexistente, período invertido e coluna repetida.
  const bad = async body => { const r = await s.call(admin, '/preview', body); return [r.status, r.data.error]; };
  assert.deepEqual(await bad({ table: 'pedidos', date: DEC, ids: [] }), [400, 'Seleção de registros inválida ou vazia.']);
  assert.equal((await bad({ table: 'cursos', ids: ['x'] }))[0], 400);
  assert.match((await bad({ table: 'pedidos', filters: { naoexiste: ['x'] } }))[1], /Filtro incompatível/);
  assert.match((await bad({ table: 'pedidos', filters: { situacao: ['Quitado'] } }))[1], /Opção inexistente/);
  assert.match((await bad({ table: 'pedidos', date: { preset: 'intervalo', from: '2026-12-07', to: '2026-12-01' } }))[1], /Período inválido/);
  assert.match((await bad({ table: 'pedidos', date: { ref: 'cadastro' } }))[1], /Data de referência incompatível/);
  assert.equal((await bad({ table: 'pedidos', columns: ['pedido', 'pedido'] }))[0], 400);
  assert.equal((await bad({ table: 'naoexiste' }))[0], 404);
  assert.equal((await bad({ table: 'pedidos', filters: { valor: { min: 50, max: 10 } } }))[0], 400);
  // "Somente registros selecionados": só os identificadores pedidos, e só se couberem nos filtros.
  const page = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC })).data;
  const picked = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, ids: page.ids.slice(0, 2) })).data;
  assert.deepEqual([picked.total, cells(picked, 'pedido')], [2, ['PV-0012', 'PV-0011']]);
  const outside = (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, filters: { situacao: ['Pago'] }, ids: [page.ids[0]] })).data;
  assert.equal(outside.total, 0, 'um registro selecionado fora do filtro não entra');
});

test('Teste F: busca com acentos, maiúsculas e espaços; nome extenso; texto começando com "=" não vira fórmula no XLSX nem no CSV', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  const versions = openVersions(s.sql);
  const long = 'Maria Aparecida da Conceição Albuquerque Vasconcelos de Oliveira e Sá Bragança'.slice(0, 80);
  const people = [['joao@example.invalid', 'João Ávila Gonçalves'], ['evil@example.invalid', '=HYPERLINK("http://exemplo.invalid";"clique")'], ['longo@example.invalid', long],
    ['mais@example.invalid', '+55 11 90000-0000'], ['arroba@example.invalid', '@SOMA(A1:A2)'], ['aspas@example.invalid', 'Zé "Bala"; Filho & Cia <teste>']];
  people.forEach(([email, name], i) => order(s.sql, versions, { reference: 'PA-000' + (i + 1), user: student(s.sql, email, name), slugs: ['excel-basico'], createdAt: at('2026-12-0' + (i + 1) + 'T10:00:00-03:00') }));
  const find = async term => (await s.call(admin, '/preview', { table: 'pedidos', date: DEC, search: term, columns: ['pedido', 'nome'], identify: true })).data;
  for (const term of ['João', 'joão', 'JOÃO', '  ávila  ', 'Gonçalves', 'gonçalves'])
    assert.deepEqual((await find(term)).rows, [['PA-0001', 'João Ávila Gonçalves']], term);
  assert.equal((await find('pa-0003')).rows[0][1], long, 'busca por código em minúsculas; nome extenso preservado');
  assert.equal((await find('100%')).total, 0, 'o sinal de porcentagem é texto, não curinga');
  assert.equal((await find('_')).total, 0);
  const result = await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: DEC, columns: ['pedido', 'nome', 'criado_em', 'cobrado', 'saldo'], identify: true } }],
    meta: { title: 'NeXo Cursos · Pedidos', note: 'Amostra sintética.', personal: 'Nome e e-mail incluídos por seleção explícita' } });
  assert.match(result.packs[0].tables[0].applied.map(a => a.text).join(' '), /^$/, 'nenhum termo pessoal nos filtros registrados');
  const book = readXlsx(await P.buildXlsx(result.packs[0]));
  const sheet = book.sheets.Pedidos.cells;
  const names = Object.entries(sheet).filter(([ref]) => /^C(9|1\d)$/.test(ref)).map(([, c]) => c);
  assert.equal(names.length, 6);
  assert.ok(names.every(c => c.text !== undefined && c.formula === undefined && c.format === '@'), 'nomes gravados como texto literal, sem fórmula');
  assert.ok(names.some(c => c.text === '=HYPERLINK("http://exemplo.invalid";"clique")'));
  assert.ok(names.some(c => c.text === 'Zé "Bala"; Filho & Cia <teste>'), 'aspas, ponto e vírgula, & e < preservados');
  assert.ok(names.some(c => c.text === long));
  assert.ok(!book.sheets.Pedidos.xml.includes('<f>=HYPERLINK'));
  // Datas e valores são números com formato, ordenáveis: nada de data ou moeda como texto.
  assert.equal(sheet.D9.format, 'dd/mm/yyyy hh:mm');
  assert.ok(Number.isFinite(sheet.D9.number) && sheet.D9.number > 46000 && sheet.D9.number < 47000, 'número de série do Excel no horário de Brasília');
  assert.equal(Math.round((sheet.D9.number % 1) * 24 * 60), 600, '10h00 no horário de Brasília');
  assert.equal(sheet.E9.format, '"R$" #,##0.00;[Red]("R$" #,##0.00);"R$" 0.00');
  assert.equal(sheet.E9.number, 19.9);
  assert.equal(sheet.B9.format, '@', 'códigos como texto');
  // Sem macros, vínculos externos ou conexões.
  assert.ok(![...book.files.keys()].some(n => /vba|macro|externalLink|connections|\.bin$/i.test(n)));
  assert.ok(book.files.get('[Content_Types].xml').includes('spreadsheetml.sheet.main+xml') && !book.files.get('[Content_Types].xml').includes('macroEnabled'));
  // CSV: BOM, ponto e vírgula, vírgula decimal, aspas duplicadas e apóstrofo antes de =, +, - e @.
  const t = result.packs[0].tables[0];
  const bytes = P.buildCsv(t.columns, t.rows);
  assert.deepEqual([...bytes.slice(0, 3)], [0xEF, 0xBB, 0xBF], 'UTF-8 com marca de ordem de bytes, para o Excel reconhecer os acentos');
  const csv = new TextDecoder().decode(bytes);
  assert.ok(csv.startsWith('Pedido;Nome;Criado em;Cobrado;Saldo\r\n'));
  const lines = csv.trim().split('\r\n');
  assert.equal(lines.length, 7);
  assert.ok(lines.includes('PA-0002;"\'=HYPERLINK(""http://exemplo.invalid"";""clique"")";02/12/2026 10:00;19,90;19,90'));
  assert.ok(lines.includes("PA-0004;'+55 11 90000-0000;04/12/2026 10:00;19,90;19,90"));
  assert.ok(lines.includes("PA-0005;'@SOMA(A1:A2);05/12/2026 10:00;19,90;19,90"));
  assert.ok(lines.includes('PA-0006;"Zé ""Bala""; Filho & Cia <teste>";06/12/2026 10:00;19,90;19,90'));
  assert.ok(lines.includes('PA-0001;João Ávila Gonçalves;01/12/2026 10:00;19,90;19,90'));
  // Números negativos legítimos continuam números (sem apóstrofo); textos com "-" no início são neutralizados.
  assert.equal(P.csvCell('m', -1745), '-17,45');
  assert.equal(P.csvCell('t', '-1+1'), "'-1+1");
  assert.equal(P.csvCell('t', '  =1+1'), "'  =1+1", 'espaços antes do "=" não escondem a fórmula');
  assert.equal(P.csvCell('p', 0.666667), '0,6667');
  assert.equal(P.csvCell('b', 0), 'Não');
  assert.equal(P.csvCell('t', null), '');
});

test('Teste F: falha de rede não gera arquivo incompleto; um novo download refaz tudo; cancelamento interrompe a leitura', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  let n = 0;
  const flaky = async (path, body) => { if (path === '/rows' && ++n === 2) return { ok: false, status: 0, data: { error: 'Falha de rede. Nada foi baixado. Confira a conexão e tente de novo.', network: true } }; return s.call(admin, path, body); };
  const requests = [{ table: 'pedidos', body: { date: DEC } }, { table: 'itens', body: { date: DEC } }];
  await assert.rejects(P.collect({ call: flaky, requests }), e => e instanceof P.ExportError && e.status === 0 && /Falha de rede/.test(e.message));
  const again = await P.collect({ call: flaky, requests });
  assert.deepEqual(again.tables.map(t => t.rows), [12, 15], 'o novo download traz o conjunto inteiro');
  const control = new AbortController();
  const slow = async (path, body) => { if (path === '/rows') control.abort(); return s.call(admin, path, body); };
  await assert.rejects(P.collect({ call: slow, requests, signal: control.signal }), e => e.data?.cancelled === true);
  // Erro do servidor no meio da leitura (lote recusado): a mensagem chega à tela e nada é montado.
  const broken = async (path, body) => path === '/rows' ? s.call(admin, path, { ...body, cursor: 'x' }) : s.call(admin, path, body);
  await assert.rejects(P.collect({ call: broken, requests }), e => e.status === 400 && /Posição de leitura inválida/.test(e.message));
});

test('Planilha XLSX: abas Resumo, dados e Critérios no padrão NeXo; "Apenas dados", "Resumo" e CSV de uma tabela', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const requests = [{ table: 'pedidos', body: { date: DEC } }, { table: 'itens', body: { date: DEC } }];
  const meta = { title: 'NeXo Cursos · Vendas e pedidos', note: 'Exportação da gestão da NeXo Cursos. Todos os resultados filtrados.' };
  const result = await P.collect({ call: s.caller(admin), requests, meta });
  const book = readXlsx(await P.buildXlsx(result.packs[0]));
  assert.deepEqual(book.names, ['Resumo', 'Pedidos', 'Itens', 'Critérios']);
  const o = book.sheets.Pedidos, c = o.cells;
  // Título, subtítulo e nota; subtotais na linha 6; cabeçalho na linha 8; dados a partir da linha 9; painel congelado.
  assert.deepEqual([c.B2.text, c.B3.text], ['Vendas e pedidos', 'Pedidos']);
  assert.match(c.B5.text, /Uma linha por pedido/);
  assert.deepEqual([c.B8.text, c.C8.text, c.T8.text], ['Pedido', 'Criado em', 'Estornado em']);
  assert.deepEqual([o.table.ref, o.table.filter, o.freeze], ['B8:T20', 'B8:T20', 'C9'], 'tabela com filtros nativos em todas as colunas');
  assert.equal(o.table.columns.length, 19);
  assert.equal(new Set(o.table.columns).size, 19, 'cabeçalhos únicos');
  assert.equal(c.B9.text, 'PV-0012');
  assert.deepEqual([c.C6.formula, c.C6.value], ['SUBTOTAL(103,B9:B20)', 12]);
  assert.deepEqual([c.E6.value, c.G6.value, c.I6.value], [254.2, 24.9, 229.3], 'recebido, devolvido e saldo das linhas visíveis');
  const itens = book.sheets.Itens;
  assert.equal(itens.table.ref, 'B8:N23');
  assert.equal(itens.freeze, 'D9', 'pedido e item ficam fixos');
  // Resumo: totais gerais do servidor, distribuições com participação e conferência por fórmula.
  const resumo = Object.values(book.sheets.Resumo.cells);
  const text = t => resumo.some(x => x.text === t);
  for (const label of ['Pedidos · totais gerais da exportação', 'Itens · totais gerais da exportação', 'Pedidos distintos', 'Ticket médio', 'Conversão Pix', 'Vendas por modalidade', '% do total', 'Conferência dos totais com a aba Pedidos'])
    assert.ok(text(label), label);
  assert.ok(resumo.some(x => x.number === 31.78 && /R\$/.test(x.format)), 'ticket médio de R$ 31,78 como número');
  assert.ok(resumo.some(x => x.number === 0.625 && x.format === '0.00%'), 'participação dos combos como proporção');
  assert.ok(resumo.some(x => /^SUM\('Pedidos'!/.test(x.formula || '') && x.value === 254.2), 'soma da aba por fórmula');
  // Indicadores um embaixo do outro: o nome na coluna B e o valor na coluna C da mesma linha (pedido de 19/12/2026).
  const cellsOf = book.sheets.Resumo.cells;
  const head = Object.entries(cellsOf).find(([, x]) => x.text === 'Indicador');
  assert.ok(head && head[0].startsWith('B'), 'cabeçalho Indicador na coluna B');
  const row = Number(head[0].slice(1));
  assert.deepEqual([cellsOf['C' + row]?.text, cellsOf['D' + row]?.text], ['Valor', 'Como é calculado']);
  const ticket = Object.entries(cellsOf).find(([, x]) => x.text === 'Ticket médio');
  assert.equal(cellsOf['C' + ticket[0].slice(1)].number, 31.78, 'valor ao lado do nome do indicador');
  // Critérios: exportação, fuso, corte, período, filtros, unidade de cada linha, contagem por aba e limitações.
  const crit = Object.values(book.sheets['Critérios'].cells).map(x => x.text).filter(Boolean);
  for (const label of ['Exportado em', 'Fuso horário', 'America/Sao_Paulo (UTC−3)', 'Corte dos dados', 'Aba Pedidos · data de referência', 'Criação do pedido', 'Escopo', 'Todos os resultados filtrados',
    'Dados que identificam pessoas', 'Somente códigos', 'Abas e contagens', '12 linhas', '15 linhas', 'Leitura dos indicadores', 'Critérios de cálculo'])
    assert.ok(crit.includes(label), label);
  assert.ok(crit.some(x => /Período: 01\/12\/2026 a 07\/12\/2026/.test(x)));
  assert.ok(crit.some(x => /Uma linha por pedido\. Um pedido com três cursos conta uma vez\./.test(x)));
  // "Apenas dados": só as tabelas, com o cabeçalho na primeira linha.
  const dataOnly = readXlsx(await P.buildXlsx({ ...result.packs[0], dataOnly: true }));
  assert.deepEqual(dataOnly.names, ['Pedidos', 'Itens']);
  assert.deepEqual([dataOnly.sheets.Pedidos.cells.A1.text, dataOnly.sheets.Pedidos.cells.A2.text, dataOnly.sheets.Pedidos.table.ref], ['Pedido', 'PV-0012', 'A1:S13']);
  // "Resumo": só indicadores, sem ler as linhas.
  let rowCalls = 0;
  const summary = await P.collect({ call: (path, body) => { if (path === '/rows') rowCalls += 1; return s.call(admin, path, body); }, requests, meta: { ...meta, summaryOnly: true } });
  assert.equal(rowCalls, 0);
  const sum = readXlsx(await P.buildXlsx(summary.packs[0]));
  assert.deepEqual(sum.names, ['Resumo', 'Critérios']);
  assert.ok(Object.values(sum.sheets.Resumo.cells).some(x => x.number === 254.2));
  // Nomes de arquivo: assunto, data de referência e período; nunca nomes de pessoas.
  assert.equal(P.fileName({ subject: 'Vendas', ref: 'criacao', period: { from: '2026-12-01', to: '2026-12-07' }, part: 1, parts: 1, extension: 'xlsx' }), 'NeXo_Vendas_criacao_2026-12-01_a_2026-12-07.xlsx');
  assert.equal(P.fileName({ subject: 'Avaliações dos cursos', ref: 'envio', period: { from: null, to: null }, part: 1, parts: 1, extension: 'csv' }), 'NeXo_Avaliacoes-dos-cursos_envio_todo-o-historico.csv');
});

test('Registro da exportação e modelos salvos: quem, quando, relatório, campos e volume; sem linhas, sem termos de busca e sem dados pessoais', async () => {
  const s = setup();
  const admin = await s.identity('admin');
  seedSales(s.sql);
  const log = await s.call(admin, '/log', { tables: [{ table: 'pedidos', rows: 12, columns: ['pedido', 'recebido', 'inventada'] }, { table: 'itens', rows: 15, columns: ['pedido'] }], format: 'xlsx', mode: 'detalhado', result: 'ok', parts: 1,
    scope: 'todos', identify: false, mask: false, search: true, period: { ref: 'criacao', preset: 'intervalo', from: '2026-12-01', to: '2026-12-07' }, filters: { situacao: ['Pago'], busca: 'ana@example.invalid', 'x;DROP': 1 } });
  assert.equal(log.status, 200);
  const row = s.sql.prepare("SELECT actor_id, action, entity_id, detail FROM audit_events WHERE action LIKE 'report.export.%'").get();
  assert.deepEqual([row.actor_id, row.action, row.entity_id], [admin.id, 'report.export.ok', 'pedidos,itens']);
  const detail = JSON.parse(row.detail);
  assert.deepEqual([detail.format, detail.rows, detail.parts, detail.scope, detail.search, detail.personal], ['xlsx', 27, 1, 'todos', true, false]);
  assert.deepEqual(detail.tables[0], { table: 'pedidos', rows: 12, columns: ['pedido', 'recebido'] });
  assert.deepEqual(detail.filters, { situacao: ['Pago'] }, 'o termo de busca e chaves inválidas não são gravados');
  assert.doesNotMatch(row.detail, /example\.invalid|PV-00/);
  for (const result of ['falha', 'cancelada']) assert.equal((await s.call(admin, '/log', { tables: [{ table: 'pedidos' }], result })).status, 200);
  assert.equal((await s.call(admin, '/log', { tables: [{ table: 'pedidos' }], result: 'talvez' })).status, 400);
  assert.equal(s.sql.prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action LIKE 'report.export.%'").get().n, 3);
  // O catálogo mostra os usos recentes da própria pessoa (só exportações concluídas).
  const recent = (await s.call(admin, '')).data.recent;
  assert.deepEqual(recent.map(r => [r.tables.join('+'), r.format, r.rows]), [['pedidos+itens', 'xlsx', 27]]);
  // Modelos: guardam relatórios, colunas, período e filtros; nome e e-mail, busca e seleção ficam fora.
  const saved = await s.call(admin, '/models', { name: '  Fechamento   semanal ', config: { tables: ['pedidos', 'naoexiste'], mode: 'personalizado', format: 'xlsx', date: { ref: 'criacao', preset: '7d' },
    filters: { situacao: ['Pago'], inventado: ['x'] }, columns: { pedidos: ['pedido', 'nome', 'email', 'recebido'] }, search: 'ana', ids: ['1'] } });
  assert.equal(saved.status, 201);
  assert.equal(saved.data.name, 'Fechamento semanal');
  assert.deepEqual(saved.data.config, { tables: ['pedidos'], mode: 'personalizado', format: 'xlsx', dataOnly: false, date: { preset: '7d', ref: 'criacao' }, filters: { situacao: ['Pago'] }, columns: { pedidos: ['pedido', 'recebido'] } });
  assert.equal((await s.call(admin, '/models', { name: 'fechamento SEMANAL', config: { tables: ['itens'] } })).status, 200, 'mesmo nome atualiza o modelo');
  assert.equal((await s.call(admin, '/models', { name: 'ab', config: { tables: ['itens'] } })).status, 400);
  const other = await s.identity('admin', 'outra@example.invalid', 'Outra Pessoa');
  const mine = (await s.call(admin, '')).data.models, theirs = (await s.call(other, '')).data.models;
  assert.deepEqual([mine.length, mine[0].config.tables, theirs.length], [1, ['itens'], 0], 'cada pessoa vê só os próprios modelos');
  assert.equal((await s.call(other, '/models/' + mine[0].id + '/delete', {})).status, 404);
  assert.equal((await s.call(admin, '/models/' + mine[0].id + '/delete', {})).status, 200);
  assert.equal((await s.call(admin, '')).data.models.length, 0);
  // Gerar um arquivo não muda nada na operação: nenhuma mensagem, pagamento, estorno ou matrícula.
  const before = t => s.sql.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
  const counts = () => ['financial_orders', 'financial_receipts', 'financial_refunds', 'enrollments', 'mail_simulated'].map(before);
  const snapshot = counts();
  await P.collect({ call: s.caller(admin), requests: [{ table: 'pedidos', body: { date: DEC } }, { table: 'pix', body: { date: { ...DEC, ref: 'reserva' } } }, { table: 'recuperacao', body: {} }] });
  assert.deepEqual(counts(), snapshot);
});
