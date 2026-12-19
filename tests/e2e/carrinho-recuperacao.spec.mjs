// Prioridade 09 no navegador: carrinho guardado na conta e recuperado em outro dispositivo, link do lembrete aberto sem
// login (com as mudanças de preço mostradas antes do pagamento), link vencido, saída da conta e tela da Administração.
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';
import { scanCarts } from '../../services/finance/carts.mjs';
import { dispatch } from '../../services/api/mail-center.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };
const items = page => page.evaluate(() => JSON.parse(localStorage.getItem('nexo-carrinho') || '{"items":[]}').items.map(i => i.slug));

test('Carrinho na conta: montado num dispositivo, recuperado no outro; ao sair, some do navegador e continua na conta', async ({ page, app, browser }) => {
  openCatalog(app);
  await enter(page, app, 'aluno', app.student);
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Comprar: IA do Zero na Prática' }).click();
  await page.getByRole('button', { name: 'Comprar: Excel Básico — Domínio da Rotina sem Medo de Errar' }).click();
  await expect(page.locator('#cart-count')).toHaveText('2');
  await expect.poll(() => app.sql.prepare('SELECT items FROM carts WHERE user_id=?').get(app.student.id)?.items).toBe('["ia-do-zero-na-pratica","excel-basico"]');
  // Outro dispositivo: navegador novo, mesma conta.
  const other = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'pt-BR', viewport: { width: 390, height: 844 } });
  const phone = await other.newPage();
  await enter(phone, app, 'aluno', app.student);
  await phone.goto(app.origin + '/carrinho');
  await expect(phone.locator('#cart-restore')).toContainText('Recuperamos o carrinho salvo na sua conta');
  await expect(phone.locator('#cart-restore')).not.toContainText('null');
  await expect(phone.locator('#cart-summary .cart-items li')).toHaveCount(2);
  await expect(phone.locator('#cart-summary .cart-total strong')).toHaveText('R$ 34,90');
  expect(await items(phone)).toEqual(['ia-do-zero-na-pratica', 'excel-basico']);
  expect(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(phone, 'celular-carrinho-recuperado-da-conta');
  // Remover no celular atualiza a conta; o primeiro dispositivo vê a mudança ao voltar.
  await phone.locator('#cart-summary').getByRole('button', { name: /^Remover Excel Básico/ }).click();
  await expect.poll(() => app.sql.prepare('SELECT items FROM carts WHERE user_id=?').get(app.student.id)?.items).toBe('["ia-do-zero-na-pratica"]');
  await page.evaluate(() => localStorage.removeItem('nexo-carrinho'));
  await page.goto(app.origin + '/carrinho');
  await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(1);
  // Sair da conta: o carrinho dela deixa de aparecer neste navegador e continua guardado na conta.
  await phone.getByRole('button', { name: 'Menu', exact: true }).click();
  await Promise.all([phone.waitForEvent('load'), phone.getByRole('button', { name: 'Sair da conta' }).click()]);
  await expect(phone).toHaveURL(app.origin + '/carrinho');
  await expect.poll(() => phone.evaluate(() => JSON.parse(localStorage.getItem('nexo-carrinho') || '{"items":[]}').items.length)).toBe(0);
  await expect(phone.locator('#cart-count')).toBeHidden();
  await expect(phone.locator('#cart-summary')).toContainText('Seu carrinho está vazio');
  expect(app.sql.prepare('SELECT items FROM carts WHERE user_id=?').get(app.student.id).items).toBe('["ia-do-zero-na-pratica"]');
  await other.close();
});

test('Link do lembrete: abre sem login em outro dispositivo, mostra o que mudou e leva à finalização; link vencido é recusado', async ({ page, app, browser }) => {
  openCatalog(app);
  const student = await app.identity('student', 'lembrete@example.invalid', 'Lia Lembrete Souza');
  app.sql.prepare('INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email) VALUES (?,1,1,1,1)').run(student.id);
  app.sql.prepare('UPDATE cart_settings SET reminders=1, inactivity_hours=1 WHERE id=1').run();
  const { default: worker } = await import('../../services/api/worker.mjs');
  await worker.fetch(new Request(app.origin + '/api/v1/carrinho', { method: 'POST', headers: { Cookie: student.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: ['excel-basico', 'excel-intermediario'], mode: 2 }) }), app.env);
  app.sql.prepare('UPDATE carts SET updated_at=unixepoch()-7200 WHERE user_id=?').run(student.id);
  await scanCarts(app.env);
  await dispatch(app.env, { limit: 5 });
  const mail = app.sql.prepare("SELECT body FROM mail_simulated WHERE to_email='lembrete@example.invalid'").all();
  expect(mail).toHaveLength(1);
  const token = mail[0].body.match(/\/carrinho#retomar=([a-f0-9]{64})/)[1];
  // O preço de um curso mudou depois do envio.
  const version = app.sql.prepare("SELECT version_id AS v FROM catalog_courses WHERE slug='excel-intermediario'").get().v;
  // Preço publicado pela gestão (catálogo e oferta Pix mudam juntos).
  app.sql.prepare('UPDATE pix_offers SET price_cents=2490 WHERE version_id=?').run(version);
  app.sql.prepare("UPDATE catalog_courses SET price_cents=2490, promo_cents=NULL WHERE slug='excel-intermediario'").run();
  // Dispositivo sem sessão: a seleção volta, o token sai da barra de endereço e a mudança aparece antes do pagamento.
  await page.goto(app.origin + '/carrinho#retomar=' + token);
  const box = page.locator('#cart-restore');
  await expect(box).toContainText('Seleção recuperada');
  await expect(box).not.toContainText('null');
  await expect(box).toContainText('O valor de Excel Intermediário — Análise de Dados e Produtividade Corporativa mudou de R$ 19,90 para R$ 24,90.');
  await expect(page).toHaveURL(app.origin + '/carrinho');
  expect(await items(page)).toEqual(['excel-basico', 'excel-intermediario']);
  await expect(page.locator('#cart-summary .cart-items')).toContainText('R$ 24,90');
  await expect(page.locator('#cart-summary .cart-total strong')).toHaveText('R$ 34,90');
  await shot(page, 'computador-carrinho-retomado-pelo-link');
  await page.locator('#cart-summary').getByRole('link', { name: 'Finalizar compra' }).click();
  await expect(page).toHaveURL(/\/checkout\?itens=excel-basico,excel-intermediario$/);
  await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
  // Nenhum cookie de sessão foi criado pelo link.
  expect((await page.context().cookies()).filter(c => c.name.startsWith('__Host-nexo'))).toHaveLength(0);
  // Link vencido (enviado há 3 dias, validade de 48 horas): explica e não mexe no carrinho.
  const fresh = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'pt-BR', viewport: { width: 360, height: 800 } });
  const late = await fresh.newPage();
  const { createHash, randomBytes } = await import('node:crypto');
  const old = randomBytes(32).toString('hex');
  app.sql.prepare(`INSERT INTO cart_links(token_hash,user_id,revision,items,preset,prices,total_cents,coupon,created_at,expires_at)
    SELECT ?, user_id, revision, items, preset, prices, total_cents, coupon, unixepoch()-259200, unixepoch()-86400 FROM cart_links LIMIT 1`)
    .run(createHash('sha256').update(old).digest('hex'));
  await late.goto(app.origin + '/carrinho#retomar=' + old);
  await expect(late.locator('#cart-restore')).toContainText('Não foi possível recuperar a seleção');
  await expect(late.locator('#cart-restore')).toContainText(/Este link de recuperação venceu em \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}\./);
  await expect(late.locator('#cart-summary')).toContainText('Seu carrinho está vazio');
  expect(await late.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await shot(late, 'celular-link-vencido');
  await fresh.close();
});

test('Administração › Vendas › Carrinhos e lembretes: regras, números do período e situação de cada carrinho', async ({ page, app }) => {
  openCatalog(app);
  await enter(page, app, 'gestao#vendas/carrinhos', app.admin);
  const panel = page.locator('.admin-panel[data-panel="vendas/carrinhos"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#caReminders')).not.toBeChecked();
  await expect(page.locator('#caHours')).toHaveValue('24');
  await expect(page.locator('#caLink')).toHaveValue('72');
  await expect(page.locator('#caRows')).toContainText('Nenhum carrinho salvo nas contas neste período.');
  await page.locator('#caReminders').check();
  await page.locator('#caHours').fill('6');
  await page.locator('#caSave').click();
  await expect(page.locator('#caStatus')).toContainText('Regras salvas. Lembrete ligado');
  expect(app.sql.prepare('SELECT reminders, inactivity_hours AS h FROM cart_settings').get()).toEqual(expect.objectContaining({ reminders: 1, h: 6 }));
  // Um carrinho de aluno que passou do prazo, sem aceite de ofertas: abandonado, sem lembrete.
  const { default: worker } = await import('../../services/api/worker.mjs');
  await worker.fetch(new Request(app.origin + '/api/v1/carrinho', { method: 'POST', headers: { Cookie: app.student.cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: ['excel-basico'] }) }), app.env);
  app.sql.prepare('UPDATE carts SET updated_at=unixepoch()-30000').run();
  await page.locator('#caRun').click();
  await expect(page.locator('#caStatus')).toContainText('Rodada concluída: 1 carrinho(s) conferido(s), 0 lembrete(s) na fila, 1 sem lembrete');
  await expect(page.locator('#caRows tr')).toHaveCount(1);
  await expect(page.locator('#caRows')).toContainText('Abandonado (sem lembrete)');
  await expect(page.locator('#caRows')).toContainText('não enviado: sem permissão de contato');
  await expect(page.locator('#caRows')).toContainText(/•••@/);
  await expect(page.locator('#caTotals')).toContainText('Abandonados (passaram do prazo)1');
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await shot(page, 'gestao-carrinhos');
});
