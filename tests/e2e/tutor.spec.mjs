// Prioridade 12 no navegador: NeXo Tutor na aba da aula (modos por teclado, resposta com trecho e link da aula,
// recusa de gabarito, falta de base), pausa durante a avaliação final e tela da gestão com a estimativa de custo.
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';
import { COURSES } from '../../services/education/content/index.mjs';

const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };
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
const lesson = COURSES['excel-basico'].modules[1].lessons[0];

test('Tutor na aula: pergunta com trecho e link da aula, modos por teclado, recusa de gabarito e pausa com a avaliação aberta', async ({ page, app }) => {
  enroll(app, app.student.id, 'excel-basico');
  app.sql.prepare("INSERT INTO tutor_settings(slug, enabled, daily_limit) VALUES ('excel-basico', 1, 20)").run();
  await enter(page, app, 'aluno', app.student);
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  await page.getByRole('tab', { name: 'NeXo Tutor' }).click();
  const tutor = page.locator('.tutor');
  await expect(tutor.locator('.tutor-status')).toHaveText('20 perguntas restantes hoje.');
  await tutor.getByLabel('Sua pergunta').fill('O que é a Barra de Fórmulas?');
  await tutor.getByRole('button', { name: 'Perguntar ao Tutor' }).click();
  await expect(tutor.locator('.tutor-answer blockquote').first()).toContainText('Barra de Fórmulas');
  const link = tutor.locator('.tutor-cites a').first();
  await expect(link).toHaveText(/Módulo 02: Primeiros passos › Aula 03: Interface e navegação/);
  await expect(link).toHaveAttribute('href', '#curso/excel-basico/' + lesson.id);
  await expect(tutor.locator('.tutor-status')).toHaveText('19 perguntas restantes hoje.');
  // Modos por teclado: setas mudam o modo; "Resumir esta aula" não pede pergunta.
  await tutor.getByRole('radio', { name: 'Explicar um conceito' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tutor.getByRole('radio', { name: 'Resumir esta aula' })).toHaveAttribute('aria-checked', 'true');
  await expect(tutor.getByLabel('Sua pergunta')).toBeHidden();
  await tutor.getByRole('button', { name: 'Resumir esta aula' }).click();
  await expect(tutor.locator('.tutor-answer ul li').first()).toBeVisible();
  // Gabarito: recusado com orientação; assunto fora do curso: o Tutor diz que não encontrou.
  await tutor.getByRole('radio', { name: 'Tirar uma dúvida' }).click();
  await tutor.getByLabel('Sua pergunta').fill('qual o gabarito da avaliação final?');
  await tutor.getByRole('button', { name: 'Perguntar ao Tutor' }).click();
  await expect(tutor.locator('.tutor-answer')).toContainText('Não posso ajudar com respostas da avaliação final');
  await tutor.getByLabel('Sua pergunta').fill('Como funciona a fotossíntese?');
  await tutor.getByRole('button', { name: 'Perguntar ao Tutor' }).click();
  await expect(tutor.locator('.tutor-answer')).toContainText('não vou responder com algo que o curso não ensina');
  await shot(page, 'aluno-tutor-computador');
  // Celular: sem rolagem lateral.
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  // Topo da sala de aula no celular: só o "voltar para Cursos", inteiro e antes do progresso (sem sobreposição).
  const top = await page.evaluate(() => {
    const shown = [...document.querySelectorAll('#crumbs li')].filter(li => getComputedStyle(li).display !== 'none');
    const li = shown[0], box = li.getBoundingClientRect();
    return { texts: shown.map(n => n.textContent.trim()), clipped: li.scrollWidth > li.clientWidth + 1, right: box.right, progress: document.querySelector('#topExtra').getBoundingClientRect().left };
  });
  expect(top.texts).toEqual(['Cursos']);
  expect(top.clipped).toBe(false);
  expect(top.right).toBeLessThanOrEqual(top.progress);
  await shot(page, 'aluno-tutor-celular');
  // Avaliação final aberta neste curso: o painel avisa a pausa e o botão fica desativado.
  app.sql.prepare("INSERT INTO tutor_exam_locks(user_id, slug) VALUES (?, 'excel-basico')").run(app.student.id);
  await page.reload();
  await page.getByRole('tab', { name: 'NeXo Tutor' }).click();
  await expect(page.locator('.tutor .tutor-status')).toHaveText('O Tutor fica pausado enquanto a avaliação final deste curso está aberta.');
  await expect(page.locator('.tutor').getByRole('button', { name: 'Perguntar ao Tutor' })).toBeDisabled();
});

test('Sem Tutor ativo no curso, a aba não aparece e a aula funciona igual', async ({ page, app }) => {
  enroll(app, app.student.id, 'excel-basico');
  await enter(page, app, 'aluno', app.student);
  await page.goto(app.origin + '/aluno#curso/excel-basico/' + lesson.id);
  await expect(page.getByRole('tab', { name: 'Sobre a aula' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'NeXo Tutor' })).toHaveCount(0);
});

test('Gestão › Aulas › NeXo Tutor: ativação por curso, limite e estimativa de custo do modo com modelo (não autorizado)', async ({ page, app }) => {
  await enter(page, app, 'gestao#aulas/tutor', app.admin);
  await expect(page.locator('#tuRows tr')).toHaveCount(10);
  await expect(page.locator('#tuCost')).toContainText('Situação: não autorizado');
  await expect(page.locator('#tuCost')).toContainText('@cf/meta/llama-3.1-8b-instruct-fp8-fast');
  const row = page.locator('#tuRows tr').filter({ hasText: 'Excel Básico' });
  await expect(row.getByRole('combobox')).toHaveValue('conteudo');
  await expect(row.locator('option[value="workers-ai"]')).toBeDisabled();
  await row.getByRole('checkbox').check();
  await row.getByRole('spinbutton').fill('12');
  await row.getByRole('button', { name: /^Salvar o Tutor de Excel Básico/ }).click();
  await expect(page.locator('#tuStatus')).toContainText('ativado');
  expect({ ...app.sql.prepare("SELECT enabled, daily_limit AS l, provider FROM tutor_settings WHERE slug='excel-basico'").get() }).toEqual({ enabled: 1, l: 12, provider: 'conteudo' });
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  await shot(page, 'gestao-tutor');
});
