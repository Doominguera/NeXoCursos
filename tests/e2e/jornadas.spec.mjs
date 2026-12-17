import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Jornadas comerciais completas com o servidor configurado como a homologação publicada:
// Pix simulado, aprovação exclusiva da gestão, webhook recusado e nenhuma cobrança real.
// Roda em Chromium, Firefox e WebKit (job "navegadores" da CI).
test.use({ mode: 'homologacao' });

const TITLES = {
  basico: 'Excel Básico — Domínio da Rotina sem Medo de Errar',
  ia: 'IA do Zero na Prática',
  rota: 'Rota de Transição de Carreira',
  automacoes: 'Automações Sem Código (No-Code)'
};
const mailLink = (app, email, path) => app.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC')
  .all(email).map(r => r.body.match(new RegExp(path + '#[a-f0-9]{64}'))?.[0]).find(Boolean);
const userId = (app, email) => app.sql.prepare('SELECT id FROM users WHERE email=?').get(email).id;
const enrolled = (app, id) => app.sql.prepare('SELECT count(*) n FROM enrollments WHERE user_id=?').get(id).n;
const orders = (app, id) => app.sql.prepare('SELECT id, status, amount_cents FROM financial_orders WHERE user_id=? ORDER BY rowid').all(id);

async function gestao(browser, app) {
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const staff = await context.newPage();
  await enter(staff, app, 'gestao', app.admin.code);
  await expect(staff.locator('#status')).toHaveText('Sessão administrativa ativa');
  return { staff, close: () => context.close() };
}
async function approve(staff, email) {
  const row = staff.locator('#simRows tr').filter({ hasText: email });
  await expect(row).toHaveCount(1, { timeout: 10000 });
  staff.once('dialog', d => d.accept());
  await row.getByRole('button', { name: 'Aprovar pagamento simulado' }).click();
  await expect(staff.locator('#simRows')).toContainText('Nenhum Pix simulado aguardando aprovação.');
}

test.describe('Jornadas de compra na homologação', () => {
  test('Visitante escolhe na vitrine, cria conta, confirma o e-mail, entra e paga o Combo Duplo; a gestão aprova e as duas matrículas saem', async ({ page, app, browser }) => {
    openCatalog(app);
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(app.origin + '/');
    // Condições comerciais na primeira dobra, com os valores aprovados.
    const offer = page.locator('.offer-panel');
    await expect(offer.locator('[data-mod="1"] [data-price]')).toHaveText('R$ 19,90');
    await expect(offer.locator('[data-mod="2"] [data-price]')).toHaveText('R$ 34,90');
    await expect(offer.locator('[data-mod="3"] [data-price]')).toHaveText('R$ 44,90');
    await expect(offer.locator('[data-mod="3"]')).toContainText('Melhor custo-benefício');
    await expect(page.locator('[data-from]')).toHaveText('R$ 19,90');
    await expect(page.locator('#vitrine article')).toHaveCount(10);

    // Na vitrine, o cartão leva à página do curso; a inscrição começa lá, em "Quero começar".
    await page.locator('#vitrine').getByRole('link', { name: 'Conheça o curso ' + TITLES.basico }).click();
    await expect(page).toHaveURL(app.origin + '/cursos/excel-basico');
    await page.locator('#course-cta').getByRole('button', { name: 'Quero começar: ' + TITLES.basico }).click();
    await expect(page.locator('#cart-note')).toContainText('Que tal aprender ainda mais?');
    await page.getByRole('button', { name: 'Agora não' }).click();
    await page.goto(app.origin + '/');
    await page.locator('#vitrine').getByRole('link', { name: 'Conheça o curso ' + TITLES.ia }).click();
    await page.locator('#course-cta').getByRole('button', { name: 'Quero começar: ' + TITLES.ia }).click();
    await expect(page.locator('#cart-count')).toHaveText('2');
    await page.getByRole('button', { name: 'Agora não' }).click();

    // Abandono e retorno: o carrinho continua no navegador depois de recarregar.
    await page.reload();
    await expect(page.locator('#cart-count')).toHaveText('2');
    await page.locator('#cart-link').click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await expect(page.locator('#journey li[aria-current="step"]')).toHaveText('Escolha');
    const summary = page.locator('#cart-summary');
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 34,90');
    await expect(summary).toContainText('Você economiza R$ 4,90');
    await summary.getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page).toHaveURL(app.origin + '/checkout?itens=excel-basico,ia-do-zero-na-pratica');
    await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
    await expect(page.locator('#sum-total')).toHaveText('R$ 34,90');

    // Cadastro com o resumo do pedido à vista.
    await page.locator('#co-register').click();
    await expect(page).toHaveURL(/\/cadastro\?next=/);
    await expect(page.locator('#journey li[aria-current="step"]')).toHaveText('Identificação');
    await expect(page.locator('#auth-order-items li')).toHaveCount(2);
    await expect(page.locator('#auth-order-total')).toHaveText('R$ 34,90');
    await expect(page.locator('#auth-order-save')).toHaveText('Combo Duplo: economia de R$ 4,90');
    const email = 'jornada.duplo@example.invalid';
    await page.getByLabel('Nome').fill('Jornada Duplo');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('combo2026duplo');
    await page.getByLabel(/Li e aceito/).check();
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.locator('#form-status')).toContainText('Enviamos um link de confirmação para ' + email);

    // Sem e-mail confirmado não há Pix: a entrada é recusada até a confirmação.
    await page.goto(app.origin + '/entrar');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('combo2026duplo');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await expect(page.locator('#form-status')).toContainText('Confirme seu e-mail');
    expect(orders(app, userId(app, email))).toHaveLength(0);

    await page.goto(app.origin + mailLink(app, email, '/confirmar-email'));
    await expect(page.locator('#form-status')).toHaveText('E-mail confirmado. Sua conta está ativa.');
    const next = page.getByRole('link', { name: 'Entrar e concluir a inscrição' });
    await expect(next).toHaveAttribute('href', '/entrar?next=' + encodeURIComponent('/checkout?itens=excel-basico,ia-do-zero-na-pratica'));
    await next.click();
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill('combo2026duplo');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();

    // Checkout já com os dois cursos, sem escolher de novo.
    await expect(page).toHaveURL(app.origin + '/checkout?itens=excel-basico,ia-do-zero-na-pratica');
    await expect(page.locator('#step-pay')).toHaveAttribute('aria-current', 'step');
    // A página pública não fala em simulação: a trava fica no próprio código Pix, que não tem valor.
    await expect(page.locator('#sim-banner, #co-sim-note')).toHaveCount(0);
    await expect(page.locator('#sum-course')).toHaveText('Combo Duplo · 2 cursos');
    await expect(page.locator('#sum-total')).toHaveText('R$ 34,90');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 34,90');
    await expect(page.locator('#co-code')).toHaveValue(/^NEXO-HOMOLOGACAO-SEM-VALOR:[a-f0-9]{32}$/);

    const id = userId(app, email);
    const [order] = orders(app, id);
    expect(order).toMatchObject({ status: 'pending', amount_cents: 3490 });

    // O aluno não consegue aprovar o próprio pagamento, nem por notificação forjada.
    const selfApprove = await page.evaluate(async id => (await fetch('/api/v1/admin/pix/simulated/' + id + '/approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, order.id);
    expect(selfApprove).toBe(403);
    expect((await page.request.post(app.origin + '/api/v1/pix/webhook/pix', { data: { pix: [{ txid: 'x' }] } })).status()).toBe(403);
    expect(enrolled(app, id)).toBe(0);

    const { staff, close } = await gestao(browser, app);
    try {
      await approve(staff, email);
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
      await expect(page.locator('#co-done-list li')).toHaveCount(2);
      expect(enrolled(app, id)).toBe(2);
      const items = app.sql.prepare('SELECT paid_cents FROM order_items WHERE order_id=? ORDER BY position').all(order.id).map(r => r.paid_cents);
      expect(items.reduce((a, b) => a + b, 0)).toBe(3490);
      await staff.locator('#ordersRefresh').click();
      const row = staff.locator('#orderRows tr').filter({ hasText: email });
      await expect(row).toContainText('R$ 34,90 (2 cursos)');
      await expect(row).toContainText('Pago');
    } finally { await close(); }
    await expect(page.locator('#cart-count')).toBeHidden();
  });

  test('Combo Triplo recomendado na página inicial: um Pix, três matrículas, sem duplicar na segunda aprovação e com curso comprado bloqueado', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/');
    await expect(page.locator('#presets .preset')).toHaveCount(3);
    await page.locator('#presets .preset').filter({ hasText: 'Combo Excel Completo' }).getByRole('button', { name: 'Escolher este combo' }).click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await expect(page.locator('#cart-summary .cart-total strong')).toHaveText('R$ 44,90');
    await page.locator('#cart-summary').getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page.locator('#sum-course')).toHaveText('Combo Triplo · 3 cursos');
    await expect(page.locator('#sum-save')).toHaveText('Você economiza R$ 14,80 (24,79%)');
    // Cupom e combo não se acumulam: o campo nem aparece e o servidor recusa com mensagem clara.
    await expect(page.locator('#co-coupon')).toBeHidden();
    await expect(page.locator('#co-combo-note')).toBeVisible();
    const versions = app.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug IN ('excel-basico','excel-intermediario','excel-avancado')").all().map(r => r.version_id);
    const refused = await page.evaluate(async items => {
      const r = await fetch('/api/v1/pix/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items, coupon: 'QUALQUER10' }) });
      return { status: r.status, body: await r.json() };
    }, versions);
    expect(refused).toMatchObject({ status: 422, body: { error: 'Cupons não se acumulam com o desconto do combo.' } });

    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 44,90');
    const [order] = orders(app, app.student.id);
    const { staff, close } = await gestao(browser, app);
    try {
      await approve(staff, app.sql.prepare('SELECT email FROM users WHERE id=?').get(app.student.id).email);
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
      await expect(page.locator('#co-done-list li')).toHaveCount(3);
      expect(enrolled(app, app.student.id)).toBe(3);
      // Segunda aprovação do mesmo pedido (pagamento em duplicidade) não cria matrícula nova.
      const again = await staff.evaluate(async id => (await fetch('/api/v1/admin/pix/simulated/' + id + '/approve', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, order.id);
      expect(again).toBe(409);
      expect(enrolled(app, app.student.id)).toBe(3);
      expect(orders(app, app.student.id)).toHaveLength(1);
    } finally { await close(); }

    // Cursos comprados ficam marcados e não voltam ao carrinho.
    await page.goto(app.origin + '/cursos');
    await expect(page.locator('#courses').getByRole('button', { name: 'Você já tem este curso: ' + TITLES.basico })).toBeDisabled();
    await page.goto(app.origin + '/cursos/excel-basico');
    await expect(page.locator('#course-cta').getByRole('button', { name: 'Você já tem este curso: ' + TITLES.basico })).toBeDisabled();
    await page.goto(app.origin + '/checkout?itens=excel-basico,ia-do-zero-na-pratica');
    await expect(page.locator('#co-conflict-text')).toContainText('Você já está matriculado em Excel Básico');
  });

  test('Curso individual por R$ 19,90 a partir da página do curso, com cupom disponível só fora do combo', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/cursos/rota-de-transicao-de-carreira');
    await page.locator('#course-cta').getByRole('button', { name: /^Quero começar/ }).click();
    await page.goto(app.origin + '/carrinho');
    await expect(page.locator('#cart-summary .cart-total strong')).toHaveText('R$ 19,90');
    await expect(page.locator('#cart-summary')).toContainText('Que tal aprender ainda mais?');
    await page.locator('#cart-summary').getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page.locator('#sum-total')).toHaveText('R$ 19,90');
    await expect(page.locator('#co-coupon')).toBeVisible();
    await page.getByLabel(/Cupom de desconto/).fill('NAOEXISTE');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#coupon-msg')).not.toBeEmpty();
    await expect(page.locator('#sum-total')).toHaveText('R$ 19,90');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 19,90');
    const { staff, close } = await gestao(browser, app);
    try {
      await approve(staff, app.sql.prepare('SELECT email FROM users WHERE id=?').get(app.student.id).email);
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
      expect(enrolled(app, app.student.id)).toBe(1);
    } finally { await close(); }
  });

  test('Combo personalizado: remoção recalcula, item repetido é recusado, falha de conexão não duplica e mudança de preço é avisada', async ({ page, app }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/combos');
    for (const t of [TITLES.ia, TITLES.rota, TITLES.basico]) await page.getByRole('button', { name: 'Adicionar: ' + t }).click();
    const summary = page.locator('#combo-summary');
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 44,90');
    await summary.getByRole('button', { name: 'Remover ' + TITLES.rota }).click();
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 34,90');
    await page.getByRole('button', { name: 'Adicionar: ' + TITLES.automacoes }).click();
    await expect(summary.locator('.cart-total strong')).toHaveText('R$ 44,90');

    // O mesmo curso duas vezes no endereço é recusado pelo servidor.
    const ids = Object.fromEntries(app.sql.prepare('SELECT slug, version_id FROM catalog_courses').all().map(r => [r.slug, r.version_id]));
    const dup = await page.evaluate(async items => (await fetch('/api/v1/pix/quote', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }) })).status, [ids['excel-basico'], ids['excel-basico']]);
    expect(dup).toBe(400);

    await summary.getByRole('link', { name: 'Concluir inscrição' }).click();
    await expect(page.locator('#sum-total')).toHaveText('R$ 44,90');
    // Falha de conexão no primeiro envio: nenhuma cobrança; o segundo clique gera um único pedido.
    let dropped = false;
    await page.route('**/api/v1/pix/orders', route => {
      if (!dropped && route.request().method() === 'POST') { dropped = true; return route.abort('connectionreset'); }
      return route.continue();
    });
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-status')).toHaveText('Sem conexão com o servidor. Tente de novo.');
    expect(orders(app, app.student.id)).toHaveLength(0);

    // Preço muda entre a cotação e o pedido: o servidor recusa e o resumo é atualizado antes de cobrar.
    app.sql.prepare('UPDATE combo_tiers SET price_cents=3990 WHERE size=3').run();
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-status')).not.toBeEmpty();
    await expect(page.locator('#sum-total')).toHaveText('R$ 39,90');
    expect(orders(app, app.student.id)).toHaveLength(0);
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 39,90');
    await page.reload();
    await expect(page.locator('#co-status')).toContainText('Retomamos o mesmo pedido');
    expect(orders(app, app.student.id)).toHaveLength(1);
  });

  test('Pix vencido: pagamento tardio fica registrado para conciliação, a decisão é rastreável e um novo pedido é seguro', async ({ page, app, browser }) => {
    openCatalog(app);
    await enter(page, app, 'student', app.student.code);
    await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
    await page.goto(app.origin + '/checkout?itens=excel-intermediario');
    await page.getByRole('button', { name: 'Gerar Pix' }).click();
    await expect(page.locator('#co-amount-pix')).toHaveText('R$ 19,90');
    const email = app.sql.prepare('SELECT email FROM users WHERE id=?').get(app.student.id).email;
    // O servidor de testes roda neste processo: avançar o relógio dele simula os 15 minutos de validade.
    const realNow = Date.now;
    Date.now = () => realNow() + 16 * 60000;
    try {
      await page.reload();
      await expect(page.getByRole('heading', { name: 'O código Pix venceu' })).toBeVisible();
      const [first] = orders(app, app.student.id);
      expect(first.status).toBe('cancelled');
      const { staff, close } = await gestao(browser, app);
      try {
        await staff.locator('#ordersRefresh').click();
        const row = staff.locator('#orderRows tr').filter({ hasText: email });
        await expect(row).toContainText('Vencido ou cancelado');
        staff.once('dialog', d => d.accept());
        await row.getByRole('button', { name: 'Simular pagamento no limite' }).click();
        await expect(staff.locator('#ordersStatus')).toContainText('Pagamento tardio simulado e registrado para conciliação.');
        await expect(row).toContainText('Pago após o vencimento');
        expect(enrolled(app, app.student.id)).toBe(0);
        expect(app.sql.prepare('SELECT order_id, amount_cents FROM late_payments').get()).toMatchObject({ order_id: first.id, amount_cents: 1990 });
        const late = staff.locator('#lateRows tr').filter({ hasText: email });
        await late.getByLabel('Decisão', { exact: true }).selectOption('estorno');
        await late.getByLabel('Observação da decisão').fill('Estorno solicitado; aluno gera novo Pix.');
        staff.once('dialog', d => d.accept());
        await late.getByRole('button', { name: 'Registrar decisão' }).click();
        // A opção "Estorno" já existe no formulário: espera a confirmação da gravação, não o texto.
        await expect(staff.locator('#ordersStatus')).toHaveText('Decisão registrada e guardada no histórico.');
        await expect(staff.locator('#lateRows form')).toHaveCount(0);
        await expect(staff.locator('#lateRows')).toContainText('Estorno');
        expect(app.sql.prepare("SELECT count(*) n FROM audit_events WHERE action IN ('pix.simulated_late','pix.late_payment','pix.late_resolution')").get().n).toBeGreaterThanOrEqual(3);
      } finally { await close(); }
      // O aluno vê o aviso de pagamento tardio e pode gerar um novo pedido, sem perder o histórico do anterior.
      await page.reload();
      await expect(page.locator('#co-status')).toHaveText('Um Pix vencido destes cursos foi pago depois do prazo e a equipe registrou o estorno. Fale com o suporte se tiver dúvidas antes de gerar um novo Pix.');
      await page.getByRole('button', { name: 'Gerar Pix' }).click();
      await expect(page.locator('#co-amount-pix')).toHaveText('R$ 19,90');
      const all = orders(app, app.student.id);
      expect(all).toHaveLength(2);
      expect(all.map(o => o.status)).toEqual(['cancelled', 'pending']);
      expect(app.sql.prepare('SELECT count(*) n FROM late_payments').get().n).toBe(1);
    } finally { Date.now = realNow; }
  });
});
