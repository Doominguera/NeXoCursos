// Prioridade 13 na interface: Biblioteca de materiais na Área do Aluno (pesquisa e filtros por curso, módulo, aula e
// tipo de arquivo; download com o mesmo arquivo publicado), o mesmo material na aba Materiais da aula, recusa pelo
// endereço direto sem matrícula e o ciclo da Administração: cadastrar em revisão, publicar, substituir e retirar.
import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test, expect, enter, openScreen } from './fixture.mjs';
import { seedLibrary, manifest } from '../support/library-seed.mjs';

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

test('Biblioteca: filtros, download conferido, material na aula, recusa sem matrícula e ciclo da Administração', async ({ page, app, browser }, info) => {
  test.setTimeout(120000);
  seedLibrary(app.sql);
  const items = manifest();
  const excel = items.filter(i => i.slug === 'excel-basico');
  const who = await app.identity('student', 'biblioteca@example.invalid', 'Paula Andrade Rocha');
  enroll(app, who.id, 'excel-basico');
  await enter(page, app, 'aluno', who);
  await page.getByRole('navigation', { name: 'Seções da Área do Aluno' }).getByRole('link', { name: 'Materiais' }).click();
  await expect(page).toHaveURL(/#materiais$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Biblioteca de materiais' })).toBeVisible();
  const rows = page.locator('#libraryView .mat-item');
  await expect(rows).toHaveCount(excel.length);
  await expect(page.locator('#matCount')).toHaveText(excel.length + ' materiais nos seus cursos.');
  // Filtros: tipo de arquivo, tipo de material, módulo e pesquisa sem acento.
  await page.getByLabel('Tipo de arquivo', { exact: true }).selectOption('PDF');
  await expect(rows).toHaveCount(excel.filter(i => i.fileName.endsWith('.pdf')).length);
  await page.getByLabel('Tipo de arquivo', { exact: true }).selectOption('');
  await page.getByLabel('Tipo de material', { exact: true }).selectOption({ label: 'Exercícios com respostas comentadas' });
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Exercícios de fórmulas essenciais');
  await page.getByLabel('Tipo de material', { exact: true }).selectOption('');
  await page.getByLabel('Curso', { exact: true }).selectOption('excel-basico');
  await page.getByLabel('Módulo', { exact: true }).selectOption({ label: 'Módulo 3: Tabelas bem feitas' });
  await expect(rows).toHaveCount(excel.filter(i => i.moduleId === 'm2').length);
  await expect(page.getByLabel('Aula', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click();
  await page.getByPlaceholder('Pesquisar por título ou descrição').fill('sete exercicios');
  await expect(rows).toHaveCount(1);
  // Download: o arquivo recebido é o mesmo do manifesto (SHA-256).
  const target = excel.find(i => i.title.startsWith('Exercícios de fórmulas'));
  const download = page.waitForEvent('download');
  await rows.first().getByRole('link', { name: /^Baixar / }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(target.fileName);
  const saved = info.outputPath(target.fileName);
  await file.saveAs(saved);
  expect(createHash('sha256').update(await readFile(saved)).digest('hex')).toBe(target.sha256);
  // O mesmo material na aula: aba Materiais de uma aula do módulo correspondente.
  const inModule = excel.find(i => i.moduleId === 'm2');
  await page.goto(app.origin + '/aluno#curso/excel-basico/m2-l1');
  await page.getByRole('tab', { name: /^Materiais/ }).click();
  await expect(page.locator('.lesson-library')).toContainText(inModule.title);
  // Endereço direto de material de curso sem matrícula: recusado no servidor.
  const other = items.find(i => i.slug === 'ia-do-zero-na-pratica');
  const refused = await page.evaluate(async url => { const r = await fetch(url); return [r.status, (await r.json()).error]; }, '/api/v1/biblioteca/' + other.id + '/arquivo');
  expect(refused[0]).toBe(403);
  expect(refused[1]).toContain('exclusivo');
  // Celular: a tela cabe em 360 px.
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(app.origin + '/aluno#materiais');
  await expect(rows.first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 900 });

  // Administração: cadastrar em revisão, publicar, substituir e retirar.
  const admin = await browser.newPage({ ignoreHTTPSErrors: true });
  await enter(admin, app, 'gestao', app.admin);
  await openScreen(admin, 'Aulas', 'Biblioteca de materiais', 'Editor de aula');
  const lib = admin.locator('#libraryAdmin');
  await expect(admin.locator('#lbRows tr')).toHaveCount(items.length);
  await lib.getByLabel('Filtrar por curso').selectOption('excel-basico');
  await expect(admin.locator('#lbRows tr')).toHaveCount(excel.length);
  await lib.getByText('Cadastrar material').click();
  await lib.getByLabel('Curso do material').selectOption('excel-basico');
  await lib.getByLabel('Módulo do material').selectOption({ label: 'Módulo 4: Fórmulas essenciais' });
  await lib.getByLabel('Tipo de material', { exact: true }).selectOption('planilha');
  await lib.getByLabel('Nome do material').fill('Base extra para SOMASE');
  await lib.getByLabel('Descrição do material').fill('Base curta para treinar SOMASE e CONT.SE com categorias.');
  await lib.getByLabel(/^Arquivo do material/).setInputFiles({ name: 'base-extra.csv', mimeType: 'text/csv', buffer: Buffer.from('Categoria;Valor\nMercado;120\n') });
  await lib.getByRole('button', { name: 'Cadastrar em revisão' }).click();
  await expect(admin.locator('#lbStatus')).toContainText('Material cadastrado em revisão');
  const row = admin.locator('#lbRows tr', { hasText: 'Base extra para SOMASE' });
  await expect(row).toContainText('Em revisão');
  await page.reload();
  await expect(page.locator('#libraryView')).not.toContainText('Base extra para SOMASE');
  await row.getByRole('button', { name: 'Publicar Base extra para SOMASE' }).click();
  await expect(admin.locator('#lbStatus')).toContainText('Material publicado');
  await page.reload();
  await expect(page.locator('#libraryView')).toContainText('Base extra para SOMASE');
  // Substituir: nova versão com nota; o histórico mostra as duas.
  await row.getByRole('button', { name: 'Substituir o arquivo de Base extra para SOMASE' }).click();
  await admin.getByLabel('Arquivo novo (até 4 MB)').setInputFiles({ name: 'base-extra.csv', mimeType: 'text/csv', buffer: Buffer.from('Categoria;Valor\nMercado;120\nLazer;80\n') });
  await admin.getByLabel('O que mudou nesta versão').fill('Inclui a categoria Lazer');
  await admin.getByRole('button', { name: 'Enviar nova versão' }).click();
  await expect(admin.locator('#lbStatus')).toContainText('Nova versão 2 enviada');
  await row.getByRole('button', { name: 'Histórico de versões de Base extra para SOMASE' }).click();
  await expect(admin.locator('dialog .lb-history li')).toHaveCount(2);
  await admin.getByRole('button', { name: 'Fechar' }).click();
  // Retirar com motivo: sai da Área do Aluno.
  await row.getByRole('button', { name: 'Retirar Base extra para SOMASE' }).click();
  await admin.getByRole('dialog').getByLabel('Motivo da retirada').fill('Duplicado com a planilha do módulo');
  await admin.getByRole('dialog').getByRole('button', { name: 'Retirar', exact: true }).click();
  await expect(admin.locator('#lbStatus')).toContainText('Material retirado');
  await expect(row).toContainText('Retirado');
  await page.reload();
  await expect(page.locator('#libraryView')).not.toContainText('Base extra para SOMASE');
  await admin.close();
});
