import { test, expect, enter, openPanel } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };

const course = (scope, title) => scope.getByRole('checkbox', { name: new RegExp(title.replace(/[()]/g, '.')) });

test.describe('Monte seu combo', () => {
  test('Modalidades com os preços aprovados, cartões inteiros selecionáveis por clique e teclado, uma de cada vez', async ({ page, app }) => {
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
    const builder = page.locator('[data-builder="combos"]');
    await expect(builder.locator('.pick-list li')).toHaveCount(10);
    // Clique em qualquer parte do cartão escolhe a modalidade; só uma fica ativa, com borda, marcador e texto.
    await page.locator('#mod-2 .mod-price').click();
    await expect(builder.getByRole('radio', { name: /Combo Duplo/ })).toBeChecked();
    await expect(page.locator('#mod-2')).toHaveClass(/active/);
    await expect(page.locator('#mod-2 .when-on')).toBeVisible();
    await expect(page.locator('.mod-card.active')).toHaveCount(1);
    // Teclado: setas trocam a modalidade.
    await builder.getByRole('radio', { name: /Combo Duplo/ }).press('ArrowRight');
    await expect(builder.getByRole('radio', { name: /Combo Triplo/ })).toBeChecked();
    await expect(page.locator('.mod-card.active')).toHaveCount(1);
    await expect(page.locator('#mod-3')).toHaveClass(/active/);
  });

  test('Contagem, total e economias ao vivo; reduzir a modalidade nunca tira curso sozinho; continuar só com a seleção completa', async ({ page, app }) => {
    openCatalog(app);
    await page.goto(app.origin + '/combos');
    const builder = page.locator('[data-builder="combos"]');
    const status = builder.locator('[data-builder-status]');
    const go = builder.getByRole('link', { name: 'Continuar para a compra' });
    await expect(status).toHaveText('Escolha uma modalidade para começar.');
    await page.locator('#mod-2').click();
    await expect(status).toHaveText('Você selecionou 0 de 2 cursos.');
    await expect(go).toHaveAttribute('aria-disabled', 'true');
    await course(builder, 'Excel Básico').check();
    await expect(status).toHaveText('Você selecionou 1 de 2 cursos.');
    await expect(builder.locator('.builder-sum')).toContainText('Com 2 cursos, o total fica em R$ 34,90.');
    await course(builder, 'IA do Zero na Prática').check();
    await expect(status).toHaveText('Seu combo está completo!');
    const sum = builder.locator('.builder-sum');
    await expect(sum.locator('dd.total')).toHaveText('R$ 34,90');
    await expect(sum).toContainText('Desconto do Combo Duplo');
    await expect(sum).toContainText('Economia do combo: R$ 4,90 em relação à compra avulsa');
    // Desconto de cada curso (preço-base riscado) aparece separado do desconto do combo.
    await expect(sum.locator('.sum-list s').first()).toHaveText('R$ 219,90');
    await expect(sum).toContainText('O valor de cada curso já tem o desconto individual');
    await expect(go).not.toHaveAttribute('aria-disabled', 'true');
    // Limite da modalidade: o terceiro curso fica indisponível até trocar de modalidade.
    await expect(course(builder, 'Rota de Transição de Carreira')).toBeDisabled();
    // Trocar para o Triplo mantém os dois cursos escolhidos.
    await page.locator('#mod-3').click();
    await expect(status).toHaveText('Você selecionou 2 de 3 cursos.');
    await expect(go).toHaveAttribute('aria-disabled', 'true');
    await course(builder, 'Rota de Transição de Carreira').check();
    await expect(status).toHaveText('Seu combo está completo!');
    await expect(sum.locator('dd.total')).toHaveText('R$ 44,90');
    // Reduzir para o Individual: nada sai sozinho; o visitante escolhe o que fica.
    await page.locator('#mod-1').click();
    await expect(status).toContainText('Você escolheu 3 cursos, mas o Individual inclui 1 curso. Desmarque 2 cursos para continuar.');
    await expect(builder.locator('.pick-list li.picked')).toHaveCount(3);
    await expect(go).toHaveAttribute('aria-disabled', 'true');
    await course(builder, 'IA do Zero na Prática').uncheck();
    await course(builder, 'Rota de Transição de Carreira').uncheck();
    await expect(status).toContainText('Curso escolhido');
    await expect(sum.locator('dd.total')).toHaveText('R$ 19,90');
    await go.click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico$/);
  });

  test('Na página inicial a escolha dos cursos abre no mesmo bloco e a seleção sobrevive à navegação e à entrada na conta', async ({ page, app }) => {
    openCatalog(app);
    await page.goto(app.origin + '/');
    const builder = page.locator('[data-builder="home"]');
    await expect(builder.locator('[data-pick-area]')).toBeHidden();
    await page.locator('#home-mod-2').click();
    await expect(builder.locator('[data-pick-area]')).toBeVisible();
    await course(builder, 'Excel Básico').check();
    await course(builder, 'Currículo, LinkedIn').check();
    await expect(builder.locator('[data-builder-status]')).toHaveText('Seu combo está completo!');
    await page.goto(app.origin + '/sobre');
    await expect(page.locator('#cart-bar-text')).toHaveText('2 cursos · R$ 34,90');
    await page.goto(app.origin + '/combos');
    await expect(page.locator('[data-builder="combos"] [data-builder-status]')).toHaveText('Seu combo está completo!');
    await page.locator('[data-builder="combos"]').getByRole('link', { name: 'Continuar para a compra' }).click();
    await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
    await page.locator('#co-login').click();
    await page.getByLabel('E-mail', { exact: true }).fill(app.student.email);
    await page.getByLabel('Senha', { exact: true }).fill(app.student.password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    await page.getByLabel('Código de confirmação').fill(app.lastCode(app.student.email));
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico,curriculo-linkedin-entrevistas-ia$/);
    await expect(page.locator('#sum-total')).toHaveText('R$ 34,90');
  });

  test('No celular, a barra inferior segue a modalidade escolhida: sem atalho para a compra enquanto a seleção estiver incompleta', async ({ page, app }) => {
    openCatalog(app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.origin + '/');
    const builder = page.locator('[data-builder="home"]');
    const bar = page.locator('#cart-bar');
    await page.locator('#home-mod-2').click();
    await course(builder, 'Excel Básico').check();
    await expect(bar).toBeVisible();
    await expect(page.locator('#cart-bar-text')).toHaveText('1 de 2 cursos · R$ 19,90');
    await expect(page.locator('#cart-bar-save')).toHaveText('Falta 1 curso para continuar');
    await expect(bar.getByRole('link', { name: 'Concluir inscrição' })).toHaveCount(0);
    await bar.getByRole('link', { name: 'Ver resumo' }).click();
    await expect(page).toHaveURL(app.origin + '/');
    await expect(builder.locator('[data-builder-sum]')).toBeFocused();
    await expect(builder.locator('[data-builder-sum]')).toBeInViewport();
    await course(builder, 'IA do Zero na Prática').check();
    await expect(page.locator('#cart-bar-text')).toHaveText('2 cursos · R$ 34,90');
    await expect(page.locator('#cart-bar-save')).toHaveText('Economia de R$ 4,90');
    // Trocar para o Triplo mantém os dois cursos e volta a pedir o terceiro.
    await page.locator('#home-mod-3').click();
    await expect(page.locator('#cart-bar-text')).toHaveText('2 de 3 cursos · R$ 34,90');
    await expect(page.locator('#cart-bar-save')).toHaveText('Falta 1 curso para continuar');
    await page.locator('#home-mod-2').click();
    await bar.getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico,ia-do-zero-na-pratica$/);
    // Fora das páginas com o montador, a barra é a do carrinho, como antes.
    await page.goto(app.origin + '/sobre');
    await expect(page.locator('#cart-bar-text')).toHaveText('2 cursos · R$ 34,90');
  });

  test('Combo recomendado pode ser trocado; compra gera um Pix e três matrículas', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/combos');
    await page.locator('#presets .preset').filter({ hasText: 'Combo Excel Completo' }).getByRole('button', { name: 'Escolher este combo' }).click();
    const summary = page.locator('[data-builder="combos"] .builder-sum');
    await expect(summary.locator('.sum-list li')).toHaveCount(3);
    await expect(summary.locator('dd.total')).toHaveText('R$ 44,90');
    await expect(page.locator('#mod-3')).toHaveClass(/active/);
    await shot(page, 'combo-escolhido');
    await summary.getByRole('link', { name: 'Continuar para a compra' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico,excel-intermediario,excel-avancado&combo=excel-completo$/);
    await expect(page.locator('#step-pay')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#sum-course')).toHaveText('Combo Triplo · 3 cursos');
    await expect(page.locator('#sum-meta')).toContainText('240 horas no total');
    await expect(page.locator('#sum-items li')).toHaveCount(3);
    await expect(page.locator('#sum-lines')).toContainText('Soma dos valores individuais (3 cursos)');
    await expect(page.locator('#sum-lines')).toContainText('Desconto do Combo Triplo');
    await expect(page.locator('#sum-total')).toHaveText('R$ 44,90');
    await expect(page.locator('#sum-save')).toHaveText('Você economiza R$ 14,80 com o Combo Triplo');
    await expect(page.locator('#sum-items .save-badge').first()).toHaveText('Economize R$ 200,00');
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
    await expect(course(page.locator('[data-builder="combos"]'), 'Excel Básico')).toBeDisabled();
    await expect(page.locator('[data-builder="combos"] .pick-list')).toContainText('Você já tem este curso');
  });

  test('Curso já adquirido no carrinho: o checkout avisa qual é e oferece seguir sem ele', async ({ page, app }) => {
    openCatalog(app);
    const basic = app.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug='excel-basico'").get().version_id;
    app.sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(crypto.randomUUID(), app.student.id, basic);
    await enter(page, app, 'student', app.student);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/checkout?itens=excel-basico,excel-avancado');
    await expect(page.locator('#co-conflict')).toBeVisible();
    await expect(page.locator('#co-conflict-text')).toContainText('Você já está matriculado em Excel Básico');
    await page.getByRole('link', { name: 'Continuar sem esse curso' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-avancado$/);
    await expect(page.locator('#sum-total')).toHaveText('R$ 19,90');
    await expect(page.locator('#co-coupon')).toBeVisible();
  });

  test('Visitante: "Comprar" leva ao carrinho sem duplicar, barra inferior no celular e volta ao checkout depois de entrar', async ({ page, app }) => {
    openCatalog(app);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.origin + '/cursos');
    await page.getByRole('button', { name: 'Comprar: IA do Zero na Prática' }).click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(1);
    await page.goto(app.origin + '/cursos');
    await page.getByRole('button', { name: 'Comprar: IA do Zero na Prática' }).click();
    await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(1, { timeout: 5000 });
    await page.goto(app.origin + '/sobre');
    await expect(page.locator('#cart-bar')).toBeVisible();
    await expect(page.locator('#cart-bar-text')).toHaveText('1 curso · R$ 19,90');
    await page.goto(app.origin + '/cursos/automacoes-sem-codigo');
    await page.locator('#course-cta').getByRole('button', { name: /^Comprar/ }).click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await page.goto(app.origin + '/sobre');
    await expect(page.locator('#cart-bar-text')).toHaveText('2 cursos · R$ 34,90');
    await expect(page.locator('#cart-bar-save')).toHaveText('Economia de R$ 4,90');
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
  test('Gestão altera a faixa do combo duplo e o valor muda na vitrine; acumulação de cupom começa desligada', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'gestao#combos', app.admin);
    await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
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
    await openPanel(page, 'Vendas por modalidade');
    await expect(page.locator('#salesModality')).toContainText('Combo Triplo');
    await shot(page, 'gestao-combos');
    await page.goto(app.origin + '/combos');
    await expect(page.locator('#mod-2 [data-price]')).toHaveText('R$ 29,90');
  });
});
