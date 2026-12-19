import { test, expect, enter } from './fixture.mjs';

// Capturas para avaliação humana só quando NEXO_SHOTS aponta uma pasta; os testes não dependem delas.
const shot = async (page, name) => { if (process.env.NEXO_SHOTS) await page.screenshot({ path: process.env.NEXO_SHOTS + '/' + name + '.png', fullPage: true }); };
const inDays = n => new Date(Date.now() + n * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

test.describe('Gestão de Ofertas e Inscrições', () => {

  test('Preço vai a rascunho, aparece na prévia e só chega ao catálogo e ao checkout depois de publicado', async ({ page, app }) => {
    await enter(page, app, 'gestao#cursos-ofertas', app.admin);
    await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
    await expect(page.locator('#catalogRows tr')).toHaveCount(10);
    await expect(page.locator('#catalogRows')).toContainText('R$ 19,90');
    await page.getByRole('button', { name: /^Editar Excel Básico/ }).click();
    const editor = page.locator('#catalogForm');
    await expect(editor).toBeVisible();
    // Prévia com a capa e a thumbnail do curso (arquivos independentes).
    await expect(page.locator('#coverPreview img.cover')).toHaveCount(2);
    await expect(page.locator('#coverPreview img.cover').first()).toBeVisible();
    await expect(page.locator('#hoursSum')).toHaveText('6 módulos somam 20 h'); // Excel Básico: iniciante, 20 h
    await editor.getByLabel('Preço regular (R$)').fill('199,90');
    await editor.getByLabel('Preço promocional (R$)').fill('29,90');
    await expect(page.locator('#priceCheck')).toContainText('economia de R$ 170,00 (85,04%)');
    await expect(editor.getByLabel('Desconto (%)')).toHaveValue('85,04');
    // Validação: promoção sem término é recusada pelo servidor e o campo é marcado.
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.locator('#catalogStatus')).toHaveText('A promoção precisa de um término futuro.');
    await expect(editor.getByLabel('Término da promoção')).toHaveAttribute('aria-invalid', 'true');
    await editor.getByLabel('Término da promoção').fill(inDays(10));
    await editor.getByLabel('Versão vendável').selectOption({ index: 1 });
    await editor.getByLabel('Inscrições abertas').check();
    await page.getByRole('button', { name: 'Salvar rascunho' }).click();
    await expect(page.locator('#catalogStatus')).toHaveText('Rascunho salvo. Confira a prévia e publique quando aprovar.');
    await expect(page.locator('#editorDraft')).toContainText('preço regular');
    // Rascunho não é público.
    const before = await (await page.request.get(app.origin + '/api/v1/catalog/excel-basico')).json();
    expect([before.priceCents, before.open]).toEqual([1990, false]);
    const preview = await page.context().newPage();
    await preview.goto(app.origin + '/curso?c=excel-basico&previa=1');
    await expect(preview.locator('#preview-banner')).toBeVisible();
    await expect(preview.locator('#course-price')).toContainText('R$ 29,90');
    await preview.close();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button', { name: 'Publicar' }).click();
    await expect(page.locator('#catalogStatus')).toHaveText(/publicado\.$/);
    await expect(page.locator('#catalogHistory')).toContainText('Publicado');
    await expect(page.locator('#catalogRows')).toContainText('R$ 29,90 (−85,04%)');
    await page.goto(app.origin + '/cursos');
    const card = page.locator('#courses article').filter({ hasText: 'Excel Básico' });
    await expect(card.locator('.price strong')).toHaveText('R$ 29,90');
    await expect(card.locator('.price s')).toHaveText('R$ 199,90');
    await expect(card.locator('.save-badge')).toHaveText('Economize R$ 170,00');
    await expect(card).not.toContainText('%');
    await card.getByRole('button', { name: /^Comprar/ }).click();
    await page.locator('#cart-link').click();
    await expect(page).toHaveURL(app.origin + '/carrinho');
    await page.locator('#cart-summary').getByRole('link', { name: 'Finalizar compra' }).click();
    await expect(page).toHaveURL(/\/checkout\?itens=excel-basico$/);
    await expect(page.locator('#sum-cover .cover')).toBeVisible();
    await expect(page.locator('#sum-course')).toHaveText(/^Excel Básico/);
    await expect(page.locator('#sum-total')).toHaveText('R$ 29,90');
    await expect(page.locator('#sum-save')).toHaveText('Você economiza R$ 170,00');
    await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
    const counts = app.sql.prepare("SELECT event, sum(n) n FROM funnel_daily WHERE slug='excel-basico' GROUP BY event ORDER BY event").all();
    expect(counts.map(r => r.event)).toEqual(['cart_add', 'checkout_view', 'enroll_click']);
  });

  test('Simulador comercial usa os preços aprovados, calcula mistura, campanha e cupom sem gravar nada', async ({ page, app }) => {
    await enter(page, app, 'gestao#simulador', app.admin);
    await expect(page.locator('body')).toHaveAttribute('data-session', 'on');
    const out = page.locator('#simOut');
    await expect(out).toContainText('Combo Duplo' + 'R$ 34,90 · R$ 17,45 por curso · economia R$ 4,90 (12,31%)');
    await expect(out).toContainText('Combo Triplo' + 'R$ 44,90 · R$ 14,97 por curso · economia R$ 14,80 (24,79%)');
    // 60 individuais, 25 duplos e 15 triplos: 100 pedidos, 155 cursos.
    await expect(out).toContainText('Cursos vendidos' + '155');
    await expect(out).toContainText('Receita bruta estimada' + 'R$ 2.740,00');
    await expect(out).toContainText('Ticket médio' + 'R$ 27,40');
    const sim = page.locator('#simForm');
    await sim.getByLabel('Tipo de cupom').selectOption('percent');
    await sim.getByLabel('Valor do cupom').fill('10');
    await expect(out).toContainText('Individual' + 'R$ 17,91');
    await expect(out).toContainText('Combo Duplo' + 'R$ 34,90');
    await sim.getByLabel('Cupom também nos combos').check();
    await expect(out).toContainText('Combo Duplo' + 'R$ 31,41');
    await expect(page.locator('#simTable tr')).toHaveCount(5);
    await shot(page, 'gestao-simulador');
    const rows = app.sql.prepare("SELECT count(*) n FROM audit_events WHERE action LIKE 'catalog.%' OR action LIKE 'offer.%' OR action LIKE 'combo.%'").get();
    expect(rows.n).toBe(0);
  });
});

test.describe('Catálogo comercial', () => {
  test('Catálogo sem comparador e sem "Conheça o curso": capa e título abrem o curso, "Comprar" inicia a compra e o coração vermelho guarda favoritos', async ({ page, app }) => {
    await page.goto(app.origin + '/cursos');
    await expect(page.locator('#courses article')).toHaveCount(10);
    await expect(page.locator('#courses article').first()).toContainText('R$ 19,90');
    await expect(page.getByText('Comparar', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Conheça o curso/ })).toHaveCount(0);
    const heart = page.getByRole('button', { name: 'Favoritar: Rota de Transição de Carreira' });
    await expect(heart.locator('svg path')).toHaveCSS('fill', 'none');
    await heart.click();
    const on = page.getByRole('button', { name: 'Remover dos favoritos: Rota de Transição de Carreira' });
    await expect(on).toBeFocused();
    await expect(on.locator('svg path')).toHaveCSS('fill', 'rgb(255, 48, 64)');
    await page.getByLabel('Preço e inscrição').selectOption('favoritos');
    await expect(page.locator('#courses article')).toHaveCount(1);
    await page.reload();
    await page.getByLabel('Preço e inscrição').selectOption('favoritos');
    await expect(page.locator('#courses article')).toHaveCount(1);
    // Desmarcar volta ao contorno (com todos os cursos à vista).
    await page.getByLabel('Preço e inscrição').selectOption('');
    await page.getByRole('button', { name: 'Remover dos favoritos: Rota de Transição de Carreira' }).click();
    await expect(page.getByRole('button', { name: 'Favoritar: Rota de Transição de Carreira' }).locator('svg path')).toHaveCSS('fill', 'none');
    // Endereços antigos levam ao catálogo e à página nova de cada curso.
    await page.goto(app.origin + '/catalogo');
    await expect(page).toHaveURL(app.origin + '/cursos');
    await page.goto(app.origin + '/curso?c=excel-basico');
    await expect(page).toHaveURL(app.origin + '/cursos/excel-basico');
  });

  test('Página do curso apresenta as oito seções, trilha e relacionados', async ({ page, app }) => {
    await page.goto(app.origin + '/cursos/excel-intermediario');
    for (const id of ['aprender', 'programa', 'publico', 'certificado', 'investimento', 'avaliacoes', 'duvidas'])
      await expect(page.locator('#' + id)).toBeVisible();
    await expect(page.locator('#course-modules details')).toHaveCount(6);
    // Excel Intermediário: carga do nível intermediário (40 h).
    await expect(page.locator('#course-modules-total')).toHaveText('6 módulos · 40 horas · avaliação final com aproveitamento mínimo de 70%');
    await expect(page.locator('#duvidas details')).toHaveCount(8);
    await expect(page.locator('#duvidas')).toContainText('suporteNeXo@outlook.com');
    // Trilha da área em cartões ordenados: etapa atual, próximo passo e o benefício de cada curso.
    await expect(page.locator('#trail li')).toHaveCount(3);
    await expect(page.locator('#trail [aria-current="step"] h3')).toHaveText('Excel Intermediário — Análise de Dados e Produtividade Corporativa');
    await expect(page.locator('#trail [aria-current="step"]')).toContainText('Você está aqui');
    await expect(page.locator('#trail li').nth(2)).toContainText('Próximo passo');
    await expect(page.locator('#trail li').nth(0).getByRole('link', { name: /^Conhecer curso/ })).toHaveAttribute('href', '/cursos/excel-basico');
    await expect(page.locator('#course-price')).toContainText('R$ 19,90');
    // O aviso de validação pedagógica saiu das páginas públicas, junto com o espaço reservado a ele.
    await expect(page.locator('#course-pedagogy, .pedagogy-note, .pedagogy-all, .pedagogy')).toHaveCount(0);
    await expect(page.getByText(/validação pedagógica/i)).toHaveCount(0);
    // Prévia do certificado no desenho do documento emitido, com a marca "Exemplo", o curso e a carga horária da página.
    const cert = page.locator('#certificado svg[data-cert-doc]');
    await expect(cert.locator('.cert-mark')).toHaveText('Exemplo');
    await expect(cert).toContainText('CERTIFICADO DE CONCLUSÃO');
    await expect(cert).toContainText('com carga horária de 40 horas');
    await expect(cert.locator('[data-cert-course]')).toHaveText('Excel Intermediário — Análise de Dados e');
    await expect(cert.locator('[data-cert-course2]')).toHaveText('Produtividade Corporativa');
    await expect(cert).toContainText('NX-0000-0000');
    // Preço-base (homologação, ainda não validado): De R$ 219,90 / Por R$ 19,90 / Economize R$ 200,00, sem percentual.
    await expect(page.locator('#course-price .was s')).toHaveText('R$ 219,90');
    await expect(page.locator('#course-price .now strong')).toHaveText('R$ 19,90');
    await expect(page.locator('#course-price .save-badge')).toHaveText('Economize R$ 200,00');
    await expect(page.locator('#course-price')).not.toContainText('%');
    await expect(page.locator('#invest-lines')).toContainText('Economize R$ 200,00');
    // Sem avaliações publicadas, a seção mostra só a mensagem curta.
    await expect(page.locator('#avaliacoes .rv-empty')).toHaveText('Este curso ainda não recebeu avaliações publicadas.');
    await shot(page, 'curso-landing');
  });
});
