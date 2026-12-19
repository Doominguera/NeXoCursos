// Ajustes de 19/12/2026: desconto em % na página inicial e em R$ na página do curso, filtro "Preço e inscrição" pelo
// preço base, carga horária por nível (20, 40 e 60 h) e boas-vindas com aulas curtas e descrição.
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';

// Preços base como os da homologação depois da migração 0044 (iniciante ≤ intermediário ≤ avançado).
const BASES = { 'excel-basico': 17990, 'ia-do-zero-na-pratica': 17990, 'rota-de-transicao-de-carreira': 17990, 'curriculo-linkedin-entrevistas-ia': 17990,
  'excel-intermediario': 17990, 'de-clt-a-prestador-de-servicos': 18990, 'promocao-e-comunicacao-executiva': 22990,
  'automacoes-sem-codigo': 23990, 'assistente-de-trabalho': 23990, 'excel-avancado': 23990 };
const prices = app => { for (const [slug, cents] of Object.entries(BASES)) app.sql.prepare('UPDATE catalog_courses SET reference_cents=? WHERE slug=?').run(cents, slug); };

test('Desconto em % nos cartões da página inicial e em R$ na página do curso; carga do nível nos cartões', async ({ page, app }) => {
  prices(app);
  await page.goto(app.origin + '/');
  const card = page.locator('#vitrine .course').first();
  await expect(card.locator('.save-badge')).toHaveText(/^\d{1,2}% de desconto$/);
  // R$ 179,90 por R$ 19,90: 88,94% de economia, anunciado como 88% (arredondado para baixo).
  const basico = page.locator('#vitrine .course', { has: page.locator('a[href="/cursos/excel-basico"]') }).first();
  await expect(basico.locator('.save-badge')).toHaveText('88% de desconto');
  await expect(basico.locator('.course-meta')).toContainText('20 h');
  const avancado = page.locator('#vitrine .course', { has: page.locator('a[href="/cursos/excel-avancado"]') }).first();
  await expect(avancado.locator('.course-meta')).toContainText('60 h');
  await page.goto(app.origin + '/cursos/excel-basico');
  await expect(page.locator('#course-price .save-badge')).toHaveText('Economize R$ 160,00');
  await expect(page.locator('#course-price')).toContainText('R$ 179,90');
  await expect(page.locator('#course-modules-total')).toHaveText('6 módulos · 20 horas · avaliação final com aproveitamento mínimo de 70%');
  await page.goto(app.origin + '/cursos/excel-intermediario');
  await expect(page.locator('#course-modules-total')).toContainText('40 horas');
});

test('Filtro "Preço e inscrição" usa o preço base: até R$ 200,00 mostra só os cursos com preço base até esse valor', async ({ page, app }) => {
  prices(app);
  await page.goto(app.origin + '/cursos');
  const select = page.locator('#price');
  await expect(select.locator('option[data-band]')).toHaveText(['Até R$ 200,00 (preço base)', 'Até R$ 250,00 (preço base)']);
  await expect(page.locator('#courses .course')).toHaveCount(10);
  await select.selectOption({ label: 'Até R$ 200,00 (preço base)' });
  const expected = Object.entries(BASES).filter(([, cents]) => cents <= 20000).map(([slug]) => slug).sort();
  await expect(page.locator('#courses .course')).toHaveCount(expected.length);
  const shown = await page.locator('#courses .course h3 a').evaluateAll(list => list.map(a => a.getAttribute('href').split('/').pop()).sort());
  expect(shown).toEqual(expected);
  await expect(page.locator('#count')).toHaveText(expected.length + ' cursos');
  await select.selectOption({ label: 'Até R$ 250,00 (preço base)' });
  await expect(page.locator('#courses .course')).toHaveCount(10);
});

test('Boas-vindas: aulas de 5 a 10 minutos, com descrição e a carga do curso no texto', async ({ page, app }) => {
  const version = app.sql.prepare("SELECT version_id FROM catalog_courses WHERE slug='excel-basico'").get()?.version_id;
  let v = version;
  if (!v) {
    const course = randomUUID(); v = randomUUID();
    app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'excel-basico (teste)');
    app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(v, course);
    app.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(v, 'excel-basico');
  }
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), app.student.id, v);
  await enter(page, app, 'aluno', app.student);
  await page.goto(app.origin + '/aluno#curso/excel-basico/m0-l1');
  await expect(page.locator('.study-meta').first()).toContainText('cerca de 8 minutos');
  await expect(page.locator('.study-lead')).toContainText('20 horas em seis módulos, aulas curtas de 5 a 10 minutos');
  await expect(page.locator('main')).toContainText('O curso tem 20 horas, divididas em seis módulos.');
  await page.goto(app.origin + '/aluno#curso/excel-basico/m0-l2');
  await expect(page.locator('.study-meta').first()).toContainText('cerca de 9 minutos');
  await expect(page.locator('.study-lead')).toContainText('com 6 horas por semana, as 20 horas cabem em cerca de 3 semanas');
});
