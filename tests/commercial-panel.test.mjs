// Prioridade 20: painel comercial. Aceite: sem dados (diferente de zero), uma compra contando, notificação repetida
// sem duplicar, filtros de curso e canal, painel × pedidos × CSV com os mesmos filtros, contas de teste fora, estornos
// explícitos, permissões e reversão da migração 0042.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { simulatedPix } from './support/pix-provider.mjs';

const SITE = 'https://nexo.example.test';
const SLUGS = ['excel-basico', 'excel-avancado', 'ia-do-zero-na-pratica'];
const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
// Leitura de CSV com campos entre aspas (separador ";"), como o Excel faz.
function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') quoted = false; else cell += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\r') continue;
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

async function setup() {
  const db = database();
  const pix = simulatedPix(data => 'data:image/svg+xml;base64,' + btoa('<svg><title>' + data + '</title></svg>'));
  const env = { DB: db.DB, NEXO_ENV: 'test', MAIL_MODE: 'simulated', PIX_MODE: 'simulated', TEST_PROVIDER: pix.provider, SITE_URL: SITE };
  const versions = {};
  for (const slug of SLUGS) {
    const course = randomUUID(), version = randomUUID();
    db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug);
    db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    db.sql.prepare('INSERT INTO pix_offers(version_id,price_cents,discount_cents,enabled) VALUES (?,1990,0,1)').run(version);
    db.sql.prepare('UPDATE catalog_courses SET version_id=?, open=1 WHERE slug=?').run(version, slug);
    versions[slug] = version;
  }
  const admin = await db.identity('admin');
  const call = async (path, body, cookie) => {
    const headers = { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.20' };
    if (cookie) headers.Cookie = cookie;
    const r = await worker.fetch(new Request(SITE + path, { method: body === undefined ? 'GET' : 'POST', headers,
      body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await r.arrayBuffer());
    return { status: r.status, headers: r.headers, data: text && r.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
  };
  const panel = (query = '', cookie = admin.cookie) => call('/api/v1/admin/comercial' + query, undefined, cookie);
  const byKey = data => Object.fromEntries(data.indicators.map(i => [i.key, i]));
  const buy = async (user, slugs) => {
    const items = slugs.map(s => versions[s]);
    const q = await call('/api/v1/pix/quote', { items }, user.cookie);
    const o = await call('/api/v1/pix/orders', { items, requestId: randomUUID(), quote: q.data.quote }, user.cookie);
    const ref = db.sql.prepare('SELECT reference FROM financial_orders WHERE id=?').get(o.data.orderId).reference;
    pix.paid(ref);
    const done = await call('/api/v1/pix/orders/' + o.data.orderId + '/sync', {}, user.cookie);
    assert.equal(done.data.status, 'confirmed');
    return o.data.orderId;
  };
  const view = (slug, canal) => call('/api/v1/funnel', { event: 'view', slug, ...(canal ? { canal } : {}) });
  return { ...db, env, pix, versions, admin, call, panel, byKey, buy, view };
}

test('Sem dados: cada indicador diz que não há dados (não zero); receita recorrente não se aplica; CSV igual ao painel', async () => {
  const s = await setup();
  const r = await s.panel();
  assert.equal(r.status, 200);
  assert.equal(r.data.indicators.length, 10);
  const i = s.byKey(r.data);
  assert.deepEqual(Object.keys(i), ['conversao', 'abandono', 'ticket', 'mais_vistos', 'conclusao', 'abandono_aula', 'recorrente', 'recompra', 'origem', 'satisfacao']);
  for (const k of Object.keys(i).filter(k => k !== 'recorrente')) {
    assert.equal(i[k].status, 'sem_dados', k);
    assert.equal(i[k].value, null, k);
    assert.ok(i[k].source && i[k].formula && i[k].criteria, 'definição completa de ' + k);
  }
  assert.equal(i.recorrente.status, 'nao_aplicavel');
  assert.match(i.recorrente.display, /^Não aplicável: a NeXo não vende assinaturas/);
  assert.equal(i.satisfacao.display, 'Sem avaliações no período');
  assert.equal(i.ticket.display, 'Nenhum pedido pago no período');
  assert.equal(r.data.period.to, today());
  assert.ok(Math.abs(r.data.updatedAt - Date.now() / 1000) < 5);
  const csv = await s.call('/api/v1/admin/comercial.csv', undefined, s.admin.cookie);
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-disposition'), /attachment; filename="nexo-painel-comercial-\d{4}-\d{2}-\d{2}-a-\d{4}-\d{2}-\d{2}\.csv"/);
  assert.ok(csv.data.startsWith('\ufeff'), 'CSV com BOM, para o Excel abrir com acentos');
  const rows = parseCsv(csv.data.slice(1));
  assert.deepEqual(rows[0].slice(0, 5), ['Indicador', 'Valor', 'Período anterior', 'Variação', 'Situação']);
  for (const ind of r.data.indicators) {
    const row = rows.find(x => x[0] === ind.title);
    assert.ok(row, 'linha do CSV para ' + ind.title);
    assert.deepEqual([row[1], row[2], row[3], row[8]], [ind.display, ind.previousDisplay, ind.changeDisplay, ind.formula]);
  }
});

test('Uma compra conta uma vez (mesmo com a confirmação repetida); conta de teste fica de fora; estorno aparece à parte', async () => {
  const s = await setup();
  const cliente = await s.identity('student', 'joana.compradora@provedor.com.br', 'Joana Compradora');
  s.sql.prepare("INSERT INTO account_origins(user_id, channel, source) VALUES (?, 'busca', 'google.com')").run(cliente.id);
  const teste = await s.identity('student', 'aluno.teste@example.invalid');
  // Duas visitas ao curso vindas da busca e uma sem canal.
  await s.view('excel-basico', 'busca'); await s.view('excel-basico', 'busca'); await s.view('excel-avancado');
  const order = await s.buy(cliente, ['excel-basico']);
  await s.buy(teste, ['excel-basico']);
  // Notificação repetida do provedor: a mesma confirmação não cria outra receita.
  const ref = s.sql.prepare('SELECT reference FROM financial_orders WHERE id=?').get(order).reference;
  s.pix.paid(ref);
  await s.call('/api/v1/pix/orders/' + order + '/sync', {}, cliente.cookie);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM financial_receipts WHERE order_id=?').get(order).n, 1);
  let i = s.byKey((await s.panel()).data);
  assert.equal(i.ticket.value, 1990);
  assert.equal(i.ticket.display, 'R$ 19,90');
  assert.deepEqual(i.ticket.details[0], ['Receita bruta', 'R$ 19,90']);
  assert.equal(i.conversao.value, 33.3, '1 pedido pago ÷ 3 visualizações');
  assert.equal(i.recompra.value, 0, 'zero é dado: o cliente comprou pela primeira vez');
  assert.equal(i.recompra.display, '0,0%');
  assert.equal(i.origem.value, 100);
  assert.deepEqual(i.origem.list, [['Busca', 1]]);
  assert.equal(i.mais_vistos.value, 2);
  assert.match(i.mais_vistos.lead, /^Excel Básico/);
  assert.equal(i.conclusao.value, 0);
  assert.deepEqual(i.conclusao.details, [['Matrículas da coorte', 1], ['Com certificado', 0]]);
  // Painel × pedidos: os pedidos pagos do período batem com a lista de pedidos, menos a conta de teste.
  const orders = await s.call('/api/v1/admin/orders?situacao=confirmed&dias=30', undefined, s.admin.cookie);
  assert.equal(orders.data.items.filter(o => o.email === 'joana.compradora@provedor.com.br').length, i.conversao.details[0][1]);
  assert.equal(orders.data.items.length, 2, 'a lista de pedidos mostra também o de teste; o painel não o conta');
  // Estorno registrado: receita bruta igual, ticket líquido menor e estorno explícito.
  s.sql.prepare('INSERT INTO financial_refunds(id, order_id, provider_event_id, amount_cents) VALUES (?,?,?,?)').run(randomUUID(), order, 'estorno-1', 990);
  i = s.byKey((await s.panel()).data);
  assert.equal(i.ticket.value, 1990);
  assert.deepEqual(i.ticket.details.slice(1), [['Estornos destes pedidos', 'R$ 9,90'], ['Ticket líquido', 'R$ 10,00'], ['Estornos registrados no período', '1 (R$ 9,90)']]);
  // Segunda compra da mesma cliente: recompra.
  await s.buy(cliente, ['excel-avancado']);
  i = s.byKey((await s.panel()).data);
  assert.equal(i.recompra.value, 100);
  assert.equal(i.ticket.value, 1990);
});

test('Filtros de curso e canal, comparação com o período anterior e satisfação só com avaliações aprovadas de alunos', async () => {
  const s = await setup();
  const cliente = await s.identity('student', 'ana.cliente@provedor.com.br', 'Ana Cliente');
  s.sql.prepare("INSERT INTO account_origins(user_id, channel) VALUES (?, 'redes_sociais')").run(cliente.id);
  await s.view('excel-basico', 'redes_sociais'); await s.view('ia-do-zero-na-pratica', 'busca');
  await s.buy(cliente, ['excel-basico', 'ia-do-zero-na-pratica']);
  const only = async q => s.byKey((await s.panel(q)).data);
  // Curso: a parte do curso no rateio do combo (R$ 34,90 em dois cursos de R$ 19,90 = R$ 17,45 cada).
  assert.equal((await only('?curso=excel-basico')).ticket.value, 1745);
  assert.equal((await only('?curso=excel-avancado')).ticket.status, 'sem_dados');
  // Canal: pedidos e visualizações do mesmo canal.
  const social = await only('?canal=redes_sociais');
  assert.equal(social.ticket.value, 3490);
  assert.equal(social.conversao.value, 100);
  assert.equal((await only('?canal=busca')).ticket.status, 'sem_dados');
  assert.equal((await only('?canal=busca')).conversao.status, 'ok', 'há visualização da busca, nenhum pedido: 0%');
  assert.equal((await only('?canal=busca')).conversao.value, 0);
  // Período anterior sem dados: sem comparação; período válido obrigatório.
  const all = await only('');
  assert.equal(all.ticket.previous, null);
  assert.equal(all.ticket.changeDisplay, 'Sem comparação');
  assert.equal((await s.panel('?de=2026-12-10&ate=2026-12-01')).status, 400);
  assert.equal((await s.panel('?de=2024-01-01&ate=2026-12-01')).status, 400);
  // Satisfação: só a avaliação aprovada da aluna; avaliação pendente e de conta de teste ficam de fora.
  const enrollment = s.sql.prepare('SELECT e.id FROM enrollments e WHERE e.user_id=? LIMIT 1').get(cliente.id).id;
  s.sql.prepare(`INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,comment,display_name,consent,status,moderated_by,moderated_at)
    VALUES (?, 'excel-basico', ?, ?, 4, 'Curso muito bom para o trabalho.', 'Ana C.', 1, 'approved', ?, unixepoch())`).run(randomUUID(), cliente.id, enrollment, s.admin.id);
  const sat = (await only('')).satisfacao;
  assert.equal(sat.value, 4);
  assert.equal(sat.display, '4,0 de 5');
});

test('Permissões: Vendas consulta; perfil sem Vendas, aluno e visitante não; CSV com a mesma regra', async () => {
  const s = await setup();
  const editor = await s.identity('admin', 'editor@example.invalid', 'Editor', 'editor-aulas');
  const atendimento = await s.identity('admin', 'atende@example.invalid', 'Atendimento', 'atendimento');
  const aluno = await s.identity('student');
  assert.equal((await s.panel('', editor.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/comercial.csv', undefined, editor.cookie)).status, 403);
  assert.equal((await s.panel('', atendimento.cookie)).status, 200);
  assert.equal((await s.panel('', aluno.cookie)).status, 403);
  assert.equal((await s.call('/api/v1/admin/comercial')).status, 401);
});

test('Funil por canal: o canal informado é gravado; canal fora da lista é recusado; cadastro guarda a origem da primeira visita', async () => {
  const s = await setup();
  assert.equal((await s.view('excel-basico', 'email')).status, 204);
  assert.equal((await s.view('excel-basico', 'qualquer')).status, 400);
  assert.equal((await s.view('excel-basico')).status, 204);
  assert.deepEqual(s.sql.prepare("SELECT channel, n FROM funnel_daily WHERE slug='excel-basico' ORDER BY channel").all().map(r => [r.channel, r.n]),
    [['desconhecida', 1], ['email', 1]]);
  const r = await s.call('/api/v1/account/register', { name: 'Paula Origem', email: 'paula.origem@provedor.com.br', password: 'Senha forte 2026!',
    acceptTerms: true, origem: { canal: 'anuncios', fonte: 'instagram', campanha: 'lancamento-dezembro' } });
  assert.ok([200, 202].includes(r.status), 'cadastro aceito: ' + r.status);
  const row = s.sql.prepare("SELECT o.channel, o.source, o.campaign FROM account_origins o JOIN users u ON u.id=o.user_id WHERE u.email='paula.origem@provedor.com.br'").get();
  assert.deepEqual({ ...row }, { channel: 'anuncios', source: 'instagram', campaign: 'lancamento-dezembro' });
  // Origem inválida é ignorada sem impedir o cadastro.
  await s.call('/api/v1/account/register', { name: 'Rui Sem Origem', email: 'rui@provedor.com.br', password: 'Senha forte 2026!', acceptTerms: true,
    origem: { canal: 'hack', fonte: '<script>' } });
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM account_origins o JOIN users u ON u.id=o.user_id WHERE u.email='rui@provedor.com.br'").get().n, 0);
});

test('Migração 0042 é reversível: o funil volta a somar os canais e as origens ficam guardadas', async () => {
  const s = await setup();
  await s.view('excel-basico', 'busca'); await s.view('excel-basico', 'email'); await s.view('excel-basico');
  const cliente = await s.identity('student', 'origem@provedor.com.br');
  s.sql.prepare("INSERT INTO account_origins(user_id, channel) VALUES (?, 'direto')").run(cliente.id);
  s.sql.exec(readFileSync('database/rollback/0042_commercial_panel.down.sql', 'utf8'));
  assert.deepEqual(s.sql.prepare("SELECT event, n FROM funnel_daily WHERE slug='excel-basico'").all().map(r => [r.event, r.n]), [['view', 3]]);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM funnel_daily_0042').get().n, 3);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM account_origins_0042').get().n, 1);
  assert.ok(!s.sql.prepare("PRAGMA table_info(funnel_daily)").all().some(c => c.name === 'channel'));
  s.sql.exec(readFileSync('database/migrations/0042_commercial_panel.sql', 'utf8'));
  assert.deepEqual(s.sql.prepare("SELECT channel, n FROM funnel_daily WHERE slug='excel-basico'").all().map(r => [r.channel, r.n]), [['desconhecida', 3]]);
});
