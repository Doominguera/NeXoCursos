// Prioridade 20 no navegador: painel comercial (dez indicadores, "Sem dados" separado de zero, filtros, comparação,
// definição de cada indicador e CSV com os mesmos filtros) e funil sem eventos repetidos ao recarregar a página.
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };

test('Painel comercial: dez indicadores, sem dados ≠ zero, filtros, definição e CSV; cabe em 360, 768 e 1440 px', async ({ page, app }) => {
  openCatalog(app);
  await enter(page, app, 'gestao#vendas/painel', app.admin);
  const grid = page.locator('#cmGrid');
  await expect(grid.locator('.cm-card')).toHaveCount(10);
  await expect(grid.locator('.cm-card[data-key="ticket"] .cm-value')).toHaveText('Nenhum pedido pago no período');
  await expect(grid.locator('.cm-card[data-key="satisfacao"] .cm-value')).toHaveText('Sem avaliações no período');
  await expect(grid.locator('.cm-card[data-key="recorrente"] .cm-value')).toContainText('Não aplicável');
  await expect(page.locator('#cmMeta')).toContainText(/Período: \d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4} · comparação com/);
  // Definição do indicador ao abrir "Como é calculado".
  const conv = grid.locator('.cm-card[data-key="conversao"]');
  await conv.getByText('Como é calculado').click();
  await expect(conv).toContainText('Fórmula: Pedidos pagos no período ÷ visualizações de páginas de curso no período × 100.');
  // Uma visualização registrada (cliente real, canal busca) e o filtro de canal.
  await page.evaluate(() => fetch('/api/v1/funnel', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event: 'view', slug: 'excel-basico', canal: 'busca' }) }));
  await page.locator('#cmChannel').selectOption('busca');
  await page.locator('#cmApply').click();
  await expect(conv.locator('.cm-value')).toHaveText('0,0%');
  await expect(grid.locator('.cm-card[data-key="mais_vistos"] .cm-value')).toHaveText('1');
  await expect(page.locator('#cmMeta')).toContainText('Busca');
  await expect(page.locator('#cmCsv')).toHaveAttribute('href', /\/api\/v1\/admin\/comercial\.csv\?de=\d{4}-\d{2}-\d{2}&ate=\d{4}-\d{2}-\d{2}&canal=busca$/);
  const csv = await page.evaluate(href => fetch(href).then(r => r.text()), await page.locator('#cmCsv').getAttribute('href'));
  expect(csv).toContain('Taxa de conversão;0,0%');
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    if (width === 1440) await shot(page, 'gestao-painel-comercial');
  }
});

test('Funil: recarregar a página do curso não conta outra visualização na mesma sessão', async ({ page, app }) => {
  openCatalog(app);
  const views = [];
  page.on('request', r => { if (r.url().endsWith('/api/v1/funnel') && r.method() === 'POST') views.push(JSON.parse(r.postData())); });
  await page.goto(app.origin + '/cursos/excel-basico');
  await expect.poll(() => views.filter(v => v.event === 'view').length).toBe(1);
  await page.reload();
  await page.goto(app.origin + '/cursos/excel-avancado');
  await page.goto(app.origin + '/cursos/excel-basico');
  await expect.poll(() => views.filter(v => v.event === 'view').length).toBe(2);
  expect(views.filter(v => v.event === 'view').map(v => v.slug)).toEqual(['excel-basico', 'excel-avancado']);
  // Primeira visita sem página de origem: acesso direto.
  expect(views[0].canal).toBe('direto');
  expect(app.sql.prepare("SELECT sum(n) AS n FROM funnel_daily WHERE slug='excel-basico' AND event='view'").get().n).toBe(1);
});
