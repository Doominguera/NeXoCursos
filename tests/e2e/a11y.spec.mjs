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

test('Acessibilidade do combo montado, do carrinho e do aviso de combo', async ({ page, app }) => {
  openCatalog(app);
  await page.goto(app.origin + '/combos');
  await page.getByRole('button', { name: 'Adicionar: IA do Zero na Prática' }).click();
  await page.getByRole('button', { name: 'Adicionar: Excel Básico — Domínio da Rotina sem Medo de Errar' }).click();
  await expect(page.locator('#combo-summary .cart-upsell')).toBeVisible();
  await audit(page, 'combo montado');
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Quero começar: Rota de Transição de Carreira' }).click();
  await expect(page.locator('#cart-note')).toBeVisible();
  await audit(page, 'aviso de combo no catálogo');
  await page.goto(app.origin + '/carrinho');
  await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(3);
  await audit(page, 'carrinho com cursos');
});

test('Acessibilidade do comparador de cursos aberto', async ({ page, app }) => {
  await page.goto(app.origin + '/cursos');
  await page.getByLabel('Comparar IA do Zero na Prática').check();
  await page.getByLabel('Comparar Automações Sem Código (No-Code)').check();
  await page.locator('#compare-tray').getByRole('button', { name: 'Comparar' }).click();
  await expect(page.locator('#compare-dialog')).toBeVisible();
  await audit(page, 'comparador');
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
