// WebBook (pedido de 19/12/2026) no navegador: menu próprio na Área do Aluno, lista dos livros dos cursos do aluno,
// leitura por capítulo com sumário, figuras que carregam, exercício com a orientação recolhida, seção marcada como
// lida no mesmo progresso da sala de aula, celular sem rolagem lateral e o parecer da NeXo na Administração.
import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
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
// Capturas para o relatório (só com NEXO_SHOTS): janela alta, para a barra fixa do topo não cobrir o recorte.
const shot = async (page, name, target) => {
  if (!process.env.NEXO_SHOTS) return;
  const path = process.env.NEXO_SHOTS + '/' + name + '.png', size = page.viewportSize();
  if (target) await page.setViewportSize({ width: size.width, height: 3200 });
  await page.waitForTimeout(150);
  if (target) await target.screenshot({ path }); else await page.screenshot({ path });
  await page.setViewportSize(size);
};
const overflow = page => page.evaluate(() => document.scrollingElement.scrollWidth - innerWidth);

test('Aluno: menu WebBook, lista do curso, leitura por capítulo com figuras e seção lida no progresso do curso', async ({ page, app }) => {
  const who = await app.identity('student', 'leitora@example.invalid', 'Clara Nunes');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.getByRole('navigation', { name: 'Seções da Área do Aluno' }).getByRole('link', { name: 'WebBook' }).click();
  await expect(page).toHaveURL(/#webbook$/);
  await expect(page.getByRole('heading', { level: 1, name: 'WebBook' })).toBeVisible();
  const card = page.locator('.wb-item').filter({ hasText: 'Excel Básico' });
  await expect(page.locator('.wb-item')).toHaveCount(1);
  await expect(card).toContainText('6 capítulos · 17 seções · 23 figuras');
  await expect(card).toContainText('Em validação pela NeXo');
  await expect(card).toContainText('0 de 17 seções lidas');
  await shot(page, 'webbook-lista');
  await card.getByRole('link', { name: 'Começar a ler' }).click();
  await expect(page).toHaveURL(/#webbook\/excel-basico$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Excel Básico');
  await expect(page.locator('.wb-book-title')).toContainText('Excel Básico');
  await expect(page.locator('#wb-chapter-title')).toHaveText('Boas-vindas e plano de estudos');
  // Capítulo 1: sumário, figuras carregadas, exercício e "Para lembrar".
  await page.locator('.wb-pager').getByRole('link', { name: 'Capítulo 1 →' }).click();
  await expect(page).toHaveURL(/#webbook\/excel-basico\/m1$/);
  await expect(page.locator('#wb-chapter-title')).toHaveText('Primeiros passos');
  const section = page.locator('#wb-m1-l1');
  await expect(section.getByRole('heading', { level: 3, name: 'Interface e navegação' })).toBeVisible();
  await expect(section.locator('.wb-kicker')).toHaveText('Aula 1.1 · 7 min');
  // As figuras carregam sob demanda (loading="lazy"): cada uma é conferida ao chegar à tela, como na leitura.
  const figures = page.locator('.wb-page .wb-figure img');
  await expect(figures).toHaveCount(4);
  for (let k = 0; k < 4; k++) {
    await figures.nth(k).scrollIntoViewIfNeeded();
    await expect.poll(() => figures.nth(k).evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
  }
  await section.scrollIntoViewIfNeeded();
  await expect(section.locator('.wb-figure img')).toHaveAttribute('alt', /Mapa da aula \(Aula 1\.1\), Interface e navegação/);
  // A orientação aparece depois da resposta; marcar a seção como lida pede a resposta (a mesma da sala de aula).
  await expect(section.locator('.wb-exercise details')).toBeHidden();
  await expect(section.locator('.wb-recap li')).toHaveCount(3);
  await expect(section.getByRole('link', { name: 'Abrir esta aula na sala de aula' })).toHaveAttribute('href', '#curso/excel-basico/m1-l1');
  await shot(page, 'webbook-capitulo', section);
  // Marcar como lida conclui a aula (mesmo registro da sala de aula), com a resposta ao exercício.
  await section.getByRole('button', { name: 'Marcar como lida' }).click();
  await expect(page.locator('#wbStatus')).toContainText('Responda ao exercício desta seção');
  await expect(section.getByLabel('Sua resposta')).toBeFocused();
  await section.getByLabel('Sua resposta').fill('(a) F20 fica selecionada; (b) Ctrl + Home volta para A1.');
  await section.getByRole('button', { name: 'Marcar como lida' }).click();
  await expect(section.getByRole('button', { name: 'Seção lida' })).toHaveAttribute('aria-pressed', 'true');
  await section.getByText('Ver orientação').click();
  await expect(section.locator('.wb-exercise details p')).toBeVisible();
  expect(app.sql.prepare("SELECT answer FROM lesson_answers WHERE user_id=? AND slug='excel-basico' AND lesson_id='m1-l1'").get(who.id).answer).toBe('(a) F20 fica selecionada; (b) Ctrl + Home volta para A1.');
  await expect(page.locator('.wb-progress')).toHaveText('1 de 17 seções lidas');
  await expect(page.locator('.wb-toc li[data-section="m1-l1"]')).toHaveClass(/is-read/);
  expect(app.sql.prepare("SELECT count(*) AS n FROM learning_lessons WHERE user_id=? AND slug='excel-basico' AND lesson_id='m1-l1'").get(who.id).n).toBe(1);
  // Voltar à lista mostra o progresso novo; reabrir o livro continua no capítulo com seção por ler.
  await page.goto(app.origin + '/aluno#webbook');
  await expect(page.locator('.wb-item')).toContainText('1 de 17 seções lidas');
  await page.locator('.wb-item').getByRole('link', { name: 'Continuar a leitura' }).click();
  await expect(page.locator('#wb-chapter-title')).toHaveText('Boas-vindas e plano de estudos');
  const axe = await new AxeBuilder({ page }).include('#webbook').analyze();
  expect(axe.violations.filter(v => ['critical', 'serious'].includes(v.impact)).map(v => v.id)).toEqual([]);
});

test('Aluno sem matrícula: lista vazia com caminho para os cursos e livro de outro curso indisponível', async ({ page, app }) => {
  const who = await app.identity('student', 'semcurso@example.invalid', 'Rui Lopes');
  await enter(page, app, 'aluno#webbook', who);
  await expect(page.locator('.wb-empty')).toContainText('Os WebBooks dos seus cursos aparecem aqui depois da matrícula.');
  await expect(page.locator('.wb-empty').getByRole('link', { name: 'Conhecer os cursos' })).toHaveAttribute('href', '/cursos');
  await page.goto(app.origin + '/aluno#webbook/excel-avancado');
  await expect(page.locator('#wbStatus')).toHaveText('Este WebBook não está disponível para a sua conta.');
  await expect(page.locator('#webbookView')).toBeEmpty();
});

test('Celular: lista e leitura cabem em 390 px, sumário recolhível e figura na largura da tela', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const who = await app.identity('student', 'celular@example.invalid', 'Bia Torres');
  enroll(app, who.id, 'ia-do-zero-na-pratica');
  await enter(page, app, 'aluno#webbook/ia-do-zero-na-pratica/m2', who);
  await expect(page.locator('#wb-chapter-title')).toBeVisible();
  await expect.poll(() => overflow(page)).toBeLessThanOrEqual(0);
  const fig = page.locator('.wb-section .wb-figure img').first();
  await fig.scrollIntoViewIfNeeded();
  const box = await fig.boundingBox();
  expect(box.width).toBeLessThanOrEqual(390);
  expect(box.width).toBeGreaterThan(300);
  await page.locator('.wb-toc summary').click();
  await expect(page.locator('.wb-toc > details > ol')).toBeHidden();
  await shot(page, 'webbook-celular');
});

test('Administração: os dez livros, prévia no mesmo leitor e parecer (ajustes com nota, depois validação)', async ({ page, app }) => {
  await enter(page, app, 'gestao#aulas/webbook', app.admin);
  const panel = page.locator('.admin-panel[data-panel="aulas/webbook"]');
  await expect(panel).toBeVisible();
  await expect(page.locator('#wbRows tr')).toHaveCount(10);
  await expect(page.locator('#wbRows tr').first()).toContainText('Aguardando validação');
  await page.getByRole('button', { name: /Abrir o WebBook de Excel Básico/ }).click();
  await expect(page.locator('#wbFormTitle')).toHaveText(/Parecer sobre o WebBook de Excel Básico/);
  await expect(page.locator('#wbReader #wb-chapter-title')).toHaveText('Boas-vindas e plano de estudos');
  await page.locator('#wbReader .wb-pager').getByRole('link', { name: 'Capítulo 1 →' }).click();
  await expect(page.locator('#wbReader #wb-chapter-title')).toHaveText('Primeiros passos');
  await expect.poll(() => page.locator('#wbReader .wb-figure img').count()).toBe(4);
  await panel.getByRole('radio', { name: 'Pedir ajustes' }).check();
  await panel.getByRole('button', { name: 'Registrar parecer' }).click();
  await expect(page.locator('#wbFormStatus')).toHaveText('Descreva os ajustes pedidos (pelo menos 5 caracteres).');
  await panel.getByLabel(/Observações/).fill('Trocar o segundo exemplo da aula 1.2.');
  await panel.getByRole('button', { name: 'Registrar parecer' }).click();
  await expect(page.locator('#wbFormStatus')).toHaveText('Pedido de ajustes registrado.');
  await expect(page.locator('#wbRows tr').filter({ hasText: 'Excel Básico' })).toContainText('Ajustes pedidos');
  await panel.getByRole('radio', { name: 'Validar o WebBook' }).check();
  await panel.getByRole('button', { name: 'Registrar parecer' }).click();
  await expect(page.locator('#wbFormStatus')).toHaveText('WebBook validado: o aluno passa a vê-lo também em produção.');
  await expect(page.locator('#wbRows tr').filter({ hasText: 'Excel Básico' }).locator('.wb-tag')).toHaveText('Validado');
  expect(app.sql.prepare("SELECT status FROM webbook_reviews WHERE slug='excel-basico'").get().status).toBe('validado');
  expect(app.sql.prepare("SELECT count(*) AS n FROM webbook_review_log WHERE slug='excel-basico'").get().n).toBe(2);
  await shot(page, 'webbook-gestao', panel.locator('#webbooks .table-wrap'));
});
