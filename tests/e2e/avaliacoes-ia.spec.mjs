import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';
import { seedPreview, previewData } from './avaliacoes-ia-seed.mjs';

// Prévia de avaliações criadas por IA nas páginas dos cursos: aviso de origem só no cabeçalho da seção, média e
// quantidade da prévia, carrossel com foto circular, estrelas douradas e comentário completo, "Ver todas as avaliações".
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const avg = c => two(c.avaliacoes.reduce((s, r) => s + r.nota, 0) / c.avaliacoes.length);

test('Prévia desligada: a página do curso não mostra a seção', async ({ page, app }) => {
  openCatalog(app);
  seedPreview(app, false);
  await page.goto(app.origin + '/cursos/excel-basico');
  await expect(page.locator('#course-title')).toBeVisible();
  await page.waitForLoadState('networkidle');
  await expect(page.locator('#avaliacoes-ia')).toBeHidden();
  await expect(page.locator('#avaliacoes')).toContainText('Avaliações dos alunos');
});

test('Prévia ligada: aviso no cabeçalho, média e quantidade, 12 cartões completos com foto circular, carrossel e Ver todas', async ({ page, app }) => {
  openCatalog(app);
  seedPreview(app);
  const course = previewData.cursos.find(c => c.slug === 'excel-basico');
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(app.origin + '/cursos/excel-basico');
  const box = page.locator('#avaliacoes-ia');
  await expect(box).toBeVisible();
  await expect(box.getByRole('heading', { name: 'Prévia de avaliações' })).toBeVisible();
  await expect(box.locator('.iar-top .iar-notice')).toHaveText('Avaliações criadas por inteligência artificial (IA) para a prévia do site. Nomes, fotos e comentários não são de alunos da NeXo.');
  await expect(box.locator('.iar-top .iar-flag')).toHaveText('Prévia · Criadas por IA');
  await expect(box.locator('.iar-score strong')).toHaveText(avg(course));
  await expect(box.locator('.iar-count')).toHaveText('12 avaliações');
  const cards = box.locator('.iar-track .iar-card');
  await expect(cards).toHaveCount(12);
  // O aviso aparece só no cabeçalho: nenhum cartão o repete.
  await expect(box.locator('.iar-track .iar-notice, .iar-track .iar-flag')).toHaveCount(0);
  for (let i = 0; i < 12; i++) {
    const r = course.avaliacoes[i], c = cards.nth(i);
    await expect(c.locator('.iar-name')).toHaveText(r.nome);
    await expect(c.locator('.iar-age')).toHaveText(r.idade + ' anos');
    await expect(c.locator('.iar-place')).toHaveText(r.cidade + ' / ' + r.uf);
    await expect(c.locator('.iar-text')).toHaveText(r.comentario);
    await expect(c.locator('.stars')).toHaveAttribute('aria-label', r.nota + ' de 5 estrelas');
    await expect(c.locator('.stars svg:not(.off)')).toHaveCount(r.nota);
  }
  const photo = cards.first().locator('img.iar-photo');
  await expect(photo).toHaveAttribute('alt', 'Foto de ' + course.avaliacoes[0].nome);
  // A foto é carregada sob demanda (loading="lazy"): leva-se o cartão à tela e espera-se o arquivo
  // de verdade (240 px de origem), como acontece com quem rola a página.
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth), { timeout: 10000 }).toBeGreaterThanOrEqual(200);
  const look = await photo.evaluate(img => ({ radius: getComputedStyle(img).borderRadius, w: img.getBoundingClientRect().width, h: img.getBoundingClientRect().height }));
  expect(look.radius).toBe('50%');
  expect(Math.abs(look.w - look.h)).toBeLessThan(0.5);
  // Estrelas douradas.
  expect(await cards.first().locator('.stars svg').first().evaluate(s => getComputedStyle(s).color)).toBe('rgb(246, 185, 59)');
  // Três cartões inteiros por vez no computador; "Próximas avaliações" avança o carrossel.
  await expect(box.locator('.iar-pos')).toHaveText('1 a 3 de 12');
  const prev = box.getByRole('button', { name: 'Avaliações anteriores' }), next = box.getByRole('button', { name: 'Próximas avaliações' });
  await expect(prev).toBeDisabled();
  await next.click();
  await expect(box.locator('.iar-pos')).toHaveText('2 a 4 de 12');
  await expect(prev).toBeEnabled();
  // Ver todas: as 12 numa janela, com o mesmo aviso de origem no topo.
  await box.getByRole('button', { name: 'Ver todas as avaliações' }).click();
  const dialog = page.getByRole('dialog', { name: 'Todas as avaliações da prévia' });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.iar-card')).toHaveCount(12);
  await expect(dialog.locator('.iar-notice')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Fechar' }).click();
  await expect(dialog).toBeHidden();
  // A seção de avaliações reais continua separada, sem média nem relatos de teste.
  await expect(page.locator('#avaliacoes')).not.toContainText(course.avaliacoes[0].nome);
  // Dados estruturados sem nota.
  expect(await page.content()).not.toMatch(/AggregateRating|ratingValue/);
  const { violations } = await new AxeBuilder({ page }).include('#avaliacoes-ia').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)).toEqual([]);
});

test('Os dez cursos: 12 avaliações do próprio curso e média igual à informada, também em /curso?c=', async ({ page, app }) => {
  test.setTimeout(120000);
  openCatalog(app);
  seedPreview(app);
  for (const c of previewData.cursos) {
    await page.goto(app.origin + '/cursos/' + c.slug);
    const box = page.locator('#avaliacoes-ia');
    await expect(box.locator('.iar-score strong')).toHaveText(avg(c));
    await expect(box.locator('.iar-track .iar-card')).toHaveCount(12);
    await expect(box.locator('.iar-track .iar-name')).toHaveText(c.avaliacoes.map(r => r.nome));
  }
  await page.goto(app.origin + '/curso?c=excel-avancado');
  await expect(page.locator('#avaliacoes-ia .iar-track .iar-card')).toHaveCount(12);
});

for (const width of [360, 390, 768, 1366, 1920]) {
  test(`Layout em ${width} px: sem rolagem horizontal, cartões inteiros e carrossel por toque no celular`, async ({ page, app }) => {
    openCatalog(app);
    seedPreview(app);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(app.origin + '/cursos/ia-do-zero-na-pratica');
    const box = page.locator('#avaliacoes-ia');
    await expect(box.locator('.iar-track .iar-card')).toHaveCount(12);
    await box.scrollIntoViewIfNeeded();
    const m = await page.evaluate(() => {
      const track = document.querySelector('.iar-track'), card = track.querySelector('.iar-card').getBoundingClientRect(), t = track.getBoundingClientRect();
      return { overflow: document.documentElement.scrollWidth - innerWidth, card: card.width, track: t.width, scrollable: track.scrollWidth > track.clientWidth,
        nav: getComputedStyle(document.querySelector('.iar-nav')).display, text: document.querySelector('.iar-text').scrollHeight <= document.querySelector('.iar-text').clientHeight + 1 };
    });
    expect(m.overflow).toBeLessThanOrEqual(0);
    expect(m.scrollable).toBe(true);
    expect(m.text).toBe(true);
    if (width <= 640) { expect(m.nav).toBe('none'); expect(m.card / m.track).toBeGreaterThan(0.8); }
    else expect(m.nav).not.toBe('none');
  });
}

test('Gestão: 120 avaliações, quantidade e média por curso, filtros por curso e nota, fotos e ligar ou desligar a prévia', async ({ page, app }) => {
  openCatalog(app);
  seedPreview(app, false);
  await enter(page, app, 'gestao#cursos/previa', app.admin);
  const panel = page.locator('.admin-panel[data-panel="cursos/previa"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#iaState')).toContainText('Prévia desligada');
  await expect(page.locator('#iaState')).toContainText('120 avaliações importadas');
  await expect(page.locator('#iaCourses tr')).toHaveCount(10);
  for (const [i, c] of previewData.cursos.entries()) await expect(page.locator('#iaCourses tr').nth(i)).toContainText(avg(c));
  await expect(page.locator('#iaGrid .ia-card')).toHaveCount(120);
  await page.locator('#iaNota').selectOption('4');
  await expect(page.locator('#iaGrid .ia-card')).toHaveCount(16);
  await page.locator('#iaCurso').selectOption('excel-basico');
  await expect(page.locator('#iaGrid .ia-card')).toHaveCount(1);
  await expect(page.locator('#iaGrid .ia-card')).toContainText('Gerson Fonseca');
  const adminPhoto = page.locator('#iaGrid .ia-card img').first();
  await adminPhoto.scrollIntoViewIfNeeded();
  await expect.poll(() => adminPhoto.evaluate(img => img.complete && img.naturalWidth), { timeout: 10000 }).toBeGreaterThanOrEqual(200);
  await page.getByRole('button', { name: 'Ligar a prévia' }).click();
  await expect(page.locator('#iaState')).toContainText('Prévia ligada');
  const pub = await page.request.get(app.origin + '/api/v1/reviews/previa?curso=excel-basico');
  expect((await pub.json()).active).toBe(true);
  await page.getByRole('button', { name: 'Desligar a prévia' }).click();
  await expect(page.locator('#iaState')).toContainText('Prévia desligada');
  expect((await (await page.request.get(app.origin + '/api/v1/reviews/previa?curso=excel-basico')).json()).active).toBe(false);
  // As avaliações reais ficam na aba própria.
  await expect(panel.getByRole('link', { name: 'Avaliações dos alunos' })).toHaveAttribute('href', '#cursos/opinioes');
});
