import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter } from './fixture.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}

for (const path of ['/', '/cursos', '/curso?c=excel-avancado', '/sobre', '/faq', '/contato', '/privacidade', '/termos', '/certificado', '/admin', '/student', '/gestao', '/inexistente',
  '/entrar', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/confirmar-email', '/checkout?versao=x', '/acesso-homologacao']) {
  test(`Acessibilidade WCAG 2.2 AA sem falhas graves em ${path}`, async ({ page, app }) => {
    await page.goto(app.origin + path);
    await expect(page.locator('h1')).toBeVisible();
    await audit(page, path);
  });
}

test('Acessibilidade do comparador de cursos aberto', async ({ page, app }) => {
  await page.goto(app.origin + '/cursos');
  await page.getByLabel('Comparar IA do Zero na Prática').check();
  await page.getByLabel('Comparar Automações Sem Código (No-Code)').check();
  await page.locator('#compare-tray').getByRole('button', { name: 'Comparar' }).click();
  await expect(page.locator('#compare-dialog')).toBeVisible();
  await audit(page, 'comparador');
});

test('Acessibilidade sem falhas graves com sessão do aluno e da gestão', async ({ page, app, browser, browserName }) => {
  // O cookie de sessão é __Host- e Secure. O WebKit não o guarda em http://127.0.0.1; a homologação usa HTTPS.
  test.skip(browserName === 'webkit', 'Sessão Secure exige HTTPS no servidor local de testes');
  await enter(page, app, 'student', app.student.code);
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
  await audit(page, 'aluno autenticado');
  const context = await browser.newContext({ locale: 'pt-BR' });
  const staff = await context.newPage();
  try {
    await enter(staff, app, 'gestao', app.admin.code);
    await expect(staff.locator('#management')).toBeVisible();
    await audit(staff, 'gestão autenticada');
    await expect(staff.locator('#catalogRows tr')).toHaveCount(10);
    await staff.getByRole('button', { name: /^Editar Excel Avançado/ }).click();
    await expect(staff.locator('#catalogHistory')).toContainText('Sem alterações registradas.');
    await audit(staff, 'editor de ofertas');
  } finally { await context.close(); }
});
