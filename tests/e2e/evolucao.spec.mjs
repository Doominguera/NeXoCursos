// Prioridade 14 na interface: a área Evolução mostra saldo, nível, progresso e as cinco conquistas; concluir a
// primeira aula na sala de aula desbloqueia "Primeiro passo" com aviso; repetir a conclusão não soma pontos; a
// Administração ajusta as regras (Avaliações › Pontos, níveis e conquistas) e vê os números agregados.
import { randomUUID } from 'node:crypto';
import { test, expect, enter, openScreen } from './fixture.mjs';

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

test('Evolução: nível, conquista ao concluir a primeira aula, sem pontos repetidos, e regras na Administração', async ({ page, app, browser }) => {
  test.setTimeout(90000);
  const who = await app.identity('student', 'evolucao@example.invalid', 'Lívia Moraes Pacheco');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.getByRole('navigation', { name: 'Seções da Área do Aluno' }).getByRole('link', { name: 'Evolução' }).click();
  await expect(page).toHaveURL(/#evolucao$/);
  await expect(page.getByRole('heading', { level: 1, name: /Nível 1\s*Iniciante/ })).toBeVisible();
  await expect(page.locator('#evolutionView .lead')).toContainText('0 pontos de estudo. Faltam 100 pontos para o nível 2, Explorador.');
  await expect(page.locator('.evo-badge')).toHaveCount(5);
  await expect(page.locator('.evo-badge[data-state="unlocked"]')).toHaveCount(0);
  await expect(page.locator('.evo-badge', { hasText: 'Primeiro passo' })).toContainText('0 de 1');
  // Sala de aula: concluir a primeira aula avisa a conquista nova.
  await page.goto(app.origin + '/aluno#curso/excel-basico/m0-l1');
  await page.getByLabel('Sua resposta').fill('Vou estudar três vezes por semana, à noite.');
  await page.getByRole('button', { name: 'Marcar como concluída' }).click();
  await expect(page.locator('.toast')).toContainText('Nova conquista: Primeiro passo');
  await page.goto(app.origin + '/aluno#evolucao');
  await expect(page.locator('#evolutionView .lead')).toContainText('15 pontos de estudo');
  const first = page.locator('.evo-badge', { hasText: 'Primeiro passo' });
  await expect(first).toHaveAttribute('data-state', 'unlocked');
  await expect(first).toContainText('Conquistada em');
  await expect(page.locator('.evo-badge', { hasText: 'Em evolução' })).toContainText('1 de 5');
  await expect(page.locator('.evo-ledger')).toContainText('Aula concluída');
  await expect(page.locator('.evo-ledger')).toContainText('Excel Básico');
  // Repetir a conclusão (desmarcar e marcar de novo pela API) e recarregar não soma pontos.
  for (const done of [false, true, true]) {
    const r = await page.evaluate(async body => (await fetch('/api/v1/study/excel-basico/lesson', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).status,
      { lessonId: 'm0-l1', done });
    expect(r).toBe(200);
  }
  await page.reload();
  await expect(page.locator('#evolutionView .lead')).toContainText('15 pontos de estudo');
  expect(app.sql.prepare("SELECT count(*) AS n FROM evolution_points WHERE user_id=? AND kind='aula'").get(who.id).n).toBe(1);
  // Celular: a tela cabe em 360 px.
  await page.setViewportSize({ width: 360, height: 780 });
  await expect(page.locator('.evo-badge').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Administração: números agregados e regras salvas com validação.
  const admin = await browser.newPage({ ignoreHTTPSErrors: true });
  await enter(admin, app, 'gestao', app.admin);
  await openScreen(admin, 'Avaliações', 'Pontos, níveis e conquistas', 'Avaliações e exercícios');
  await expect(admin.locator('#evAchievements tr', { hasText: 'Primeiro passo' })).toContainText('1');
  await expect(admin.getByLabel('Aula concluída')).toHaveValue('10');
  await admin.getByLabel('Pontos mínimos do nível 2').fill('0');
  await admin.getByRole('button', { name: 'Salvar regras' }).click();
  await expect(admin.locator('#evStatus')).toContainText('maior que o do nível anterior');
  await admin.getByLabel('Pontos mínimos do nível 2').fill('100');
  await admin.getByLabel('Aula concluída').fill('20');
  await admin.getByRole('button', { name: 'Salvar regras' }).click();
  await expect(admin.locator('#evStatus')).toContainText('Regras salvas');
  await expect(admin.getByLabel('Aula concluída')).toHaveValue('20');
  // A aula já pontuada mantém os 10 pontos.
  await page.reload();
  await expect(page.locator('#evolutionView .lead')).toContainText('15 pontos de estudo');
  await admin.close();
});
