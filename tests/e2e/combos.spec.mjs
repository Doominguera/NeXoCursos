import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };

test.describe('Monte seu combo', () => {
  test('Modalidades com os preços aprovados, selo de custo-benefício e sem "mais vendido"', async ({ page, app }) => {
    openCatalog(app);
    await page.goto(app.origin + '/combos');
    await expect(page.locator('#mod-1 [data-price]')).toHaveText('R$ 19,90');
    await expect(page.locator('#mod-2 [data-price]')).toHaveText('R$ 34,90');
    await expect(page.locator('#mod-3 [data-price]')).toHaveText('R$ 44,90');
    await expect(page.locator('#mod-2')).toContainText('R$ 17,45 por curso');
    await expect(page.locator('#mod-2')).toContainText('Economia de R$ 4,90');
    await expect(page.locator('#mod-3')).toContainText('Aproximadamente R$ 14,97 por curso');
    await expect(page.locator('#mod-3')).toContainText('Economia de R$ 14,80');
    await expect(page.locator('#mod-3 .mod-flag')).toHaveText('Melhor custo-benefício');
    await expect(page.locator('body')).not.toContainText(/mais vendido/i);
    await expect(page.locator('#presets .preset')).toHaveCount(6);
    await expect(page.locator('#picker li')).toHaveCount(10);
  });

  test('Sugestões aparecem a cada escolha, nada é adicionado sozinho e o resumo soma horas e economia', async ({ page, app }) => {
    openCatalog(app);
    await page.goto(app.origin + '/combos');
    const summary = page.locator('#combo-summary');
    await expect(summary).toContainText('Seu carrinho está vazio');
    await page.getByRole('button', { name: 'Adicionar: Excel Básico — Domínio da Rotina sem Medo de Errar' }).click();
    await expect(summary).toContainText('Que tal aprender ainda mais?');
    await expect(summary).toContainText('Adicione um segundo curso por apenas mais R$ 15,00 e economize R$ 4,90.');
    await expect(page.locator('#picker-count')).toHaveText('1 de 3 cursos escolhidos');
    await expect(page.locator('#picker li.picked')).toHaveCount(1, { timeout: 2000 });
    await page.getByRole('button', { name: 'Adicionar: IA do Zero na Prática' }).click();
    await expect(summary).toContainText('Complete seu combo por apenas mais R$ 10,00!');
    await expect(summary).toContainText('Escolha um terceiro curso e leve os três por R$ 44,90, economizando R$ 14,80.');
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 34,90');
    await page.getByRole('button', { name: 'Adicionar: Rota de Transição de Carreira' }).click();
    await expect(summary).toContainText('Você escolheu nosso melhor custo-benefício!');
    await expect(summary).toContainText('São três cursos por aproximadamente R$ 14,97 cada.');
    await expect(summary).toContainText('Carga horária total: 240 horas');
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 44,90');
    await expect(summary).toContainText('Você economiza R$ 14,80 (24,79%)');
    await expect(page.locator('#picker li')).toHaveCount(10);
    await expect(page.getByRole('button', { name: /^Limite de 3 cursos/ }).first()).toBeDisabled();
    expect(await page.locator('#picker li.picked').count()).toBe(3);
    await summary.getByRole('button', { name: 'Remover IA do Zero na Prática' }).click();
    await expect(summary.locator('.cart-items li')).toHaveCount(2);
    await expect(page.locator('#cart-count')).toHaveText('2');
  });

  test('Combo recomendado pode ser trocado; compra gera um Pix e três matrículas', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/combos');
    await page.locator('#presets .preset').filter({ hasText: 'Combo Excel Completo' }).getByRole('button', { name: 'Escolher este combo' }).click();
    const summary = page.locator('#combo-summary');
    await expect(summary.locator('.cart-items li')).toHaveCount(3);
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 44,90');
    await shot(page, 'combo-escolhido');
    await summary.getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico,excel-intermediario,excel-avancado&combo=excel-completo$/);
    await expect(page.locator('#step-pay')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#sum-course')).toHaveText('Combo Triplo · 3 cursos');
    await expect(page.locator('#sum-meta')).toContainText('240 horas no total');
    await expect(page.locator('#sum-items li')).toHaveCount(3);
    await expect(page.locator('#sum-lines')).toContainText('Valor avulso (3 cursos)');
    await expect(page.locator('#sum-lines')).toContainText('Desconto do Combo Triplo');
    await expect(page.locator('#sum-total')).toHaveText('R$ 44,90');
    await expect(page.locator('#sum-save')).toHaveText('Você economiza R$ 14,80 (24,79%)');
    await expect(page.locator('#co-coupon')).toBeHidden();
    await expect(page.locator('#co-combo-note')).toBeVisible();
    await shot(page, 'checkout-combo');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 44,90');
    await expect(page.locator('#co-code')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
    expect(app.sql.prepare('SELECT count(*) n FROM financial_orders').get().n).toBe(1);
    await page.reload();
    await expect(page.locator('#co-status')).toContainText('Retomamos o mesmo pedido');
    expect((await app.confirm()).status).toBe(204);
    await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#co-done-list li')).toHaveCount(3);
    await shot(page, 'confirmacao-combo');
    expect(app.sql.prepare('SELECT count(*) n FROM enrollments').get().n).toBe(3);
    await expect(page.locator('#cart-count')).toBeHidden();
    // Cursos já adquiridos aparecem marcados e não voltam ao carrinho.
    await page.goto(app.origin + '/combos');
    await expect(page.getByRole('button', { name: 'Você já tem: Excel Básico — Domínio da Rotina sem Medo de Errar' })).toBeDisabled();
  });

  test('Curso já adquirido no carrinho: o checkout avisa qual é e oferece seguir sem ele', async ({ page, app }) => {
    openCatalog(app);
    const basic = app.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug='excel-basico'").get().version_id;
    app.sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(crypto.randomUUID(), app.student.id, basic);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/checkout?itens=excel-basico,excel-avancado');
    await expect(page.locator('#co-conflict')).toBeVisible();
    await expect(page.locator('#co-conflict-text')).toContainText('Você já está matriculado em Excel Básico');
    await page.getByRole('link', { name: 'Continuar sem esse curso' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-avancado$/);
    await expect(page.locator('#sum-total')).toHaveText('R$ 19,90');
    await expect(page.locator('#co-coupon')).toBeVisible();
  });

  test('Visitante: carrinho persiste entre páginas, barra inferior no celular e volta ao checkout depois de entrar', async ({ page, app }) => {
    openCatalog(app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.origin + '/cursos');
    await page.getByRole('button', { name: 'Inscrever-se: IA do Zero na Prática' }).click();
    await expect(page.locator('#cart-note')).toContainText('Que tal aprender ainda mais?');
    await expect(page.locator('[data-cart="ia-do-zero-na-pratica"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'No carrinho: IA do Zero na Prática' })).toBeVisible();
    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(page.locator('#cart-note')).toBeHidden();
    await page.goto(app.origin + '/sobre');
    await expect(page.locator('#cart-bar')).toBeVisible();
    await expect(page.locator('#cart-bar-text')).toHaveText('1 curso · R$ 19,90');
    await page.goto(app.origin + '/curso?c=automacoes-sem-codigo');
    await page.locator('#course-cta').getByRole('button', { name: /Inscrever-se/ }).click();
    await expect(page.locator('#cart-bar-text')).toHaveText('2 cursos · R$ 34,90');
    await expect(page.locator('#cart-bar-save')).toHaveText('Economia de R$ 4,90');
    await expect(page.locator('#mobile-cta')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shot(page, 'celular-barra-carrinho');
    await page.locator('#cart-bar').getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=ia-do-zero-na-pratica,automacoes-sem-codigo$/);
    await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
    await expect(page.locator('#sum-total')).toHaveText('R$ 34,90');
    await expect(page.locator('#co-login')).toHaveAttribute('href', '/entrar?next=' + encodeURIComponent('/checkout?itens=ia-do-zero-na-pratica,automacoes-sem-codigo'));
    await page.goto(app.origin + '/carrinho');
    await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(2);
    await expect(page.locator('#cart-suggest li').first()).toBeVisible();
    await shot(page, 'celular-carrinho');
  });
});

test.describe('Gestão de combos e vendas', () => {
  test.skip(({ browserName }) => browserName === 'webkit', 'Sessão Secure exige HTTPS no servidor local de testes');
  test('Gestão altera a faixa do combo duplo e o valor muda na vitrine; acumulação de cupom começa desligada', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'gestao', app.admin.code);
    await expect(page.locator('#status')).toHaveText('Sessão administrativa ativa');
    const tiers = page.locator('#comboTiers');
    await expect(tiers.getByLabel('Combo Duplo (R$)')).toHaveValue('34,90');
    await expect(tiers.getByLabel('Combo Triplo (R$)')).toHaveValue('44,90');
    await expect(page.getByLabel('Permitir cupom junto com o desconto do combo')).not.toBeChecked();
    await tiers.getByLabel('Combo Duplo (R$)').fill('29,90');
    page.once('dialog', d => d.accept());
    await tiers.getByRole('button', { name: 'Salvar faixas' }).click();
    await expect(page.locator('#comboStatus')).toHaveText('Faixas salvas.');
    await expect(page.locator('#comboHistory')).toContainText('Combo Duplo');
    await expect(page.locator('#presetRows tr')).toHaveCount(6);
    await page.locator('#salesDesk').scrollIntoViewIfNeeded();
    await expect(page.locator('#salesModality')).toContainText('Combo Triplo');
    await shot(page, 'gestao-combos');
    await page.goto(app.origin + '/combos');
    await expect(page.locator('#mod-2 [data-price]')).toHaveText('R$ 29,90');
  });
});
