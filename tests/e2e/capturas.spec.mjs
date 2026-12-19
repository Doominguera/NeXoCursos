import { test, expect, enter } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Capturas para avaliação humana, com o servidor configurado como a homologação publicada (Pix simulado aprovado
// pela gestão). Só roda com NEXO_SHOTS=<pasta>; não é teste de regressão.
const dir = process.env.NEXO_SHOTS;
const sizes = { desktop: { width: 1366, height: 900 }, celular: { width: 390, height: 844 } };
const SLUGS = ['ia-do-zero-na-pratica', 'automacoes-sem-codigo', 'assistente-de-trabalho', 'rota-de-transicao-de-carreira',
  'curriculo-linkedin-entrevistas-ia', 'promocao-e-comunicacao-executiva', 'de-clt-a-prestador-de-servicos',
  'excel-basico', 'excel-intermediario', 'excel-avancado'];

test.use({ mode: 'homologacao' });

// Garante que todas as imagens sob demanda carregaram antes da foto de página inteira.
async function settle(page) {
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll('img')) img.loading = 'eager';
    await Promise.all([...document.images].map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; })));
  });
  await page.waitForTimeout(300);
}

test.describe('Capturas da jornada de inscrição', () => {
  test.skip(!dir, 'Defina NEXO_SHOTS para gerar as capturas');
  test.skip(({ browserName }) => browserName !== 'chromium', 'Capturas só no Chromium');
  test.setTimeout(300000);

  for (const [label, viewport] of Object.entries(sizes)) {
    test('Capturas ' + label, async ({ page, app, browser }) => {
      openCatalog(app);
      await page.setViewportSize(viewport);
      const shot = async (name, full = true) => { await settle(page); await page.screenshot({ path: `${dir}/${label}-${name}.png`, fullPage: full }); };
      const part = async (sel, name) => { await settle(page); await page.locator(sel).first().screenshot({ path: `${dir}/${label}-${name}.png` }); };
      const go = path => page.goto(app.origin + path);

      await go('/'); await shot('inicio'); await shot('inicio-dobra', false);
      await part('#catalogo', 'inicio-vitrine');
      await part('#como-funciona', 'inicio-como-funciona');
      for (const name of ['sobre', 'como-funciona', 'avaliacoes', 'duvidas', 'termos', 'privacidade', 'contato', 'certificado']) {
        await go('/' + name); await shot(name);
      }
      await go('/cursos'); await shot('catalogo');
      await part('#courses', 'cards');
      if (label === 'desktop') {
        for (const [i, card] of (await page.locator('#courses article').all()).entries()) {
          await card.scrollIntoViewIfNeeded(); await settle(page);
          await card.locator('.cover-wrap').screenshot({ path: `${dir}/capa-${String(i + 1).padStart(2, '0')}.png` });
        }
        // Capa em destaque ao passar o mouse e com foco de teclado.
        const first = page.locator('#courses article').first();
        await first.scrollIntoViewIfNeeded();
        await first.locator('a.cover-link').hover(); await page.waitForTimeout(400);
        await first.screenshot({ path: `${dir}/capa-hover.png` });
        await page.mouse.move(0, 0);
        await page.getByLabel('Ordenar').focus(); await page.keyboard.press('Tab'); await page.waitForTimeout(400);
        await first.screenshot({ path: `${dir}/capa-foco.png` });
      }
      // Comparador com três cursos.
      for (const t of ['IA do Zero na Prática', 'Rota de Transição de Carreira', 'Excel Intermediário']) {
        await page.locator('#courses article').filter({ hasText: t }).locator('label.cmp').click();
      }
      await page.locator('#compare-open').click();
      await expect(page.locator('#compare-dialog')).toBeVisible();
      await part('#compare-dialog', 'comparador');
      await page.keyboard.press('Escape');

      for (const slug of SLUGS) { await go('/cursos/' + slug); await shot('curso-' + slug, false); }
      await go('/cursos/excel-intermediario'); await shot('curso-completo');

      await go('/combos'); await shot('combos');
      await part('.mods', 'modalidades');
      await part('#presets', 'combos-recomendados');
      await page.getByRole('button', { name: 'Adicionar: Excel Intermediário — Análise de Dados e Produtividade Corporativa' }).click();
      await page.getByRole('button', { name: 'Adicionar: Automações Sem Código (No-Code)' }).click();
      await page.getByRole('button', { name: 'Adicionar: Rota de Transição de Carreira' }).click();
      await expect(page.locator('#combo-summary')).toContainText('melhor custo-benefício');
      await page.locator('#escolha').scrollIntoViewIfNeeded();
      await shot('selecao-personalizada', false);

      // Carrinho com 1, 2 e 3 cursos.
      const cart = slugs => page.evaluate(s => window.NEXO_CART.set(s), slugs);
      for (const [n, slugs] of [[1, ['excel-basico']], [2, ['excel-basico', 'ia-do-zero-na-pratica']], [3, ['excel-basico', 'ia-do-zero-na-pratica', 'rota-de-transicao-de-carreira']]]) {
        await cart(slugs); await go('/carrinho'); await shot('carrinho-' + n);
      }
      if (label === 'celular') { await go('/sobre'); await shot('barra-carrinho', false); }

      // Visitante: identificação, cadastro com o resumo do pedido, confirmação do e-mail, entrada e Pix.
      await cart(['excel-basico', 'ia-do-zero-na-pratica']);
      await go('/carrinho');
      await page.locator('#cart-summary').getByRole('link', { name: 'Finalizar compra' }).click();
      await expect(page.getByRole('heading', { name: 'Identifique-se para continuar' })).toBeVisible();
      await shot('checkout-identificacao');
      await page.locator('#co-register').click();
      await expect(page.locator('#auth-order')).toBeVisible();
      await shot('cadastro');
      const email = `capturas.${label}@example.invalid`;
      await page.getByLabel('Nome').fill('Pessoa de Capturas');
      await page.getByLabel('E-mail').fill(email);
      await page.getByLabel('Senha', { exact: true }).fill('capturas2026nexo');
      await page.getByLabel(/Li e aceito/).check();
      await page.getByRole('button', { name: 'Criar conta' }).click();
      await expect(page.locator('#form-status')).toContainText('Enviamos um link');
      await shot('cadastro-enviado');
      const link = app.sql.prepare('SELECT body FROM mail_simulated WHERE to_email=? ORDER BY rowid DESC').all(email)
        .map(r => r.body.match(/\/confirmar-email#[a-f0-9]{64}/)?.[0]).find(Boolean);
      await go(link);
      await expect(page.locator('#form-status')).toHaveText('E-mail confirmado. Sua conta está ativa.');
      await shot('email-confirmado');
      await page.getByRole('link', { name: 'Entrar e concluir a inscrição' }).click();
      await shot('entrar');
      await page.getByLabel('E-mail').fill(email);
      await page.getByLabel('Senha', { exact: true }).fill('capturas2026nexo');
      await page.getByRole('button', { name: 'Entrar', exact: true }).click();
      await expect(page.locator('#co-pay')).toBeVisible();
      await shot('checkout');
      await page.getByRole('button', { name: 'Gerar Pix' }).click();
      await expect(page.locator('#co-code')).toHaveValue(/SEM-VALOR/);
      await shot('pix');

      // Gestão aprova o Pix simulado (o aluno não tem botão de confirmação).
      const staffContext = await browser.newContext({ ignoreHTTPSErrors: true, viewport });
      const staff = await staffContext.newPage();
      await enter(staff, app, 'gestao', app.admin);
      await expect(staff.locator('body')).toHaveAttribute('data-session', 'on');
      // Só para as fotos: o cabeçalho fixo não cobre as seções recortadas.
      await staff.addStyleTag({ content: 'header, .topbar { position: static !important; }' });
      const row = staff.locator('#simRows tr').filter({ hasText: email });
      await expect(row).toHaveCount(1);
      await staff.locator('#simRows').scrollIntoViewIfNeeded();
      await staff.locator('#simRows').locator('xpath=ancestor::section[1]').screenshot({ path: `${dir}/${label}-gestao-aprovacao.png` }).catch(() => null);
      staff.once('dialog', d => d.accept());
      await row.getByRole('button', { name: 'Aprovar pagamento simulado' }).click();
      await expect(page.getByRole('heading', { name: 'Pagamento confirmado' })).toBeVisible({ timeout: 20000 });
      await shot('confirmacao');
      await go('/aluno');
      await expect(page.locator('#myEnrollments')).toContainText('Excel Básico');
      await shot('area-do-aluno');
      // Aluno avalia um curso (menu ⋮ do pôster, em Cursos): a avaliação entra na fila de moderação da gestão.
      await go('/aluno#cursos');
      await page.locator('#myEnrollments li.course-card').first().getByRole('button', { name: /^Mais ações/ }).click();
      await page.locator('#myEnrollments li.course-card').first().getByRole('button', { name: 'Avaliar curso' }).click();
      await page.getByLabel('5 estrelas').check();
      await page.getByLabel(/Comentário/).fill('Gostei da organização dos módulos e dos exercícios com planilhas reais.');
      await page.getByLabel('Idade', { exact: true }).fill('34');
      await page.getByLabel('Cidade', { exact: true }).fill('Blumenau');
      await page.getByLabel('Estado', { exact: true }).selectOption('SC');
      await page.getByLabel(/Autorizo a publicação/).check();
      await shot('avaliar-curso', false);
      await page.getByRole('button', { name: 'Enviar avaliação' }).click();
      await expect(page.locator('#reviewStatus')).toContainText('Avaliação enviada');
      await page.getByRole('button', { name: 'Cancelar' }).click();

      // Gestão comercial.
      const sPart = async (sel, name) => { await staff.locator(sel).scrollIntoViewIfNeeded(); await staff.waitForTimeout(300); await staff.locator(sel).screenshot({ path: `${dir}/${label}-${name}.png` }); };
      await expect(staff.locator('#catalogRows tr')).toHaveCount(10);
      await sPart('#ofertas', 'gestao-ofertas');
      await staff.getByRole('button', { name: /^Editar Excel Intermediário/ }).click();
      await sPart('#catalogForm', 'gestao-curso-editor');
      await expect(staff.locator('#presetRows tr')).toHaveCount(6);
      await sPart('#combosAdmin', 'gestao-combos');
      await sPart('#commerce', 'gestao-campanhas');
      await sPart('#simulador', 'gestao-simulador');
      await staff.locator('#ordersRefresh').click();
      await expect(staff.locator('#orderRows')).toContainText(email);
      await sPart('#pedidos', 'gestao-pedidos');
      await sPart('#vendas', 'gestao-relatorios');
      await sPart('#funil', 'gestao-funil');
      // Gerenciador de imagens: estado atual e prévia de um envio (cancelado em seguida, nada é salvo).
      await staff.locator('#imagesCourse').selectOption('excel-avancado');
      await expect(staff.locator('.images-kind[data-kind="cover"]')).toContainText('Em uso: arte original do site');
      await sPart('#imagens', 'gestao-imagens');
      const png = Buffer.from(await staff.evaluate(async () => {
        const c = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }), ctx = c.getContext('2d');
        const g = ctx.createLinearGradient(0, 0, 1920, 1080); g.addColorStop(0, '#0e3b2c'); g.addColorStop(1, '#1f8a5b');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 1920, 1080); ctx.fillStyle = '#fff'; ctx.font = 'bold 140px sans-serif'; ctx.fillText('Nova capa (exemplo)', 120, 560);
        return [...new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer())];
      }));
      const coverBox = staff.locator('.images-kind[data-kind="cover"]');
      await coverBox.locator('input[type=file]').setInputFiles({ name: 'exemplo.png', mimeType: 'image/png', buffer: png });
      await coverBox.getByLabel('Zoom').fill('1.2');
      await sPart('.images-kind[data-kind="cover"]', 'gestao-imagens-previa');
      await coverBox.getByRole('button', { name: 'Cancelar' }).click();
      // Avaliações: fila de moderação com a avaliação do aluno e amostras sintéticas só para pré-visualização.
      await staff.locator('#reviewsRefresh').click();
      await expect(staff.locator('#reviewsRows')).toContainText(email);
      await staff.locator('#samplesCreate').click().catch(() => null);
      await expect(staff.locator('#samplesStatus')).toContainText('avaliações sintéticas');
      await sPart('#avaliacoes', 'gestao-avaliacoes');
      await staff.goto(app.origin + '/avaliacoes');
      await expect(staff.locator('[data-reviews="page"][data-ready="1"]')).toBeVisible();
      await staff.waitForTimeout(400);
      await staff.screenshot({ path: `${dir}/${label}-avaliacoes-alunos.png`, fullPage: true });
      await staff.goto(app.origin + '/cursos/excel-basico');
      await staff.locator('#avaliacoes').scrollIntoViewIfNeeded();
      await staff.waitForTimeout(400);
      await staff.locator('#avaliacoes').screenshot({ path: `${dir}/${label}-curso-avaliacoes-alunos.png` });
      await staffContext.close();
    });
  }

  // Tablet: páginas principais, área do aluno e gestão de imagens.
  test('Capturas tablet', async ({ page, app, browser }) => {
    openCatalog(app);
    await page.setViewportSize({ width: 768, height: 1024 });
    const shot = async (name, full = true) => { await settle(page); await page.screenshot({ path: `${dir}/tablet-${name}.png`, fullPage: full }); };
    for (const [name, path] of [['inicio', '/'], ['catalogo', '/cursos'], ['curso', '/cursos/ia-do-zero-na-pratica'], ['combos', '/combos'], ['sobre', '/sobre'], ['avaliacoes', '/avaliacoes'], ['duvidas', '/duvidas']]) {
      await page.goto(app.origin + path); await shot(name, name !== 'curso');
    }
    await page.evaluate(() => window.NEXO_CART.set(['excel-basico', 'ia-do-zero-na-pratica', 'rota-de-transicao-de-carreira']));
    await page.goto(app.origin + '/carrinho'); await shot('carrinho-3');
    const version = slug => app.sql.prepare('SELECT version_id FROM catalog_courses WHERE slug=?').get(slug).version_id;
    for (const slug of ['excel-basico', 'ia-do-zero-na-pratica']) app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(crypto.randomUUID(), app.student.id, version(slug));
    await enter(page, app, 'aluno#cursos', app.student);
    await expect(page.locator('#myEnrollments li.course-card')).toHaveCount(2);
    await page.locator('#cursos').scrollIntoViewIfNeeded(); await settle(page);
    await page.locator('#cursos').screenshot({ path: `${dir}/tablet-area-do-aluno-cursos.png` });
    const staffContext = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 768, height: 1024 } });
    const staff = await staffContext.newPage();
    await enter(staff, app, 'gestao', app.admin);
    await expect(staff.locator('body')).toHaveAttribute('data-session', 'on');
    await staff.addStyleTag({ content: 'header, .topbar { position: static !important; }' });
    await staff.locator('#imagesCourse').selectOption('ia-do-zero-na-pratica');
    await expect(staff.locator('.images-kind[data-kind="thumbnail"]')).toContainText('Em uso');
    await staff.locator('#imagens').scrollIntoViewIfNeeded(); await staff.waitForTimeout(300);
    await staff.locator('#imagens').screenshot({ path: `${dir}/tablet-gestao-imagens.png` });
    await staffContext.close();
  });
});
