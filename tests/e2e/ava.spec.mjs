// Área do Aluno (AVA) — as nove telas das referências "NeXo AVA — Referências com Menu Lateral" (17/12/2026):
// menu lateral em todas as telas, recolhimento lembrado, rotas que sobrevivem ao recarregar, agenda e meta semanal,
// biblioteca com filtros e favoritos, sala de aula com marcadores e anotações, exercícios de fixação com correção,
// trilha com etapas, certificados, celular (menu que fecha com Esc, toque fora ou escolha) e estados vazio e de erro.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test, expect, enter } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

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
const side = page => page.getByRole('navigation', { name: 'Seções da Área do Aluno' });
const today = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);

test('Menu lateral nas nove telas: destino ativo, títulos, recolher lembrado e rotas mantidas ao recarregar', async ({ page, app }) => {
  const who = await app.identity('student', 'menu@example.invalid', 'Gabriel Domingos');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await expect(page.locator('#greeting')).toHaveText('Olá, Gabriel!');
  await expect(side(page).getByRole('link', { name: 'Início' })).toHaveAttribute('aria-current', 'page');
  const views = [['Cursos', 'cursos', 'Cursos'], ['Trilhas', 'trilhas', 'Excel Corporativo Completo'], ['Agenda', 'agenda', 'Minha semana'], ['Anotações', 'anotacoes', 'Anotações'],
    ['Exercícios', 'exercicios', 'Exercícios'], ['Certificados', 'certificados', 'Minhas conquistas'], ['Favoritos', 'favoritos', 'Favoritos'], ['Início', 'inicio', 'Olá, Gabriel!']];
  for (const [label, hash, title] of views) {
    // "Cursos" traz o número de matrículas no nome acessível ("Cursos 1").
    const link = side(page).getByRole('link', { name: new RegExp('^' + label + '( \\d+)?$') });
    await link.click();
    await expect(page).toHaveURL(new RegExp('#' + hash + '$'));
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.locator('#appSide')).toBeVisible();
  }
  // Recolher: só ícones com nomes acessíveis; a preferência fica neste navegador.
  await page.getByRole('button', { name: 'Recolher menu' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'collapsed');
  await page.goto(app.origin + '/aluno#agenda');
  await page.reload();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'collapsed');
  await expect(page.getByRole('heading', { level: 1, name: 'Minha semana' })).toBeVisible();
  await expect(side(page).getByRole('link', { name: 'Agenda' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Expandir menu' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-sidebar', 'open');
  // Sala de aula: "Cursos" continua ativo e o caminho do topo volta para a biblioteca.
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
  await expect(page.getByRole('heading', { level: 1, name: 'Interface e navegação' })).toBeVisible();
  await expect(side(page).getByRole('link', { name: /^Cursos/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.top-progress')).toContainText('Progresso do curso');
  await page.getByRole('link', { name: 'Voltar para Cursos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Cursos' })).toBeVisible();
  // Minha conta, Sair e Voltar ao site ficam na base do menu.
  await page.getByRole('button', { name: 'Minha conta' }).click();
  await expect(page.locator('#accountMenu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#accountMenu')).toBeHidden();
  await expect(page.getByRole('link', { name: 'Voltar ao site' })).toHaveAttribute('href', '/');
});

test('Agenda e meta semanal: agendar, editar, marcar como feito e remover; o Início mostra o compromisso depois de recarregar', async ({ page, app }) => {
  const who = await app.identity('student', 'agenda@example.invalid', 'Paula Moreira Reis');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#agenda');
  await expect(page.locator('.day-tile[aria-current="date"]')).toContainText('Hoje');
  await page.locator('#agenda .hero').getByRole('button', { name: 'Agendar estudo' }).click();
  const dialog = page.locator('#planDialog');
  await expect(dialog).toBeVisible();
  await dialog.getByLabel('O que estudar').selectOption('excel-basico|m1-l1|lesson');
  await expect(dialog.getByLabel('Título')).toHaveValue('Interface e navegação');
  await dialog.getByLabel('Horário').fill('19:00');
  await dialog.getByLabel('Duração (minutos)').fill('45');
  await dialog.getByRole('button', { name: 'Salvar compromisso' }).click();
  await expect(dialog).toBeHidden();
  const item = page.locator('.timeline > li').filter({ hasText: 'Interface e navegação' });
  await expect(item).toContainText('19:00');
  await expect(item.getByRole('link', { name: /Abrir aula/ })).toHaveAttribute('href', '#curso/excel-basico/m1-l1');
  // Editar o horário pelo menu ⋮.
  await item.getByRole('button', { name: /Mais ações/ }).click();
  await item.getByRole('button', { name: 'Editar' }).click();
  await expect(page.getByRole('heading', { name: 'Editar compromisso' })).toBeVisible();
  await dialog.getByLabel('Horário').fill('20:30');
  await dialog.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(item).toContainText('20:30');
  await item.getByRole('button', { name: /Mais ações/ }).click();
  await item.getByRole('button', { name: 'Marcar como feito' }).click();
  await expect(item.locator('.badge')).toHaveText('Feito');
  // A meta semanal vale para o Início e para a Agenda.
  await page.locator('#agenda .hero').getByRole('button', { name: 'Editar meta' }).click();
  await page.getByLabel('Horas por semana').fill('5');
  await page.getByRole('button', { name: 'Salvar meta' }).click();
  await expect(page.locator('#agendaSummary')).toContainText('de 5 h planejados');
  await page.goto(app.origin + '/aluno#inicio');
  await page.reload();
  await expect(page.locator('#homeAgenda')).toContainText('20:30 · Excel Básico');
  await expect(page.locator('#homeAgenda')).toContainText('Interface e navegação');
  await expect(page.locator('#goalRing')).toContainText('de 5 h');
  // Semanas: próxima e "Hoje".
  await page.getByRole('link', { name: 'Abrir agenda' }).click();
  await page.getByRole('button', { name: 'Próxima semana' }).click();
  await expect(page).toHaveURL(/#agenda\/\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator('.day-tile[aria-current="date"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Hoje', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('#agenda/' + today() + '$'));
  // Remover pede confirmação.
  await item.getByRole('button', { name: /Mais ações/ }).click();
  await item.getByRole('button', { name: 'Remover' }).click();
  await item.getByRole('button', { name: 'Confirmar remoção' }).click();
  await expect(page.locator('.timeline')).toHaveCount(0);
  await expect(page.locator('#dayDetail')).toContainText('Nenhum estudo agendado para este dia');
});

test('Cursos e Favoritos: filtros com contadores, pesquisa, ordenação, lista e coração sincronizado com o site', async ({ page, app }) => {
  const who = await app.identity('student', 'biblioteca@example.invalid', 'Lia Campos Prado');
  enroll(app, who.id, 'excel-basico');
  enroll(app, who.id, 'ia-do-zero-na-pratica');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#cursos');
  await expect(page.getByRole('button', { name: 'Todos (2)' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Favoritos (0)' })).toBeVisible();
  const excel = page.locator('#myEnrollments .course-card').filter({ hasText: 'Excel' });
  await excel.getByRole('button', { name: /^Favoritar: Excel Básico/ }).click();
  await expect(excel.locator('.heart')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Favoritos (1)' })).toBeVisible();
  await page.getByRole('button', { name: 'Favoritos (1)' }).click();
  await expect(page).toHaveURL(/#favoritos$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Favoritos' })).toBeVisible();
  await expect(page.locator('#myEnrollments .course-card:visible')).toHaveCount(1);
  await expect(page.locator('#favLessons')).toBeVisible();
  await page.reload();
  await expect(page.locator('#myEnrollments .course-card:visible')).toHaveCount(1);
  await expect(page.locator('#myEnrollments .course-card:visible')).toContainText('Excel');
  // O mesmo favorito aparece marcado no catálogo do site.
  await page.goto(app.origin + '/cursos');
  await expect(page.getByRole('button', { name: /^Remover dos favoritos: Excel Básico/ }).first()).toHaveAttribute('aria-pressed', 'true');
  // Pesquisa da biblioteca, ordenação e exibição em lista (lembrada neste navegador).
  await page.goto(app.origin + '/aluno#cursos');
  await page.getByPlaceholder('Pesquisar na biblioteca').fill('inteligência');
  await expect(page.locator('#myEnrollments .course-card:visible')).toHaveCount(1);
  await expect(page.locator('#myEnrollments .course-card:visible')).toContainText('IA');
  await page.getByPlaceholder('Pesquisar na biblioteca').fill('');
  await page.getByLabel('Ordenar').selectOption('titulo');
  await expect(page.locator('#myEnrollments .course-card').first()).toContainText('Excel');
  await page.getByRole('button', { name: 'Lista' }).click();
  await expect(page.locator('#myEnrollments')).toHaveClass(/as-list/);
  await page.reload();
  await expect(page.locator('#myEnrollments')).toHaveClass(/as-list/);
  await expect(page.getByRole('button', { name: 'Lista' })).toHaveAttribute('aria-pressed', 'true');
  // Sem favoritos, a tela oferece voltar aos cursos.
  await page.goto(app.origin + '/aluno#favoritos');
  await page.locator('#myEnrollments .course-card:visible').getByRole('button', { name: /^Remover dos favoritos/ }).click();
  await expect(page.locator('.lib-none')).toContainText('Nenhum curso favorito ainda');
  await page.locator('.lib-none').getByRole('link', { name: 'Ver todos os cursos' }).click();
  await expect(page.getByRole('button', { name: 'Todos (2)' })).toHaveAttribute('aria-pressed', 'true');
});

test('Sala de aula e Anotações: aula favorita, aula salva, anotação ligada à aula, edição, exportação, exclusão e privacidade', async ({ page, app, browser }) => {
  const who = await app.identity('student', 'notas@example.invalid', 'Rita Gomes Prado');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
  await expect(page.locator('.lesson-kicker')).toHaveText('Módulo 02 / Aula 03');
  await page.getByRole('button', { name: 'Aula favorita' }).click();
  await expect(page.getByRole('button', { name: 'Aula favorita' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Salvar para rever depois' }).click();
  await expect(page.getByRole('button', { name: 'Salvar para rever depois' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('tab', { name: /Anotações/ }).click();
  await page.getByRole('textbox', { name: 'Nova anotação' }).fill('Atalhos úteis\n- Ctrl + seta pula para o fim dos dados');
  await page.getByRole('button', { name: 'Salvar anotação' }).click();
  await expect(page.getByRole('tab', { name: 'Anotações (1)' })).toBeVisible();
  await expect(page.locator('.notes-list')).toContainText('Atalhos úteis');
  await expect(page.locator('.notes-list li ul li')).toHaveText('Ctrl + seta pula para o fim dos dados');
  // Aula salva e aula favorita aparecem na biblioteca.
  await page.goto(app.origin + '/aluno#cursos');
  await expect(page.locator('#savedLessons')).toContainText('Interface e navegação');
  await page.goto(app.origin + '/aluno#favoritos');
  await expect(page.locator('#favLessonList')).toContainText('Interface e navegação');
  // Anotações: lista geral, exportação e a tela da aula com edição e exclusão.
  await page.goto(app.origin + '/aluno#anotacoes');
  await expect(page.locator('#notesView')).toContainText('Atalhos úteis');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar anotações' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('anotacoes-nexo-todas-' + today() + '.md');
  expect(readFileSync(await file.path(), 'utf8')).toContain('Atalhos úteis');
  await page.goto(app.origin + '/aluno#anotacoes/excel-basico/m1-l1');
  await expect(page.getByRole('heading', { level: 1, name: 'Interface e navegação' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Voltar ao curso: Interface e navegação' })).toHaveAttribute('href', '#curso/excel-basico/m1-l1');
  const note = page.locator('.notes-list > li').first();
  await note.getByRole('button', { name: 'Editar anotação' }).click();
  await page.getByRole('textbox', { name: 'Editar anotação' }).fill('Atalhos revisados');
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await expect(page.locator('.notes-list')).toContainText('Atalhos revisados');
  await page.reload();
  await expect(page.locator('.notes-list')).toContainText('Atalhos revisados');
  // Outra conta não vê nem altera a anotação.
  const noteId = await page.locator('.notes-list > li').first().getAttribute('data-note');
  const other = await app.identity('student', 'outra@example.invalid', 'Outra Pessoa Silva');
  const context = await browser.newContext({ locale: 'pt-BR', ignoreHTTPSErrors: true });
  const stranger = await context.newPage();
  try {
    await enter(stranger, app, 'aluno', other);
    const list = await stranger.evaluate(() => fetch('/api/v1/notes').then(r => r.json()));
    expect(list.items).toEqual([]);
    const change = await stranger.evaluate(id => fetch('/api/v1/notes/' + id, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: 'invasão' }) }).then(r => r.status), noteId);
    expect(change).toBe(404);
  } finally { await context.close(); }
  await page.locator('.notes-list > li').first().getByRole('button', { name: 'Mais ações da anotação' }).click();
  await page.getByRole('button', { name: 'Excluir' }).click();
  await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
  await expect(page.locator('.notes-list')).toHaveCount(0);
  await expect(page.locator('.notes-panel')).toContainText('Nenhuma anotação nesta aula ainda.');
});

test('Exercícios de fixação: uma questão por vez, correção com explicação, resultado registrado e avaliação final separada', async ({ page, app }) => {
  const who = await app.identity('student', 'exercicios@example.invalid', 'Caio Nunes Ramos');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#exercicios');
  const card = page.locator('.ex-item').filter({ hasText: 'Primeiros passos' });
  await expect(card).toContainText('ainda não realizado');
  await card.getByRole('link', { name: 'Praticar' }).click();
  await expect(page).toHaveURL(/#exercicios\/excel-basico\/m1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Primeiros passos' })).toBeVisible();
  const quiz = COURSES['excel-basico'].modules.find(m => m.id === 'm1').quiz;
  await expect(page.getByRole('heading', { name: 'Questão 1 de 3' })).toBeVisible();
  await page.locator('.ex-options button').filter({ hasText: quiz[0].options[quiz[0].correct] }).click();
  await expect(page.locator('.ex-feedback')).toContainText('Resposta correta');
  await expect(page.locator('.ex-options button[data-state="right"]')).toContainText('Correta');
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await expect(page.getByRole('heading', { name: 'Questão 2 de 3' })).toBeVisible();
  await page.locator('.ex-options button').filter({ hasText: quiz[1].options[0] }).click();
  await expect(page.locator('.ex-feedback.wrong')).toContainText('Resposta incorreta');
  await expect(page.locator('.ex-feedback.wrong')).toContainText(quiz[1].explanation.slice(0, 30));
  await expect(page.locator('.ex-options button[data-state="right"]')).toContainText(quiz[1].options[quiz[1].correct]);
  await page.getByRole('button', { name: 'Questão anterior' }).click();
  await expect(page.locator('.ex-options button[data-state="right"]')).toContainText(quiz[0].options[quiz[0].correct]);
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await page.locator('.ex-options button').filter({ hasText: quiz[2].options[quiz[2].correct] }).click();
  await page.getByRole('button', { name: 'Concluir exercício' }).click();
  await expect(page.getByRole('heading', { name: 'Você acertou 2 de 3' })).toBeFocused();
  await page.getByRole('link', { name: 'Voltar aos exercícios' }).click();
  await expect(page.locator('.ex-item').filter({ hasText: 'Primeiros passos' })).toContainText('melhor resultado: 2 de 3');
  // A avaliação final fica separada e aponta para a sala de aula.
  const final = page.locator('.ex-item.final').first();
  await expect(final).toContainText('Bloqueada');
  await expect(final.getByRole('link', { name: 'Abrir avaliação' })).toHaveAttribute('href', '#curso/excel-basico/avaliacao');
  // Na sala de aula, o item de exercícios resume o resultado e leva à tela de Exercícios.
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-questionario');
  await expect(page.locator('.study-meta')).toContainText('Melhor resultado: 2 de 3');
  await expect(page.getByRole('link', { name: 'Refazer os exercícios' })).toHaveAttribute('href', '#exercicios/excel-basico/m1');
});

test('Trilha: etapas, "Começar a trilha" abre a próxima aula permitida e curso sem matrícula leva à compra na própria área', async ({ page, app }) => {
  const who = await app.identity('student', 'trilha@example.invalid', 'Bruno Alves Costa');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#trilhas');
  await expect(page.getByRole('heading', { level: 1, name: 'Excel Corporativo Completo' })).toBeVisible();
  await expect(page.locator('.journey-head')).toContainText('0 de 3 cursos');
  const cards = page.locator('.step-card');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toHaveAttribute('data-state', 'current');
  // Curso da trilha sem matrícula: a compra é feita na própria área (Comprar cursos) e o programa abre no site.
  await expect(cards.nth(1).getByRole('link', { name: 'Comprar curso' })).toHaveAttribute('href', '#loja/excel-intermediario');
  await expect(cards.nth(1).getByRole('link', { name: /^Ver programa: /, exact: false })).toHaveAttribute('href', '/cursos/excel-intermediario');
  await page.getByRole('link', { name: 'Começar a trilha' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m0-l1$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Como este curso funciona' })).toBeVisible();
});

test('Estados: primeiro acesso sem matrícula, carregamento com falha de rede e busca de aulas no topo', async ({ page, app }) => {
  const who = await app.identity('student', 'novo@example.invalid', 'Nina Torres Lima');
  await enter(page, app, 'aluno', who);
  await expect(page.locator('#nextLesson')).toContainText('Nenhuma aula por aqui');
  await expect(page.locator('#homeCourses')).toContainText('Nenhuma matrícula ainda');
  await page.goto(app.origin + '/aluno#cursos');
  await expect(page.locator('#myEnrollments')).toContainText('Nenhuma matrícula disponível');
  await page.goto(app.origin + '/aluno#exercicios');
  await expect(page.locator('#exercisesView')).toContainText('Nenhum exercício disponível');
  await page.goto(app.origin + '/aluno#certificados');
  await expect(page.locator('#latestCert')).toBeHidden();
  await expect(page.locator('#certificateStatus')).toContainText('Nenhum certificado emitido ainda');
  // Falha de rede: a tela explica e oferece tentar de novo, sem simular sucesso.
  await page.route('**/api/v1/paths', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"Serviço indisponível"}' }));
  await page.goto(app.origin + '/aluno#trilhas');
  await expect(page.locator('#pathsView .notice.err')).toContainText('Não foi possível carregar as trilhas');
  await page.unroute('**/api/v1/paths');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Excel Corporativo Completo' })).toBeVisible();
  // Busca do topo: aulas dos cursos do aluno.
  enroll(app, who.id, 'excel-basico');
  await page.goto(app.origin + '/aluno#inicio');
  await page.reload();
  await page.getByPlaceholder('Buscar aulas ou cursos').fill('formatação');
  await page.locator('#searchResults').getByRole('link', { name: /Digitação e formatação de dados/ }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m1-l2$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Digitação e formatação de dados' })).toBeVisible();
});

test.describe('Celular', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('Menu fecha com Esc, toque fora e escolha do destino; na sala de aula, os módulos ficam abaixo do vídeo', async ({ page, app }) => {
    const who = await app.identity('student', 'celular-ava@example.invalid', 'Davi Lopes Melo');
    enroll(app, who.id, 'excel-basico');
    await enter(page, app, 'aluno', who);
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    await menu.click();
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'open');
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'closed');
    await expect(menu).toBeFocused();
    await menu.click();
    await page.mouse.click(370, 420);
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'closed');
    await menu.click();
    await side(page).getByRole('link', { name: 'Agenda' }).click();
    await expect(page.locator('body')).toHaveAttribute('data-drawer', 'closed');
    await expect(page.getByRole('heading', { level: 1, name: 'Minha semana' })).toBeVisible();
    await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
    const media = await page.locator('.class-media').boundingBox();
    const content = await page.locator('.course-content').boundingBox();
    const body = await page.locator('.class-body').boundingBox();
    expect(content.y).toBeGreaterThan(media.y + media.height);
    expect(body.y).toBeGreaterThan(content.y);
    await expect(page.locator('.study-nav')).not.toHaveAttribute('open', '');
  });
});
