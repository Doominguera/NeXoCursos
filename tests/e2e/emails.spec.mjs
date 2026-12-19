import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Prioridade 02 na Administração: modelos de e-mail (edição, prévia, teste e versão) e recados por público, com
// quantidade antes da confirmação, registro de envios e descadastro pelo link do e-mail.
const inbox = (app, to) => app.sql.prepare('SELECT subject, body FROM mail_simulated WHERE to_email=? ORDER BY rowid').all(to);
const overflow = page => page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);

test('Modelo de e-mail: edição com variáveis, prévia, teste para a equipe e nova versão usada no envio real', async ({ page, app }) => {
  await enter(page, app, 'gestao#atendimento/emails', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/emails"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#mtList .mt-item')).toHaveCount(14);
  await expect(page.locator('#mtProvider')).toContainText('caixa simulada dos testes');
  await page.locator('#mtList .mt-item').filter({ hasText: 'Código de acesso' }).click();
  await expect(page.locator('#mtName')).toHaveText('Código de acesso');
  await expect(page.locator('#mtFooter')).toContainText('a equipe da NeXo nunca pede códigos');
  // Sem {{codigo}} o servidor recusa e explica.
  await panel.getByLabel('Texto').fill('Olá, {{nome}}. Entre na NeXo.');
  await panel.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.locator('#mtStatus')).toHaveText('O texto precisa conter {{codigo}}.');
  await panel.getByLabel('Texto').fill('Olá, {{nome}}! Use o código abaixo:\n\n');
  await page.locator('#mtVars').getByRole('button', { name: '{{codigo}}' }).click();
  await panel.getByLabel('Assunto').fill('Seu código para entrar na NeXo');
  await panel.getByRole('button', { name: 'Pré-visualizar' }).click();
  await expect(page.locator('#mtPrevSubject')).toHaveText('Seu código para entrar na NeXo');
  await expect(page.locator('#mtPrevText')).toContainText('Olá, Maria Silva! Use o código abaixo:');
  await expect(page.locator('#mtPrevText')).toContainText('000000');
  await panel.getByRole('button', { name: 'Enviar teste' }).click();
  await expect(page.locator('#mtStatus')).toContainText('Teste aceito pelo provedor para ad•••@example.invalid');
  expect(inbox(app, app.admin.email).at(-1).subject).toBe('[TESTE] Seu código para entrar na NeXo');
  await panel.getByRole('button', { name: 'Salvar modelo' }).click();
  await expect(page.locator('#mtStatus')).toHaveText('Modelo salvo (versão 2).');
  await page.locator('#mtEditor details summary').click();
  await expect(page.locator('#mtHistory li')).toHaveCount(2);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  // O aluno recebe o código com o texto novo e o rodapé de segurança.
  const r = await page.request.post(app.origin + '/api/v1/account/login', { headers: { Origin: app.origin }, data: { email: app.student.email, password: app.student.password } });
  expect(r.status()).toBe(202);
  const mail = inbox(app, app.student.email).at(-1);
  expect(mail.subject).toBe('Seu código para entrar na NeXo');
  expect(mail.body).toMatch(/^Olá, Aluno Teste! Use o código abaixo:\n\n\d{6}\n\nEle vale por 10 minutos/);
});

test('Recado para os alunos de um curso: contagem, confirmação, registro e descadastro pelo link', async ({ page, app }) => {
  openCatalog(app);
  const version = app.sql.prepare("SELECT version_id AS v FROM catalog_courses WHERE slug='excel-basico'").get().v;
  app.sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(crypto.randomUUID(), app.student.id, version);
  await enter(page, app, 'gestao#atendimento/recados', app.admin);
  const panel = page.locator('.admin-panel[data-panel="atendimento/recados"]');
  await expect(panel).toBeVisible();
  await panel.locator('#mcAudience').selectOption('curso');
  await panel.getByLabel('Curso', { exact: true }).selectOption('excel-basico');
  await panel.getByLabel('Assunto').fill('Aula ao vivo de {{curso}}');
  await panel.getByLabel('Mensagem').fill('Olá, {{nome}}! Na quinta teremos uma aula ao vivo.');
  await panel.getByRole('button', { name: 'Contar destinatários' }).click();
  await expect(page.locator('#mcStatus')).toHaveText('1 destinatário(s).');
  await panel.getByRole('button', { name: 'Revisar e enviar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Confirmar envio' });
  await expect(dialog).toContainText('Recado para 1 pessoa(s).');
  await dialog.getByRole('button', { name: 'Enviar agora' }).click();
  await expect(page.locator('#mcStatus')).toHaveText('Campanha concluída.');
  await expect(page.locator('#mcRows tr').first()).toContainText('Concluída');
  await expect(page.locator('#mlRows tr').first()).toContainText('Aceito pelo provedor');
  await expect(page.locator('#mlRows tr').first()).toContainText('st•••@example.invalid');
  const axe = await new AxeBuilder({ page }).include('.admin-panel[data-panel="atendimento/recados"]').analyze();
  expect(axe.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)).toEqual([]);
  const mail = inbox(app, app.student.email).at(-1);
  expect(mail.subject).toBe('Aula ao vivo de Excel Básico — Domínio da Rotina sem Medo de Errar');
  const token = mail.body.match(/\/descadastro#([a-f0-9]{64})/)[1];
  // Descadastro: o token sai da barra de endereço e a escolha fica registrada.
  const visitor = await page.context().browser().newPage({ ignoreHTTPSErrors: true });
  await visitor.goto(app.origin + '/descadastro#' + token);
  await expect(visitor).toHaveURL(app.origin + '/descadastro');
  await visitor.getByRole('button', { name: 'Não quero receber recados nem lembretes de estudo' }).click();
  await expect(visitor.locator('#unsubStatus')).toContainText('Pronto: você não receberá mais recados da equipe nem lembretes de estudo por e-mail.');
  expect(app.sql.prepare('SELECT notes, offers FROM mail_optout WHERE user_id=?').get(app.student.id)).toEqual({ notes: 0, offers: 1 });
  await visitor.close();
  await panel.getByRole('button', { name: 'Contar destinatários' }).click();
  await expect(page.locator('#mcStatus')).toHaveText('0 destinatário(s). Fora do envio: 1 descadastrado de recados.');
});

for (const width of [360, 768, 1440]) {
  test(`Central de e-mails em ${width} px: sem rolagem lateral`, async ({ page, app }) => {
    await page.setViewportSize({ width, height: 900 });
    await enter(page, app, 'gestao#atendimento/emails', app.admin);
    await expect(page.locator('#mtList .mt-item')).toHaveCount(14);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.goto(app.origin + '/gestao#atendimento/recados');
    await expect(page.locator('#mcForm')).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
    await page.goto(app.origin + '/descadastro');
    await expect(page.locator('#unsubIntro')).toContainText('precisa do link completo');
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}
