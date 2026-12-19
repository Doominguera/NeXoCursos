import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';
import { seedReviews, SAMPLE_REVIEWS } from './avaliacoes-seed.mjs';

// "Avaliações dos alunos": uma única seção na página inicial, em cada curso e em /avaliacoes, ligada só às
// avaliações de alunos matriculados aprovadas na moderação. Os perfis, retratos e relatos de exemplo saíram do site.
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const ready = (page, kind) => expect(page.locator(`[data-reviews="${kind}"][data-ready="1"]`)).toBeVisible();
const centered = async (page, scope) => {
  const grid = await page.locator(scope + ' .rv-grid').first().boundingBox();
  const button = await page.locator(scope + ' .rv-all .btn').boundingBox();
  return { offset: Math.abs((grid.x + grid.width / 2) - (button.x + button.width / 2)), gap: button.y - (grid.y + grid.height), height: button.height };
};

test('Sem avaliações publicadas: mensagem curta, sem média, estrelas, controles nem conteúdo de exemplo', async ({ page, app }) => {
  openCatalog(app);
  const asked = [];
  page.on('request', r => { if (/exemplos|retratos/.test(new URL(r.url()).pathname)) asked.push(r.url()); });
  await page.goto(app.origin + '/cursos/excel-basico#avaliacoes');
  await ready(page, 'course');
  const section = page.locator('#avaliacoes');
  await expect(section.getByRole('heading', { name: 'Avaliações dos alunos', level: 2 })).toBeVisible();
  await expect(section.locator('.rv-empty')).toHaveText('Este curso ainda não recebeu avaliações publicadas.');
  await expect(section.locator('.stars, .rv-avg, .rv-all, .rv-card, select, button')).toHaveCount(0);
  // A âncora #avaliacoes continua levando à seção.
  await expect(section).toBeInViewport();
  await expect(page.getByRole('link', { name: 'Avaliações', exact: true }).first()).toBeVisible();
  await expect(page.locator('.course-tabs a[href="#avaliacoes"]')).toHaveCount(1);

  // Página inicial sem avaliação publicada: a seção inteira fica oculta, sem bloco vazio na vitrine.
  await page.goto(app.origin + '/');
  await expect(page.locator('[data-reviews="home"][data-ready="1"]')).toHaveCount(1);
  await expect(page.locator('#avaliacoes-home')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Avaliações dos alunos' })).toHaveCount(0);
  await expect(page.locator('#avaliacoes-home .rv-card, #avaliacoes-home .stars, #avaliacoes-home .rv-all, #avaliacoes-home .rv-empty')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ver todas as avaliações' })).toHaveCount(0);

  await page.goto(app.origin + '/avaliacoes');
  await ready(page, 'page');
  await expect(page.locator('[data-reviews="page"] .rv-empty')).toHaveText('Ainda não há avaliações publicadas.');
  await expect(page.locator('[data-reviews="page"] select, [data-reviews="page"] .stars')).toHaveCount(0);

  for (const path of ['/', '/cursos', '/avaliacoes', '/cursos/excel-basico']) {
    await page.goto(app.origin + path);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('#exemplos, .ex-card, .ex-rating, .ex-notice')).toHaveCount(0);
    await expect(page.getByText(/de exemplo|gerados por IA|Amostra sintética/)).toHaveCount(0);
    await expect(page.locator('article.course .stars')).toHaveCount(0);
  }
  expect(asked, 'nenhum arquivo de exemplo é pedido').toEqual([]);
  for (const path of ['/exemplos.js', '/exemplos.css', '/exemplos/avaliacoes.json']) expect((await page.request.get(app.origin + path)).status()).toBe(404);
});

test('Página inicial: três relatos reais de cursos diferentes e uma única ação, centralizada, para a lista completa', async ({ page, app }) => {
  openCatalog(app);
  seedReviews(app, SAMPLE_REVIEWS);
  await page.goto(app.origin + '/');
  await ready(page, 'home');
  await expect(page.getByRole('heading', { name: 'Avaliações dos alunos' })).toHaveCount(1);
  const cards = page.locator('#avaliacoes-home .rv-card');
  await expect(cards).toHaveCount(3);
  expect(new Set(await cards.evaluateAll(list => list.map(c => c.dataset.curso))).size).toBe(3);
  // Cada cartão: identificação autorizada pelo aluno, estrelas com nome acessível, relato e o curso correspondente.
  for (const card of await cards.all()) {
    await expect(card.locator('.rv-who strong')).not.toBeEmpty();
    await expect(card.locator('.rv-who span')).toContainText('Aluno matriculado');
    await expect(card.locator('.stars')).toHaveAttribute('aria-label', /^[1-5] de 5 estrelas$/);
    await expect(card.locator('.rv-text')).not.toBeEmpty();
    await expect(card.locator('a.rv-course')).toHaveAttribute('href', /^\/cursos\/[a-z0-9-]+$/);
    await expect(card.locator('img')).toHaveCount(0);
  }
  // A avaliação ainda em moderação não aparece, nem entra na contagem (8 aprovadas, média 4,5).
  await expect(page.getByText('Aguardando análise da moderação.')).toHaveCount(0);
  await expect(page.locator('#avaliacoes-home .rv-avg')).toContainText('4,5');
  await expect(page.locator('#avaliacoes-home .rv-avg')).toContainText('Média de 8 avaliações de alunos matriculados');
  const all = page.getByRole('link', { name: 'Ver todas as avaliações' });
  await expect(all).toHaveCount(1);
  await expect(all).toHaveAttribute('href', '/avaliacoes');
  await expect(page.locator('#avaliacoes-home a[href*="#exemplos"], a[href="/avaliacoes#exemplos"]')).toHaveCount(0);
  const box = await centered(page, '#avaliacoes-home');
  expect(box.offset).toBeLessThanOrEqual(1.5);
  expect(Math.abs(box.gap - 24)).toBeLessThanOrEqual(1.5);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect((await new AxeBuilder({ page }).include('#avaliacoes-home').analyze()).violations).toEqual([]);
  await all.click();
  await expect(page).toHaveURL(app.origin + '/avaliacoes');
  await ready(page, 'page');
  await expect(page.locator('#rv-lista .rv-card')).toHaveCount(8);
});

test('Página do curso: só as avaliações do curso, média a partir do mínimo e link para a lista já filtrada', async ({ page, app }) => {
  openCatalog(app);
  seedReviews(app, SAMPLE_REVIEWS);
  await page.goto(app.origin + '/cursos/excel-intermediario');
  await ready(page, 'course');
  const section = page.locator('#avaliacoes');
  await expect(section.getByRole('heading', { name: 'Avaliações dos alunos', level: 2 })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Avaliações do curso|Avaliações de exemplo/ })).toHaveCount(0);
  // Cinco avaliações aprovadas deste curso: 5, 4, 5, 5 e 3, média 4,4.
  await expect(section.locator('.rv-avg')).toContainText('4,4');
  await expect(section.locator('.rv-avg')).toContainText('Média de 5 avaliações deste curso');
  await expect(section.locator('.rv-card')).toHaveCount(3);
  expect(await section.locator('.rv-card').evaluateAll(list => list.every(c => c.dataset.curso === 'excel-intermediario'))).toBe(true);
  await expect(section.locator('a.rv-course')).toHaveCount(0);
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll(list => list.map(s => JSON.parse(s.textContent)).find(d => d.aggregateRating)?.aggregateRating);
  expect(ld).toMatchObject({ ratingValue: 4.4, reviewCount: 5 });
  // Relato longo: recolhido com "Ler mais", que abre o texto completo no próprio cartão.
  await page.setViewportSize({ width: 390, height: 844 });
  const long = section.locator('.rv-card', { hasText: 'Marina C.' });
  await expect(long.getByRole('button', { name: 'Ler mais' })).toBeVisible();
  await long.getByRole('button', { name: 'Ler mais' }).click();
  await expect(long.getByRole('button', { name: 'Mostrar menos' })).toHaveAttribute('aria-expanded', 'true');
  await page.setViewportSize({ width: 1366, height: 800 });
  const all = section.getByRole('link', { name: 'Ver todas as avaliações' });
  await expect(all).toHaveAttribute('href', '/avaliacoes?curso=excel-intermediario');
  const box = await centered(page, '#avaliacoes');
  expect(box.offset).toBeLessThanOrEqual(1.5);
  expect(Math.abs(box.gap - 24)).toBeLessThanOrEqual(1.5);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await all.click();
  await expect(page).toHaveURL(app.origin + '/avaliacoes?curso=excel-intermediario');
  await ready(page, 'page');
  await expect(page.getByLabel('Curso', { exact: true })).toHaveValue('excel-intermediario');
  await expect(page.locator('#rv-lista .rv-card')).toHaveCount(5);
  await expect(page.locator('.rv-course-avg')).toContainText('Média de 5 avaliações deste curso');

  // Curso com menos avaliações que o mínimo: relatos e contagem real, sem média e sem dados estruturados de nota.
  await page.goto(app.origin + '/cursos/ia-do-zero-na-pratica');
  await ready(page, 'course');
  await expect(page.locator('#avaliacoes .rv-card')).toHaveCount(2);
  await expect(page.locator('#avaliacoes .rv-avg')).toHaveText('2 avaliações publicadas deste curso');
  await expect(page.locator('#avaliacoes .rv-avg strong')).toHaveCount(0);
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll(list => list.some(s => /AggregateRating|ratingValue/.test(s.textContent)))).toBe(false);
  await expect(page.locator('#avaliacoes').getByRole('link', { name: 'Ver todas as avaliações' })).toHaveAttribute('href', '/avaliacoes?curso=ia-do-zero-na-pratica');
  await page.goto(app.origin + '/cursos/curriculo-linkedin-entrevistas-ia');
  await ready(page, 'course');
  await expect(page.locator('#avaliacoes .rv-avg')).toHaveText('1 avaliação publicada deste curso');
  // Curso sem avaliações continua com a mensagem curta.
  await page.goto(app.origin + '/cursos/excel-avancado');
  await ready(page, 'course');
  await expect(page.locator('#avaliacoes .rv-empty')).toBeVisible();
});

test('Lista de avaliações: filtros por curso e nota, busca sem acentos, limpar e endereço com o filtro', async ({ page, app }) => {
  openCatalog(app);
  seedReviews(app, SAMPLE_REVIEWS);
  await page.goto(app.origin + '/avaliacoes');
  await ready(page, 'page');
  const cards = page.locator('#rv-lista .rv-card');
  await expect(cards).toHaveCount(8);
  await expect(page.locator('.rating-score strong')).toHaveText('4,5');
  await expect(page.locator('.rating-score .meta')).toHaveText('8 avaliações · 8 com relato');
  await expect(page.locator('.dist li')).toHaveCount(5);
  await page.getByLabel('Nota', { exact: true }).selectOption('5');
  await expect(cards).toHaveCount(5);
  await expect(page).toHaveURL(/\?nota=5$/);
  await page.getByLabel('Curso', { exact: true }).selectOption('ia-do-zero-na-pratica');
  await expect(cards).toHaveCount(2);
  await expect(page).toHaveURL(/curso=ia-do-zero-na-pratica&nota=5/);
  await expect(page.locator('#rv-lista a.rv-course')).toHaveCount(0);
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
  await expect(cards).toHaveCount(8);
  await page.getByLabel('Buscar no relato').fill('relatorio');
  await expect(cards).toHaveCount(2);
  await page.getByLabel('Buscar no relato').fill('zzzz');
  await expect(page.locator('.rv-none')).toBeVisible();
  await expect(page.locator('.rv-none')).toContainText('Nenhuma avaliação encontrada com estes filtros');
  await page.locator('.rv-none').getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(cards).toHaveCount(8);
  // Filtro por curso inexistente no endereço não quebra a lista nem filtra nada.
  await page.goto(app.origin + '/avaliacoes?curso=curso-que-nao-existe');
  await ready(page, 'page');
  await expect(page.locator('#rv-lista .rv-card')).toHaveCount(8);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

for (const [width, columns] of [[360, 1], [390, 1], [768, 2], [1366, 3], [1920, 3]]) {
  test(`Layout em ${width} px: ${columns} coluna(s), botão centralizado e sem rolagem horizontal`, async ({ page, app }) => {
    openCatalog(app);
    seedReviews(app, SAMPLE_REVIEWS);
    await page.setViewportSize({ width, height: 900 });
    for (const [path, kind, scope] of [['/', 'home', '#avaliacoes-home'], ['/cursos/excel-intermediario', 'course', '#avaliacoes']]) {
      await page.goto(app.origin + path);
      await ready(page, kind);
      const tops = await page.locator(scope + ' .rv-card').evaluateAll(list => list.map(c => Math.round(c.getBoundingClientRect().top)));
      expect(new Set(tops).size, path).toBe(columns === 1 ? 3 : columns === 2 ? 2 : 1);
      const box = await centered(page, scope);
      expect(box.offset, path).toBeLessThanOrEqual(1.5);
      expect(Math.abs(box.gap - 24), path).toBeLessThanOrEqual(1.5);
      expect(box.height, path).toBeGreaterThanOrEqual(44);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
    await page.goto(app.origin + '/avaliacoes');
    await ready(page, 'page');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
