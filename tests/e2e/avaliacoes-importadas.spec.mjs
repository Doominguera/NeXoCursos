// Avaliações feitas por alunos em outra plataforma (pedido de 19/12/2026): a equipe registra pelo formulário ou por CSV,
// com a confirmação de que são reais e autorizadas; o curso mostra o relato com a origem indicada e soma na contagem;
// registrar de novo não duplica; ocultar com motivo tira do site.
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, enter, openPanel } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

test('Avaliações de outra plataforma: registro pela Administração (formulário e CSV), origem no curso e ocultar com motivo', async ({ page, app }) => {
  openCatalog(app);
  await enter(page, app, 'gestao', app.admin);
  await openPanel(page, 'Avaliações dos alunos');
  const box = page.locator('#importadas');
  await expect(box.getByRole('heading', { name: 'Avaliações feitas em outra plataforma' })).toBeVisible();
  await expect(page.locator('#impListStatus')).toHaveText('Nenhuma avaliação de outra plataforma registrada.');
  // Formulário: sem a confirmação de que é real e autorizada, nada é registrado.
  await box.getByLabel('Curso').selectOption('excel-basico');
  await box.getByLabel('Nome como deve aparecer').fill('Marina S.');
  await box.locator('#impRating').selectOption('5');
  await box.getByLabel('Data original da avaliação').fill('2025-03-14');
  await box.getByLabel(/^Comentário original/).fill('Curso muito bom, aprendi PROCV na prática.');
  await box.getByLabel('Plataforma de origem').fill('Plataforma anterior');
  await box.getByLabel('Como a publicação foi autorizada').fill('A aluna autorizou a publicação por e-mail em 18/12/2026.');
  await box.getByLabel('Data da autorização').fill('2026-12-18');
  await box.getByRole('button', { name: 'Registrar avaliação' }).click();
  await expect(page.locator('#impStatus')).toHaveText('Marque a confirmação de que a avaliação é real e autorizada.');
  await expect(box.locator('#impAttest')).toBeFocused();
  await box.locator('#impAttest').check();
  await box.getByRole('button', { name: 'Registrar avaliação' }).click();
  await expect(page.locator('#impStatus')).toHaveText('1 avaliação registrada.');
  await expect(page.locator('#impRows tr')).toHaveCount(1);
  await expect(page.locator('#impRows')).toContainText('Visível no site');
  await expect(page.locator('#impRows')).toContainText('Autorização de 18/12/2026: A aluna autorizou a publicação por e-mail em 18/12/2026.');
  // CSV: uma repetida (não duplica), uma nova e uma com curso inexistente (recusada, com o motivo).
  const dir = mkdtempSync(join(tmpdir(), 'nexo-csv-'));
  const file = join(dir, 'avaliacoes.csv');
  writeFileSync(file, '\uFEFFcurso;nome;nota;data;comentario;origem;referencia;autorizacao;autorizado_em\r\n' +
    'excel-basico;Marina S.;5;14/03/2025;Curso muito bom, aprendi PROCV na prática.;Plataforma anterior;linha 2;A aluna autorizou a publicação por e-mail.;18/12/2026\r\n' +
    'excel-basico;Rafael T.;4;05/06/2025;"Gostei das planilhas; recomendo.";Plataforma anterior;linha 3;O aluno autorizou por mensagem.;18/12/2026\r\n' +
    'curso-inexistente;Lia M.;3;01/07/2025;;Plataforma anterior;linha 4;A aluna autorizou por e-mail.;18/12/2026\r\n');
  const csv = box.locator('details.rv-csv');
  await csv.locator('summary').click();
  await csv.getByLabel('Arquivo CSV').setInputFiles(file);
  await expect(page.locator('#impPreview')).toHaveText('3 avaliações no arquivo. Cursos que não existem no catálogo: curso-inexistente (essas linhas serão recusadas).');
  await csv.getByRole('button', { name: 'Registrar as avaliações do arquivo' }).click();
  await expect(page.locator('#impCsvStatus')).toHaveText('Marque a confirmação de que todas as linhas são avaliações reais e autorizadas.');
  await csv.locator('#impCsvAttest').check();
  await csv.getByRole('button', { name: 'Registrar as avaliações do arquivo' }).click();
  await expect(page.locator('#impCsvStatus')).toHaveText('1 registradas · 1 já existiam · 1 com problema.');
  await expect(page.locator('#impCsvErrors li')).toHaveText(['Avaliação 3 do arquivo: Curso não encontrado no catálogo: curso-inexistente.']);
  await expect(page.locator('#impRows tr')).toHaveCount(2);
  // Página do curso: os relatos com a origem discreta e a contagem real (abaixo de 5, sem média).
  const site = await page.context().newPage();
  await site.goto(app.origin + '/cursos/excel-basico#avaliacoes');
  const section = site.locator('#avaliacoes');
  await expect(section.locator('[data-reviews="course"][data-ready="1"]')).toBeVisible();
  await expect(section.getByRole('heading', { name: 'Avaliações dos alunos', level: 2 })).toBeVisible();
  await expect(section.locator('.rv-avg')).toHaveText('2 avaliações publicadas deste curso');
  await expect(section.locator('.rv-card')).toHaveCount(2);
  await expect(section.locator('.rv-card').first()).toContainText('Gostei das planilhas; recomendo.');
  await expect(section.locator('.rv-origin').first()).toHaveText('Avaliação feita em Plataforma anterior e trazida para a NeXo com autorização.');
  await expect(section.locator('.rv-note')).toContainText('plataforma de ensino anterior');
  await expect(section.getByRole('link', { name: 'Ver todas as avaliações' })).toBeVisible();
  await expect(site.locator('script[type="application/ld+json"]', { hasText: 'AggregateRating' })).toHaveCount(0);
  // Ocultar com motivo: sai do site; o registro continua na Administração.
  await page.getByRole('button', { name: 'Ocultar a avaliação de Rafael T.' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Motivo para ocultar').fill('O aluno pediu para retirar o relato.');
  await dialog.getByRole('button', { name: 'Ocultar avaliação' }).click();
  await expect(page.locator('#impListStatus')).toHaveText('Avaliação ocultada.');
  await expect(page.locator('#impRows')).toContainText('O aluno pediu para retirar o relato.');
  await site.reload();
  await expect(section.locator('[data-reviews="course"][data-ready="1"]')).toBeVisible();
  await expect(section.locator('.rv-card')).toHaveCount(1);
  await expect(section).not.toContainText('Rafael T.');
});
