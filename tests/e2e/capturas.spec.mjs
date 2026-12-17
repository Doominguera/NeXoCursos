import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Capturas para avaliação humana da jornada de inscrição. Só roda com NEXO_SHOTS=<pasta>; não é teste de regressão.
const dir = process.env.NEXO_SHOTS;
const sizes = { desktop: { width: 1366, height: 900 }, celular: { width: 390, height: 844 } };

test.describe('Capturas da jornada de inscrição', () => {
  test.skip(!dir, 'Defina NEXO_SHOTS para gerar as capturas');
  test.skip(({ browserName }) => browserName !== 'chromium', 'Capturas só no Chromium');
  test.setTimeout(180000);

  for (const [label, viewport] of Object.entries(sizes)) {
    test('Capturas ' + label, async ({ page, app }) => {
      openCatalog(app);
      await page.setViewportSize(viewport);
      const shot = (name, full = true) => page.screenshot({ path: `${dir}/${label}-${name}.png`, fullPage: full });
      const part = (sel, name) => page.locator(sel).screenshot({ path: `${dir}/${label}-${name}.png` });

      await page.goto(app.origin + '/'); await shot('inicio');
      await page.goto(app.origin + '/cursos'); await shot('catalogo');
      await part('#courses', 'cards');
      await page.goto(app.origin + '/combos'); await shot('combos');
      await part('.mods', 'modalidades');
      await part('#presets', 'combos-recomendados');
      await page.goto(app.origin + '/curso?c=excel-intermediario'); await shot('curso', false); await shot('curso-completo');
      await part('#programa', 'programa');
      await part('#certificado', 'certificado');
      await part('#investimento', 'investimento');
      await page.goto(app.origin + '/cadastro'); await shot('cadastro');

      // Visitante monta o combo; depois entra como aluno e conclui.
      await page.goto(app.origin + '/combos');
      await page.getByRole('button', { name: 'Adicionar: Excel Intermediário — Análise de Dados e Produtividade Corporativa' }).click();
      await expect(page.locator('#combo-summary')).toContainText('Que tal aprender ainda mais?');
      await shot('combo-1-curso', false);
      await page.getByRole('button', { name: 'Adicionar: Automações Sem Código (No-Code)' }).click();
      await page.getByRole('button', { name: 'Adicionar: Criando seu Próprio Assistente de Trabalho' }).click();
      await expect(page.locator('#combo-summary')).toContainText('melhor custo-benefício');
      await page.locator('#escolha').scrollIntoViewIfNeeded();
      await shot('combo-3-cursos', false);
      await page.goto(app.origin + '/carrinho'); await shot('carrinho');
      await page.goto(app.origin + '/sobre');
      if (label === 'celular') await shot('barra-carrinho', false);

      await enter(page, app, 'student', app.student.code);
      await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
      await page.goto(app.origin + '/carrinho');
      await page.locator('#cart-summary').getByRole('link', { name: 'Concluir inscrição' }).click();
      await expect(page.locator('#co-pay')).toBeVisible();
      await shot('checkout');
      await page.getByRole('button', { name: 'Gerar Pix' }).click();
      await expect(page.locator('#co-code')).toHaveValue(/SEM-VALOR/);
      await shot('pix');
      expect((await app.confirm()).status).toBe(204);
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
      await shot('confirmacao');
      await page.goto(app.origin + '/student');
      await expect(page.locator('#myEnrollments')).toContainText('Automações');
      await shot('area-do-aluno');
      await page.context().clearCookies();

      await enter(page, app, 'gestao', app.admin.code);
      await expect(page.locator('#catalogRows tr')).toHaveCount(10);
      await part('#ofertas', 'gestao-ofertas');
      await page.getByRole('button', { name: /^Editar Excel Intermediário/ }).click();
      await part('#catalogForm', 'gestao-precos');
      await expect(page.locator('#presetRows tr')).toHaveCount(6);
      await part('#combosAdmin', 'gestao-combos');
      await part('#simulador', 'gestao-simulador');
      await expect(page.locator('#salesModality')).toContainText('Combo Triplo');
      await part('#vendas', 'gestao-vendas');
      await part('#commerce', 'gestao-campanhas');
      await part('#funil', 'gestao-funil');
    });
  }
});
