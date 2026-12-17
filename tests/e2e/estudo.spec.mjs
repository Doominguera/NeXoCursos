import { test, expect, enter, openPanel } from './fixture.mjs';
import { randomUUID } from 'node:crypto';
import { COURSES } from '../../services/education/content/index.mjs';

// Matrícula como a compra faria: no curso do catálogo (versão vendável) ou no curso de verificação (trilha).
function enroll(app, userId, slug) {
  let version;
  if (slug === 'verificacao-homologacao') {
    const course = randomUUID(); version = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Verificação (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    app.sql.prepare('INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)').run(course, slug);
  } else {
    version = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    if (!version) {
      const course = randomUUID(); version = randomUUID();
      app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
      app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
      app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    }
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
}
const nav = page => page.locator('.study-nav-list');

test('Ambiente de estudo: aulas, conclusão, retomada após recarregar, questionário comentado e atividade', async ({ page, app }) => {
  const who = await app.identity('student', 'estudo@example.invalid', 'Joana Prado Lima');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'student', who);
  const card = page.locator('.course-card').filter({ hasText: 'Excel Básico' });
  await expect(card.locator('.course-status')).toHaveText('Não iniciado');
  await card.getByRole('button', { name: 'Iniciar curso' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/apresentacao$/);
  await expect(page.getByRole('heading', { name: 'Apresentação do curso' })).toBeFocused();
  await expect(page.locator('.study-plan')).toContainText('Em preparação');
  // Aula: as oito partes, exercício com resposta comentada e conclusão salva na conta.
  await nav(page).getByRole('link', { name: 'Interface e navegação' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m1-l1$/);
  // Numeração igual à da página do curso: a apresentação é o Módulo 1; "Primeiros passos", o Módulo 2.
  await expect(page.locator('.study-meta').first()).toContainText('Módulo 2: Primeiros passos · Aula 1 de 3');
  await expect(nav(page)).toContainText('Módulo 1: Boas-vindas e plano de estudos');
  for (const part of ['Objetivo da aula', 'Introdução', 'Explicação', 'Exemplos', 'Aplicação no trabalho', 'Exercício', 'Resumo'])
    await expect(page.getByRole('heading', { name: part, exact: true })).toBeVisible();
  await page.getByText('Ver resposta comentada').click();
  await expect(page.locator('.study-exercise details p')).toBeVisible();
  await page.getByRole('button', { name: 'Marcar aula como concluída' }).click();
  await expect(page.locator('.study-flash')).toHaveText('Aula concluída. O progresso foi salvo na sua conta.');
  await expect(page.getByRole('button', { name: 'Aula concluída' })).toBeDisabled();
  await expect(page.locator('.player-progress p')).toContainText('1 de 17 aulas concluídas');
  // Próxima aula pelo botão; recarregar mantém o ponto; voltar retorna à aula anterior.
  await page.getByRole('link', { name: /Próximo\s*Digitação e formatação de dados/ }).click();
  await expect(page).toHaveURL(/m1-l2$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Digitação e formatação de dados', level: 3 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/m1-l1$/);
  await expect(nav(page).getByRole('link', { name: /Interface e navegação/ })).toHaveClass(/done/);
  // A retomada fica registrada na conta: ao voltar para Meus cursos e continuar, abre a última aula.
  await page.waitForTimeout(1000);
  await page.getByRole('link', { name: 'Voltar para Meus cursos' }).click();
  await expect(page.locator('#player')).toBeHidden();
  await page.locator('.course-card').filter({ hasText: 'Excel Básico' }).getByRole('button', { name: 'Continuar estudando' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m1-l1$/);
  // Questionário: respostas comentadas depois do envio.
  await nav(page).getByRole('link', { name: 'Questionário do módulo' }).nth(1).click();
  const quiz = page.locator('.study-quiz');
  await quiz.locator('fieldset').nth(0).getByLabel('Na Barra de Fórmulas').check();
  await quiz.locator('fieldset').nth(1).getByLabel('O Excel está com defeito').check();
  await quiz.locator('fieldset').nth(2).getByLabel('PDF').check();
  await page.getByRole('button', { name: 'Enviar respostas' }).click();
  await expect(page.locator('.study-main [role=status]').last()).toContainText('Você acertou 2 de 3');
  await expect(quiz.locator('fieldset').nth(1)).toHaveAttribute('data-result', 'wrong');
  await expect(quiz.locator('fieldset').nth(1).locator('.explain')).toContainText('Resposta correta: O valor foi guardado como texto');
  // Atividade: o botão só libera com o checklist completo.
  await nav(page).getByRole('link', { name: /Atividade: Minha primeira planilha organizada/ }).click();
  const done = page.getByRole('button', { name: 'Marcar atividade como concluída' });
  await expect(done).toBeDisabled();
  for (const box of await page.locator('.study-checklist input').all()) await box.check();
  await done.click();
  await expect(page.getByRole('button', { name: 'Atividade concluída' })).toBeDisabled();
  // Materiais: créditos, links externos e downloads gerados no próprio navegador.
  await nav(page).getByRole('link', { name: 'Materiais e downloads' }).nth(1).click();
  await expect(page.locator('.study-materials li').first()).toContainText('Suporte da Microsoft');
  const download = page.waitForEvent('download');
  await page.locator('.study-downloads li').filter({ hasText: 'pratica-controle-de-despesas.csv' }).getByRole('button', { name: 'Baixar' }).click();
  expect((await download).suggestedFilename()).toBe('pratica-controle-de-despesas.csv');
  // Conteúdo incompleto: a avaliação final e o certificado aguardam todos os módulos.
  await nav(page).getByRole('link', { name: 'Avaliação final' }).click();
  await expect(page.locator('.study-note')).toContainText('quando todos os módulos do curso estiverem publicados e concluídos');
});

test('Do curso concluído ao certificado: avaliação final, Meus dados, PDF e verificação pública com CPF mascarado', async ({ page, app, browser }) => {
  const who = await app.identity('student', 'certificado@example.invalid', 'Joana Prado Lima');
  const slug = 'verificacao-homologacao';
  enroll(app, who.id, slug);
  await enter(page, app, 'student', who);
  await page.goto(app.origin + '/student#curso/' + slug + '/m0-l1');
  // Conclui o percurso pela interface: aulas, atividades e questionários.
  for (const m of COURSES[slug].modules) {
    for (const l of m.lessons) {
      await page.goto(app.origin + '/student#curso/' + slug + '/' + l.id);
      await page.getByRole('button', { name: 'Marcar aula como concluída' }).click();
      await expect(page.getByRole('button', { name: 'Aula concluída' })).toBeVisible();
    }
    await page.goto(app.origin + '/student#curso/' + slug + '/' + m.id + '-atividade');
    for (const box of await page.locator('.study-checklist input').all()) await box.check();
    await page.getByRole('button', { name: 'Marcar atividade como concluída' }).click();
    await expect(page.getByRole('button', { name: 'Atividade concluída' })).toBeVisible();
    await page.goto(app.origin + '/student#curso/' + slug + '/' + m.id + '-questionario');
    for (const [i, q] of m.quiz.entries()) await page.locator('.study-quiz fieldset').nth(i).getByLabel(q.options[q.correct], { exact: true }).check();
    await page.getByRole('button', { name: 'Enviar respostas' }).click();
    await expect(page.getByRole('button', { name: 'Refazer questionário' })).toBeVisible();
  }
  // Avaliação final: dez questões; envio com confirmação; correção no servidor.
  await page.goto(app.origin + '/student#curso/' + slug + '/avaliacao');
  await expect(page.locator('.study-exam fieldset')).toHaveCount(10);
  for (const [i, q] of COURSES[slug].exam.entries()) await page.locator('.study-exam fieldset').nth(i).getByLabel(q.options[q.correct], { exact: true }).check();
  const send = page.getByRole('button', { name: 'Enviar respostas' });
  await send.click();
  await page.getByRole('button', { name: 'Confirmar envio' }).click();
  await expect(page.locator('.study-flash')).toContainText('Aprovado com 100%. Complete o nome e o CPF em Meus dados');
  // Meus dados: CPF inválido recusado; com CPF válido o certificado é emitido na hora.
  await page.getByRole('link', { name: 'Meus dados' }).first().click();
  await page.getByLabel('CPF').fill('12345678900');
  await page.getByRole('button', { name: 'Salvar meus dados' }).click();
  await expect(page.locator('#profileStatus')).toHaveText('CPF inválido. Confira os 11 dígitos.');
  await page.getByLabel('CPF').fill('00000000191');
  await expect(page.getByLabel('CPF')).toHaveValue('000.000.001-91');
  await page.getByRole('button', { name: 'Salvar meus dados' }).click();
  await expect(page.locator('#profileStatus')).toHaveText('Dados salvos. O seu certificado foi emitido.');
  await expect(page.locator('#cpfHint')).toContainText('***.000.001-**');
  const cert = page.locator('#myCertificates .cert-item');
  await expect(cert).toContainText('Verificação da Plataforma NeXo');
  const code = (await cert.textContent()).match(/NX-[0-9A-Z]{4}-[0-9A-Z]{4}/)[0];
  const download = page.waitForEvent('download');
  await cert.getByRole('link', { name: 'Baixar PDF' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('certificado-nexo-' + code + '.pdf');
  // Verificação pública em outra sessão, sem login: dados essenciais e CPF mascarado, sem arquivo.
  const href = await cert.getByRole('link', { name: 'Página de verificação' }).getAttribute('href');
  const visitor = await browser.newPage();
  try {
    await visitor.goto(app.origin + href);
    await expect(visitor.locator('#result-badge')).toHaveText('Certificado válido');
    await expect(visitor.locator('#r-name')).toHaveText('Joana Prado Lima');
    await expect(visitor.locator('#r-cpf')).toHaveText('***.000.001-**');
    await expect(visitor.locator('#r-code')).toHaveText(code);
    await expect(visitor.locator('a[href*="/pdf"]')).toHaveCount(0);
    await visitor.goto(app.origin + '/certificado');
    await visitor.getByLabel('Código de autenticidade').fill(code.toLowerCase().replaceAll('-', ''));
    await visitor.getByRole('button', { name: 'Consultar certificado' }).click();
    await expect(visitor).toHaveURL(new RegExp('codigo=' + code));
    await expect(visitor.locator('#r-course')).toHaveText('Verificação da Plataforma NeXo');
  } finally { await visitor.close(); }
  // No ambiente de estudo, a avaliação aparece aprovada e o certificado com as ações.
  await page.goto(app.origin + '/student#curso/' + slug + '/certificado');
  await expect(page.locator('.study-cert')).toContainText(code);
});

test('Celular: índice do curso recolhível e navegação entre aulas', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const who = await app.identity('student', 'celular@example.invalid', 'Rafael Souza Costa');
  enroll(app, who.id, 'ia-do-zero-na-pratica');
  await enter(page, app, 'student', who);
  await page.goto(app.origin + '/student#curso/ia-do-zero-na-pratica/m1-l1');
  await expect(page.getByRole('heading', { name: 'O que os modelos fazem e o que não fazem', level: 3 })).toBeVisible();
  const index = page.locator('.study-nav');
  await expect(index).not.toHaveAttribute('open', '');
  await index.locator('summary').click();
  await nav(page).getByRole('link', { name: 'Riscos: erros, vieses e dados sensíveis' }).click();
  await expect(page).toHaveURL(/m1-l2$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Administração: situação do conteúdo, aproveitamento mínimo e certificados', async ({ page, app }) => {
  await enter(page, app, 'gestao#conteudo-cursos', app.admin);
  await expect(page.locator('#contentRows tr')).toHaveCount(10);
  await expect(page.locator('#contentRows')).toContainText('Bloqueado até o conteúdo completo');
  await expect(page.locator('#contentStatus')).toContainText('aproveitamento mínimo atual: 70%');
  await page.getByLabel('Aproveitamento mínimo da avaliação final (%)').fill('75');
  await page.getByRole('button', { name: 'Salvar aproveitamento mínimo' }).click();
  await expect(page.locator('#passStatus')).toContainText('múltiplos de 10');
  await page.getByLabel('Aproveitamento mínimo da avaliação final (%)').fill('80');
  await page.getByRole('button', { name: 'Salvar aproveitamento mínimo' }).click();
  await expect(page.locator('#passStatus')).toHaveText('Aproveitamento mínimo salvo: 80%. Vale para as próximas tentativas.');
  await openPanel(page, 'Certificados');
  await expect(page.locator('#certRows')).toContainText('Nenhum certificado emitido até agora.');
});
