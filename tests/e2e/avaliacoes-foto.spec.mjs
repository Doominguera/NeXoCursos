import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Foto do perfil na Área do Aluno e avaliação com nome, idade, cidade, estado e foto (19/12/2026): o aluno escolhe a
// foto em Minha conta, avalia o curso com a foto do perfil, a equipe aprova na moderação e só então o cartão aparece no
// site, com a foto, a idade, a cidade e o estado.
const picture = readFileSync(new URL('../../apps/public/assets/images/site/como-funciona-pessoa-480.webp', import.meta.url));

test('Aluno troca a foto do perfil, avalia com a foto e o cartão aparece no site depois da aprovação da equipe', async ({ page, app }) => {
  test.setTimeout(90_000);
  openCatalog(app);
  const version = app.sql.prepare("SELECT version_id AS v FROM catalog_courses WHERE slug='excel-basico'").get().v;
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), app.student.id, version);
  await enter(page, app, 'aluno#conta', app.student);

  // Minha conta › Meus dados: escolher a foto (recortada e reduzida no navegador antes do envio).
  const field = page.locator('#photoField');
  await expect(field.getByRole('heading', { name: 'Foto do perfil' })).toBeVisible();
  await expect(page.locator('#photoRemove')).toBeHidden();
  const chooser = page.waitForEvent('filechooser');
  await field.getByRole('button', { name: 'Escolher foto' }).click();
  await (await chooser).setFiles({ name: 'eu.webp', mimeType: 'image/webp', buffer: picture });
  await expect(page.locator('#photoStatus')).toHaveText('Foto salva.');
  await expect(page.locator('#photoPreview img')).toHaveCount(1);
  await expect(page.locator('#accountAvatar img')).toHaveCount(1);
  await expect(field.getByRole('button', { name: 'Trocar foto' })).toBeVisible();
  await expect(page.locator('#photoRemove')).toBeVisible();
  const stored = app.sql.prepare('SELECT photo_type AS type, length(photo) AS bytes FROM student_photos WHERE user_id=?').get(app.student.id);
  expect(['image/webp', 'image/jpeg']).toContain(stored.type);
  expect(stored.bytes).toBeLessThanOrEqual(150000);

  // Avaliar o curso: nome, idade, cidade, estado e a foto do perfil.
  // Link direto do pedido de avaliação (como no e-mail): a página abre o formulário do curso ao carregar.
  await page.goto(app.origin + '/aluno#avaliar/excel-basico');
  await page.reload();
  const dialog = page.locator('#reviewDialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#reviewPhotoPreview img')).toHaveCount(1);
  await expect(dialog.getByLabel('Publicar com a foto do meu perfil')).toBeEnabled();
  await dialog.getByLabel('5 estrelas').check();
  await dialog.getByLabel(/Comentário/).fill('Aprendi a montar o controle de vendas da loja.\nAgora fecho o mês em uma tarde.');
  await dialog.getByLabel('Como seu nome deve aparecer').fill('Marina Duarte');
  await dialog.getByLabel('Idade', { exact: true }).fill('17');
  await dialog.getByLabel('Cidade', { exact: true }).fill('Blumenau');
  await dialog.getByLabel('Estado', { exact: true }).selectOption('SC');
  await dialog.getByLabel(/Autorizo a publicação/).check();
  await dialog.getByRole('button', { name: 'Enviar avaliação' }).click();
  await expect(page.locator('#reviewStatus')).toHaveText('Informe a sua idade. A publicação é para quem tem 18 anos ou mais.');
  await expect(dialog.getByLabel('Idade', { exact: true })).toBeFocused();
  await dialog.getByLabel('Idade', { exact: true }).fill('34');
  await dialog.getByLabel('Publicar com a foto do meu perfil').check();
  await dialog.getByRole('button', { name: 'Enviar avaliação' }).click();
  await expect(page.locator('#reviewStatus')).toHaveText('Avaliação enviada. Ela aparece no site depois da aprovação da equipe, junto com a sua foto. Obrigado!');

  // Antes da aprovação, nada no site.
  const before = await page.request.get(app.origin + '/api/v1/reviews?curso=excel-basico');
  expect((await before.json()).count).toBe(0);

  // Moderação: a equipe vê a foto, a idade, a cidade e o estado e publica.
  await page.context().clearCookies();
  await enter(page, app, 'gestao#cursos/opinioes', app.admin);
  const row = page.locator('#reviewsRows tr').filter({ hasText: 'Marina Duarte' });
  await expect(row).toContainText('34 anos · Blumenau/SC');
  await expect(row).toContainText('Foto aguardando aprovação');
  await expect(row.getByRole('img', { name: 'Foto enviada por Marina Duarte' })).toBeVisible();
  await expect(row.getByRole('button', { name: 'Publicar sem a foto' })).toBeVisible();
  await row.getByRole('button', { name: 'Publicar', exact: true }).click();
  await expect(page.locator('#reviewsStatus')).toContainText('Avaliação publicada: Excel Básico');

  // Visitante: o cartão aparece no curso e na página inicial, com a foto, a idade, a cidade e o estado.
  await page.context().clearCookies();
  await page.goto(app.origin + '/cursos/excel-basico');
  const card = page.locator('#avaliacoes .rv-card').filter({ hasText: 'Marina Duarte' });
  await expect(card).toBeVisible();
  await expect(card.locator('.rv-place')).toHaveText('34 anos · Blumenau/SC');
  const photo = card.locator('.rv-avatar.has-photo img');
  await expect(photo).toHaveCount(1);
  await expect.poll(() => photo.evaluate(img => img.complete && img.naturalWidth)).toBeGreaterThanOrEqual(300);
  await expect(card.locator('.rv-text')).toHaveText('Aprendi a montar o controle de vendas da loja.\nAgora fecho o mês em uma tarde.');
  await page.goto(app.origin + '/');
  await expect(page.locator('#avaliacoes-home')).toBeVisible();
  await expect(page.locator('#avaliacoes-home .rv-card').filter({ hasText: 'Marina Duarte' }).locator('.rv-place')).toHaveText('34 anos · Blumenau/SC');
});
