// Avisos na Área do Aluno (pedido de 19/12/2026): a equipe publica um aviso para todos ou para os alunos de um curso, o
// aluno vê na caixa de entrada (Mensagens), o sino do topo fica vermelho até a leitura e a retirada tira o aviso da caixa.
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';

const dialog = page => page.locator('#admDialog');
function enroll(app, userId, slug) {
  let v = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
  if (!v) {
    const course = randomUUID(); v = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, slug);
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, v);
}

test('Equipe publica avisos; o aluno vê na caixa de entrada, o sino fica vermelho até a leitura e a retirada some da caixa', async ({ page, app, browser }) => {
  test.setTimeout(90000);
  enroll(app, app.student.id, 'excel-basico');
  await enter(page, app, 'gestao#atendimento/avisos', app.admin);
  await expect(page.getByRole('heading', { name: 'Avisos na Área do Aluno' })).toBeVisible();
  await expect(page.locator('#avRows')).toContainText('Nenhum aviso publicado ainda.');
  // Aviso importante para todos os alunos.
  await page.locator('#avForm').getByLabel('Aviso importante').check();
  await page.locator('#avTitle').fill('Manutenção no domingo');
  await page.locator('#avBody').fill('A plataforma fica fora do ar das 2h às 4h de domingo.\nOs prazos não mudam.');
  await page.getByRole('button', { name: 'Publicar na Área do Aluno' }).click();
  await expect(dialog(page)).toContainText('acende o sino');
  await dialog(page).getByRole('button', { name: 'Publicar aviso' }).click();
  await expect(page.locator('#avStatus')).toHaveText('Aviso publicado na Área do Aluno.');
  await expect(page.locator('#avRows tr').first()).toContainText('Todos os alunos');
  // Comunicado para os alunos de um curso.
  await page.locator('#avTitle').fill('Planilha nova no módulo 2');
  await page.locator('#avBody').fill('Baixe a planilha de prática na aba Materiais da aula 2.1.');
  await page.locator('#avAudience').selectOption('curso');
  await page.locator('#avCourse').selectOption('excel-basico');
  await page.getByRole('button', { name: 'Publicar na Área do Aluno' }).click();
  await dialog(page).getByRole('button', { name: 'Publicar aviso' }).click();
  await expect(page.locator('#avRows tr')).toHaveCount(2);
  // Aluno: sino vermelho com 2 não lidos; a caixa de entrada mostra os avisos.
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const pupil = await context.newPage();
  await enter(pupil, app, 'aluno', app.student);
  const bell = pupil.locator('#bellLink');
  // O sino soma os avisos e as mensagens da central (a matrícula liberada também deixa uma mensagem).
  const mail = await pupil.evaluate(async () => (await (await fetch('/api/v1/communications?unread=1')).json()).unread);
  const label = n => n ? 'Mensagens: ' + n + (n === 1 ? ' não lida' : ' não lidas') : 'Mensagens';
  await expect(bell).toHaveClass(/alert/);
  await expect(bell).toHaveAttribute('aria-label', label(mail + 2));
  await bell.click();
  await expect(pupil.locator('#avisosBox')).toBeVisible();
  await expect(pupil.locator('#avisosList .notice-item')).toHaveCount(2);
  await expect(pupil.locator('#avisosList .notice-item').filter({ hasText: 'Manutenção no domingo' })).toHaveAttribute('data-kind', 'aviso');
  await expect(pupil.locator('#avisosResumo')).toHaveText('2 avisos não lidos.');
  await pupil.locator('#avisosList .notice-item').filter({ hasText: 'Planilha nova' }).getByRole('button', { name: 'Marcar como lido' }).click();
  await expect(bell).toHaveAttribute('aria-label', label(mail + 1));
  await pupil.locator('#avisosList .notice-item').filter({ hasText: 'Manutenção' }).getByRole('button', { name: 'Marcar como lido' }).click();
  await expect(bell).toHaveAttribute('aria-label', label(mail));
  if (!mail) await expect(bell).not.toHaveClass(/alert/);
  await expect(pupil.locator('#avisosResumo')).toHaveText('Todos os avisos foram lidos.');
  // A equipe vê as leituras e retira o comunicado do curso; ele some da caixa do aluno.
  await page.getByRole('button', { name: 'Atualizar' }).click();
  await expect(page.locator('#avRows tr').filter({ hasText: 'Planilha nova' })).toContainText('1 de 1');
  await page.locator('#avRows tr').filter({ hasText: 'Planilha nova' }).getByRole('button', { name: /^Retirar/ }).click();
  await dialog(page).getByLabel('Motivo da retirada').fill('Planilha substituída por uma versão nova');
  await dialog(page).getByRole('button', { name: 'Retirar aviso' }).click();
  await expect(page.locator('#avRows tr').filter({ hasText: 'Planilha nova' })).toContainText('Retirado');
  await pupil.reload();
  await pupil.goto(app.origin + '/aluno#mensagens');
  await expect(pupil.locator('#avisosList .notice-item')).toHaveCount(1);
  await context.close();
});
