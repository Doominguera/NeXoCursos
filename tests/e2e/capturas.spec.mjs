import { test, expect, enter } from './fixture.mjs';

// Capturas para avaliação humana da jornada de inscrição. Só roda com NEXO_SHOTS=<pasta>; não é teste de regressão.
const dir = process.env.NEXO_SHOTS;
const sizes = { desktop: { width: 1366, height: 900 }, celular: { width: 390, height: 844 } };
const inDays = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

test.describe('Capturas da jornada de inscrição', () => {
  test.skip(!dir, 'Defina NEXO_SHOTS para gerar as capturas');
  test.skip(({ browserName }) => browserName !== 'chromium', 'Capturas só no Chromium');
  test.setTimeout(120000);

  for (const [label, viewport] of Object.entries(sizes)) {
    test('Capturas ' + label, async ({ page, app }) => {
      await page.setViewportSize(viewport);
      const shot = (name, full = true) => page.screenshot({ path: `${dir}/${label}-${name}.png`, fullPage: full });
      // Oferta fictícia de homologação só no banco local de testes, para mostrar o fluxo completo.
      await enter(page, app, 'gestao', app.admin.code);
      await expect(page.locator('#catalogRows tr')).toHaveCount(10);
      await page.getByRole('button', { name: /^Editar Excel Intermediário/ }).click();
      const editor = page.locator('#catalogForm');
      await editor.getByLabel('Preço regular (R$)').fill('199,90');
      await editor.getByLabel('Preço promocional (R$)').fill('29,90');
      await editor.getByLabel('Término da promoção').fill(inDays(10));
      await editor.getByLabel('Versão vendável').selectOption({ index: 1 });
      await editor.getByLabel('Inscrições abertas').check();
      await page.getByRole('button', { name: 'Salvar rascunho' }).click();
      await expect(page.locator('#catalogStatus')).toContainText('Rascunho salvo');
      await editor.scrollIntoViewIfNeeded();
      await editor.screenshot({ path: `${dir}/${label}-gestao-precos.png` });
      page.once('dialog', d => d.accept());
      await page.getByRole('button', { name: 'Publicar' }).click();
      await expect(page.locator('#catalogStatus')).toContainText('publicado');
      await page.locator('#ofertas').screenshot({ path: `${dir}/${label}-gestao-ofertas.png` });
      await page.locator('#simulador').screenshot({ path: `${dir}/${label}-gestao-simulador.png` });
      const f = page.locator('#couponForm');
      await f.getByLabel('Código').fill('BOASVINDAS');
      await f.getByLabel('Valor', { exact: true }).fill('10');
      await f.getByLabel('Fim').fill(inDays(30));
      await page.getByRole('button', { name: 'Criar cupom' }).click();
      await expect(page.locator('#couponRows')).toContainText('BOASVINDAS');
      await page.locator('#commerce').screenshot({ path: `${dir}/${label}-gestao-campanhas.png` });
      await page.locator('#funil').screenshot({ path: `${dir}/${label}-gestao-funil.png` });
      await page.context().clearCookies();

      await page.goto(app.origin + '/'); await shot('inicio');
      await page.goto(app.origin + '/cursos'); await shot('catalogo');
      await page.locator('#courses').screenshot({ path: `${dir}/${label}-cards.png` });
      await page.goto(app.origin + '/curso?c=excel-intermediario'); await shot('curso', false); await shot('curso-completo');
      await page.locator('#programa').screenshot({ path: `${dir}/${label}-programa.png` });
      await page.locator('#certificado').screenshot({ path: `${dir}/${label}-certificado.png` });
      await page.locator('#investimento').screenshot({ path: `${dir}/${label}-investimento.png` });
      await page.goto(app.origin + '/cadastro'); await shot('cadastro');

      await enter(page, app, 'student', app.student.code);
      await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
      await page.goto(app.origin + '/cursos');
      await page.locator('#courses article').filter({ hasText: 'Excel Intermediário' }).getByRole('link', { name: 'Inscrever-se' }).click();
      await expect(page.locator('#co-pay')).toBeVisible();
      await page.getByLabel(/Cupom de desconto/).fill('boasvindas');
      await page.getByRole('button', { name: 'Aplicar' }).click();
      await expect(page.locator('#coupon-msg')).toContainText('Cupom aplicado');
      await shot('checkout');
      await page.getByRole('button', { name: 'Gerar Pix' }).click();
      await expect(page.locator('#co-code')).toHaveValue(/SEM-VALOR/);
      await shot('pix');
      expect((await app.confirm()).status).toBe(204);
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
      await shot('confirmacao');
    });
  }
});
