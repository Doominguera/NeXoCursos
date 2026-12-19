import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const versionOf = app => app.sql.prepare('SELECT id FROM course_versions').get().id;
function coupon(app, code, fields = {}) {
  const admin = app.admin.id, now = Math.floor(Date.now() / 1000);
  const c = { kind: 'percent', value: 10, starts: now - 60, ends: now + 3600, maxUses: null, perUser: 1, ...fields };
  app.sql.prepare(`INSERT INTO coupons(code,kind,value,version_id,starts_at,ends_at,max_uses,max_per_user,created_by)
    VALUES (?,?,?,NULL,?,?,?,?,?)`).run(code, c.kind, c.value, c.starts, c.ends, c.maxUses, c.perUser, admin);
}

test.describe('Jornada de compra', () => {

  test('Visitante que abre o checkout de uma versão é levado a entrar sem perder o curso escolhido', async ({ page, app }) => {
    // O curso interno de testes não aparece no catálogo público (nem a antiga lista "Matrículas abertas").
    await page.goto(app.origin + '/cursos');
    await expect(page.locator('#courses article')).toHaveCount(10);
    await expect(page.locator('main')).not.toContainText('Planilhas para o trabalho');
    await expect(page.locator('#ofertas, #offer-list')).toHaveCount(0);
    await page.goto(app.origin + '/checkout?versao=' + versionOf(app));
    await expect(page.locator('#sum-total')).toHaveText('R$ 19,90');
    await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
    await expect(page.locator('#step-id')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#co-login')).toHaveAttribute('href', '/entrar?next=' + encodeURIComponent('/checkout?versao=' + versionOf(app)));
  });

  test('Aluno aplica cupom, gera Pix exclusivo, paga e recebe a matrícula com histórico de compra', async ({ page, app }) => {
    coupon(app, 'BOASVINDAS');
    await enter(page, app, 'aluno', app.student);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/checkout?versao=' + versionOf(app));
    await page.getByLabel(/Cupom de desconto/).fill('naovale');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#coupon-msg')).toHaveText('Cupom inválido.');
    await expect(page.getByLabel(/Cupom de desconto/)).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel(/Cupom de desconto/).fill('boasvindas');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#coupon-msg')).toHaveText('Cupom aplicado: R$ 1,99 de desconto.');
    await expect(page.locator('#sum-total')).toHaveText('R$ 17,91');
    await expect(page.locator('#sum-lines')).toContainText('Cupom BOASVINDAS');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 17,91');
    await expect(page.locator('#co-code')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
    await expect(page.locator('#step-pay')).toHaveAttribute('aria-current', 'step');
    await expect(page.locator('#co-expiry')).toContainText('Válido até');
    await expect(page.locator('#step-id')).toHaveClass(/done/);
    await expect(page.locator('#co-who')).toContainText('Identificação concluída');
    // Nenhum botão de aprovação para o comprador; fora da homologação simulada nem o aviso aparece.
    await expect(page.getByRole('button', { name: /Simular|Aprovar/ })).toHaveCount(0);
    await expect(page.locator('#co-sim-note, #sim-banner')).toHaveCount(0);
    await expect(page.locator('#co-watch')).toBeVisible();
    await page.reload();
    await expect(page.locator('#co-status')).toContainText('Retomamos o mesmo pedido');
    await page.getByRole('button', { name: 'Já paguei, consultar' }).click();
    await expect(page.locator('#co-status')).toContainText('Ainda não recebemos');
    expect((await app.confirm()).status).toBe(204);
    // A página avança sozinha pela consulta automática, sem clique.
    await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
    await expect(page.locator('#step-done')).toHaveAttribute('aria-current', 'step');
    await page.getByRole('link', { name: 'Ver meus cursos agora' }).click();
    await expect(page.locator('#myEnrollments')).toContainText('Planilhas para o trabalho');
    // Minhas compras é uma tela própria da Área do Aluno, sem os dados pessoais de Minha conta.
    await page.goto(app.origin + '/aluno#compras');
    const order = page.locator('#purchaseList .order').first();
    await expect(order).toContainText('R$ 17,91 · cupom BOASVINDAS');
    await expect(order.locator('.badge')).toHaveText('Pago');
    await expect(page.locator('#compras')).not.toContainText('CPF');
    await page.goto(app.origin + '/checkout?versao=' + versionOf(app));
    await expect(page.getByRole('heading', { name: 'Você já está matriculado' })).toBeVisible();
  });

  test('Compra individual: pendente não libera; confirmado, o curso abre sozinho na Área do Aluno sem novo login; sessão expirada volta ao mesmo destino', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'aluno', app.student);
    await page.goto(app.origin + '/checkout?itens=excel-basico');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-code')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
    // Pedido pendente: nenhuma matrícula e o curso não abre.
    expect(app.sql.prepare('SELECT count(*) n FROM enrollments').get().n).toBe(0);
    await page.getByRole('button', { name: 'Já paguei, consultar' }).click();
    await expect(page.locator('#co-status')).toContainText('Ainda não recebemos');
    expect((await app.confirm()).status).toBe(204);
    await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('link', { name: 'Começar o curso agora' })).toHaveAttribute('href', '/aluno#curso/excel-basico');
    // A Área do Aluno fica no mesmo endereço da compra: abre sozinha, já autenticada.
    await page.waitForURL(url => url.pathname === '/aluno' && url.hash.startsWith('#curso/excel-basico'), { timeout: 10000 });
    await expect(page.locator('#player')).toBeVisible();
    expect(app.sql.prepare('SELECT count(*) n FROM enrollments').get().n).toBe(1);
    // Fechar e abrir o navegador (novo contexto com os mesmos cookies): continua dentro.
    const state = await page.context().storageState();
    const again = await browser.newContext({ storageState: state, ignoreHTTPSErrors: true });
    const tab = await again.newPage();
    await tab.goto(app.origin + '/aluno#cursos');
    await expect(tab.locator('#myEnrollments')).toContainText('Excel Básico');
    await again.close();
    // Sessão expirada: o destino (curso aberto) é preservado para depois da entrada.
    app.sql.prepare('UPDATE sessions SET expires_at=unixepoch()-1 WHERE user_id=?').run(app.student.id);
    await page.goto(app.origin + '/cursos');
    await page.goto(app.origin + '/aluno#curso/excel-basico');
    await page.waitForURL(/\/entrar\?next=/);
    expect(new URL(page.url()).searchParams.get('next')).toBe('/aluno#curso/excel-basico');
    await page.getByLabel('E-mail', { exact: true }).fill(app.student.email);
    await page.getByLabel('Senha', { exact: true }).fill(app.student.password);
    await page.getByRole('button', { name: 'Continuar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Confirme seu e-mail' })).toBeVisible();
    await page.getByLabel('Código de confirmação').fill(app.lastCode(app.student.email));
    await page.getByRole('button', { name: 'Confirmar e entrar' }).click();
    await page.waitForURL(url => url.pathname === '/aluno' && url.hash.startsWith('#curso/excel-basico'), { waitUntil: 'commit' });
    await expect(page.locator('#player')).toBeVisible();
  });

  test('Gestão salva preço e promoção, cria e desativa cupom com confirmação', async ({ page, app }) => {
    await enter(page, app, 'gestao#cupons', app.admin);
    await expect(page.locator('#offerRows tr')).toHaveCount(1);
    await page.locator('#offerVersion').selectOption({ index: 1 });
    await page.getByLabel('Preço (R$)').fill('197,00');
    await page.getByLabel('Desconto promocional (R$)').fill('20,00');
    const until = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
    await page.getByLabel('Promoção até').fill(until);
    await page.getByLabel(/Vender agora/).check();
    await page.getByRole('button', { name: 'Salvar oferta' }).click();
    await expect(page.locator('#commerceStatus')).toHaveText('Oferta salva.');
    await expect(page.locator('#offerRows')).toContainText('R$ 197,00');
    await page.locator('#couponForm').getByLabel('Código').fill('PRIMEIRA');
    await page.locator('#couponForm').getByLabel('Valor', { exact: true }).fill('15');
    await page.locator('#couponForm').getByLabel('Fim').fill(until);
    await page.getByRole('button', { name: 'Criar cupom' }).click();
    await expect(page.locator('#commerceStatus')).toHaveText('Cupom PRIMEIRA criado.');
    await expect(page.locator('#couponRows')).toContainText('PRIMEIRA');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('#couponRows').getByRole('button', { name: 'Desativar' }).click();
    await expect(page.locator('#commerceStatus')).toHaveText('Cupom PRIMEIRA desativado.');
    const shop = await (await page.request.get(app.origin + '/api/v1/offers')).json();
    expect(shop.items[0]).toMatchObject({ priceCents: 19700, discountCents: 2000 });
  });
});
