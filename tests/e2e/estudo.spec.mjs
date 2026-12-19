import { test, expect, enter, openPanel, answerExam, doActivity } from './fixture.mjs';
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
// Exercícios de fixação na tela Exercícios: uma questão por vez, com correção na hora.
async function practice(page, picks) {
  for (const [i, text] of picks.entries()) {
    await expect(page.getByRole('heading', { name: 'Questão ' + (i + 1) + ' de ' + picks.length })).toBeVisible();
    await page.locator('.ex-options button').filter({ hasText: text }).first().click();
    await expect(page.locator('.ex-feedback')).toBeVisible();
    await page.getByRole('button', { name: i === picks.length - 1 ? 'Concluir exercício' : 'Próxima questão' }).click();
  }
}

test('Ambiente de estudo: aulas, conclusão, retomada após recarregar, questionário comentado e atividade', async ({ page, app }) => {
  const who = await app.identity('student', 'estudo@example.invalid', 'Joana Prado Lima');
  // Curso em construção (como um curso novo criado na Administração): dois módulos desenvolvidos e quatro planejados.
  app.unfinish('excel-basico');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#cursos');
  const card = page.locator('.course-card').filter({ hasText: 'Excel Básico' });
  await expect(card.locator('.course-status')).toHaveText('Não iniciado');
  await card.getByRole('button', { name: 'Iniciar curso' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/apresentacao$/);
  await expect(page.getByRole('heading', { name: 'Apresentação do curso' })).toBeFocused();
  await expect(page.locator('.study-plan')).toContainText('Em preparação');
  // Aula: as oito partes, exercício com resposta comentada e conclusão salva na conta. O módulo abre no painel.
  await nav(page).locator('.cc-module summary').filter({ hasText: 'Primeiros passos' }).click();
  await nav(page).getByRole('link', { name: 'Interface e navegação' }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m1-l1$/);
  // Numeração igual à da página do curso: a apresentação é o Módulo 1; "Primeiros passos", o Módulo 2.
  await expect(page.locator('.study-meta').first()).toContainText('Módulo 2: Primeiros passos · Aula 1 de 3');
  await expect(nav(page).locator('.cc-module summary').first()).toContainText('Módulo 01Boas-vindas e plano de estudos');
  for (const part of ['Objetivo da aula', 'Introdução', 'Explicação', 'Exemplos', 'Aplicação no trabalho', 'Exercício da aula', 'Resumo'])
    await expect(page.getByRole('heading', { name: part, exact: true })).toBeVisible();
  // A aula só é concluída com a resposta ao exercício; a resposta comentada aparece depois da resposta salva.
  await expect(page.locator('.study-exercise details')).toBeHidden();
  await page.getByRole('button', { name: 'Marcar como concluída' }).click();
  await expect(page.locator('.exercise-status')).toHaveText('Responda ao exercício da aula (pelo menos 10 caracteres) para concluí-la.');
  await expect(page.getByLabel('Sua resposta')).toBeFocused();
  await expect(page).toHaveURL(/m1-l1$/);
  const answer = '(a) F20 fica selecionada; (b) volta para A1; (c) a célula guarda a fórmula.';
  await page.getByLabel('Sua resposta').fill(answer);
  await expect(page.locator('.exercise-status')).toHaveText('Resposta salva na sua conta.');
  await page.getByText('Ver resposta comentada').click();
  await expect(page.locator('.study-exercise details p')).toBeVisible();
  // Concluída a aula, a sala de aula segue sozinha para a próxima, sem clicar em "Próxima aula".
  await page.getByRole('button', { name: 'Marcar como concluída' }).click();
  await expect(page).toHaveURL(/m1-l2$/);
  await expect(page.locator('.study-flash')).toHaveText('Aula concluída e progresso salvo. Esta é a próxima aula.');
  await expect(page.getByRole('heading', { name: 'Digitação e formatação de dados', level: 1 })).toBeVisible();
  await expect(page.locator('.cc-meta')).toContainText('1 de 17 aulas concluídas');
  await expect(page.locator('.top-progress')).toContainText('5%');
  // De volta à aula concluída: a resposta continua lá e o botão "Próxima aula" segue disponível.
  await page.goBack();
  await expect(page).toHaveURL(/m1-l1$/);
  await expect(page.getByRole('button', { name: 'Aula concluída' }).first()).toBeDisabled();
  await expect(page.getByLabel('Sua resposta')).toHaveValue(answer);
  // Próxima aula pelo botão; recarregar mantém o ponto; voltar retorna à aula anterior.
  await page.getByRole('link', { name: /^Próxima aula\s*:\s*Digitação e formatação de dados$/ }).click();
  await expect(page).toHaveURL(/m1-l2$/);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Digitação e formatação de dados', level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/m1-l1$/);
  await expect(nav(page).getByRole('link', { name: /Interface e navegação/ })).toHaveClass(/done/);
  // A retomada fica registrada na conta: ao voltar para Cursos e continuar, abre a última aula.
  await page.waitForTimeout(1000);
  await page.getByRole('link', { name: 'Voltar para Cursos' }).click();
  await expect(page.locator('#player')).toBeHidden();
  await page.locator('.course-card').filter({ hasText: 'Excel Básico' }).getByRole('button', { name: 'Continuar', exact: true }).click();
  await expect(page).toHaveURL(/#curso\/excel-basico\/m1-l1$/);
  // Exercícios de fixação: o item da sala de aula leva à tela Exercícios, com correção e explicação.
  await nav(page).getByRole('link', { name: /Exercícios de fixação/ }).click();
  await page.getByRole('link', { name: 'Fazer os exercícios' }).click();
  await expect(page).toHaveURL(/#exercicios\/excel-basico\/m1$/);
  await page.locator('.ex-options button').filter({ hasText: 'Na Barra de Fórmulas' }).click();
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await page.locator('.ex-options button').filter({ hasText: 'O Excel está com defeito' }).click();
  await expect(page.locator('.ex-feedback.wrong')).toContainText('Resposta incorreta');
  await expect(page.locator('.ex-options button[data-state="right"]')).toContainText('O valor foi guardado como texto');
  await page.getByRole('button', { name: 'Próxima questão' }).click();
  await page.locator('.ex-options button').filter({ hasText: 'PDF' }).click();
  await page.getByRole('button', { name: 'Concluir exercício' }).click();
  await expect(page.getByRole('heading', { name: 'Você acertou 2 de 3' })).toBeVisible();
  await expect(page.locator('.ex-review li').nth(1)).toHaveAttribute('data-result', 'wrong');
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
  // Atividade: o roteiro e uma etapa por tela. A atividade só é concluída com todas as etapas feitas: pulando direto para
  // a última, o botão fica desativado e a tela diz quais faltam.
  await nav(page).getByRole('link', { name: /Atividade: Minha primeira planilha organizada/ }).click();
  await expect(page.getByRole('heading', { name: 'Seu roteiro' })).toBeVisible();
  await expect(page.locator('.act-route .qz-count')).toHaveText('0 de 4 etapas');
  await page.locator('.act-list').getByRole('button', { name: /^Salvei em \.xlsx/ }).click();
  await expect(page.locator('.act-card .qz-kicker')).toHaveText('Etapa 04 de 04');
  await expect(page.getByRole('heading', { name: 'Salvei em .xlsx com nome padronizado e exportei em PDF', level: 2 })).toBeFocused();
  const done = page.locator('.act-card').getByRole('button', { name: 'Concluir a atividade' });
  await expect(done).toBeDisabled();
  await expect(page.locator('.act-card .qz-warn')).toContainText('Para concluir a atividade, faltam as etapas 01, 02 e 03.');
  await page.getByRole('button', { name: 'Ir para a etapa 01' }).click();
  await expect(page.locator('.act-card .qz-kicker')).toHaveText('Etapa 01 de 04');
  await expect(page.locator('.act-stepper [aria-current="step"]')).toHaveAccessibleName('Etapa 1 de 4: Abri o arquivo de prática no Excel (atual)');
  for (let i = 1; i <= 3; i++) {
    await page.locator('.act-card').getByRole('button', { name: 'Concluir etapa', exact: true }).click();
    await expect(page.locator('.act-card .qz-kicker')).toHaveText('Etapa 0' + (i + 1) + ' de 04');
  }
  await expect(page.locator('.act-stepper li[data-state="feita"]')).toHaveCount(3);
  // Voltar ao roteiro mantém as etapas feitas; "Continuar" leva à que falta.
  await page.locator('.act-stepper').getByRole('button', { name: /^Etapa 1 de 4/ }).click();
  await page.getByRole('button', { name: 'Voltar ao roteiro' }).click();
  await expect(page.locator('.act-route .qz-count')).toHaveText('3 de 4 etapas');
  await page.getByRole('button', { name: 'Continuar da etapa 04' }).click();
  await expect(done).toBeEnabled();
  await done.click();
  // Concluída a atividade, a sala de aula segue para a próxima etapa (os exercícios de fixação do módulo).
  await expect(page.locator('.study-flash')).toHaveText('Atividade concluída. Esta é a próxima etapa.');
  await expect(page).toHaveURL(/m1-questionario$/);
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Atividade concluída' })).toBeDisabled();
  await expect(page.locator('.act-route .qz-count')).toHaveText('4 de 4 etapas');
  // Materiais (aba da aula): créditos, links externos e downloads gerados no próprio navegador.
  await nav(page).getByRole('link', { name: 'Interface e navegação' }).click();
  await page.getByRole('tab', { name: /^Materiais/ }).click();
  await expect(page.locator('.study-materials li').first()).toContainText('Suporte da Microsoft');
  const download = page.waitForEvent('download');
  await page.locator('.study-downloads li').filter({ hasText: 'pratica-controle-de-despesas.csv' }).getByRole('button', { name: /Baixar/ }).click();
  expect((await download).suggestedFilename()).toBe('pratica-controle-de-despesas.csv');
  // Conteúdo incompleto: a avaliação final e o certificado aguardam todos os módulos.
  await nav(page).getByRole('link', { name: 'Avaliação final' }).click();
  await expect(page.locator('.study-note')).toContainText('quando todos os módulos do curso estiverem publicados e concluídos');
});

test('Do curso concluído ao certificado: avaliação final, Meus dados, PDF e verificação pública com CPF mascarado', async ({ page, app, browser }) => {
  const who = await app.identity('student', 'certificado@example.invalid', 'Joana Prado Lima');
  const slug = 'verificacao-homologacao';
  enroll(app, who.id, slug);
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#curso/' + slug + '/m0-l1');
  // Conclui o percurso pela interface: aulas, atividades e questionários.
  for (const m of COURSES[slug].modules) {
    for (const l of m.lessons) {
      await page.goto(app.origin + '/aluno#curso/' + slug + '/' + l.id);
      await page.getByLabel('Sua resposta').fill('Minha resposta ao exercício desta aula.');
      await page.getByRole('button', { name: 'Marcar como concluída' }).click();
      await expect(page.locator('.study-flash')).toContainText('Aula concluída e progresso salvo.');
    }
    await page.goto(app.origin + '/aluno#curso/' + slug + '/' + m.id + '-atividade');
    // A troca de endereço só por "#" termina antes de a tela mudar em alguns navegadores: espera o checklist completo.
    await expect(page.locator('.act-list li')).toHaveCount(m.activity.checklist.length);
    await doActivity(page, m.activity.checklist.length);
    await expect(page.locator('.study-flash')).toHaveText('Atividade concluída. Esta é a próxima etapa.');
    await page.goto(app.origin + '/aluno#exercicios/' + slug + '/' + m.id);
    await practice(page, m.quiz.map(q => q.options[q.correct]));
    await expect(page.getByRole('heading', { name: 'Você acertou ' + m.quiz.length + ' de ' + m.quiz.length })).toBeVisible();
  }
  // Avaliação final: dez questões, uma por tela; revisão e envio com confirmação; correção no servidor.
  await page.goto(app.origin + '/aluno#curso/' + slug + '/avaliacao');
  await answerExam(page, COURSES[slug].exam.map(q => q.options[q.correct]));
  await expect(page.locator('.qz-ring-text strong')).toHaveText('100%');
  await expect(page.locator('.qz-verdict')).toHaveText('Você passou!');
  await expect(page.locator('.qz-score')).toContainText('Complete o nome e o CPF em Meus dados para emitir o certificado.');
  // Aprovado: a correção traz a resposta correta e o comentário de cada questão.
  await expect(page.getByRole('tab', { name: 'Acertos (10)' })).toBeVisible();
  await page.locator('.qz-fix summary').first().click();
  await expect(page.locator('.qz-fix').first()).toContainText('Resposta correta');
  // Meus dados (menu Minha conta): CPF inválido recusado; com CPF válido o certificado é emitido na hora.
  await page.getByRole('button', { name: 'Minha conta' }).click();
  await page.getByRole('link', { name: 'Meus dados', exact: true }).click();
  await page.getByLabel('CPF').fill('12345678900');
  await page.getByRole('button', { name: 'Salvar meus dados' }).click();
  await expect(page.locator('#profileStatus')).toHaveText('CPF inválido. Confira os 11 dígitos.');
  await page.getByLabel('CPF').fill('00000000191');
  await expect(page.getByLabel('CPF')).toHaveValue('000.000.001-91');
  await page.getByRole('button', { name: 'Salvar meus dados' }).click();
  await expect(page.locator('#profileStatus')).toHaveText('Dados salvos. O seu certificado foi emitido.');
  await expect(page.locator('#cpfHint')).toContainText('***.000.001-**');
  await page.goto(app.origin + '/aluno#certificados');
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
  await page.goto(app.origin + '/aluno#curso/' + slug + '/certificado');
  await expect(page.locator('.study-cert')).toContainText(code);
  // Certificados: conta elegível com o documento oficial, a nota e a carga horária certificada.
  await page.goto(app.origin + '/aluno#certificados');
  await expect(page.locator('#certificateStatus')).toHaveText('Seu certificado de Verificação da Plataforma NeXo já está disponível.');
  await expect(page.locator('#latestCert')).toHaveAttribute('href', new RegExp('/api/v1/certificates/[0-9a-f-]{36}/pdf\\?ver=1$'));
  await expect(page.locator('#certStats')).toContainText('1Curso concluído');
  await expect(page.locator('#certStats')).toContainText('10,0Nota em Verificação da Plataforma NeXo');
  await page.getByRole('button', { name: 'Histórico de notas' }).click();
  await expect(page.locator('#gradesBody')).toContainText('Aprovado');
  await expect(page.locator('#gradesBody')).toContainText('10 de 10');
});

test('Celular: índice do curso recolhível e navegação entre aulas', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const who = await app.identity('student', 'celular@example.invalid', 'Rafael Souza Costa');
  enroll(app, who.id, 'ia-do-zero-na-pratica');
  await enter(page, app, 'aluno', who);
  await page.goto(app.origin + '/aluno#curso/ia-do-zero-na-pratica/m1-l1');
  await expect(page.getByRole('heading', { name: 'O que os modelos fazem e o que não fazem', level: 1 })).toBeVisible();
  const index = page.locator('.study-nav');
  await expect(index).not.toHaveAttribute('open', '');
  await index.locator(':scope > summary').click();
  await nav(page).getByRole('link', { name: 'Riscos: erros, vieses e dados sensíveis' }).click();
  await expect(page).toHaveURL(/m1-l2$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Administração: situação do conteúdo, aproveitamento mínimo e certificados', async ({ page, app }) => {
  // Um curso em construção fica bloqueado; os demais, com os seis módulos, liberam a avaliação final e o certificado.
  app.unfinish('excel-avancado');
  await enter(page, app, 'gestao#conteudo-cursos', app.admin);
  await expect(page.locator('#contentRows tr')).toHaveCount(10);
  const building = page.locator('#contentRows tr').filter({ hasText: 'Excel Avançado' });
  await expect(building).toContainText('Bloqueado até o conteúdo completo');
  await expect(building).toContainText('2 de 6');
  await expect(page.locator('#contentRows tr').filter({ hasText: 'Liberado' })).toHaveCount(9);
  await expect(page.locator('#contentRows tr').filter({ hasText: 'Excel Básico' })).toContainText('17 de 17');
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

test('Sala de aula: se o endereço muda enquanto o curso abre, a sala de aula não volta por cima da tela nova', async ({ page, app }) => {
  const who = await app.identity('student', 'corrida@example.invalid', 'Joana Prado Lima');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/api/v1/study/excel-basico', async route => { await held; await route.continue(); });
  await page.evaluate(() => { location.hash = '#curso/excel-basico'; });
  await expect(page.locator('#player')).toBeVisible();
  // O endereço muda antes de o evento hashchange chegar (pushState não o dispara, como no intervalo entre a troca do
  // endereço e o evento): a abertura que estava carregando não pode trocar o endereço novo pelo da sala de aula.
  await page.evaluate(() => history.pushState(null, '', '#compras'));
  release();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/#compras$/);
  await page.evaluate(() => dispatchEvent(new HashChangeEvent('hashchange')));
  await expect(page.getByRole('heading', { name: 'Minhas compras', level: 1 })).toBeVisible();
  await expect(page.locator('#player')).toBeHidden();
});
