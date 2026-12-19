// Atividades e avaliações no visual de 19/12/2026 (referências "NeXo — 10 Avaliações" e "10 Atividades"): uma questão
// por tela, quadro de questões com os estados, marcação para revisar, revisão antes do envio, resultado com a correção
// (sem revelar o gabarito antes da aprovação), apoio visual das questões de Excel, atividade em etapas e acessibilidade.
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { test, expect, enter, answerExam } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => { try { a.finish(); } catch { return null; } return a.finished.catch(() => null); })));
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}
const slug = 'excel-basico';
const course = COURSES[slug];
// Matrícula como a compra faria: na versão vendável do curso (criada aqui quando o banco de teste ainda não tem).
function enroll(app, userId) {
  let version = app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
  if (!version) {
    const id = randomUUID(); version = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(id, slug + ' (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, id);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), userId, version);
}
// Conclui os módulos pelas mesmas chamadas dos botões da sala de aula (aulas com resposta, atividades e exercícios).
async function finishModules(page) {
  const modules = course.modules.filter(m => m.status === 'developed').map(m => ({ id: m.id, lessons: m.lessons.map(l => l.id), quiz: m.quiz.map(q => q.correct) }));
  const failures = await page.evaluate(async ({ list, slug }) => {
    const post = (path, body) => fetch('/api/v1/study/' + slug + '/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.ok ? 0 : 1);
    let bad = 0;
    for (const m of list) {
      for (const id of m.lessons) bad += await post('lesson', { lessonId: id, done: true, answer: 'Minha resposta ao exercício da aula.' });
      bad += await post('activity', { moduleId: m.id });
      bad += await post('quiz', { moduleId: m.id, answers: m.quiz });
    }
    return bad;
  }, { list: modules, slug });
  expect(failures).toBe(0);
}
const heading = (page, n) => page.getByRole('heading', { name: 'Questão ' + String(n).padStart(2, '0') + ' / 10', exact: true });

test('Avaliação final: uma questão por tela, quadro, revisão, correção sem gabarito antes da aprovação e apoio visual', async ({ page, app }) => {
  test.setTimeout(90_000);
  const who = await app.identity('student', 'questoes@example.invalid', 'Joana Prado Lima');
  enroll(app, who.id);
  await enter(page, app, 'aluno', who);
  await finishModules(page);
  await page.goto(app.origin + '/aluno#curso/' + slug + '/avaliacao');
  await expect(heading(page, 1)).toBeVisible();
  await expect(page.locator('.lesson-kicker')).toHaveText('Excel Básico / Avaliação final');
  // Só a questão atual na tela, com quatro alternativas de A a D em um grupo de opções.
  await expect(page.locator('.qz-screen')).toHaveCount(1);
  await expect(page.locator('.qz-options').getByRole('radio')).toHaveCount(4);
  await expect(page.locator('.qz-opt .letter')).toHaveText(['A', 'B', 'C', 'D']);
  await expect(page.locator('.qz-board button')).toHaveCount(10);
  await expect(page.locator('.qz-board button').first()).toHaveAttribute('data-state', 'atual');
  await audit(page, 'questão');
  // Teclado: as setas trocam a alternativa e o foco continua no grupo.
  const exam = course.exam;
  await page.locator('.qz-options').getByRole('radio', { name: exam[0].options[0], exact: true }).check();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.qz-opt[data-chosen="true"]')).toContainText(exam[0].options[1]);
  await expect(page.locator('.qz-options').getByRole('radio', { name: exam[0].options[1], exact: true })).toBeFocused();
  await expect(page.locator('.qz-saved')).toHaveText('Resposta salva nesta tela.');
  // Marcar para revisar e o quadro: questão respondida, marcada e sem resposta.
  await page.locator('.qz-nav').getByRole('button', { name: 'Próxima questão' }).click();
  await expect(heading(page, 2)).toBeFocused();
  await page.getByRole('button', { name: 'Marcar para revisar' }).click();
  await expect(page.getByRole('button', { name: 'Marcada para revisar' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('.qz-board').getByRole('button', { name: 'Questão 06: sem resposta' }).click();
  await expect(heading(page, 6)).toBeVisible();
  await expect(page.locator('.qz-board').getByRole('button', { name: 'Questão 01: respondida' })).toHaveAttribute('data-state', 'respondida');
  await expect(page.locator('.qz-board').getByRole('button', { name: 'Questão 02: marcada para revisar' })).toHaveAttribute('data-state', 'revisar');
  // Apoio visual das questões de Excel: a fórmula do enunciado e as células, com a referência fixa ($) marcada.
  await expect(page.locator('.qv-formula')).toHaveAccessibleName('Fórmula do enunciado: =A1*$B$1');
  await expect(page.locator('.qv-sheet td.fixed')).toHaveCount(1);
  await expect(page.locator('.qv-legend')).toContainText('$B$1 coluna B, linha 1 (com $: coluna fixa e linha fixa)');
  await page.locator('.qz-board').getByRole('button', { name: 'Questão 07: sem resposta' }).click();
  await expect(page.locator('.qv-val')).toHaveText('6,5');
  await page.locator('.qz-board').getByRole('button', { name: 'Questão 08: sem resposta' }).click();
  await expect(page.locator('.qv-legend')).toContainText('C2:C50 de C2 até C50');
  // O apoio não entrega a resposta: na questão 1, que pergunta o endereço da célula, aparece a arte do curso.
  await page.locator('.qz-board').getByRole('button', { name: 'Questão 01: respondida' }).click();
  await expect(page.locator('.qz-screen .qv-sheet')).toHaveCount(0);
  await expect(page.locator('.qz-screen .ava-banner')).toHaveCount(1);
  // Revisão antes do envio: com questões em branco, o envio fica bloqueado e a tela diz quais faltam.
  await page.locator('.qz-side').getByRole('button', { name: 'Revisar respostas' }).click();
  await expect(page.getByRole('heading', { name: 'Revisão antes do envio' })).toBeFocused();
  await expect(page.locator('.qz-warn')).toHaveText('Faltam as questões 02, 03, 04, 05, 06, 07, 08, 09, 10. Responda todas para enviar.');
  await expect(page.locator('.qz-flagged')).toContainText('Para revisar: questão 02');
  await expect(page.getByRole('button', { name: 'Enviar respostas' })).toBeDisabled();
  await audit(page, 'revisão');
  // "Voltar às questões" volta para a questão em que o aluno estava (a 1).
  await page.getByRole('button', { name: 'Voltar às questões' }).click();
  await expect(heading(page, 1)).toBeFocused();
  await expect(page.locator('.qz-board').getByRole('button', { name: 'Questão 01: atual' })).toHaveAttribute('aria-current', 'step');
  // Primeira tentativa: metade certa, reprovada. A correção mostra o que foi marcado e se acertou, sem a alternativa correta.
  const half = exam.map((q, i) => q.options[i < 5 ? q.correct : (q.correct + 1) % 4]);
  await answerExam(page, half);
  await expect(page.locator('.qz-ring-text strong')).toHaveText('50%');
  await expect(page.locator('.qz-verdict')).toHaveText('Ainda não foi desta vez');
  await expect(page.locator('.qz-score')).toContainText('O mínimo é 70%.');
  await expect(page.getByRole('tab', { name: 'Todas (10)' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Erros (5)' }).click();
  await expect(page.locator('.qz-fix')).toHaveCount(5);
  await expect(page.locator('.qz-fix').first()).toHaveAttribute('open', '');
  await expect(page.locator('.qz-fix').first()).toContainText('Sua resposta');
  await expect(page.locator('.qz-fix-box')).not.toContainText('Resposta correta');
  await expect(page.locator('.qz-fix').first()).toContainText('A resposta correta e o comentário aparecem no gabarito comentado depois da aprovação.');
  await expect(page.locator('.qz-result-art')).toHaveCount(1);
  await audit(page, 'resultado reprovado');
  // Nova tentativa: o histórico registra a primeira; aprovado, a correção traz a resposta correta e o comentário.
  await page.getByRole('button', { name: 'Ver tentativas' }).click();
  await expect(page.locator('.study-history')).toContainText('5 de 10 (50%) · não aprovada');
  await expect(page.locator('.qz-intro')).toContainText('Restam 2 de 3 tentativas');
  await answerExam(page, exam.map(q => q.options[q.correct]));
  await expect(page.locator('.qz-verdict')).toHaveText('Você passou!');
  await page.getByRole('tab', { name: 'Acertos (10)' }).click();
  await page.locator('.qz-fix summary').first().click();
  await expect(page.locator('.qz-fix').first()).toContainText('Resposta correta');
  await expect(page.locator('.qz-fix-why').first()).toHaveText(exam[0].explanation);
  // Aprovado: a tela da avaliação passa a mostrar o resultado e o gabarito comentado.
  await page.reload();
  await expect(page.locator('.qz-approved .qz-verdict')).toHaveText('Você passou!');
  await expect(page.locator('.qz-approved .study-success')).toHaveText('Aprovado com 100% (nota 10,0).');
  await page.getByText('Ver o gabarito comentado').click();
  await expect(page.locator('.qz-gabarito-list li')).toHaveCount(10);
  await audit(page, 'avaliação aprovada');
});

test('Atividade em etapas e avaliação no celular: uma tela por etapa e por questão, sem rolagem lateral', async ({ page, app }) => {
  const who = await app.identity('student', 'questoes-celular@example.invalid', 'Joana Prado Lima');
  enroll(app, who.id);
  await page.setViewportSize({ width: 390, height: 844 });
  await enter(page, app, 'aluno', who);
  const m = course.modules.find(x => x.status === 'developed' && x.activity.instructions.includes('=SOMA('));
  await page.goto(app.origin + '/aluno#curso/' + slug + '/' + m.id + '-atividade');
  await expect(page.getByRole('heading', { name: 'Seu roteiro' })).toBeVisible();
  // O roteiro mostra a fórmula citada nas instruções e as células do intervalo.
  await expect(page.locator('.act-intro .qv-formula')).toHaveAccessibleName(/^Fórmula do enunciado: =SOMA\(/);
  await expect(page.locator('.act-list li')).toHaveCount(m.activity.checklist.length);
  await audit(page, 'roteiro da atividade');
  await page.getByRole('button', { name: 'Começar a atividade' }).click();
  await expect(page.locator('.act-card .qz-kicker')).toHaveText('Etapa 01 de ' + String(m.activity.checklist.length).padStart(2, '0'));
  await expect(page.locator('.act-card .ava-banner')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page, 'etapa da atividade');
  await finishModules(page);
  await page.goto(app.origin + '/aluno#curso/' + slug + '/avaliacao');
  await expect(heading(page, 1)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await audit(page, 'questão no celular');
});
