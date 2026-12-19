// Administração — gestão completa do aluno (pedido de 19/12/2026): editar nome, e-mail e CPF com motivo, bloquear e
// desbloquear, remover um curso, emitir o certificado pedido por chamado (com justificativa) e baixar o PDF,
// e excluir a conta com confirmação pelo e-mail.
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

const dialog = page => page.locator('#admDialog');
const toast = page => page.locator('#admToast');
const detail = page => page.locator('.person-detail');
function version(app, slug) {
  let v = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
  if (!v) {
    const course = randomUUID(); v = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
  }
  return v;
}

test('Cadastro completo do aluno: editar dados, bloquear, remover curso, certificado pedido por chamado e exclusão', async ({ page, app, browser }) => {
  test.setTimeout(120000);
  const ana = await app.identity('student', 'ana.cadastro@example.invalid', 'Ana Prado Lima');
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), ana.id, version(app, 'excel-basico'));
  // Aprovação migrada da plataforma anterior, sem as etapas registradas aqui: o certificado sai só com justificativa.
  const slug = 'excel-intermediario';
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), ana.id, version(app, slug));
  app.sql.prepare(`INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed) VALUES (?,?,?,?,?,9,90,70,1)`)
    .run(randomUUID(), ana.id, slug, COURSES[slug].version, JSON.stringify(COURSES[slug].exam.map(q => q.correct)));
  await enter(page, app, 'gestao#alunos/' + ana.id, app.admin);
  await expect(detail(page)).toContainText('ana.cadastro@example.invalid');
  // Editar cadastro: nome, e-mail e CPF com o motivo.
  await detail(page).getByRole('button', { name: 'Editar cadastro' }).click();
  await dialog(page).getByLabel('Nome completo (usado no certificado)').fill('Ana Prado Lima Souza');
  await dialog(page).getByLabel('E-mail de entrada').fill('ana.nova@example.invalid');
  await dialog(page).getByLabel('CPF').fill('52998224725');
  await expect(dialog(page).getByLabel('CPF')).toHaveValue('529.982.247-25');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(dialog(page).locator('#admDialogStatus')).toContainText('motivo');
  await dialog(page).getByLabel('Motivo da alteração').fill('Pedido da aluna no chamado 77');
  await dialog(page).getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(toast(page)).toContainText('Cadastro atualizado (nome, e-mail, CPF)');
  await expect(detail(page)).toContainText('ana.nova@example.invalid');
  await expect(detail(page)).toContainText('***.982.247-**');
  // Certificado pedido por chamado: aprovação sem as etapas registradas → emissão com justificativa; depois, o PDF.
  const certs = detail(page).locator('.list-plain').last();
  await expect(certs).toContainText('certificado ainda não emitido');
  await certs.getByRole('button', { name: 'Emitir certificado' }).click();
  await expect(dialog(page)).toContainText('ainda não concluiu todas as etapas');
  await dialog(page).getByLabel('Justificativa da emissão').fill('Chamado 77: aulas concluídas na plataforma anterior, comprovante anexado.');
  await dialog(page).getByRole('button', { name: 'Emitir com justificativa' }).click();
  await expect(toast(page)).toContainText('emitido com justificativa');
  const id = app.sql.prepare('SELECT id FROM course_certificates WHERE user_id=?').get(ana.id).id;
  await expect(detail(page).getByRole('link', { name: 'Baixar PDF' })).toHaveAttribute('href', '/api/v1/admin/certificates/' + id + '/pdf');
  const pdf = await page.request.get(app.origin + '/api/v1/admin/certificates/' + id + '/pdf');
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect(pdf.headers()['content-disposition']).toMatch(/^attachment; filename="certificado-nexo-NX-/);
  // Remover um curso: sai da conta, com o motivo.
  const basic = detail(page).locator('.enroll').filter({ hasText: 'Excel Básico' });
  await basic.getByRole('button', { name: 'Remover curso' }).click();
  await dialog(page).getByLabel('Motivo da remoção').fill('Matrícula duplicada por engano');
  await dialog(page).getByRole('button', { name: 'Remover curso' }).click();
  await expect(toast(page)).toContainText('removido da conta');
  await expect(detail(page).locator('.enroll').filter({ hasText: 'Excel Básico' })).toHaveCount(0);
  // Bloquear: a aluna não entra; desbloquear devolve o acesso.
  await detail(page).getByRole('button', { name: 'Mais ações do cadastro' }).click();
  await page.getByRole('menuitem', { name: 'Bloquear conta' }).click();
  await dialog(page).getByLabel('Motivo do bloqueio').fill('Compartilhamento de acesso confirmado');
  await dialog(page).getByRole('button', { name: 'Bloquear conta' }).click();
  await expect(toast(page)).toContainText('Conta bloqueada');
  await expect(detail(page)).toContainText('Conta bloqueada: o aluno não consegue entrar');
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const pupil = await context.newPage();
  await pupil.goto(app.origin + '/entrar');
  await pupil.getByLabel('E-mail', { exact: true }).fill('ana.nova@example.invalid');
  await pupil.getByLabel('Senha', { exact: true }).fill(ana.password);
  await pupil.getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(pupil.locator('main')).toContainText('Esta conta está bloqueada');
  await context.close();
  await detail(page).getByRole('button', { name: 'Mais ações do cadastro' }).click();
  await page.getByRole('menuitem', { name: 'Desbloquear conta' }).click();
  await dialog(page).getByLabel('Motivo do desbloqueio').fill('Situação esclarecida com a aluna');
  await dialog(page).getByRole('button', { name: 'Desbloquear conta' }).click();
  await expect(toast(page)).toContainText('Conta desbloqueada');
  // Excluir a conta: só com o e-mail atual digitado.
  await detail(page).getByRole('button', { name: 'Mais ações do cadastro' }).click();
  await page.getByRole('menuitem', { name: 'Excluir conta' }).click();
  await dialog(page).getByLabel('Motivo da exclusão').fill('Pedido da titular no chamado 78 (LGPD)');
  await dialog(page).getByLabel('Para confirmar, digite o e-mail atual do aluno').fill('outra@example.invalid');
  await dialog(page).getByRole('button', { name: 'Excluir conta definitivamente' }).click();
  await expect(dialog(page).locator('#admDialogStatus')).toContainText('digite o e-mail atual');
  await dialog(page).getByLabel('Para confirmar, digite o e-mail atual do aluno').fill('ana.nova@example.invalid');
  await dialog(page).getByRole('button', { name: 'Excluir conta definitivamente' }).click();
  await expect(toast(page)).toContainText('Conta excluída');
  await expect(detail(page)).toContainText('Conta excluída a pedido do titular');
  await expect(detail(page).getByRole('button', { name: 'Editar cadastro' })).toHaveCount(0);
  expect(app.sql.prepare('SELECT email FROM users WHERE id=?').get(ana.id).email).toBe('conta-excluida-' + ana.id + '@excluida.invalid');
});

test('Novo aluno pela equipe: cadastro com e-mail, CPF e curso liberado, encontrado na lista', async ({ page, app }) => {
  version(app, 'excel-basico');
  app.sql.prepare("UPDATE catalog_courses SET open=1 WHERE slug='excel-basico'").run();
  await enter(page, app, 'gestao#alunos', app.admin);
  await page.getByRole('button', { name: 'Novo aluno' }).click();
  await dialog(page).getByLabel('E-mail do aluno').fill('empresa.aluno@example.invalid');
  await dialog(page).getByLabel('CPF (opcional)').fill('390.533.447-05');
  await dialog(page).getByLabel('Curso (opcional)').selectOption({ index: 1 });
  await dialog(page).getByLabel('Motivo').fill('Matrícula combinada com a empresa');
  await dialog(page).getByRole('button', { name: 'Criar cadastro' }).click();
  await expect(toast(page)).toContainText('Cadastro criado com o curso liberado');
  await expect(detail(page)).toContainText('empresa.aluno@example.invalid');
  await expect(detail(page)).toContainText('Sem senha criada');
  await expect(detail(page).locator('.enroll')).toHaveCount(1);
});
