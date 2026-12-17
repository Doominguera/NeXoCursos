import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter, openPanel } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  // Espera transições e animações de entrada terminarem: o contraste é medido no estado final.
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => null))));
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}

for (const path of ['/', '/cursos', '/combos', '/carrinho', '/cursos/excel-avancado', '/curso?c=excel-avancado', '/sobre', '/como-funciona', '/avaliacoes', '/duvidas',
  '/contato', '/privacidade', '/termos', '/certificado', '/student', '/gestao', '/inexistente',
  '/entrar', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/confirmar-email', '/checkout?versao=x', '/acesso-homologacao']) {
  test(`Acessibilidade WCAG 2.2 AA sem falhas graves em ${path}`, async ({ page, app }) => {
    await page.goto(app.origin + path);
    await expect(page.locator('h1')).toBeVisible();
    await audit(page, path);
  });
}

test('Acessibilidade do montador de combo, do carrinho e do botão Comprar', async ({ page, app }) => {
  openCatalog(app);
  await page.goto(app.origin + '/combos');
  const builder = page.locator('[data-builder="combos"]');
  await page.locator('#mod-3').click();
  await builder.getByRole('checkbox', { name: /IA do Zero na Prática/ }).check();
  await builder.getByRole('checkbox', { name: /Excel Básico/ }).check();
  await expect(builder.locator('[data-builder-status]')).toHaveText('Você selecionou 2 de 3 cursos.');
  await audit(page, 'combo montado');
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Comprar: Rota de Transição de Carreira' }).click();
  await expect(page).toHaveURL(app.origin + '/carrinho');
  await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(3);
  await audit(page, 'carrinho com cursos');
  await page.goto(app.origin + '/');
  await page.locator('#home-mod-2').click();
  await expect(page.locator('[data-builder="home"] [data-pick-area]')).toBeVisible();
  await audit(page, 'montador na página inicial');
});

test('Acessibilidade sem falhas graves com sessão do aluno e da gestão', async ({ page, app, browser, browserName }) => {
  await enter(page, app, 'student', app.student);
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
  await audit(page, 'aluno autenticado');
  const context = await browser.newContext({ locale: 'pt-BR' });
  const staff = await context.newPage();
  try {
    await enter(staff, app, 'gestao#cursos-ofertas', app.admin);
    await expect(staff.locator('#management')).toBeVisible();
    await audit(staff, 'gestão autenticada');
    await expect(staff.locator('#catalogRows tr')).toHaveCount(10);
    await staff.getByRole('button', { name: /^Editar Excel Avançado/ }).click();
    await expect(staff.locator('#catalogHistory')).toContainText('Sem alterações registradas.');
    await audit(staff, 'editor de ofertas');
    await openPanel(staff, 'Avaliações');
    await staff.locator('#samplesCreate').click();
    await expect(staff.locator('#samplesStatus')).toContainText('avaliações sintéticas');
    await staff.goto(app.origin + '/avaliacoes?amostra=1');
    await expect(staff.locator('.sample-banner')).toBeVisible();
    await audit(staff, 'avaliações com amostras');
  } finally { await context.close(); }
});
