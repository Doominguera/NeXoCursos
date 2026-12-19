import { test, expect } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Capas e thumbnails do pacote de artes: cada curso com as suas imagens, capa clicável (mouse, toque e teclado),
// favorito independente, nenhuma imagem quebrada ou 404 e contingência quando um arquivo falta.
const SLUGS = ['ia-do-zero-na-pratica', 'automacoes-sem-codigo', 'assistente-de-trabalho', 'rota-de-transicao-de-carreira',
  'curriculo-linkedin-entrevistas-ia', 'promocao-e-comunicacao-executiva', 'de-clt-a-prestador-de-servicos',
  'excel-basico', 'excel-intermediario', 'excel-avancado'];

function watch(page) {
  const problems = [];
  page.on('response', r => { if (r.status() >= 400 && /\/assets\/|capas/.test(r.url())) problems.push(r.status() + ' ' + r.url()); });
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  return problems;
}
const slugOf = href => new URL(href, 'https://x').pathname.match(/^\/cursos\/([a-z0-9-]+)$/)[1];
// Rola cada imagem até a tela (carregamento sob demanda) e confirma que ela abriu de verdade.
async function loaded(locator) {
  for (const img of await locator.all()) {
    await img.scrollIntoViewIfNeeded();
    await expect.poll(() => img.evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  }
}

// Sair da página com uma imagem ainda chegando interrompe o carregamento, e o Firefox registra essa imagem como
// "corrompida ou truncada" no console. Antes de cada navegação, o teste espera a rede ficar em silêncio: o que
// aparecer no console depois disso é problema da página, não da pressa do teste.
const quiet = page => page.waitForLoadState('networkidle');

test.describe('Capas e thumbnails dos cursos', () => {
  test('Catálogo: cada cartão mostra a capa do próprio curso, inteira, e a capa leva à página certa', async ({ page, app }) => {
    openCatalog(app);
    const problems = watch(page);
    await page.goto(app.origin + '/cursos');
    const cards = page.locator('#courses article');
    await expect(cards).toHaveCount(10);
    for (const card of await cards.all()) {
      const href = await card.locator('h3 a').getAttribute('href');
      const slug = slugOf(href);
      const link = card.locator('a.cover-link');
      await expect(link).toHaveAttribute('href', '/cursos/' + slug);
      const img = link.locator('img.cover');
      await expect(img).toHaveAttribute('src', new RegExp('^/assets/images/courses/' + slug + '/cover-640\\.webp\\?v=[a-f0-9]{10}$'));
      await expect(img).toHaveAttribute('srcset', new RegExp('/' + slug + '/cover\\.webp\\?v=[a-f0-9]{10} 1280w'));
      await expect(img).toHaveAttribute('alt', new RegExp('^' + (await card.locator('h3').textContent()).replace(/[()]/g, '\\$&') + ': .{20,}'));
      expect(await img.evaluate(i => [i.getAttribute('width'), i.getAttribute('height'), getComputedStyle(i).objectFit])).toEqual(['1280', '720', 'cover']);
    }
    // As primeiras capas carregam de imediato; as demais, sob demanda.
    expect(await cards.locator('img.cover').evaluateAll(list => list.map(i => i.loading))).toEqual([...Array(4).fill('eager'), ...Array(6).fill('lazy')]);
    await loaded(cards.locator('img.cover'));
    // Proporção 16:9 preservada, sem distorção.
    const box = await cards.first().locator('img.cover').boundingBox();
    expect(Math.abs(box.width / box.height - 16 / 9)).toBeLessThan(0.02);

    // Favorito não navega e não depende do link da capa.
    const ia = cards.filter({ hasText: 'IA do Zero na Prática' });
    await ia.getByRole('button', { name: 'Favoritar: IA do Zero na Prática' }).click();
    await expect(page).toHaveURL(app.origin + '/cursos');
    await expect(ia.getByRole('button', { name: 'Remover dos favoritos: IA do Zero na Prática' })).toHaveAttribute('aria-pressed', 'true');

    // Clique na capa: mesma aba, página do curso.
    await quiet(page);
    await ia.locator('a.cover-link').click();
    await expect(page).toHaveURL(app.origin + '/cursos/ia-do-zero-na-pratica');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('IA do Zero na Prática');
    await quiet(page);
    await page.goBack();
    // Teclado: Enter sobre a capa focada abre o curso.
    const excel = page.locator('#courses article').filter({ hasText: 'Excel Avançado' }).locator('a.cover-link');
    await excel.focus();
    await expect(excel).toBeFocused();
    await quiet(page);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(app.origin + '/cursos/excel-avancado');
    // O título continua levando ao curso; não existe mais o botão "Conheça o curso".
    await quiet(page);
    await page.goto(app.origin + '/cursos');
    const rota = page.locator('#courses article').filter({ hasText: 'Rota de Transição de Carreira' }).getByRole('link', { name: 'Rota de Transição de Carreira', exact: true });
    await rota.scrollIntoViewIfNeeded();
    await quiet(page);
    await rota.click();
    await expect(page).toHaveURL(app.origin + '/cursos/rota-de-transicao-de-carreira');
    await quiet(page);
    await page.goto(app.origin + '/cursos');
    await expect(page.getByRole('link', { name: /Conheça o curso/ })).toHaveCount(0);
    await expect(page.getByText('Comparar', { exact: true })).toHaveCount(0);
    await quiet(page);
    expect(problems).toEqual([]);
  });

  test('Página de cada curso: thumbnail própria no cartão de inscrição, diferente da capa, carregada com prioridade', async ({ page, app }) => {
    openCatalog(app);
    const problems = watch(page);
    for (const slug of SLUGS) {
      await page.goto(app.origin + '/cursos/' + slug);
      const thumb = page.locator('#course-cover img.cover');
      await expect(thumb).toHaveAttribute('src', new RegExp('^/assets/images/courses/' + slug + '/thumbnail-640\\.webp\\?v='));
      await expect(thumb).not.toHaveAttribute('src', /\/cover/);
      await expect(thumb).toHaveAttribute('loading', 'eager');
      await expect(thumb).toHaveAttribute('fetchpriority', 'high');
      await expect(thumb).toHaveAttribute('alt', /.{20,}/);
      await loaded(thumb);
      // O cartão comercial continua igual: preço e inscrição.
      await expect(page.locator('#course-price')).toContainText('R$ 19,90');
      await expect(page.locator('#course-cta').getByRole('button', { name: /^Comprar/ })).toBeVisible();
      // Fundo cinematográfico com a capa do próprio curso, decorativo (sem texto alternativo).
      await expect(page.locator('#course-backdrop img.cover')).toHaveAttribute('src', new RegExp('/' + slug + '/cover'));
      await expect(page.locator('#course-backdrop img.cover')).toHaveAttribute('alt', '');
      // Relacionados: capas clicáveis dos outros cursos da área.
      for (const rel of await page.locator('#related a.cover-link').all()) {
        const target = slugOf(await rel.getAttribute('href'));
        await expect(rel.locator('img.cover')).toHaveAttribute('src', new RegExp('/' + target + '/cover-640\\.webp'));
      }
    }
    expect(problems).toEqual([]);
  });

  test.describe('Toque', () => {
  test.use({ hasTouch: true });
  test('Página inicial, combos, carrinho e celular usam as capas; toque na capa abre o curso', async ({ page, app }) => {
    openCatalog(app);
    const problems = watch(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.origin + '/');
    const shelf = page.locator('#vitrine article img.cover');
    await expect(shelf).toHaveCount(10);
    await loaded(shelf);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.locator('#presets .preset-covers img.cover')).toHaveCount(9);
    await page.locator('#vitrine article').filter({ hasText: 'Automações Sem Código' }).locator('a.cover-link').tap();
    await expect(page).toHaveURL(app.origin + '/cursos/automacoes-sem-codigo');
    await page.locator('#course-cta').getByRole('button', { name: /^Comprar/ }).click();
    await expect(page).toHaveURL(app.origin + '/cursos/automacoes-sem-codigo');
    await page.locator('#cart-link').click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await expect(page.locator('#cart-summary .thumb img.cover')).toHaveAttribute('src', /\/automacoes-sem-codigo\/cover-640\.webp/);
    await expect(page.locator('#cart-summary .thumb img.cover')).toHaveAttribute('alt', '');
    await page.goto(app.origin + '/combos');
    await loaded(page.locator('[data-builder="combos"] .pick-list img.cover').first());
    expect(problems).toEqual([]);
  });
  });

  test('Arquivo indisponível: a ilustração própria entra no lugar, sem imagem quebrada e com nome acessível', async ({ page, app }) => {
    openCatalog(app);
    await page.route('**/assets/images/courses/excel-basico/**', route => route.fulfill({ status: 404, body: '' }));
    await page.goto(app.origin + '/cursos');
    const card = page.locator('#courses article').filter({ hasText: 'Excel Básico' });
    await card.scrollIntoViewIfNeeded();
    const art = card.locator('a.cover-link svg.cover');
    await expect(art).toHaveAttribute('role', 'img');
    await expect(art).toHaveAttribute('aria-label', /^Excel Básico/);
    await expect(card.locator('a.cover-link img')).toHaveCount(0);
    await card.locator('a.cover-link').click();
    await expect(page).toHaveURL(app.origin + '/cursos/excel-basico');
    await expect(page.locator('#course-cover svg.cover')).toHaveCount(1);
  });
});
