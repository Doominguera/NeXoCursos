import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Comprar cursos dentro da Área do Aluno (pedido de 19/12/2026): Pix gerado na própria área, matrícula liberada só pela
// confirmação do banco (ou pela aprovação da gestão no Pix simulado da homologação) e o curso na biblioteca em seguida.
const enrolled = app => app.sql.prepare('SELECT count(*) n FROM enrollments').get().n;

test.describe('Comprar cursos na Área do Aluno', () => {
  test('Compra individual sem sair da área: Pix, confirmação automática, curso na biblioteca e em Minhas compras com a capa', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'aluno', app.student);
    await page.locator('#appSide').getByRole('link', { name: 'Comprar cursos' }).click();
    await expect(page.getByRole('heading', { name: 'Comprar cursos', level: 1 })).toBeVisible();
    await expect(page.locator('#shopList .shop-card')).toHaveCount(10);
    await expect(page.locator('#shopArt img')).toHaveAttribute('alt', 'O que você quer aprender hoje?');
    // Fora da homologação simulada não aparece o aviso de Pix simulado.
    await expect(page.locator('#shopSim')).toBeHidden();
    const card = page.locator('#shopList .shop-card[data-slug="excel-basico"]');
    await card.getByRole('button', { name: /^Adicionar à compra/ }).click();
    await expect(card.getByRole('button', { name: /^Remover da compra/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#shopTotalValue')).toHaveText('R$ 19,90');
    await page.getByRole('button', { name: 'Gerar Pix de R$ 19,90' }).click();
    const dialog = page.locator('#pixDialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#pixCode')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
    await expect(dialog.locator('#pixAmount')).toHaveText('R$ 19,90');
    await expect(dialog.locator('#pixExpiry')).toContainText('Válido até');
    // O aluno não tem botão de aprovação: pendente não libera nada.
    await expect(dialog.getByRole('button', { name: /Simular|Aprovar/ })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Já paguei, verificar agora' }).click();
    await expect(dialog.locator('#pixStatus')).toContainText('Ainda não recebemos');
    expect(enrolled(app)).toBe(0);
    expect((await app.confirm()).status).toBe(204);
    // A consulta automática avança sozinha, sem clique.
    await expect(dialog.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
    expect(enrolled(app)).toBe(1);
    await expect(page.locator('#myEnrollments li[data-slug="excel-basico"]')).toHaveCount(1);
    await dialog.getByRole('link', { name: 'Começar o curso agora' }).click();
    await expect(page).toHaveURL(/#curso\/excel-basico/);
    await expect(page.locator('#player')).toBeVisible();
    // Minhas compras: tela própria, com a capa do curso e sem os dados pessoais de Minha conta.
    await page.goto(app.origin + '/aluno#compras');
    const order = page.locator('#purchaseList .order').first();
    await expect(order.locator('.badge')).toHaveText('Pago');
    await expect(order.locator('.order-cover img')).toHaveCount(1);
    await expect(order.locator('.order-title')).toContainText('Excel Básico');
    // Diagnóstico de CI (só dados de teste: títulos, situação e ações dos pedidos, sem e-mail nem CPF).
    try { await expect(order.getByRole('link', { name: 'Abrir curso' })).toHaveAttribute('href', '#curso/excel-basico'); }
    catch (error) {
      console.log('Minhas compras (diagnóstico):', new URL(page.url()).hash, JSON.stringify(await page.locator('#purchaseList').evaluate(list => [...list.children].map(li => ({
        status: li.dataset.status, text: li.innerText.replace(/\s+/g, ' ').slice(0, 160),
        actions: [...li.querySelectorAll('a, button')].map(a => a.textContent.trim() + ' ' + (a.getAttribute('href') || '')) }))),
      JSON.stringify({ dialogs: await page.locator('dialog[open]').evaluateAll(d => d.map(x => x.id)), inert: await page.locator('[inert]').count() })));
      throw error;
    }
    await expect(page.locator('#compras')).not.toContainText('CPF');
    await expect(page.locator('#compras')).not.toContainText(app.student.email);
    await expect(page.locator('#compras #profileForm')).toHaveCount(0);
    // A loja não oferece de novo o curso que já é do aluno.
    await page.goto(app.origin + '/aluno#loja');
    await expect(page.locator('#shopList .shop-card')).toHaveCount(9);
    await expect(page.locator('#shopList [data-slug="excel-basico"]')).toHaveCount(0);
  });

  test('Link #loja/<curso> abre a compra com o curso escolhido; cupom inválido mostra o motivo e não muda o valor', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'aluno', app.student);
    await page.goto(app.origin + '/aluno#loja/ia-do-zero-na-pratica');
    await expect(page.locator('#shopPicked li')).toHaveCount(1);
    await expect(page.locator('#shopTotalValue')).toHaveText('R$ 19,90');
    await page.getByLabel('Cupom de desconto (opcional)').fill('NAOVALE');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#shopCartStatus')).not.toBeEmpty();
    await expect(page.locator('#shopTotalValue')).toHaveText('R$ 19,90');
    // Dois cursos: o desconto do combo entra sozinho (valores calculados pelo servidor).
    await page.locator('#shopList .shop-card[data-slug="excel-basico"]').getByRole('button', { name: /^Adicionar à compra/ }).click();
    await expect(page.locator('#shopPicked li')).toHaveCount(2);
    await expect(page.locator('#shopLines')).toContainText('Desconto do combo');
    await expect(page.locator('#shopTotalValue')).toHaveText('R$ 34,90');
    // Telas estreitas: a barra fixa leva ao resumo.
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator('#shopBar')).toBeVisible();
    await expect(page.locator('#shopBarText')).toHaveText('2 cursos escolhidos · R$ 34,90');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('Combo pela Área do Aluno na homologação', () => {
  test.use({ mode: 'homologacao' });
  test('Combo recomendado: aviso de Pix simulado, pagar depois, retomar em Minhas compras e aprovação da equipe libera os três cursos', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'aluno', app.student);
    await page.goto(app.origin + '/aluno#loja');
    await expect(page.locator('#shopSim')).toBeVisible();
    const combo = page.locator('.shop-combo[data-preset="excel-completo"]');
    await expect(combo.locator('.order-covers .order-cover')).toHaveCount(3);
    await combo.getByRole('button', { name: 'Escolher este combo' }).click();
    await expect(page.locator('#shopPicked li')).toHaveCount(3);
    await expect(page.locator('#shopLines')).toContainText('Desconto do combo');
    await page.getByRole('button', { name: /^Gerar Pix de R\$/ }).click();
    const dialog = page.locator('#pixDialog');
    await expect(dialog.locator('#pixSim')).toBeVisible();
    await expect(dialog.locator('#pixWhat')).toHaveText('Combo Excel Completo');
    await expect(dialog.locator('#pixCode')).toHaveValue(/SEM-VALOR/);
    await dialog.getByRole('button', { name: 'Pagar depois' }).click();
    await expect(page).toHaveURL(/#compras$/);
    const order = page.locator('#purchaseList .order').first();
    await expect(order.locator('.order-title')).toHaveText('Combo Excel Completo');
    await expect(order.locator('.order-covers .order-cover')).toHaveCount(3);
    await expect(order.locator('.badge')).toHaveText('Aguardando pagamento');
    await expect(order.locator('.order-items li')).toHaveCount(3);
    // Na loja, os cursos do Pix pendente ficam marcados para retomar o mesmo pedido.
    await page.goto(app.origin + '/aluno#loja');
    await expect(page.locator('#shopList .shop-card[data-slug="excel-avancado"]').getByRole('button', { name: 'Retomar Pix pendente' })).toBeVisible();
    await page.goto(app.origin + '/aluno#compras');
    await page.locator('#purchaseList .order').first().getByRole('button', { name: 'Pagar com Pix' }).click();
    await expect(dialog.locator('#pixCode')).toHaveValue(/SEM-VALOR/);
    // A equipe aprova o Pix simulado na Administração; a tela do aluno avança sozinha.
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    const staff = await context.newPage();
    await enter(staff, app, 'gestao#pedidos', app.admin);
    const row = staff.locator('#simRows tr').filter({ hasText: app.student.email });
    await expect(row).toHaveCount(1, { timeout: 10000 });
    staff.once('dialog', d => d.accept());
    await row.getByRole('button', { name: 'Aprovar pagamento simulado' }).click();
    await expect(dialog.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
    await context.close();
    expect(enrolled(app)).toBe(3);
    await dialog.getByRole('link', { name: 'Ver os cursos agora' }).click();
    for (const slug of ['excel-basico', 'excel-intermediario', 'excel-avancado']) await expect(page.locator(`#myEnrollments li[data-slug="${slug}"]`)).toHaveCount(1);
    await page.goto(app.origin + '/aluno#compras');
    await expect(page.locator('#purchaseList .order').first().locator('.badge')).toHaveText('Pago');
  });
});
