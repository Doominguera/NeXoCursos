import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { pricing } from '../services/api/catalog.mjs';

const origin = 'https://example.test';
async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test' };
  const open = async path => (await worker.fetch(new Request(origin + '/api/v1/' + path), env)).json();
  const session = async user => {
    const cookie = user.cookie;
    return async (path, body) => {
      const res = await worker.fetch(new Request(origin + '/api/v1/' + path, { method: body === undefined ? 'GET' : 'POST',
        headers: { Cookie: cookie, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
      return { status: res.status, data: await res.json() };
    };
  };
  return { ...db, env, open, admin: await session(await db.identity('admin')), student: await session(await db.identity('student')) };
}
const day = 86400, now = () => Math.floor(Date.now() / 1000);

test('Catálogo público traz os dez cursos com a carga do nível (20, 40 ou 60 h), programa e o preço de R$ 19,90, sem inscrição aberta', async () => {
  const s = await setup();
  const { items } = await s.open('catalog');
  assert.equal(items.length, 10);
  const byLevel = { Iniciante: 20, 'Intermediário': 40, 'Avançado': 60 };
  for (const c of items) {
    assert.equal(c.hours, byLevel[c.level], c.slug);
    assert.equal(c.modules.reduce((n, m) => n + m.hours, 0), c.hours, c.slug);
    assert.deepEqual([c.priceCents, c.finalCents, c.savingsCents], [1990, 1990, 0]);
    assert.equal(c.open, false, 'sem versão vendável, inscrição fechada');
    assert.equal(c.pedagogy, 'em_validacao');
    assert.equal(c.comboEligible, true);
  }
  // Conteúdo programático com o módulo de boas-vindas e os cinco módulos aprovados, nas horas do nível.
  assert.deepEqual((await s.open('catalog/excel-avancado')).modules.map(m => m.hours), [2, 9, 12, 12, 12, 13]);
  assert.deepEqual((await s.open('catalog/excel-intermediario')).modules.map(m => m.hours), [1, 6, 8, 8, 8, 9]);
  const modules = (await s.open('catalog/excel-basico')).modules;
  assert.deepEqual(modules.map(m => m.hours), [1, 3, 4, 4, 4, 4]);
  assert.equal(modules[0].title, 'Boas-vindas e plano de estudos');
});

test('Cálculo do preço: promoção só dentro do período, com economia e percentual exatos', () => {
  const t = now();
  const row = { price_cents: 19990, promo_cents: 2990, promo_starts: t - 10, promo_ends: t + day };
  assert.deepEqual(pricing(row, t), { priceCents: 19990, finalCents: 2990, savingsCents: 17000, discountPercent: 85.04, promoEnds: t + day });
  assert.equal(pricing({ ...row, promo_starts: t + 60 }, t).finalCents, 19990);
  assert.equal(pricing({ ...row, promo_ends: t - 1 }, t).finalCents, 19990);
});

test('Rascunho valida preços e carga horária, não aparece ao público e fica no histórico com o responsável', async () => {
  const s = await setup();
  assert.equal((await s.student('admin/catalog')).status, 403);
  assert.equal((await s.admin('admin/catalog/excel-basico', { priceCents: 19990, promoCents: 25000, promoEnds: now() + day })).data.field, 'promo_cents');
  assert.equal((await s.admin('admin/catalog/excel-basico', { hours: 90 })).data.field, 'hours');
  assert.equal((await s.admin('admin/catalog/excel-basico', { open: true })).data.field, 'open');
  assert.equal((await s.admin('admin/catalog/excel-basico', { foo: 1 })).status, 400);
  const saved = await s.admin('admin/catalog/excel-basico', { priceCents: 19990, promoCents: 2990, promoEnds: now() + 7 * day, featured: true });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.data.pending.sort(), ['featured', 'price_cents', 'promo_cents', 'promo_ends'].sort());
  assert.equal((await s.open('catalog/excel-basico')).priceCents, 1990, 'rascunho não é público');
  const preview = await s.admin('admin/catalog/excel-basico/preview');
  assert.deepEqual([preview.data.priceCents, preview.data.finalCents, preview.data.discountPercent], [19990, 2990, 85.04]);
  assert.equal((await s.admin('admin/catalog/excel-basico/publish', {})).status, 200);
  const live = await s.open('catalog/excel-basico');
  assert.deepEqual([live.priceCents, live.finalCents, live.savingsCents, live.open], [19990, 2990, 17000, false]);
  const history = await s.admin('admin/catalog/excel-basico/history');
  assert.deepEqual(history.data.items.map(h => [h.action, h.actor]), [['publish', 'admin@example.invalid'], ['draft', 'admin@example.invalid']]);
  assert.throws(() => s.sql.prepare('DELETE FROM catalog_history').run(), /immutable history/);
});

test('Abrir inscrições exige versão publicada e sincroniza preço e promoção com o Pix', async () => {
  const s = await setup();
  const draftVersion = crypto.randomUUID(), course = crypto.randomUUID();
  s.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel Básico');
  s.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'draft')").run(draftVersion, course);
  await s.admin('admin/catalog/excel-basico', { priceCents: 14990, versionId: draftVersion, open: true });
  const blocked = await s.admin('admin/catalog/excel-basico/publish', {});
  assert.equal(blocked.status, 409);
  s.sql.prepare("UPDATE course_versions SET status='published' WHERE id=?").run(draftVersion);
  const start = now() - 60, end = now() + 3 * day;
  await s.admin('admin/catalog/excel-basico', { promoCents: 9990, promoStarts: start, promoEnds: end });
  assert.equal((await s.admin('admin/catalog/excel-basico/publish', {})).status, 200);
  assert.deepEqual({ ...s.sql.prepare('SELECT price_cents,discount_cents,discount_until,discount_from,enabled FROM pix_offers WHERE version_id=?').get(draftVersion) },
    { price_cents: 14990, discount_cents: 5000, discount_until: end, discount_from: start, enabled: 1 });
  const live = await s.open('catalog/excel-basico');
  assert.deepEqual([live.open, live.versionId, live.finalCents], [true, draftVersion, 9990]);
  assert.equal(s.sql.prepare('SELECT discount_cents FROM active_pix_offers WHERE version_id=?').get(draftVersion).discount_cents, 5000);
  await s.admin('admin/catalog/excel-basico', { open: false });
  await s.admin('admin/catalog/excel-basico/publish', {});
  assert.equal((await s.open('catalog/excel-basico')).open, false);
  assert.equal(s.sql.prepare('SELECT enabled FROM pix_offers WHERE version_id=?').get(draftVersion).enabled, 0);
});

test('Descartar rascunho mantém o publicado e registra a ação', async () => {
  const s = await setup();
  await s.admin('admin/catalog/ia-do-zero-na-pratica', { headline: 'Uma nova frase principal para teste.' });
  assert.equal((await s.admin('admin/catalog/ia-do-zero-na-pratica/discard', {})).status, 200);
  assert.equal((await s.admin('admin/catalog/ia-do-zero-na-pratica/discard', {})).status, 409);
  assert.notEqual((await s.open('catalog/ia-do-zero-na-pratica')).headline, 'Uma nova frase principal para teste.');
});

test('Funil de inscrição: contagem agregada por dia e ambiente, sem identificação, e indicadores na gestão', async () => {
  const s = await setup();
  const hit = body => worker.fetch(new Request(origin + '/api/v1/funnel', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), s.env);
  assert.equal((await hit({ event: 'view', slug: 'excel-basico' })).status, 204);
  assert.equal((await hit({ event: 'view', slug: 'excel-basico' })).status, 204);
  assert.equal((await hit({ event: 'enroll_click', slug: 'excel-basico' })).status, 204);
  assert.equal((await hit({ event: 'view', slug: 'nao-existe' })).status, 204);
  assert.equal((await hit({ event: 'compra', slug: 'excel-basico' })).status, 400);
  assert.equal((await hit({ event: 'view', slug: 'excel-basico', user: 'x' })).status, 400);
  const rows = s.sql.prepare('SELECT * FROM funnel_daily').all();
  assert.deepEqual(rows.map(r => [r.env, r.slug, r.event, r.n]).sort(), [['test', 'excel-basico', 'enroll_click', 1], ['test', 'excel-basico', 'view', 2]]);
  // Só dimensões agregadas: dia, ambiente, curso, evento e o canal de origem da visita (prioridade 20, uma categoria
  // como "busca" ou "acesso direto"; sem canal informado, "desconhecida"). Nenhum identificador de pessoa ou de sessão.
  assert.deepEqual(Object.keys(rows[0]).sort(), ['channel', 'day', 'env', 'event', 'n', 'slug']);
  assert.ok(rows.every(r => r.channel === 'desconhecida'));
  assert.equal((await s.student('admin/funnel')).status, 403);
  assert.equal((await s.admin('admin/funnel?dias=5')).status, 400);
  const report = await s.admin('admin/funnel?dias=30');
  assert.equal(report.status, 200);
  assert.equal(report.data.env, 'test');
  const excel = report.data.items.find(i => i.slug === 'excel-basico');
  assert.deepEqual([excel.views, excel.enrollClicks, excel.orders, excel.paid, excel.conversion], [2, 1, 0, 0, 0]);
  assert.equal(report.data.items.length, 10);
});

// Pedido de 19/12/2026: carga horária e preço base por nível.
test('Carga do nível e preço base por nível: a migração 0044 só baixa o que passava, a gestão barra conflitos e a reversão devolve tudo', async () => {
  const s = await setup();
  const rows = s.sql.prepare('SELECT slug, title, level, hours, reference_cents AS ref, price_cents AS price FROM catalog_courses').all();
  const base = r => r.ref ?? r.price;
  const rank = { Iniciante: 0, 'Intermediário': 1, 'Avançado': 2 };
  for (const a of rows) {
    assert.equal(a.hours, { Iniciante: 20, 'Intermediário': 40, 'Avançado': 60 }[a.level], a.slug);
    for (const b of rows) if (rank[a.level] < rank[b.level]) assert.ok(base(a) <= base(b), `${a.slug} (${base(a)}) ≤ ${b.slug} (${base(b)})`);
  }
  // Nada subiu: cada preço base é igual ou menor que o guardado antes da migração.
  for (const old of s.sql.prepare('SELECT slug, reference_cents AS ref, hours FROM catalog_courses_0044').all()) {
    const now = rows.find(r => r.slug === old.slug);
    assert.ok(now.ref === null || old.ref === null || now.ref <= old.ref, old.slug);
    assert.equal(old.hours, 80);
  }
  // Gestão: preço base de um iniciante acima de um intermediário é recusado; a carga precisa ser a do nível.
  const cheapest = Math.min(...rows.filter(r => r.level !== 'Iniciante').map(base));
  const refused = await s.admin('admin/catalog/excel-basico', { referenceCents: cheapest + 1000 });
  assert.equal(refused.status, 400);
  assert.equal(refused.data.field, 'reference_cents');
  assert.match(refused.data.error, /O preço base de um curso iniciante não pode passar o de um intermediário/);
  assert.equal((await s.admin('admin/catalog/excel-basico', { referenceCents: cheapest })).status, 200, 'no limite é aceito');
  const hours = await s.admin('admin/catalog/excel-basico', { hours: 40 });
  assert.equal(hours.data.field, 'hours');
  assert.ok(hours.data.problems.some(([field, message]) => field === 'hours' && /curso iniciante é de 20 horas/.test(message)), JSON.stringify(hours.data.problems));
  // A recriação da tabela manteve as tabelas que apontam para o catálogo ligadas.
  assert.deepEqual(s.sql.prepare('PRAGMA foreign_key_check').all(), []);
  // Reversão: volta 80 h e os preços de antes; reaplicar a migração (numa transação, como no D1) refaz o ajuste.
  const { readFileSync } = await import('node:fs');
  const before = s.sql.prepare('SELECT slug, reference_cents AS ref FROM catalog_courses_0044').all();
  // As tabelas que apontam para o catálogo guardam histórico, imagens, avaliações e pedidos: a recriação não apaga nada.
  const children = ['catalog_history', 'order_items', 'course_images', 'course_image_active', 'course_image_history', 'course_reviews',
    'review_samples', 'review_previews', 'funnel_daily', 'tutor_settings'];
  const count = () => Object.fromEntries(children.map(t => [t, s.sql.prepare(`SELECT count(*) AS n FROM ${t}`).get().n]));
  const actor = s.sql.prepare("SELECT id FROM users WHERE role='admin' LIMIT 1").get().id;
  s.sql.prepare("INSERT INTO catalog_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,'publish','{}',?)").run(crypto.randomUUID(), 'excel-basico', actor);
  s.sql.prepare("INSERT INTO funnel_daily(day,env,slug,event,n) VALUES ('2026-12-18','test','excel-avancado','view',3)").run();
  s.sql.prepare("INSERT INTO review_samples(id,slug,rating,comment,author_label,sample_day) VALUES (?,?,5,'Comentário guardado na tabela filha.','Pessoa A','2026-12-18')")
    .run(crypto.randomUUID(), 'excel-intermediario');
  s.sql.prepare("INSERT INTO tutor_settings(slug,enabled) VALUES ('ia-do-zero-na-pratica',1) ON CONFLICT(slug) DO NOTHING").run();
  const kept = count();
  assert.ok(kept.catalog_history > 0 && kept.funnel_daily > 0 && kept.review_samples > 0 && kept.tutor_settings > 0, JSON.stringify(kept));
  s.sql.exec(readFileSync('database/rollback/0044_level_hours_and_base_prices.down.sql', 'utf8'));
  assert.ok(s.sql.prepare('SELECT hours FROM catalog_courses').all().every(r => r.hours === 80));
  for (const b of before) assert.equal(s.sql.prepare('SELECT reference_cents AS ref FROM catalog_courses WHERE slug=?').get(b.slug).ref, b.ref);
  s.sql.exec('BEGIN'); s.sql.exec(readFileSync('database/migrations/0044_level_hours_and_base_prices.sql', 'utf8')); s.sql.exec('COMMIT');
  assert.equal(s.sql.prepare("SELECT hours FROM catalog_courses WHERE slug='excel-avancado'").get().hours, 60);
  assert.deepEqual(s.sql.prepare('PRAGMA foreign_key_check').all(), []);
  assert.deepEqual(count(), kept);
});

test('Selo e filtro: preço base é o preço riscado e o percentual é arredondado para baixo', async () => {
  const { shownDiscount } = await import('../services/api/catalog.mjs');
  // Preço de referência R$ 179,90 e preço cobrado R$ 19,90: economia de R$ 160,00, 88,94% → "88%".
  assert.deepEqual(shownDiscount({ priceCents: 1990, finalCents: 1990, savingsCents: 0 }, { referenceCents: 17990, referenceSavingsCents: 16000 }),
    { baseCents: 17990, offPercent: 88 });
  // Promoção da gestão tem precedência: o preço base é o regular.
  assert.deepEqual(shownDiscount({ priceCents: 19990, finalCents: 2990, savingsCents: 17000 }, {}), { baseCents: 19990, offPercent: 85 });
  // Sem desconto: o preço base é o próprio preço final e não há selo.
  assert.deepEqual(shownDiscount({ priceCents: 1990, finalCents: 1990, savingsCents: 0 }, {}), { baseCents: 1990, offPercent: 0 });
  const s = await setup();
  const excel = await s.open('catalog/excel-basico');
  assert.equal(excel.baseCents, excel.referenceCents);
  assert.ok(excel.offPercent > 0 && excel.offPercent <= excel.referencePercent);
});
