import { test, expect, button, enter, openPanel, openScreen, adminLogout, studentLogout } from './fixture.mjs';
import { readFile } from 'node:fs/promises';

async function admin(page, app) {
  await enter(page, app, 'gestao', app.admin);
  await expect(page.locator('#management')).toBeVisible();
}
const section = (page, name) => page.getByRole('navigation', { name: 'Seções da tela' }).getByRole('link', { name: new RegExp('^' + name + '( · \\d+)?$') });
async function student(page, app, account = app.student) {
  await enter(page, app, 'aluno?qa=1', account);
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
}
async function issue(page, title = 'Planilhas') {
  await page.getByRole('button', { name: new RegExp('Gerar Pix de teste.*' + title) }).click();
  await expect(page.locator('#chargeTitle')).toContainText(title);
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  const copy = await page.locator('#copyPaste').inputValue();
  const qr = await page.locator('#qr').getAttribute('src');
  await expect.poll(() => page.locator('#qr').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  return { copy, qr, ref: copy.split(':')[1] };
}
test('01 • Administrador mantém a sessão na recarga e ao reabrir o navegador; depois de sair, precisa de senha e código', async ({ page, app }) => {
  await admin(page, app);
  await openPanel(page, 'Pedidos');
  await page.reload();
  await expect(page.locator('#management')).toBeVisible();
  await expect(page.locator('#panelTitle')).toHaveText('Vendas e pedidos');
  await expect(section(page, 'Pix e conciliação')).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => document.cookie.includes('__Host-nexo'))).toBe(false);
  const reopened = await page.context().newPage();
  await reopened.goto(app.origin + '/gestao#alunos');
  await expect(reopened.locator('#panelTitle')).toHaveText('Alunos e matrículas');
  await reopened.close();
  await adminLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await page.goto(app.origin + '/gestao');
  await expect(page).toHaveURL(/\/entrar\?next=%2Fgestao/);
  await expect(page.getByLabel('Senha', { exact: true })).toBeVisible();
});

test('02 • Rascunho persiste na gestão mas não aparece no catálogo publicado', async ({ page, app }) => {
  await admin(page, app);
  await openPanel(page, 'Conteúdo e avaliações');
  await page.locator('#academic summary').click();
  const title = 'Desenvolvimento de carreira';
  await page.locator('#academic').getByLabel('Título').fill(title);
  await button(page, 'Cadastrar rascunho').click();
  await expect(page.locator('#courseList')).toContainText(title);
  await page.reload();
  await expect(page.locator('#courseList')).toContainText(title);
  await expect(page.locator('#plan select option').filter({ hasText: title })).toHaveCount(1);
  const response = await page.request.get(app.origin + '/api/v1/courses');
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).items.map(i => i.title)).toEqual(['Planilhas para o trabalho']);
});

test('03 • Cadastro de aluno normaliza e-mail e trata duplicação sem segunda auditoria', async ({ page, app }) => {
  await admin(page, app);
  await openPanel(page, 'Alunos');
  const email = page.getByLabel('E-mail', { exact: true });
  await email.fill('Aluno.Novo@Example.invalid');
  await button(page, 'Cadastrar aluno').click();
  await expect(page.locator('#studentList')).toContainText('aluno.novo@example.invalid');
  await email.fill('aluno.novo@example.invalid');
  await button(page, 'Cadastrar aluno').click();
  await expect(page.locator('#status')).toHaveText('Este e-mail já está cadastrado.');
  await page.reload();
  await expect(page.locator('#studentList li')).toHaveCount(2);
  expect(app.sql.prepare("SELECT COUNT(*) n FROM audit_events WHERE action='student.create'").get().n).toBe(1);
});

test('04 • Menu lateral: dez telas na ordem da referência, seção e destaque persistentes, voltar e avançar, recolher com preferência e gaveta no celular', async ({ page, app }) => {
  await admin(page, app);
  const nav = page.getByRole('navigation', { name: 'Painéis da Administração' });
  // As dez telas da referência, mais a Central de Relatórios e Exportações (pedido de 18/12/2026), antes de Equipe e acessos.
  await expect(nav.getByRole('link')).toHaveText(['Visão geral', 'Alunos', 'Cursos', 'Aulas', 'Trilhas', 'Avaliações', 'Vendas', 'Certificados', /^Atendimento/, 'Relatórios e exportações', 'Equipe e acessos']);
  await expect(nav.getByRole('link', { name: 'Visão geral' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('link', { name: 'Configurações' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Voltar ao site' })).toHaveAttribute('href', '/');
  await openPanel(page, 'Combos');
  await expect(page).toHaveURL(/#cursos\/combos$/);
  await expect(nav.getByRole('link', { name: 'Cursos', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await openScreen(page, 'Certificados');
  await page.goBack();
  await expect(page.locator('#panelTitle')).toHaveText('Catálogo de cursos');
  await expect(section(page, 'Combos')).toHaveAttribute('aria-current', 'page');
  await page.goForward();
  await expect(page.locator('#panelTitle')).toHaveText('Certificados');
  await page.reload();
  await expect(page.locator('#panelTitle')).toHaveText('Certificados');
  // Endereço antigo da versão anterior continua levando à seção certa.
  await page.goto(app.origin + '/gestao#ofertas');
  await expect(page.locator('#panelTitle')).toHaveText('Catálogo de cursos');
  await expect(section(page, 'Página e oferta')).toHaveAttribute('aria-current', 'page');
  // Recolher: só ícones, nomes acessíveis preservados e preferência mantida na recarga.
  await page.getByRole('button', { name: 'Recolher menu' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'collapsed');
  await expect(nav.getByRole('link', { name: 'Vendas', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'collapsed');
  await page.getByRole('button', { name: 'Expandir menu' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'open');
  // Teclado: Tab chega aos itens do menu e Enter abre a tela.
  await nav.getByRole('link', { name: /^Atendimento/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#panelTitle')).toHaveText('Central de atendimento');
  // Celular: menu em gaveta; fecha com Esc, com toque fora e ao escolher uma tela.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  await menu.click();
  await expect(page.locator('#sidebar')).toBeInViewport();
  await page.keyboard.press('Escape');
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.locator('#sidebarBackdrop').click({ position: { x: 370, y: 420 } });
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  await menu.click();
  await nav.getByRole('link', { name: 'Alunos', exact: true }).click();
  await expect(page.locator('#panelTitle')).toHaveText('Alunos e matrículas');
  await expect(page.locator('#sidebar')).not.toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('05 • Alteração não salva pede confirmação antes de trocar de tela ou de seção', async ({ page, app }) => {
  await admin(page, app);
  await openPanel(page, 'Alunos');
  await page.getByLabel('E-mail', { exact: true }).fill('rascunho@example.invalid');
  const nav = page.getByRole('navigation', { name: 'Painéis da Administração' });
  await nav.getByRole('link', { name: 'Cursos', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Alterações não salvas' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar editando' }).click();
  await expect(page.locator('#panelTitle')).toHaveText('Alunos e matrículas');
  await expect(section(page, 'Contas e sessões')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByLabel('E-mail', { exact: true })).toHaveValue('rascunho@example.invalid');
  // Outra seção da mesma tela também pede confirmação.
  await section(page, 'Matrículas e atividades').click();
  await expect(page.getByRole('dialog', { name: 'Alterações não salvas' })).toBeVisible();
  await page.getByRole('button', { name: 'Continuar editando' }).click();
  await nav.getByRole('link', { name: 'Cursos', exact: true }).click();
  await page.getByRole('button', { name: 'Sair sem salvar' }).click();
  await expect(page.locator('#panelTitle')).toHaveText('Catálogo de cursos');
});

test('06 • Saída do aluno invalida a sessão compartilhada em outra aba', async ({ page, app }) => {
  await student(page, app);
  const second = await page.context().newPage();
  await second.goto(app.origin + '/aluno');
  await expect(second.locator('#sessionStatus')).toHaveText('Sessão ativa');
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await expect(second).toHaveURL(/\/entrar\?next=%2Faluno/);
  expect(await second.evaluate(async () => (await fetch('/api/v1/enrollments')).status)).toBe(401);
});

test('07 • Duas ofertas geram QR e Copia e Cola exclusivos e permitem retomar o pedido correto', async ({ page, app }) => {
  app.offer('Idiomas');
  await student(page, app);
  const first = await issue(page);
  const second = await issue(page, 'Idiomas');
  expect(first.copy !== second.copy && first.qr !== second.qr).toBe(true);
  await page.getByRole('button', { name: /Retomar pedido.*Planilhas/ }).click();
  await expect(page.locator('#copyPaste')).toHaveValue(first.copy);
  expect((await page.locator('#qr').getAttribute('src')) === first.qr).toBe(true);
  expect(app.sql.prepare('SELECT COUNT(*) n FROM pix_codes').get().n).toBe(2);
});

test('08 • Só a consulta independente confirma, inclusive após webhook sem assinatura ou prematuro', async ({ page, app }) => {
  await student(page, app);
  const { ref } = await issue(page);
  expect((await app.signal(ref, {}, false)).status).toBe(403);
  expect((await app.signal(ref)).status).toBe(204);
  await button(page, 'Consultar pagamento').click();
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  await expect(page.locator('#myEnrollments')).toContainText('Nenhuma matrícula');
  expect((await app.signal(ref, { status: 'confirmed' })).status).toBe(204);
  await button(page, 'Consultar pagamento').click();
  await expect(page.locator('#qaResult')).toContainText('confirmado');
  await expect(page.locator('#paymentCode')).toBeHidden();
});

test('09 • Webhook repetido matricula automaticamente uma vez, sem liberar outro aluno', async ({ page, app, browser }) => {
  const another = await app.identity('student', 'colega@example.invalid');
  await student(page, app);
  const { ref } = await issue(page);
  await page.close();
  expect((await app.signal(ref, { status: 'confirmed' })).status).toBe(204);
  expect((await app.signal(ref)).status).toBe(204);
  const owner = await page.context().newPage();
  await owner.goto(app.origin + '/aluno');
  await expect(owner.locator('#myEnrollments li')).toHaveCount(1);
  await expect(owner.locator('#myEnrollments')).toContainText('Planilhas');
  await expect(owner.locator('#qaCheckout')).toBeHidden();
  const other = await browser.newPage();
  try {
    await student(other, app, another);
    await expect(other.locator('#myEnrollments')).toContainText('Nenhuma matrícula');
    await expect(other.getByRole('button', { name: /Gerar Pix/ })).toBeVisible();
  } finally { await other.close(); }
});

test('10 • Filtros e CSV refletem estorno parcial, pedido cancelado e provedor sem registros', async ({ page, app }) => {
  app.offer('Idiomas');
  await student(page, app);
  const first = await issue(page);
  const second = await issue(page, 'Idiomas');
  expect((await app.signal(first.ref, { status: 'confirmed' })).status).toBe(204);
  expect((await app.signal(first.ref, { refunds: [{ id: 'QA1', amountCents: 490 }] })).status).toBe(204);
  expect((await app.signal(second.ref, { status: 'cancelled' })).status).toBe(204);
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await admin(page, app);
  await openPanel(page, 'Financeiro');
  for (const [status, provider, orders, net] of [
    ['confirmed', 'pix_test', 1, '15,00'], ['cancelled', 'pix_test', 1, '0,00'], ['confirmed', 'outro', 0, '0,00']
  ]) {
    await page.getByRole('combobox', { name: /Status/ }).selectOption(status);
    await page.getByLabel('Provedor').fill(provider);
    await button(page, 'Aplicar filtros').click();
    const link = page.locator('#financeExport');
    await expect(link).toHaveAttribute('href', '/api/v1/admin/finance.csv?status=' + status + '&provider=' + provider);
    await expect(page.locator('#financeTotals dd').first()).toHaveText(String(orders));
    await expect(page.locator('#financeTotals dd').last()).toContainText(net);
    const promise = page.waitForEvent('download');
    await link.click();
    const file = await readFile(await (await promise).path(), 'utf8');
    expect(file.startsWith('\uFEFFIndicador;Valor\r\n')).toBe(true);
    expect(file).toContain('Pedidos;' + orders);
    expect(file).toContain('Saldo líquido (BRL);' + net);
    expect(file).not.toContain('@example.invalid');
  }
});
