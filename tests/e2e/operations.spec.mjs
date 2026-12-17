import { test, expect, button, enter } from './fixture.mjs';
import { readFile } from 'node:fs/promises';

async function admin(page, app) {
  await enter(page, app, 'gestao', app.admin.code);
  await expect(page.locator('#management')).toBeVisible();
}
async function student(page, app, account = app.student) {
  await enter(page, app, 'student?qa=1', account.code);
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
async function invite(page) {
  await button(page, 'Emitir convite').click();
  return page.getByLabel('Convite válido por dez minutos').inputValue();
}

test('01 • Administrador mantém sessão na recarga e não pode reutilizar o convite', async ({ page, app }) => {
  await admin(page, app);
  await page.reload();
  await expect(page.locator('#management')).toBeVisible();
  expect(await page.evaluate(() => document.cookie.includes('__Host-nexo'))).toBe(false);
  await button(page, 'Sair').click();
  await expect(page.locator('#status')).toHaveText('Sessão encerrada');
  await enter(page, app, 'gestao', app.admin.code);
  await expect(page.locator('#status')).toHaveText('Credencial inválida');
  await expect(page.locator('#management')).toBeHidden();
});

test('02 • Rascunho persiste na gestão mas não aparece no catálogo publicado', async ({ page, app }) => {
  await admin(page, app);
  const title = 'Desenvolvimento de carreira';
  await page.getByLabel('Título').fill(title);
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
  const email = page.getByLabel('E-mail');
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

test('04 • Reemissão substitui convite, ocultar retira o código da interface', async ({ page, app, browser }) => {
  await admin(page, app);
  const first = await invite(page);
  await button(page, 'Ocultar').click();
  await expect(page.getByLabel('Convite válido por dez minutos')).toHaveCount(0);
  const second = await invite(page);
  expect(first !== second).toBe(true);
  const pupil = await browser.newPage();
  try {
    await enter(pupil, app, 'student', first);
    await expect(pupil.locator('#sessionStatus')).toHaveText('Acesso ou operação indisponível');
    await student(pupil, app, { code: second });
  } finally { await pupil.close(); }
});

test('05 • Desistir da revogação preserva o convite e repetir a revogação é idempotente', async ({ page, app }) => {
  await admin(page, app);
  await invite(page);
  page.once('dialog', dialog => dialog.dismiss());
  await button(page, 'Revogar convites').click();
  await expect(page.getByLabel('Convite válido por dez minutos')).toHaveCount(1);
  for (const expected of [1, 0]) {
    page.once('dialog', dialog => dialog.accept());
    await button(page, 'Revogar convites').click();
    await expect(page.locator('#status')).toHaveText('Convites revogados: ' + expected);
  }
});

test('06 • Saída do aluno invalida a sessão compartilhada em outra aba', async ({ page, app }) => {
  await student(page, app);
  const second = await page.context().newPage();
  await second.goto(app.origin + '/student');
  await expect(second.locator('#sessionStatus')).toHaveText('Sessão ativa');
  await button(page, 'Sair').click();
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão encerrada');
  await second.reload();
  await expect(second.locator('#studentLogin')).toBeVisible();
  await expect(second.locator('#qaCheckout')).toBeHidden();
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
  await owner.goto(app.origin + '/student');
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
  await button(page, 'Sair').click();
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão encerrada');
  await admin(page, app);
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
