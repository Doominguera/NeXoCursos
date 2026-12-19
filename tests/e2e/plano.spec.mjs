// Prioridade 15 na interface: montar o plano na Agenda (cursos, dias, tempo e horário), ver a previsão antes de
// aplicar, sessões na agenda, lembrete no Início, atraso com nova previsão aprovada pelo aluno e celular em 360 px.
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';

function enroll(app, userId, slug) {
  let version = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug)?.version_id;
  if (!version) {
    const course = randomUUID(); version = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
}

test('Plano de estudos: previsão antes de aplicar, sessões na agenda, lembrete e ajuste aprovado depois de sessões perdidas', async ({ page, app }) => {
  test.setTimeout(90000);
  const who = await app.identity('student', 'plano@example.invalid', 'Joana Prates Lima');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#agenda');
  const card = page.locator('#smartPlan');
  await expect(card.getByRole('heading', { name: 'Monte seu plano de estudos' })).toBeVisible();
  await card.getByRole('button', { name: 'Montar meu plano' }).click();
  await expect(card.getByRole('checkbox', { name: /Excel Básico/ })).toBeChecked();
  // Todos os dias, 30 minutos, às 6h.
  for (const day of ['sábado', 'domingo']) await card.getByRole('button', { name: day }).click();
  await expect(card.getByRole('button', { name: 'domingo' })).toHaveAttribute('aria-pressed', 'true');
  await card.getByLabel('Tempo por dia').selectOption('30');
  await card.getByLabel('Horário de início').fill('06:00');
  await card.getByRole('button', { name: 'Ver previsão' }).click();
  await expect(card.locator('.plan-forecast')).toContainText('Previsão de conclusão');
  await expect(card.locator('.plan-forecast')).toContainText('Previsão estimada');
  await expect(card.locator('.plan-first li')).toHaveCount(5);
  expect(app.sql.prepare('SELECT count(*) AS n FROM study_plans WHERE user_id=?').get(who.id).n).toBe(0);
  await card.getByRole('button', { name: 'Aplicar o plano na agenda' }).click();
  await expect(page.locator('.toast')).toContainText('Plano aplicado na sua agenda');
  await expect(card.getByRole('heading', { name: 'Seu plano de estudos' })).toBeVisible();
  await expect(card.locator('.plan-stats')).toContainText('30 min por dia, a partir das 06:00');
  const total = app.sql.prepare('SELECT count(*) AS n FROM study_plans WHERE user_id=? AND schedule_id IS NOT NULL').get(who.id).n;
  // Excel Básico tem 20 horas: a 30 minutos por dia, o plano cobre o curso inteiro em pelo menos 40 sessões.
  expect(total).toBeGreaterThanOrEqual(40);
  await expect(card.locator('.plan-stats')).toContainText('0 de ' + total);
  // Lembrete no Início.
  await page.goto(app.origin + '/aluno#inicio');
  await expect(page.locator('#planReminder')).toBeVisible();
  await expect(page.locator('#planReminder')).toContainText(/Hoje no seu plano|Próxima sessão do plano/);
  // Duas sessões ficam para trás (o plano é deslocado três dias para o passado): nova previsão para aprovar.
  app.sql.prepare("UPDATE study_plans SET day=date(day, '-3 days') WHERE user_id=? AND schedule_id IS NOT NULL").run(who.id);
  await page.goto(app.origin + '/aluno#agenda');
  await page.reload();
  const alert = card.locator('.plan-alert');
  await expect(alert).toContainText(/Você perdeu \d+ sess/);
  await expect(alert).toContainText('a nova previsão é');
  await page.goto(app.origin + '/aluno#inicio');
  await expect(page.locator('#planReminder')).toContainText('atrasad');
  await page.goto(app.origin + '/aluno#agenda');
  await card.getByRole('button', { name: 'Aprovar o novo cronograma' }).click();
  await expect(page.locator('.toast')).toContainText('Cronograma ajustado');
  await expect(card.locator('.plan-alert')).toHaveCount(0);
  // Celular: o cartão do plano cabe em 360 px.
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(card).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Encerrar: confirmação no próprio cartão.
  await card.getByRole('button', { name: 'Encerrar plano' }).click();
  await card.getByRole('button', { name: 'Encerrar o plano' }).click();
  await expect(page.locator('.toast')).toContainText('Plano encerrado');
  await expect(card.getByRole('heading', { name: 'Monte seu plano de estudos' })).toBeVisible();
});
