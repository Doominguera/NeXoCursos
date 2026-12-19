import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';
import { seedPreview, previewData } from './avaliacoes-ia-seed.mjs';

// Prévia de avaliações criadas por IA (18/12/2026): desde 19/12/2026 ela não aparece em nenhuma página pública. Cada
// curso tem uma única seção, "Avaliações dos alunos", só com avaliações reais. A gestão só consulta os registros
// guardados e não consegue mais ligar a prévia.
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const avg = c => two(c.avaliacoes.reduce((s, r) => s + r.nota, 0) / c.avaliacoes.length);

test('Páginas dos cursos: uma única seção "Avaliações dos alunos", sem a prévia, mesmo com a prévia marcada como ligada no banco', async ({ page, app }) => {
  openCatalog(app);
  seedPreview(app, true);
  const asked = [];
  page.on('request', r => { if (/avaliacoes-ia\.js|\/api\/v1\/reviews\/previa/.test(r.url())) asked.push(r.url()); });
  for (const path of ['/cursos/excel-basico', '/curso?c=ia-do-zero-na-pratica']) {
    await page.goto(app.origin + path);
    await expect(page.locator('#course-title')).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Um único título de seção sobre avaliações: "Avaliações dos alunos".
    await expect(page.getByRole('heading', { name: /avalia/i, level: 2 })).toHaveText(['Avaliações dos alunos']);
    await expect(page.locator('section#avaliacoes')).toHaveCount(1);
    await expect(page.locator('#avaliacoes-ia, [data-ia-reviews], .iar-card')).toHaveCount(0);
    await expect(page.getByText('criadas por inteligência artificial')).toHaveCount(0);
    for (const r of previewData.cursos[0].avaliacoes.slice(0, 3)) await expect(page.getByText(r.nome, { exact: true })).toHaveCount(0);
  }
  expect(asked).toEqual([]);
  // Arquivos e rotas antigos: o script saiu do site e a vitrine responde desligada, sem fotos.
  expect((await page.request.get(app.origin + '/avaliacoes-ia.js')).status()).toBe(404);
  expect(await (await page.request.get(app.origin + '/api/v1/reviews/previa?curso=excel-basico')).json()).toEqual({ active: false });
  const id = app.sql.prepare('SELECT id FROM review_previews LIMIT 1').get().id;
  expect((await page.request.get(app.origin + '/api/v1/reviews/previa/foto/' + id)).status()).toBe(404);
});

test('Gestão: consulta dos 120 registros guardados, quantidade e média por curso, filtros e fotos, sem botão para ligar a prévia', async ({ page, app }) => {
  openCatalog(app);
  seedPreview(app, false);
  await enter(page, app, 'gestao#cursos/previa', app.admin);
  const panel = page.locator('.admin-panel[data-panel="cursos/previa"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#iaState')).toContainText('Fora do site: nenhuma página pública mostra estes registros.');
  await expect(page.locator('#iaState')).toContainText('120 registros guardados');
  await expect(panel.getByText('Eles não aparecem em nenhuma página pública')).toBeVisible();
  await expect(panel.getByRole('button', { name: /Ligar a prévia|Desligar a prévia/ })).toHaveCount(0);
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
  // Ligar pela API também é recusado.
  const on = await page.request.post(app.origin + '/api/v1/admin/reviews/previa/ativar', { data: { ativa: true }, headers: { Origin: app.origin } });
  expect(on.status()).toBe(410);
  expect(await (await page.request.get(app.origin + '/api/v1/reviews/previa?curso=excel-basico')).json()).toEqual({ active: false });
  // As avaliações reais ficam na aba própria.
  await expect(panel.getByRole('link', { name: 'Avaliações dos alunos' })).toHaveAttribute('href', '#cursos/opinioes');
});
