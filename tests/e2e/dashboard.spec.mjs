import { readFile } from 'node:fs/promises';
import { test,expect,button,enter,openPanel,adminLogout } from './fixture.mjs';
import { checkout } from '../support/order.mjs';

const panel = page => page.locator('#overview');
const segment = page => panel(page).getByLabel('Segmento do CRM');
const version = app => app.sql.prepare('SELECT id FROM course_versions').get().id;
function consent(app) {
  app.sql.prepare(`INSERT INTO comm_preferences(user_id,revision,support,learning,simulated_email)
    VALUES (?,1,1,1,1)`).run(app.student.id);
}
async function manage(page,app) {
  await enter(page,app,'gestao#visao-geral/crm',app.admin);
  await expect(panel(page)).toContainText('Dados acumulados de homologação');
}
async function download(page,control,name) {
  const event = page.waitForEvent('download');
  await control.click();
  const file = await event;
  expect(file.suggestedFilename()).toBe(name);
  return readFile(await file.path(),'utf8');
}

test('Portal reúne os quatro acessos e mantém busca e categoria combináveis no celular',async ({ page,app }) => {
  await page.setViewportSize({width:360,height:850});
  // A página inicial mostra a vitrine enxuta; busca e filtros combináveis ficam no catálogo completo.
  await page.goto(app.origin);
  await expect(page.locator('#vitrine article')).toHaveCount(10);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto(app.origin+'/cursos');
  await expect(page.locator('#courses article')).toHaveCount(10);
  await page.locator('#category').selectOption('Excel');
  await expect(page.locator('#courses article')).toHaveCount(3);
  await page.locator('#search').fill('AVANÇADO');
  await expect(page.locator('#courses article')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // O rodapé leva à Área do Aluno e à verificação de certificado; a gestão não tem atalho público.
  const footer = page.locator('footer');
  for (const [name,path] of [['Área do Aluno','/entrar?next=%2Fstudent'],['Verificar certificado','/certificado'],['Termos de Uso','/termos'],['Aviso de Privacidade','/privacidade']]) {
    await footer.getByRole('link',{name,exact:true}).click();
    await expect(page).toHaveURL(app.origin+path);
    await expect(page.locator('h1')).toBeVisible();
    await page.goto(app.origin);
  }
  await expect(footer.getByRole('link',{name:/Gestão|Painel demonstrativo/})).toHaveCount(0);
  await expect(footer.locator('a[href="mailto:suporteNeXo@outlook.com"]')).toHaveCount(1);
});

test('Sem painel demonstrativo público e com as rotas administrativas fechadas sem sessão',async ({ page,app }) => {
  expect((await page.goto(app.origin+'/admin')).status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Página não encontrada');
  for (const route of ['overview','overview.csv','crm','queue','reviews','catalog']) {
    expect((await page.request.get(app.origin+'/api/v1/admin/'+route)).status()).toBe(401);
  }
});

test('Consulta de certificado valida o formato localmente e pesquisa código e identificador ausentes sem sessão',async ({ app,page }) => {
  const requests = [];
  page.on('request',r => { if (r.url().includes('/api/v1/certificates/')) requests.push(r.url()); });
  await page.goto(app.origin+'/certificado');
  const input = page.getByLabel('Código de autenticidade');
  await input.fill('qualquer');
  await button(page,'Consultar certificado').click();
  await expect(page.locator('#status')).toContainText('Código inválido');
  expect(requests).toHaveLength(0);
  // O código é normalizado (maiúsculas e hífens) antes da consulta.
  await input.fill('nx 0000 0000');
  await button(page,'Consultar certificado').click();
  await expect(page).toHaveURL(/\/certificado\?codigo=NX-0000-0000$/);
  await expect(page.locator('#status')).toHaveText('Nenhum certificado encontrado com este código. Confira as letras e os números.');
  // Identificador do QR Code ausente: mesma resposta, sem dados nem comparação de arquivo.
  const id = crypto.randomUUID();
  await page.goto(app.origin+'/certificado?id='+id.toUpperCase());
  await expect(page.locator('#status')).toHaveText('Nenhum certificado encontrado com este código. Confira as letras e os números.');
  expect(requests).toEqual([app.origin+'/api/v1/certificates/code/NX-0000-0000',app.origin+'/api/v1/certificates/'+id+'/verify']);
  await expect(page.locator('#result')).toBeHidden();
  await expect(page.locator('#comparison')).toBeHidden();
});

test('Painel móvel sem vendas diferencia taxas sem base e limpa os contatos ao sair',async ({ app,page }) => {
  await page.setViewportSize({width:360,height:820});
  await manage(page,app);
  await expect(panel(page).locator('.empty')).toHaveCount(5);
  await expect(panel(page)).toContainText('student@example.invalid');
  await panel(page).getByText('Detalhamento dos indicadores').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await adminLogout(page);
  await expect(panel(page)).toHaveCount(0);
  expect((await page.request.get(app.origin+'/api/v1/admin/overview')).status()).toBe(401);
});

test('Filtrar a lista paginada do CRM substitui a seleção anterior, inclusive quando vazia',async ({ app,page }) => {
  for (let i=0;i<26;i++) await app.identity('student','aluno'+i+'@example.invalid');
  await manage(page,app);
  await expect(panel(page).locator('li')).toHaveCount(25);
  await button(page,'Ver mais contatos').click();
  await expect(panel(page).locator('li')).toHaveCount(27);
  await segment(page).selectOption('customers');
  await expect(panel(page)).toContainText('Nenhum contato neste segmento');
  await expect(panel(page).locator('li')).toHaveCount(0);
  await expect(button(page,'Ver mais contatos')).toBeHidden();
  await segment(page).selectOption('new');
  await expect(panel(page)).toContainText('25 de 27');
});

test('O protocolo do aluno é o mesmo da fila filtrada pela equipe e a prioridade persiste',async ({ app,page,browser }) => {
  await enter(page,app,'student#suporte',app.student);
  await button(page,'Novo chamado').click();
  await page.getByLabel('Categoria do chamado').selectOption('certificate');
  await page.getByLabel('Assunto do chamado').fill('Dúvida sobre o PDF');
  await page.getByLabel('Mensagem para a equipe').fill('Como consultar o registro?');
  await button(page,'Registrar chamado').click();
  await expect(page.locator('#supportDesk')).toContainText('NX-000001 · Certificado');
  const staff = await browser.newPage();
  try {
    await manage(staff,app);
    await openPanel(staff,'Suporte');
    await button(staff,'Fila de atendimento').click();
    const category = staff.getByLabel('Filtrar por categoria');
    await category.selectOption('payment');
    await button(staff,'Filtrar chamados').click();
    await expect(staff.locator('#supportDesk')).toContainText('Nenhum registro disponível');
    await category.selectOption('certificate');
    await button(staff,'Filtrar chamados').click();
    await button(staff,'Dúvida sobre o PDF').click();
    await staff.getByText('Definir prioridade e prazo').click();
    await staff.getByLabel('Prioridade da espera').selectOption('high');
    await staff.getByLabel('Prazo em horas').fill('3');
    await button(staff,'Salvar triagem').click();
    await expect(staff.locator('#supportDesk')).toContainText('Prioridade alta · Prazo em');
    await page.reload();
    await button(page,'Meus chamados').click();
    await expect(page.locator('#supportDesk')).toContainText('NX-000001 · Certificado · Prioridade alta');
    await expect(page.getByText('Definir prioridade e prazo')).toHaveCount(0);
  } finally { await staff.close(); }
});

test('A espera vencida sai da fila de atrasos assim que a equipe responde',async ({ app,page }) => {
  const id = crypto.randomUUID();
  app.sql.prepare(`INSERT INTO support_events(id,ticket_id,revision,actor_id,author,request_id,action,subject,message,created_at)
    VALUES (?,?,1,?,'student',?,'open','Revisar prazo','Preciso de ajuda',unixepoch()-7200)`)
    .run(id,id,app.student.id,crypto.randomUUID());
  await manage(page,app);
  await openPanel(page,'Suporte');
  await button(page,'Fila de atendimento').click();
  await button(page,'Revisar prazo').click();
  await page.getByText('Definir prioridade e prazo').click();
  await page.getByLabel('Prazo em horas').fill('1');
  await button(page,'Salvar triagem').click();
  await expect(panel(page)).toContainText('1 fora do prazo');
  await button(page,'Fila de atendimento').click();
  await page.getByLabel('Filtrar por situação').selectOption('overdue');
  await button(page,'Filtrar chamados').click();
  await expect(page.locator('#supportDesk article')).toContainText('Prazo vencido');
  await button(page,'Revisar prazo').click();
  await page.getByLabel('Sua resposta').fill('Dúvida recebida, vamos conferir.');
  await button(page,'Responder').click();
  await expect(panel(page)).toContainText('0 fora do prazo');
  await button(page,'Fila de atendimento').click();
  await expect(page.locator('#supportDesk')).toContainText('Nenhum registro disponível');
});

test('O clique voluntário do aluno aparece uma única vez no segmento de interesse',async ({ app,page,browser }) => {
  consent(app);
  app.sql.prepare(`INSERT INTO comm_events(user_id,kind,actor_id,request_id,version_id,body)
    VALUES (?,'sent',?,?,?,'Conheça as atividades')`).run(app.student.id,app.admin.id,crypto.randomUUID(),version(app));
  await enter(page,app,'student#mensagens',app.student);
  await button(page,'Caixa de entrada').click();
  await button(page,'Abrir conversa').click();
  await expect(page.locator('#commDesk')).toContainText('registra seu interesse');
  await button(page,'Ver detalhes do curso').click();
  await expect(page.locator('#commDesk')).toContainText('Versão 1 · Plano em revisão');
  await button(page,'Ver detalhes do curso').click();
  const staff = await browser.newPage();
  try {
    await manage(staff,app);
    await segment(staff).selectOption('interested');
    await expect(panel(staff).locator('li')).toContainText('Cliques: 1');
  } finally { await staff.close(); }
});

test('Bloquear um endereço inválido remove a ação comercial e registra a razão no CRM',async ({ app,page }) => {
  consent(app);
  await manage(page,app);
  await openPanel(page,'Comunicação');
  await button(page,'Contatos e preferências').click();
  page.once('dialog',dialog => dialog.accept());
  await button(page,'Marcar endereço inválido').click();
  await expect(page.locator('#commDesk')).toContainText('Endereço inválido registrado');
  await openPanel(page,'Visão geral');
  await segment(page).selectOption('invalid');
  await expect(panel(page).locator('li')).toContainText('Endereço inválido');
  await expect(panel(page).locator('li')).toContainText('Sem ação comercial');
  await openPanel(page,'Comunicação');
  await expect(button(page,'Nova simulação')).toHaveCount(0);
});

test('Expiração permite uma única simulação de recuperação sem pagamento ou novo pedido',async ({ app,page }) => {
  consent(app);
  checkout(app.sql,app.student.id,version(app),'expired');
  await manage(page,app);
  await expect(panel(page)).toContainText('1 elegível para simulação');
  await openPanel(page,'Comunicação');
  await button(page,'Checkouts expirados').click();
  await button(page,'Simular recuperação').click();
  await expect(page.locator('#commDesk')).toContainText('Nenhuma cobrança foi criada');
  await button(page,'Checkouts expirados').click();
  await expect(page.locator('#commDesk')).toContainText('Nenhum checkout elegível');
  await openPanel(page,'Visão geral');
  await button(page,'Atualizar indicadores').click();
  await expect(panel(page)).toContainText('0 elegíveis para simulação');
  expect(app.sql.prepare('SELECT count(*) AS n FROM financial_orders').get().n).toBe(1);
  expect(app.sql.prepare('SELECT count(*) AS n FROM enrollments').get().n).toBe(0);
});

test('Um novo Pix confirmado após uma expiração aparece no painel e no CSV agregado',async ({ page,app,browser }) => {
  checkout(app.sql,app.student.id,version(app),'expired');
  await enter(page,app,'student?qa=1',app.student);
  await page.getByRole('button',{name:/Gerar Pix de teste/}).click();
  await expect(page.locator('#qaResult')).toContainText('Aguardando confirmação');
  const staff = await browser.newPage();
  try {
    await manage(staff,app);
    await expect(panel(staff)).toContainText('0 de 1');
    expect((await app.confirm()).status).toBe(204);
    await button(staff,'Atualizar indicadores').click();
    await expect(panel(staff).locator('.totals')).toContainText('1 de 1');
    await expect(staff.getByRole('meter',{name:'Recuperação'})).toHaveAttribute('value','100');
    await expect(staff.getByRole('meter',{name:'Conversão Pix'})).toHaveAttribute('value','50');
    const csv = await download(staff,staff.getByRole('link',{name:'Exportar indicadores CSV'}),'nexo-indicadores.csv');
    expect(csv).toContain('Saldo líquido (BRL);19,90');
    expect(csv).toContain('Matrículas;1');
    expect(csv).toContain('Pares recuperados;1');
    expect(csv).not.toContain('@');
  } finally { await staff.close(); }
});

test('Perda de autorização ao atualizar remove da tela os dados privados da sessão',async ({ page,app }) => {
  await manage(page,app);
  await expect(panel(page)).toContainText('student@example.invalid');
  // Revogar só depois que a carga inicial da gestão terminar; antes disso, a própria carga bloqueia a tela.
  await expect(page.locator('body')).toHaveAttribute('data-session','on');
  app.sql.prepare('UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=?').run(app.admin.id);
  await button(page,'Atualizar indicadores').click();
  await expect(page).toHaveURL(/\/entrar\?next=%2Fgestao/);
  await expect(page.getByText('student@example.invalid')).toHaveCount(0);
  await expect(page.getByLabel('Senha',{exact:true})).toBeVisible();
});
