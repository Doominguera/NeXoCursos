import { test, expect, button, enter, openPanel, adminLogout, studentLogout } from './fixture.mjs';
import { readFile } from 'node:fs/promises';
import { curriculum } from '../support/curriculum.mjs';

test('Admin entra, cadastra curso e aluno, sai e perde acesso', async ({ page, app }) => {
  await enter(page, app, 'gestao', app.admin);
  await expect(page.locator('#management')).toBeVisible();
  await openPanel(page, 'Conteúdo e avaliações');
  await page.locator('#academic summary').click();
  await page.locator('#academic').getByLabel('Título').fill('Comunicação profissional');
  await button(page, 'Cadastrar rascunho').click();
  await expect(page.locator('#courseList')).toContainText('Comunicação profissional');
  await openPanel(page, 'Alunos');
  await page.getByLabel('E-mail', { exact: true }).fill('teste@example.invalid');
  await button(page, 'Cadastrar aluno').click();
  await expect(page.locator('#studentList')).toContainText('teste@example.invalid');
  await expect(page.locator('#studentList')).toContainText('Sem senha criada');
  await adminLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  expect(await page.evaluate(async () => (await fetch('/api/v1/admin/students')).status)).toBe(401);
  await page.goto(app.origin + '/gestao#alunos');
  await expect(page).toHaveURL(/\/entrar\?next=%2Fgestao%23alunos/);
  expect(app.sql.prepare("SELECT status FROM course_versions WHERE status='draft'").get().status).toBe('draft');
});

test('Sem convites: aluno entra com senha e código, nunca alcança a Administração e a revogação o desconecta', async ({ page, app, browser }) => {
  await enter(page, app, 'gestao', app.admin);
  await expect(page.getByText(/convite/i)).toHaveCount(0);
  const pupil = await browser.newPage();
  try {
    await enter(pupil, app, 'aluno', app.student);
    await expect(pupil.locator('#sessionStatus')).toHaveText('Sessão ativa');
    expect(await pupil.evaluate(async () => (await fetch('/api/v1/admin/finance')).status)).toBe(403);
    // Pela URL: a Administração mostra só o aviso, sem nenhum dado.
    await pupil.goto(app.origin + '/gestao#financeiro');
    await expect(pupil.getByText('Esta área é exclusiva da equipe NeXo.')).toBeVisible();
    await expect(pupil.locator('#management')).toBeHidden();
    await expect(pupil.locator('#financeTotals dd')).toHaveCount(0);
    await pupil.goto(app.origin + '/aluno');
    await openPanel(page, 'Alunos');
    const row = page.locator('#studentList li', { hasText: app.student.email });
    await row.getByRole('button', { name: 'Encerrar sessões' }).click();
    await expect(page.locator('#studentsStatus')).toContainText('Sessões encerradas');
    await pupil.reload();
    await expect(pupil).toHaveURL(/\/entrar\?next=%2Faluno/);
  } finally { await pupil.close(); }
});

test('Pix simulado passa pelo webhook, matricula e aparece nos filtros e no CSV', async ({ page, app }) => {
  await enter(page, app, 'aluno?qa=1', app.student);
  await expect(page.locator('#myEnrollments')).toContainText('Nenhuma matrícula disponível');
  await page.getByRole('button', { name: /Gerar Pix de teste/ }).click();
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  await expect(page.locator('#amount')).toContainText('19,90');
  await expect(page.locator('#copyPaste')).toHaveValue(/^NEXO-TESTE-SEM-VALOR:[a-f0-9]{32}$/);
  await expect.poll(() => page.locator('#qr').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
  const payload = await page.locator('#copyPaste').inputValue();
  await page.reload();
  await page.getByRole('button', { name: /Retomar pedido/ }).click();
  await expect(page.locator('#copyPaste')).toHaveValue(payload);
  await button(page, 'Consultar pagamento').click();
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  expect(app.sql.prepare('SELECT count(*) n FROM enrollments').get().n).toBe(0);
  expect((await app.confirm()).status).toBe(204);
  expect(app.sql.prepare('SELECT count(*) n FROM enrollments').get().n).toBe(1);
  await button(page, 'Consultar pagamento').click();
  await expect(page.locator('#qaResult')).toHaveText('Pagamento de teste confirmado.');
  await expect(page.locator('#myEnrollments')).toContainText('Planilhas para o trabalho');
  await expect(page.locator('#paymentCode')).toBeHidden();
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await enter(page, app, 'gestao', app.admin);
  await openPanel(page, 'Matrículas');
  await expect(page.locator('#enrollmentList')).toContainText('Planilhas para o trabalho');
  await openPanel(page, 'Financeiro');
  await page.getByRole('combobox', { name: /Status/ }).selectOption('confirmed');
  await page.getByLabel('Provedor').fill('pix_test');
  await button(page, 'Aplicar filtros').click();
  const link = page.locator('#financeExport');
  await expect(link).toHaveAttribute('href', '/api/v1/admin/finance.csv?status=confirmed&provider=pix_test');
  await expect(page.locator('#financeTotals')).toContainText('19,90');
  const download = page.waitForEvent('download');
  await link.click();
  const csv = await download;
  expect(csv.suggestedFilename()).toBe('nexo-financeiro.csv');
  expect(await readFile(await csv.path(), 'utf8')).toContain('Saldo líquido (BRL);19,90');
});

test('Aluno só vê a avaliação após revisão e créditos, com aprovação persistente', async ({ page, app, browser }) => {
  await enter(page, app, 'aluno?qa=1', app.student);
  await page.getByRole('button', { name: /Gerar Pix de teste/ }).click();
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  expect((await app.confirm()).status).toBe(204);
  await button(page, 'Consultar pagamento').click();
  await expect(page.locator('#qaResult')).toHaveText('Pagamento de teste confirmado.');
  await page.goto(app.origin + '/aluno?qa=1#cursos');
  await button(page, 'Abrir curso').click();
  await expect(page.locator('#lesson')).toContainText('Conteúdo ainda em revisão');
  await expect(page.getByRole('radio')).toHaveCount(0);
  expect(await page.evaluate(async () => (await fetch('/api/v1/admin/learning/credits', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
  })).status)).toBe(403);
  const admin = await browser.newPage();
  try {
    await enter(admin, app, 'gestao', app.admin);
    await openPanel(admin, 'Conteúdo e avaliações');
    await admin.locator('#academic summary').click();
    await admin.locator('#plan select').selectOption({ index: 1 });
    await admin.locator('#plan input[type=file]').setInputFiles({
      name: 'plano-qa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(curriculum()))
    });
    await expect(admin.locator('#planSummary')).toContainText('4800 minutos');
    await admin.locator('#plan').getByRole('checkbox').check(); // a gestão agora tem outra caixa (oferta)
    await button(admin, 'Registrar plano').click();
    await expect(admin.locator('#academicStatus')).toContainText('Plano registrado');
    await openPanel(admin, 'Matrículas');
    await admin.locator('#matriculas details summary').click();
    await admin.locator('#credit select[name=enrollmentId]').selectOption({ index: 1 });
    for (const [id, evidence] of [['a0', 'registro-1'], ['a1', 'registro-2']]) {
      await admin.locator('#credit select[name=activityId]').selectOption(id);
      await admin.getByLabel('Referência da evidência').fill(evidence);
      await button(admin, 'Validar atividade').click();
      await expect(admin.locator('#credit option[value=' + id + ']')).toHaveCount(0);
    }
    await expect(admin.locator('#status')).toContainText('Todas as atividades do ciclo foram validadas');
  } finally { await admin.close(); }
  await button(page, 'Abrir curso').click();
  await expect(page.locator('#lesson')).toContainText('4800 de 4800 minutos validados');
  for (let i = 0; i < 10; i++) {
    const correct = i % 2;
    const exercise = page.getByRole('group', { name: 'Exercício ' + (i + 1) + ' de homologação', exact: true });
    await exercise.getByRole('radio').nth(i < 7 ? correct : 1 - correct).check();
  }
  await button(page, 'Enviar respostas').click();
  await expect(page.locator('#lesson')).toContainText('Ciclo concluído com aprovação.');
  await page.reload();
  await button(page, 'Abrir curso').click();
  await expect(page.locator('#lesson')).toContainText('Tentativa 1 · Nota 7');
  await expect(page.getByRole('radio')).toHaveCount(0);
});

test('Celular exibe o pedido sem rolagem horizontal e limpa Pix e sessão ao sair', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page, app, 'aluno?qa=1', app.student);
  await page.getByRole('button', { name: /Gerar Pix de teste/ }).click();
  await expect(page.locator('#paymentCode')).toBeVisible();
  await expect(page.locator('#offers button')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  expect(await page.evaluate(async () => (await fetch('/api/v1/qa/checkout')).status)).toBe(401);
  // O botão Voltar não reabre dados protegidos: a página confere a sessão e manda para a entrada.
  await page.goBack();
  await expect(page).toHaveURL(/\/entrar\?next=/);
  await expect(page.locator('#copyPaste')).toHaveCount(0);
  await enter(page, app, 'gestao', app.admin);
  await openPanel(page, 'Conteúdo e avaliações');
  await page.locator('#academic summary').click();
  await expect(page.locator('#plan')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
