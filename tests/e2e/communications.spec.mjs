import { test, expect, button, enter, openPanel, studentLogout } from './fixture.mjs';

const desk = page => page.locator('#commDesk');
const click = (page, label) => button(desk(page),label).click();
const opt = page => desk(page).getByLabel('Receber ofertas e novidades por e-mail');

// Na Área do Aluno, a caixa de mensagens fica na tela Mensagens (sino do topo e menu Minha conta).
async function pupils(page, app) {
  await enter(page, app, 'aluno#mensagens',app.student);
  await expect(desk(page)).toBeVisible();
}
async function management(page, app) {
  await enter(page,app,'gestao#comunicacao',app.admin);
  await expect(desk(page)).toBeVisible();
}
async function optIn(page) {
  await click(page,'Minhas preferências');
  await opt(page).check();
  await click(page,'Salvar preferências');
  await expect(desk(page).getByRole('status')).toHaveText('Preferências salvas.');
}
// Uma conversa fictícia anterior ao login para exercitar a interface sem envelhecer sessões.
function history(app, days = 0) {
  const version = app.sql.prepare("SELECT id FROM course_versions WHERE status='published'").get().id;
  app.sql.prepare(`INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email,changed_at)
    VALUES (?,1,1,1,1,unixepoch()-?-60)`).run(app.student.id,days*86400);
  app.sql.prepare(`INSERT INTO comm_events(user_id,kind,actor_id,request_id,version_id,body,created_at)
    VALUES (?,'sent',?,?,?,'Posso ajudar com o curso?',unixepoch()-?)`)
    .run(app.student.id,app.admin.id,crypto.randomUUID(),version,days*86400);
}
const kinds = app => app.sql.prepare('SELECT kind FROM comm_events ORDER BY seq').all().map(x => x.kind);

test('Preferências do aluno persistem após recarga e uma aba antiga evita sobrescrever o aceite', async ({ app,page }) => {
  await pupils(page,app);
  await click(page,'Minhas preferências');
  await expect(opt(page)).not.toBeChecked();
  const old = await page.context().newPage();
  await old.goto(app.origin + '/aluno#mensagens');
  await click(old,'Minhas preferências');
  await expect(opt(old)).not.toBeChecked();
  await optIn(page);
  await desk(old).getByLabel('Avisos e recados sobre meus cursos').uncheck();
  await click(old,'Salvar preferências');
  await expect(desk(old).getByRole('status')).toContainText('A situação mudou');
  await page.reload();
  await click(page,'Minhas preferências');
  await expect(opt(page)).toBeChecked();
  await expect(desk(page).getByLabel('Avisos e recados sobre meus cursos')).toBeChecked();
  await old.close();
});

test('Gestão só pode iniciar uma simulação após aceite e a caixa exibe a mensagem como texto', async ({ app,page,browser }) => {
  const staff = await browser.newPage();
  try {
    await management(staff,app);
    await click(staff,'Contatos e preferências');
    await expect(desk(staff)).toContainText('Sem aceite');
    await expect(button(desk(staff),'Nova simulação')).toHaveCount(0);
    await pupils(page,app);
    await optIn(page);
    await click(staff,'Contatos e preferências');
    await click(staff,'Nova simulação');
    await desk(staff).getByLabel('Mensagem inicial').fill('Saiba mais sobre <b>planilhas</b>.');
    await click(staff,'Simular envio');
    await expect(desk(staff)).toContainText('Aguardando resposta');
    await click(page,'Caixa de entrada');
    await expect(desk(page)).toContainText('Saiba mais sobre <b>planilhas</b>.');
    await expect(desk(page).locator('article b')).toHaveCount(0);
    expect(kinds(app)).toEqual(['sent']);
  } finally { await staff.close(); }
});

test('Caixa móvel registra leitura explícita, mantém o recibo e remove todo o conteúdo ao sair', async ({ app,page }) => {
  history(app);
  await page.setViewportSize({width:390,height:844});
  await pupils(page,app);
  await click(page,'Não lidas');
  await expect(desk(page).locator('.commBadge')).toHaveText('1 não lida');
  await expect(desk(page)).toContainText('Posso ajudar com o curso?');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await click(page,'Marcar como lida');
  await expect(desk(page)).toContainText('Nenhuma mensagem pendente');
  await page.reload();
  await click(page,'Caixa de entrada');
  await expect(desk(page).locator('article small')).toContainText('Lida');
  await expect(desk(page).locator('.commBadge')).toHaveText('0 não lidas');
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await expect(desk(page)).toHaveCount(0);
});

test('Resposta do aluno interrompe um lembrete já vencido e a equipe responde na mesma conversa', async ({ app,page,browser }) => {
  history(app,5);
  const staff = await browser.newPage();
  try {
    await pupils(page,app);
    await click(page,'Caixa de entrada');
    await click(page,'Abrir conversa');
    await desk(page).getByLabel('Sua resposta').fill('Como faço a avaliação?');
    await click(page,'Registrar resposta');
    await expect(desk(page)).toContainText('Resposta do aluno');
    await management(staff,app);
    await click(staff,'Ver acompanhamentos');
    await click(staff,'Ver conversa');
    await expect(desk(staff)).toContainText('Como faço a avaliação?');
    await desk(staff).getByLabel('Resposta da equipe').fill('Conclua as atividades da trilha.');
    await click(staff,'Registrar resposta');
    await expect(desk(staff)).toContainText('Resposta da equipe');
    await click(page,'Caixa de entrada');
    await expect(desk(page)).toContainText('Conclua as atividades da trilha.');
    expect(kinds(app)).toEqual(['sent','reply','answer']);
  } finally { await staff.close(); }
});

test('Fila recupera apenas o marco de 5 dias, mostra os modelos e não repete ao atualizar', async ({ app,page }) => {
  history(app,5);
  await management(page,app);
  await click(page,'Ver acompanhamentos');
  await expect(desk(page).getByRole('status')).toContainText('Lembretes simulados neste lote — 1');
  await desk(page).getByText('Modelos de acompanhamento').click();
  for (const n of [2,5,7]) await expect(desk(page).locator('details')).toContainText(n + ' dias');
  await click(page,'Ver acompanhamentos');
  await click(page,'Ver conversa');
  await expect(desk(page)).toContainText('Lembrete simulado · Dia 5');
  expect(kinds(app)).toEqual(['sent','reminder']);
});

test('Registro de falha de entrega impede a continuidade do acompanhamento comercial', async ({ app,page }) => {
  history(app);
  await management(page,app);
  await click(page,'Ver acompanhamentos');
  await click(page,'Ver conversa');
  page.once('dialog', d => d.accept());
  await click(page,'Registrar falha de entrega');
  await expect(desk(page).locator('.commView > strong')).toHaveText('Falha de entrega');
  await click(page,'Ver acompanhamentos');
  await expect(desk(page).locator('.commMetrics div').filter({hasText:'Falhas'})).toContainText('1');
  await expect(desk(page).locator('article')).toHaveCount(1);
  await expect(desk(page).locator('article')).toContainText('Falha de entrega');
  await expect(desk(page).locator('article')).not.toContainText('Próximo acompanhamento');
});

test('Bloquear e desbloquear o contato preserva a supressão da conversa anterior', async ({ app,page }) => {
  history(app,7);
  await management(page,app);
  await click(page,'Contatos e preferências');
  page.once('dialog', d => d.accept());
  await click(page,'Bloquear contato');
  await expect(desk(page)).toContainText('Contato bloqueado');
  await expect(button(desk(page),'Nova simulação')).toHaveCount(0);
  page.once('dialog', d => d.accept());
  await click(page,'Desbloquear contato');
  await expect(desk(page)).toContainText('Simulação autorizada');
  await click(page,'Ver acompanhamentos');
  await expect(desk(page).locator('article')).toContainText('Contato bloqueado');
  expect(kinds(app)).toEqual(['sent','block','suppressed','allow']);
});

test('Pix confirmado avisa o titular, libera matrícula e cancela a sequência da oferta', async ({ app,page }) => {
  history(app,2);
  await enter(page, app, 'aluno?qa=1#conta',app.student);
  await page.getByRole('button',{ name:/Gerar Pix de teste/ }).click();
  await expect(page.locator('#paymentCode')).toBeVisible();
  expect((await app.confirm()).status).toBe(204);
  await button(page,'Consultar pagamento').click();
  await expect(page.locator('#myEnrollments')).toContainText('Planilhas');
  await page.goto(app.origin + '/aluno?qa=1#mensagens');
  await expect(desk(page).locator('.commBadge')).toHaveText('2 não lidas');
  await expect(page.locator('#bellDot')).toBeVisible();
  await click(page,'Caixa de entrada');
  await expect(desk(page)).toContainText('Matrícula liberada');
  await expect(desk(page).getByRole('link',{name:'Ver meus cursos'})).toHaveAttribute('href','#cursos');
  expect(kinds(app)).toEqual(['sent','converted','learning']);
});

test('Resposta a chamado cria um aviso interno sem copiar o texto privado para a caixa', async ({ app,page,browser }) => {
  const staff = await browser.newPage();
  try {
    await enter(page, app, 'aluno#suporte',app.student);
    await button(page,'Novo chamado').click();
    await page.getByLabel('Assunto do chamado').fill('Revisão da atividade');
    await page.getByLabel('Mensagem para a equipe').fill('Está disponível?');
    await button(page,'Registrar chamado').click();
    await expect(page.locator('#supportDesk')).toContainText('Aguardando atendimento');
    await management(staff,app);
    await openPanel(staff,'Suporte');
    await button(staff,'Fila de atendimento').click();
    await button(staff,'Revisão da atividade').click();
    await staff.getByLabel('Sua resposta').fill('Detalhe reservado ao atendimento.');
    await button(staff,'Responder').click();
    await expect(staff.locator('#supportDesk')).toContainText('Respondido');
    await page.goto(app.origin + '/aluno#mensagens');
    await click(page,'Caixa de entrada');
    await expect(desk(page)).toContainText('Há uma atualização no seu chamado.');
    await expect(desk(page)).not.toContainText('Detalhe reservado');
    await expect(desk(page).getByRole('link',{name:'Ir ao atendimento'})).toHaveAttribute('href','#suporte');
  } finally { await staff.close(); }
});
