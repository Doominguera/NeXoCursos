// Administração (10 telas): telas com dados reais, acessibilidade, celular, perfis restritos e os cenários de
// validação do pedido (chamado → pedido → matrícula, estorno, conteúdo, certificados e equipe).
import AxeBuilder from '@axe-core/playwright';
import { randomUUID, createHash } from 'node:crypto';
import { test, expect, enter, openScreen } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => a.finished.catch(() => null))));
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}
const section = (page, name) => page.getByRole('navigation', { name: 'Seções da tela' }).getByRole('link', { name: new RegExp('^' + name + '( · \\d+)?$') });
const dialog = page => page.locator('#admDialog');
const toast = page => page.locator('#admToast');

// Personas de teste (e-mails example.invalid), pedidos pagos com o preço do catálogo e desconto, chamados e certificados.
function seed(app) {
  const version = slug => {
    let v = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug)?.version_id;
    if (!v) {
      const course = randomUUID(); v = randomUUID();
      app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
      app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
    }
    return v;
  };
  let ref = 1840;
  const order = (who, slug, paid = true) => {
    const id = randomUUID();
    app.sql.prepare(`INSERT INTO financial_orders(id,user_id,version_id,provider,reference,amount_cents) VALUES (?,?,?,'pix_test',?,1990)`).run(id, who.id, version(slug), String(++ref));
    app.sql.prepare('INSERT INTO pix_checkouts(order_id,request_hash,price_cents,discount_cents) VALUES (?,?,21990,20000)').run(id, createHash('sha256').update(id).digest('hex'));
    if (paid) {
      app.sql.prepare("INSERT INTO financial_receipts(order_id,provider,event_id) VALUES (?,'pix_test',?)").run(id, 'evt-' + id);
      app.sql.prepare("UPDATE financial_orders SET status='confirmed' WHERE id=?").run(id);
    }
    return { id, reference: String(ref) };
  };
  const enroll = (who, slug) => { const id = randomUUID(); app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(id, who.id, version(slug)); return id; };
  return { version, order, enroll };
}
async function api(page, path, body) {
  return page.evaluate(async ([p, b]) => {
    const r = await fetch('/api/v1/' + p, b ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) } : {});
    return { status: r.status, data: await r.json().catch(() => null) };
  }, [path, body]);
}

test('As dez telas abrem com dados reais, sem falhas graves de acessibilidade, e cabem no celular e no tablet', async ({ page, app }) => {
  test.setTimeout(120000);
  const { order, enroll } = seed(app);
  const ana = await app.identity('student', 'ana@example.invalid', 'Ana Martins');
  enroll(ana, 'ia-do-zero-na-pratica'); order(ana, 'ia-do-zero-na-pratica'); order(ana, 'excel-intermediario');
  await enter(page, app, 'gestao', app.admin);
  await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
  const screens = [
    ['Visão geral', 'Visão geral', /Vendas brutas/], ['Alunos', 'Alunos e matrículas', /ana@example\.invalid/], ['Cursos', 'Catálogo de cursos', /Excel Básico/],
    ['Aulas', 'Editor de aula', /Escolha o curso/], ['Trilhas', /.+/, /Ordem dos cursos|Nenhuma trilha/], ['Avaliações', 'Avaliações e exercícios', /Escolha o curso/],
    ['Vendas', 'Vendas e pedidos', /R\$ 39,80/], ['Certificados', 'Certificados', /Fila de emissão/], ['Atendimento', 'Central de atendimento', /Chamados/],
    ['Equipe e acessos', 'Equipe e acessos', /Membros/]];
  for (const [link, title, content] of screens) {
    await openScreen(page, link);
    await expect(page.locator('#panelTitle')).toHaveText(title);
    await expect(page.locator('.admin-panel:not([hidden])')).toContainText(content);
    await audit(page, link);
  }
  // Editores com conteúdo: aula, avaliação e trilha.
  await page.goto(app.origin + '/gestao#aulas/excel-basico/m1-l1');
  await expect(page.locator('.lesson-form [name=title]')).toHaveValue('Interface e navegação');
  await audit(page, 'editor de aula');
  await page.goto(app.origin + '/gestao#avaliacoes/excel-basico/m1');
  await expect(page.getByRole('heading', { name: 'Questão 1 de 3' })).toBeVisible();
  await audit(page, 'editor de avaliação');
  for (const [width, height] of [[768, 1024], [390, 844]]) {
    await page.setViewportSize({ width, height });
    for (const hash of ['visao-geral', 'alunos', 'cursos', 'aulas/excel-basico/m1-l1', 'trilhas', 'avaliacoes/excel-basico/m1', 'vendas', 'certificados', 'atendimento', 'equipe/perfis']) {
      await page.goto(app.origin + '/gestao#' + hash);
      await expect(page.locator('.admin-panel:not([hidden]) .tela').first()).not.toContainText('Carregando', { timeout: 10000 });
      await page.waitForTimeout(250);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hash + ' em ' + width + ' px').toBe(true);
    }
  }
  await audit(page, 'equipe no celular');
});

test('Chamado → pedido → matrícula: o acesso pendente é liberado uma vez e o curso aparece uma vez no AVA', async ({ page, app, browser }) => {
  const { order } = seed(app);
  const ana = await app.identity('student', 'ana@example.invalid', 'Ana Martins');
  const paid = order(ana, 'excel-intermediario');
  // O aluno abre o chamado pela Área do Aluno (API com a sessão dele).
  const pupil = await browser.newPage({ ignoreHTTPSErrors: true });
  await enter(pupil, app, 'aluno', ana);
  const opened = await api(pupil, 'support', { requestId: randomUUID(), subject: 'Curso não aparece na conta', category: 'enrollment', message: 'Paguei por Pix e o curso não apareceu.' });
  expect(opened.status).toBe(201);
  await enter(page, app, 'gestao#atendimento', app.admin);
  await expect(page.locator('.thread-title')).toHaveText('Curso não aparece na conta');
  // Nota interna (só equipe), prioridade e pedido vinculado.
  await page.getByRole('tab', { name: 'Nota interna' }).click();
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Pedido pago; conferir a matrícula.');
  await page.getByRole('button', { name: 'Salvar nota interna' }).click();
  await expect(toast(page)).toContainText('O aluno não vê esta nota');
  await page.getByLabel('Prioridade', { exact: true }).selectOption('alta');
  await expect(toast(page)).toContainText('Prioridade atualizada');
  await page.getByLabel('Pedido vinculado').selectOption({ label: '#' + paid.reference + ' · R$ 19,90' });
  await expect(page.locator('.desk-side')).toContainText('Acesso' + 'Pendente');
  const view = await api(pupil, 'support/' + opened.data.id);
  expect(JSON.stringify(view.data)).not.toContain('conferir a matrícula');
  // 07 Vendas: o pedido mostra preço, desconto e total do catálogo.
  await page.goto(app.origin + '/gestao#vendas/' + paid.id);
  await expect(page.locator('.order-detail')).toContainText('R$ 219,90');
  await expect(page.locator('.order-detail')).toContainText('− R$ 200,00');
  await expect(page.locator('.order-detail .total')).toContainText('R$ 19,90');
  await expect(page.locator('.order-detail')).toContainText('Acesso pendente');
  await page.getByRole('link', { name: 'Gerenciar matrícula' }).click();
  // 02 Alunos: libera só o pedido pago; uma segunda liberação não duplica.
  await expect(page.locator('.person-detail')).toContainText('Acesso pendente');
  await page.locator('.person-detail').getByRole('button', { name: 'Liberar acesso' }).click();
  await expect(toast(page)).toContainText('O curso aparece uma única vez');
  await expect(page.locator('.person-detail')).not.toContainText('Acesso pendente');
  expect((await api(page, 'admin/people/' + ana.id + '/grant', { orderId: paid.id, versionId: app.sql.prepare('SELECT version_id FROM financial_orders WHERE id=?').get(paid.id).version_id })).data.created).toBe(false);
  expect(app.sql.prepare('SELECT count(*) AS n FROM enrollments WHERE user_id=?').get(ana.id).n).toBe(1);
  await pupil.goto(app.origin + '/aluno?atualizar=1#cursos');
  await expect(pupil.locator('.course-card').filter({ hasText: 'Excel Intermediário' })).toHaveCount(1);
  // Resolver e reabrir.
  await page.goto(app.origin + '/gestao#atendimento/' + opened.data.id);
  await page.locator('.desk-side').getByRole('button', { name: 'Marcar como resolvido' }).click();
  await expect(toast(page)).toContainText('resolvido');
  await page.locator('.desk-side').getByRole('button', { name: 'Reabrir chamado' }).click();
  await expect(toast(page)).toContainText('reaberto');
  await pupil.close();
});

test('Perfil restrito (Atendimento) vê só as telas do perfil; endereço direto mostra acesso não liberado; a API recusa', async ({ page, app }) => {
  const thiago = await app.identity('admin', 'thiago@example.invalid', 'Thiago Luz', 'atendimento');
  await enter(page, app, 'gestao', thiago);
  const nav = page.getByRole('navigation', { name: 'Painéis da Administração' });
  // A central de relatórios aparece para todo perfil; cada relatório confere a permissão no servidor (testes de relatórios).
  await expect(nav.getByRole('link')).toHaveText(['Visão geral', 'Alunos', 'Vendas', 'Certificados', /^Atendimento/, 'Relatórios e exportações']);
  await expect(page.locator('#profileRole')).toHaveText('Atendimento');
  await page.goto(app.origin + '/gestao#equipe');
  await expect(page.getByRole('heading', { name: 'Acesso não liberado' })).toBeVisible();
  await page.goto(app.origin + '/gestao#alunos');
  await expect(page.getByRole('button', { name: 'Nova matrícula' })).toHaveCount(0);
  for (const [path, body] of [['admin/team'], ['admin/content'], ['admin/catalog'], ['admin/team/invites', { email: 'x@example.invalid', roleId: 'atendimento' }],
    ['admin/orders/' + randomUUID() + '/refund', { reason: 'Teste de permissão', confirm: true }], ['admin/rota-que-nao-existe']])
    expect((await api(page, path, body)).status, path).toBe(403);
  expect((await api(page, 'admin/people')).status).toBe(200);
  // Aluno: nada da Administração, nem pela API.
  const student = await app.identity('student', 'aluna@example.invalid', 'Aluna Teste');
  const other = await page.context().browser().newPage({ ignoreHTTPSErrors: true });
  await enter(other, app, 'aluno', student);
  for (const path of ['admin/me', 'admin/people', 'admin/support/tickets', 'admin/dashboard']) expect((await api(other, path)).status, path).toBe(403);
  await other.goto(app.origin + '/gestao');
  await expect(other.getByText('Esta área é exclusiva da equipe NeXo.')).toBeVisible();
  await other.close();
});

test('Estorno: motivo e confirmação obrigatórios; o pedido segue pago até o provedor; nada é dado como estornado', async ({ page, app }) => {
  const { order } = seed(app);
  const ana = await app.identity('student', 'ana@example.invalid', 'Ana Martins');
  const paid = order(ana, 'excel-basico');
  await enter(page, app, 'gestao#vendas/' + paid.id, app.admin);
  await page.locator('.order-detail').getByRole('button', { name: 'Solicitar estorno' }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Registrar solicitação' }).click();
  await expect(page.locator('#admDialogStatus')).toContainText('pelo menos 5 caracteres');
  await dialog(page).getByLabel('Motivo do estorno', { exact: true }).fill('Compra em duplicidade');
  await dialog(page).getByRole('button', { name: 'Registrar solicitação' }).click();
  await expect(page.locator('#admDialogStatus')).toContainText('Marque a confirmação');
  await dialog(page).getByRole('checkbox').check();
  await dialog(page).getByRole('button', { name: 'Registrar solicitação' }).click();
  await expect(toast(page)).toContainText('continua pago até o provedor');
  await expect(page.locator('.order-detail')).toContainText('Estorno solicitado');
  await expect(page.locator('.order-detail').getByRole('button', { name: 'Solicitar estorno' })).toHaveCount(0);
  expect(app.sql.prepare('SELECT status FROM financial_orders WHERE id=?').get(paid.id).status).toBe('confirmed');
  expect(app.sql.prepare('SELECT count(*) AS n FROM financial_refunds').get().n).toBe(0);
  // Reenvio do comprovante: no ambiente de testes vai só para a caixa local (sem envio externo); na homologação sem
  // e-mail configurado, a API responde com a dependência (teste de unidade "Estorno").
  await page.locator('.order-detail').getByRole('button', { name: 'Reenviar comprovante' }).click();
  await expect(toast(page)).toContainText('Comprovante reenviado para ana@example.invalid');
  expect(app.sql.prepare("SELECT count(*) AS n FROM mail_simulated WHERE to_email='ana@example.invalid' AND subject LIKE 'Comprovante%'").get().n).toBe(1);
  // Visão geral e Vendas somam o mesmo total com o mesmo filtro.
  await page.goto(app.origin + '/gestao#visao-geral');
  // Na troca de tela (mesmo documento), os totais de Vendas ainda podem estar no documento por um instante: a conferência é nos indicadores da Visão geral.
  await expect(page.getByRole('region', { name: 'Indicadores do período' })).toContainText('R$ 19,90');
  await expect(page.locator('.pend-list')).toContainText('Pedidos de estorno');
});

test('Editor de aula: o rascunho não muda o AVA; publicar mantém a aula, o progresso e a nova ordem', async ({ page, app, browser }) => {
  const { enroll } = seed(app);
  const ana = await app.identity('student', 'ana@example.invalid', 'Ana Martins');
  enroll(ana, 'excel-basico');
  app.sql.prepare("INSERT INTO learning_lessons(user_id,slug,lesson_id) VALUES (?,'excel-basico','m1-l2')").run(ana.id);
  await enter(page, app, 'gestao#aulas/excel-basico/m1-l2', app.admin);
  const title = page.locator('.lesson-form [name=title]');
  await title.fill('Digitação e formatação de dados (revisada)');
  // Teclado: Alt+↑ sobe a aula em foco no módulo.
  await page.locator('.lesson-item[data-id="m1-l2"] .pick').focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.locator('.mod.open .lesson-item').first()).toHaveAttribute('data-id', 'm1-l2');
  await page.getByRole('button', { name: 'Salvar rascunho' }).click();
  await expect(toast(page)).toContainText('Rascunho salvo');
  const pupil = await browser.newPage({ ignoreHTTPSErrors: true });
  await enter(pupil, app, 'aluno#curso/excel-basico/m1-l2', ana);
  await expect(pupil.getByRole('heading', { level: 1 })).toHaveText('Digitação e formatação de dados');
  await page.getByRole('button', { name: 'Publicar aulas' }).click();
  await dialog(page).getByRole('button', { name: 'Publicar aulas' }).click();
  await expect(toast(page)).toContainText('Aulas publicadas');
  await pupil.reload();
  await expect(pupil.getByRole('heading', { level: 1 })).toHaveText('Digitação e formatação de dados (revisada)');
  // A aula concluída mostra os dois botões de conclusão (no exercício e embaixo) já desativados.
  await expect(pupil.getByRole('button', { name: 'Aula concluída' }).first()).toBeVisible();
  const study = await api(pupil, 'study/excel-basico');
  expect(study.data.modules.find(m => m.id === 'm1').lessons.map(l => l.id)).toEqual(['m1-l2', 'm1-l1', 'm1-l3']);
  await pupil.close();
});

test('Certificados: emite só o elegível, consulta por código e mostra o revogado como revogado', async ({ page, app, browser }) => {
  test.setTimeout(90000);
  const slug = 'verificacao-homologacao', course = randomUUID(), v = randomUUID();
  app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Verificação (teste)');
  app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
  app.sql.prepare('INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)').run(course, slug);
  const c = COURSES[slug];
  for (const [email, name, cpf] of [['clara@example.invalid', 'Clara Ribeiro Lima', '00000000191'], ['sofia@example.invalid', 'Sofia Braga Nunes', null]]) {
    const who = await app.identity('student', email, name);
    app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), who.id, v);
    // Percurso real pela API com a sessão do aluno: aulas, atividades, exercícios e avaliação final.
    const pupil = await browser.newPage({ ignoreHTTPSErrors: true });
    await enter(pupil, app, 'aluno', who);
    for (const m of c.modules) {
      for (const l of m.lessons) await api(pupil, 'study/' + slug + '/lesson', { lessonId: l.id, done: true, answer: 'Minha resposta ao exercício da aula.' });
      await api(pupil, 'study/' + slug + '/activity', { moduleId: m.id });
      await api(pupil, 'study/' + slug + '/quiz', { moduleId: m.id, answers: m.quiz.map(q => q.correct) });
    }
    expect((await api(pupil, 'study/' + slug + '/exam', { answers: c.exam.map(q => q.correct) })).data.needsProfile).toBe(true);
    if (cpf) app.sql.prepare('INSERT INTO student_profiles(user_id,cpf) VALUES (?,?)').run(who.id, cpf);
    await pupil.close();
  }
  await enter(page, app, 'gestao#certificados', app.admin);
  const rows = page.locator('.tbl tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: 'Sofia Braga Nunes' })).toContainText('Dados do aluno');
  await expect(rows.filter({ hasText: 'Sofia Braga Nunes' }).getByRole('checkbox')).toBeDisabled();
  await rows.filter({ hasText: 'Clara Ribeiro Lima' }).getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Emitir 1 certificado' }).click();
  await dialog(page).getByRole('button', { name: 'Emitir agora' }).click();
  await expect(toast(page)).toContainText('1 certificado emitido');
  await expect(rows).toHaveCount(1);
  const code = app.sql.prepare("SELECT code FROM course_certificates WHERE student_name='Clara Ribeiro Lima'").get().code;
  await page.getByRole('button', { name: 'Validar código' }).click();
  await dialog(page).getByLabel('Código').fill(code);
  await dialog(page).getByRole('button', { name: 'Consultar' }).click();
  await expect(dialog(page)).toContainText('Válido');
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  // Revogação com motivo na lista de emitidos; a consulta mostra o revogado.
  await section(page, 'Emitidos e revogados').click();
  await page.getByLabel('Motivo da revogação de ' + code).fill('Emitido para teste');
  await page.getByRole('button', { name: 'Revogar', exact: true }).click();
  await expect(page.locator('#certRows')).toContainText('Revogado');
  await expect(page.locator('#certRows')).toContainText('Emitido para teste');
  await section(page, 'Fila de emissão').click();
  await page.getByRole('button', { name: 'Validar código' }).click();
  await dialog(page).getByLabel('Código').fill(code.toLowerCase());
  await dialog(page).getByRole('button', { name: 'Consultar' }).click();
  await expect(dialog(page)).toContainText('Revogado');
  await expect(dialog(page)).toContainText('Emitido para teste');
  // A revogação não devolve o aluno à fila (sem duplicidade de emissão).
  await dialog(page).getByRole('button', { name: 'Fechar' }).click();
  await expect(rows).toHaveCount(1);
});

test('Equipe: perfil alterado com confirmação e auditoria; o último administrador não perde o perfil', async ({ page, app }) => {
  const thiago = await app.identity('admin', 'thiago@example.invalid', 'Thiago Luz', 'atendimento');
  await enter(page, app, 'gestao#equipe', app.admin);
  await page.getByLabel('Perfil de Thiago Luz', { exact: true }).selectOption('financeiro');
  await dialog(page).getByRole('button', { name: 'Alterar perfil' }).click();
  await expect(toast(page)).toContainText('Perfil alterado');
  await expect(page.locator('.activity')).toContainText('Alterou o perfil de Thiago Luz de Atendimento para Financeiro');
  expect(app.sql.prepare('SELECT role_id FROM team_members WHERE user_id=?').get(thiago.id).role_id).toBe('financeiro');
  // O único administrador não sai do perfil Administrador.
  await page.getByLabel('Perfil de Equipe NeXo', { exact: true }).selectOption('atendimento');
  await dialog(page).getByRole('button', { name: 'Alterar perfil' }).click();
  await expect(toast(page)).toContainText('última pessoa com perfil Administrador');
  await expect(page.getByLabel('Perfil de Equipe NeXo', { exact: true })).toHaveValue('administrador');
  // Convite: registrado como pendente, sem envio e sem link.
  await page.getByRole('button', { name: 'Convidar pessoa' }).click();
  await dialog(page).getByLabel('E-mail profissional').fill('luana@example.invalid');
  await dialog(page).getByLabel('Perfil de acesso').selectOption('editor-aulas');
  await dialog(page).getByRole('button', { name: 'Registrar convite' }).click();
  await expect(toast(page)).toContainText('Convite registrado');
  await section(page, 'Convites').click();
  await expect(page.locator('#telaConvites')).toContainText('luana@example.invalid');
  await expect(page.locator('#telaConvites')).not.toContainText('http');
  // Perfis: a matriz mostra as ações por recurso; o Administrador não é editável.
  await section(page, 'Perfis e permissões').click();
  await page.getByRole('button', { name: /^Administrador/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Excluir Equipe e acessos' })).toBeDisabled();
});
