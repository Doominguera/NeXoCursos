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

test('Catálogo público traz os dez cursos com 80 h, programa e o preço aprovado de R$ 19,90, sem inscrição aberta', async () => {
  const s = await setup();
  const { items } = await s.open('catalog');
  assert.equal(items.length, 10);
  for (const c of items) {
    assert.equal(c.hours, 80);
    assert.equal(c.modules.reduce((n, m) => n + m.hours, 0), 80);
    assert.deepEqual([c.priceCents, c.finalCents, c.savingsCents], [1990, 1990, 0]);
    assert.equal(c.open, false, 'sem versão vendável, inscrição fechada');
    assert.equal(c.pedagogy, 'em_validacao');
    assert.equal(c.comboEligible, true);
  }
  // Conteúdo programático com o módulo de boas-vindas (2 h) e os cinco módulos aprovados; projeto final com 18 h.
  const modules = (await s.open('catalog/excel-avancado')).modules;
  assert.deepEqual(modules.map(m => m.hours), [2, 12, 16, 16, 16, 18]);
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
