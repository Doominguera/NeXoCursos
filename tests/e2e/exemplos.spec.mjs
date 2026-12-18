import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixture.mjs';

// Prévia das avaliações de exemplo (somente homologação, ligada por configuração explícita).
const data = JSON.parse(readFileSync(new URL('../../apps/public/exemplos/avaliacoes.json', import.meta.url), 'utf8'));
const all = data.cursos.flatMap(c => c.avaliacoes.map(r => ({ ...r, curso: c.titulo })));
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mean = list => list.reduce((s, r) => s + r.nota, 0) / list.length;
const NOTICE = 'Avaliações de exemplo · Perfis e relatos criados para testes, com retratos gerados por IA';
const on = app => { app.env.REVIEWS_PREVIEW = 'on'; };
const section = page => page.locator('#exemplos');
const cards = page => page.locator('#ex-lista .ex-card');
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('Com a prévia desligada, o site segue no estado sem avaliações', async ({ page, app }) => {
  for (const path of ['/avaliacoes', '/cursos/excel-basico', '/', '/cursos']) {
    await page.goto(app.origin + path);
    if (path !== '/cursos') await expect(page.locator('.reviews-empty').first()).toBeVisible();
    else await expect(page.locator('#courses article.course').first()).toBeVisible();
    await expect(page.locator('#exemplos, .ex-card, .ex-rating, .ex-notice')).toHaveCount(0);
    await expect(page.getByText('Avaliações de exemplo')).toHaveCount(0);
  }
});

test('Lista de exemplos: aviso, médias, filtros combinados, busca, limpar e "Carregar mais"', async ({ page, app }) => {
  on(app);
  await page.goto(app.origin + '/avaliacoes');
  await expect(section(page).getByRole('heading', { name: 'Avaliações de exemplo', exact: true })).toBeVisible();
  await expect(section(page).getByRole('note')).toHaveText(NOTICE);
  // As avaliações reais continuam separadas, no estado sem avaliações.
  await expect(page.locator('[data-reviews="page"] .reviews-empty')).toBeVisible();
  await expect(section(page).locator('.ex-score strong')).toHaveText(two(mean(all)));
  await expect(section(page).locator('.ex-score')).toContainText('Média geral de exemplo · 120 avaliações de exemplo');
  await expect(section(page).locator('.ex-dist li')).toHaveText(['5 estrelas' + all.filter(r => r.nota === 5).length, '4 estrelas' + all.filter(r => r.nota === 4).length]);
  await expect(section(page).getByRole('status')).toHaveText('120 avaliações de exemplo');
  // Doze por vez: os demais retratos não são carregados antes de "Carregar mais".
  await expect(cards(page)).toHaveCount(12);
  await expect(section(page).locator('.ex-photo img')).toHaveCount(12);
  await expect(section(page).locator('.ex-pos')).toHaveText('Mostrando 12 de 120');
  await section(page).getByRole('button', { name: 'Carregar mais' }).click();
  await expect(cards(page)).toHaveCount(24);
  // Cada cartão: retrato com espaço reservado, nome, idade, cidade/UF, nota acessível, relato completo e curso de origem.
  const first = all[0], card = cards(page).first();
  await expect(card.locator('.ex-who strong')).toHaveText(first.nome);
  await expect(card.locator('.ex-who span')).toHaveText(`${first.idade} anos · ${first.cidade}/${first.uf}`);
  await expect(card.getByRole('img', { name: first.nota + ' de 5 estrelas' })).toBeVisible();
  await expect(card.locator('.ex-text')).toHaveText(first.comentario);
  await expect(card.getByRole('link', { name: first.curso })).toHaveAttribute('href', '/cursos/' + first.curso_slug);
  await expect(card.locator('.ex-photo img')).toHaveAttribute('width', '204');
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => card.locator('.ex-photo img').evaluate(i => i.complete ? [i.naturalWidth, i.naturalHeight] : null)).toEqual([204, 204]);
  // Filtro por curso: a média do curso vem de todas as notas dele e não muda com a nota, a busca ou a página.
  const excel = data.cursos.find(c => c.slug === 'excel-basico');
  await section(page).getByLabel('Curso', { exact: true }).selectOption('excel-basico');
  await expect(section(page).getByRole('status')).toHaveText(`${excel.avaliacoes.length} avaliações de exemplo de ${excel.titulo}`);
  await expect(section(page).getByRole('note')).toHaveText(NOTICE);
  const courseBox = section(page).locator('.ex-course-avg');
  await expect(courseBox).toContainText(two(mean(excel.avaliacoes)));
  await expect(courseBox).toContainText(`Média de exemplo do curso · ${excel.avaliacoes.length} avaliações de exemplo`);
  await expect(cards(page)).toHaveCount(12);
  expect(await cards(page).evaluateAll(list => list.every(c => c.dataset.curso === 'excel-basico'))).toBe(true);
  await section(page).getByRole('button', { name: 'Carregar mais' }).click();
  await expect(cards(page)).toHaveCount(excel.avaliacoes.length);
  await expect(section(page).getByRole('button', { name: 'Carregar mais' })).toBeHidden();
  await expect(courseBox).toContainText(two(mean(excel.avaliacoes)));
  const fours = excel.avaliacoes.filter(r => r.nota === 4);
  await section(page).getByLabel('Nota', { exact: true }).selectOption('4');
  await expect(cards(page)).toHaveCount(fours.length);
  await expect(section(page).getByRole('status')).toHaveText(`${fours.length} avaliações de exemplo de ${excel.titulo} com os filtros aplicados`);
  await expect(courseBox).toContainText(two(mean(excel.avaliacoes)));
  await expect(section(page).locator('.ex-filtered')).toHaveText(`Média dos resultados filtrados: 4,00 (${fours.length} avaliações de exemplo)`);
  await expect(page).toHaveURL(/\/avaliacoes\?curso=excel-basico&nota=4#exemplos$/);
  // Busca por nome, cidade ou palavra (sem diferenciar acentos), combinada com os demais filtros.
  await section(page).getByLabel('Buscar por palavra, nome ou cidade').fill(fours[0].nome.split(' ')[0].toUpperCase());
  await expect(cards(page)).toHaveCount(fours.filter(r => r.nome.startsWith(fours[0].nome.split(' ')[0])).length);
  await section(page).getByLabel('Buscar por palavra, nome ou cidade').fill('sem resultado xyz');
  await expect(section(page).getByText('Nenhuma avaliação de exemplo encontrada')).toBeVisible();
  await expect(section(page).getByRole('status')).toHaveText(`0 avaliações de exemplo de ${excel.titulo} com os filtros aplicados`);
  await expect(section(page).getByRole('note')).toHaveText(NOTICE);
  await section(page).locator('.ex-empty').getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(section(page).getByRole('status')).toHaveText('120 avaliações de exemplo');
  await expect(section(page).getByLabel('Curso', { exact: true })).toHaveValue('');
  await expect(cards(page)).toHaveCount(12);
  const city = all.find(r => r.cidade === 'Recife');
  await section(page).getByLabel('Buscar por palavra, nome ou cidade').fill('recife');
  await expect(cards(page)).toHaveCount(all.filter(r => (r.nome + r.cidade + r.uf + r.comentario + r.curso).toLowerCase().includes('recife')).length);
  await expect(section(page).getByText(city.nome)).toBeVisible();
  // A relação por curso aplica o filtro do curso escolhido.
  const last = data.cursos.at(-1);
  await section(page).getByRole('button', { name: new RegExp('^' + last.titulo.slice(0, 14)) }).click();
  await expect(section(page).getByLabel('Curso', { exact: true })).toHaveValue(last.slug);
  await expect(cards(page)).toHaveCount(last.avaliacoes.length);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).include('#exemplos').analyze();
  expect(violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)).toEqual([]);
});

test('Página de cada curso: só os exemplos do curso, média, três relatos e a lista completa já filtrada', async ({ page, app }) => {
  on(app);
  for (const c of data.cursos) {
    await page.goto(app.origin + '/cursos/' + c.slug);
    const box = section(page);
    await expect(box.getByRole('note')).toHaveText(NOTICE);
    await expect(box.locator('.ex-avg strong')).toHaveText(two(mean(c.avaliacoes)));
    await expect(box.locator('.ex-avg')).toContainText(`Média de exemplo · ${c.avaliacoes.length} avaliações de exemplo deste curso`);
    await expect(box.locator('.ex-card')).toHaveCount(3);
    expect(await box.locator('.ex-card').evaluateAll(list => list.map(x => x.dataset.id))).toEqual(c.avaliacoes.slice(0, 3).map(r => r.id));
    await expect(box.locator('.ex-card .ex-text')).toHaveText(c.avaliacoes.slice(0, 3).map(r => r.comentario));
    // Sem dados estruturados de avaliação: os exemplos não entram no SEO.
    expect(await page.locator('script[type="application/ld+json"]').evaluateAll(list => list.some(s => /AggregateRating|"Review"|ratingValue/.test(s.textContent)))).toBe(false);
    await box.getByRole('link', { name: 'Ver todas as avaliações' }).click();
    await expect(page).toHaveURL(new RegExp('/avaliacoes\\?curso=' + c.slug + '#exemplos$'));
    await expect(section(page).getByLabel('Curso', { exact: true })).toHaveValue(c.slug);
    await expect(section(page).getByRole('status')).toHaveText(`${c.avaliacoes.length} avaliações de exemplo de ${c.titulo}`);
    await expect(section(page).locator('.ex-course-avg')).toContainText(two(mean(c.avaliacoes)));
  }
  // Ao abrir um curso pela lista e voltar, o curso selecionado e os itens carregados são preservados.
  await section(page).getByLabel('Nota', { exact: true }).selectOption('5');
  const chosen = await section(page).getByLabel('Curso', { exact: true }).inputValue();
  await cards(page).first().getByRole('link').click();
  await expect(page).toHaveURL(new RegExp('/cursos/' + chosen + '$'));
  // Voltar pelo histórico do navegador (como o botão Voltar).
  await page.evaluate(() => history.back());
  await page.waitForURL(url => url.pathname === '/avaliacoes');
  await expect(section(page).getByLabel('Curso', { exact: true })).toHaveValue(chosen);
  await expect(section(page).getByLabel('Nota', { exact: true })).toHaveValue('5');
  await expect(section(page).getByRole('note')).toHaveText(NOTICE);
});

test('Catálogo e página inicial: nota isolada como "Média de exemplo" e espaço de avaliações reaproveitado', async ({ page, app }) => {
  on(app);
  await page.goto(app.origin + '/cursos');
  await expect(page.locator('#courses article.course')).toHaveCount(10);
  await expect(page.locator('#courses .ex-rating')).toHaveCount(10);
  for (const c of data.cursos) {
    const card = page.locator('#courses article.course').filter({ has: page.locator(`h3 a[href$="/cursos/${c.slug}"]`) });
    await expect(card.locator('.ex-rating')).toHaveText(two(mean(c.avaliacoes)) + 'Média de exemplo');
    await expect(card.getByRole('img', { name: `Média de exemplo: ${two(mean(c.avaliacoes))} de 5 estrelas` })).toBeVisible();
  }
  // Ao filtrar o catálogo, os cartões redesenhados continuam com a média do próprio curso.
  await page.getByLabel('Área').selectOption('Excel');
  await expect(page.locator('#courses article.course')).toHaveCount(3);
  await expect(page.locator('#courses .ex-rating')).toHaveCount(3);
  await page.goto(app.origin + '/');
  const box = section(page);
  await expect(box.getByRole('note')).toHaveText(NOTICE);
  await expect(box.locator('.ex-avg')).toContainText(two(mean(all)) + 'Média de exemplo · 120 avaliações de exemplo');
  await expect(box.locator('.ex-card')).toHaveCount(3);
  await expect(box.getByRole('link', { name: 'Ver todas as avaliações' })).toHaveAttribute('href', '/avaliacoes#exemplos');
  await expect(page.locator('[data-reviews="home"] .reviews-empty')).toBeVisible();
  // As áreas de compra, entrada e certificado não recebem nada da prévia.
  for (const path of ['/carrinho', '/entrar', '/certificado', '/combos']) {
    await page.goto(app.origin + path);
    await expect(page.locator('#exemplos, .ex-rating, .ex-notice')).toHaveCount(0);
  }
});

test('Os 120 retratos respondem, e um retrato que falha dá lugar às iniciais', async ({ page, app }) => {
  on(app);
  for (const r of all) {
    const res = await page.request.get(app.origin + '/exemplos/' + r.foto);
    expect(res.status(), r.foto).toBe(200);
    expect(res.headers()['content-type']).toBe('image/webp');
  }
  const broken = all[1];
  await page.route('**/exemplos/' + broken.foto, route => route.fulfill({ status: 404, body: '' }));
  await page.goto(app.origin + '/avaliacoes');
  const card = page.locator(`.ex-card[data-id="${broken.id}"]`);
  // O retrato só é pedido quando o cartão se aproxima da tela (carregamento sob demanda).
  await card.scrollIntoViewIfNeeded();
  await expect(card.locator('.ex-photo.no-photo .ex-initials')).toHaveText(broken.nome.split(' ')[0][0] + broken.nome.split(' ').at(-1)[0]);
  await expect(card.locator('.ex-photo img')).toHaveCount(0);
  expect(await card.locator('.ex-photo').evaluate(e => [e.offsetWidth, e.offsetHeight])).toEqual([56, 56]);
});

for (const [width, columns] of [[360, 1], [768, 2], [1440, 3]]) {
  test(`Layout em ${width} px: ${columns} coluna(s), sem rolagem horizontal e com "Ler mais" quando o relato não cabe`, async ({ page, app }) => {
    on(app);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(app.origin + '/avaliacoes');
    await expect(cards(page)).toHaveCount(12);
    expect(await cards(page).evaluateAll(list => new Set(list.map(c => Math.round(c.getBoundingClientRect().left))).size)).toBe(columns);
    expect(await overflow(page)).toBe(0);
    if (width === 360) {
      // Relato longo recolhido: "Ler mais" mostra o texto inteiro e "Mostrar menos" recolhe de novo, sem perder conteúdo.
      const more = cards(page).locator('.ex-more:not([hidden])').first();
      await expect(more).toHaveText('Ler mais');
      const text = more.locator('xpath=preceding-sibling::p[1]');
      const full = await text.textContent();
      const closed = await text.evaluate(e => e.clientHeight);
      await more.focus();
      await page.keyboard.press('Enter');
      await expect(more).toHaveText('Mostrar menos');
      await expect(more).toHaveAttribute('aria-expanded', 'true');
      expect(await text.evaluate(e => e.clientHeight)).toBeGreaterThan(closed);
      await expect(text).not.toHaveClass(/clamp/);
      await page.keyboard.press('Enter');
      await expect(more).toHaveText('Ler mais');
      expect(await text.textContent()).toBe(full);
      // A relação por curso abre recolhida no celular.
      await expect(section(page).locator('.ex-by-course')).not.toHaveAttribute('open', '');
    }
    for (const path of ['/cursos/excel-avancado', '/cursos', '/']) {
      await page.goto(app.origin + path);
      await expect(page.locator('.ex-rating, #exemplos').first()).toBeVisible();
      expect(await overflow(page), path).toBe(0);
    }
    await page.goto(app.origin + '/cursos/excel-avancado');
    await expect(section(page).locator('.ex-card')).toHaveCount(3);
    expect(await section(page).locator('.ex-card').evaluateAll(list => new Set(list.map(c => Math.round(c.getBoundingClientRect().left))).size)).toBe(columns);
  });
}
