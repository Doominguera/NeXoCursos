import { test, expect, enter, studentLogout } from './fixture.mjs';

const pages = ['/', '/cursos', '/cursos/ia-do-zero-na-pratica', '/curso?c=ia-do-zero-na-pratica', '/sobre', '/como-funciona', '/avaliacoes', '/duvidas', '/contato', '/privacidade', '/termos', '/certificado'];

test('Páginas públicas abrem sem erros e sem rolagem horizontal no celular', async ({ page, app }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of pages) {
    await page.goto(app.origin + path);
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Área do Aluno', exact: true }).first()).toBeVisible();
    // Nenhum atalho para a gestão nas páginas públicas.
    await expect(page.locator('a[href^="/gestao"], a[href^="/admin"]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('Menu móvel abre, informa o estado e fecha com Escape', async ({ page, app }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.origin + '/sobre');
  const menu = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav).toBeHidden();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link', { name: 'Dúvidas' })).toBeVisible();
  await expect(nav.getByRole('link', { name: 'Sobre a NeXo' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(menu).toBeFocused();
});

test('Catálogo pesquisa sem acentos, combina área e nível e oferece saída do estado vazio', async ({ page, app }) => {
  await page.goto(app.origin + '/cursos?area=Carreira');
  const cards = page.locator('#courses article');
  await expect(page.locator('#category')).toHaveValue('Carreira');
  await expect(cards).toHaveCount(4);
  await page.locator('#level').selectOption('Iniciante');
  await expect(cards).toHaveCount(2);
  await expect(page.locator('#count')).toHaveText('2 cursos');
  await page.locator('#search').fill('curriculo');
  await expect(cards).toHaveCount(1);
  await page.locator('#search').fill('inexistente');
  await expect(cards).toHaveCount(0);
  await expect(page.getByText('Nenhum curso corresponde a esses filtros.')).toBeVisible();
  await page.getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(cards).toHaveCount(10);
  await expect(page.locator('#search')).toBeFocused();
});

test('Cartão leva à página do curso, com área, nível e cursos relacionados', async ({ page, app }) => {
  await page.goto(app.origin);
  await page.locator('#vitrine h3').getByRole('link', { name: /^Excel Avançado/ }).click();
  await expect(page).toHaveURL(app.origin + '/cursos/excel-avancado');
  await expect(page).toHaveTitle(/^Excel Avançado/);
  await expect(page.locator('h1')).toContainText('Excel Avançado');
  await expect(page.locator('#course-level')).toHaveText('Avançado');
  await expect(page.locator('#course-practice li')).toHaveCount(3);
  // Os cursos da área já aparecem na trilha; "Você também pode gostar" traz primeiro os de outras áreas.
  await expect(page.locator('#trail li')).toHaveCount(3);
  await expect(page.locator('#trail li').last()).toContainText('Você está aqui');
  await expect(page.locator('#trail')).not.toContainText('Próximo passo');
  await expect(page.locator('#related li')).toHaveCount(4);
  for (const item of await page.locator('#related li').all()) await expect(item).not.toContainText('Excel ·');
  await page.locator('#course-cat').click();
  await expect(page.locator('#courses article')).toHaveCount(3);
});

test('Endereço de curso inválido mostra orientação e não injeta conteúdo', async ({ page, app }) => {
  await page.goto(app.origin + '/curso?c=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E');
  await expect(page.locator('h1')).toHaveText('Curso não encontrado');
  await expect(page.locator('#course-root').getByRole('link', { name: 'Ver os cursos' })).toBeVisible();
  expect(await page.locator('img').count()).toBe(0);
});

test('Indicação de ponto de partida escolhe o curso da área no nível mais próximo', async ({ page, app }) => {
  await page.goto(app.origin);
  const guide = page.locator('#guide');
  await guide.getByText('Dominar planilhas').click();
  await guide.getByText('Quero ir além do que já faço').click();
  await guide.getByRole('button', { name: 'Ver indicação' }).click();
  await expect(page.locator('#guide-result h3')).toHaveText(/^Excel Avançado/);
  await guide.getByText('Usar IA no meu trabalho').click();
  await guide.getByRole('button', { name: 'Ver indicação' }).click();
  await expect(page.locator('#guide-result h3')).toHaveText('Automações Sem Código (No-Code)');
  await page.locator('#guide-result h3 a').click();
  await expect(page.locator('#course-requirements')).not.toBeEmpty();
  await expect(page.locator('#course-notfor')).toContainText('programação');
});

test('Painel do aluno conta matrículas reais e retoma o curso pelo atalho', async ({ page, app }) => {
  await enter(page, app, 'student', app.student);
  await expect(page.locator('#navCoursesCount')).toBeHidden();
  await expect(page.locator('#homeCourses')).toContainText('Nenhuma matrícula ainda');
  // O pagamento de teste é ferramenta interna: só aparece com ?qa=1 (em Minha conta).
  await expect(page.locator('#qaCheckout')).toBeHidden();
  await page.goto(app.origin + '/student?qa=1');
  await page.getByRole('button', { name: /Gerar Pix de teste/ }).click();
  await expect(page.locator('#paymentCode')).toBeVisible();
  expect((await app.confirm()).status).toBe(204);
  await page.getByRole('button', { name: 'Consultar pagamento', exact: true }).click();
  await expect(page.locator('#navCoursesCount')).toHaveText('1');
  await page.getByRole('navigation', { name: 'Seções da Área do Aluno' }).getByRole('link', { name: /^Cursos/ }).click();
  const card = page.locator('.course-card').filter({ hasText: 'Planilhas para o trabalho' });
  await card.getByRole('button', { name: /Abrir curso|Iniciar curso/ }).click();
  await expect(page.locator('#lesson')).toBeVisible();
  await studentLogout(page);
  await expect(page).toHaveURL(app.origin + '/');
  await expect(page.locator('.site-header').getByRole('link', { name: 'Área do Aluno' })).toBeVisible();
  await expect(page.locator('#lesson')).toHaveCount(0);
});

test('Endereço inexistente responde 404 com caminhos de saída', async ({ page, app }) => {
  const response = await page.goto(app.origin + '/pagina-que-nao-existe');
  expect(response.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Página não encontrada');
  await page.locator('main').getByRole('link', { name: 'Ver os cursos' }).click();
  await expect(page.locator('#courses article')).toHaveCount(10);
  await expect(page.locator('#courses article img.cover')).toHaveCount(10);
});

test('Sem rolagem horizontal de 320 px a 1920 px nas páginas principais', async ({ page, app }) => {
  for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/cursos', '/combos', '/carrinho', '/cursos/excel-avancado', '/sobre', '/como-funciona', '/avaliacoes', '/duvidas', '/termos', '/checkout?versao=x', '/cadastro', '/entrar', '/recuperar-senha']) {
      await page.goto(app.origin + path);
      await expect(page.locator('h1')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} em ${width}px`).toBe(true);
    }
  }
});

test('Pesquisa do cabeçalho leva ao catálogo já filtrado e com endereço compartilhável', async ({ page, app }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(app.origin + '/sobre');
  await page.getByRole('searchbox', { name: 'Pesquisar cursos' }).fill('tabela dinamica');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(app.origin + '/cursos?q=tabela+dinamica');
  await expect(page.locator('#search')).toHaveValue('tabela dinamica');
  await expect(page.locator('#courses article')).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.origin + '/');
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('searchbox', { name: 'Pesquisar cursos' })).toBeVisible();
});

test('Central de Suporte: copiar o e-mail confirma na tela, inclusive quando o navegador bloqueia a área de transferência', async ({ page, app, browserName, context }) => {
  // A leitura da área de transferência para conferir a cópia só é permitida ao Chromium de teste.
  test.skip(browserName !== 'chromium', 'Conferência da área de transferência disponível só no Chromium de teste');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: app.origin });
  await page.goto(app.origin + '/contato');
  const card = page.locator('.support-card').first();
  const copy = card.getByRole('button', { name: 'Copiar endereço' });
  await copy.click();
  await expect(card.locator('.copy-status')).toHaveText('Endereço copiado: suporteNeXo@outlook.com');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('suporteNeXo@outlook.com');
  // Sem a API de área de transferência, a cópia por seleção assume no mesmo clique e o foco volta ao botão.
  await page.evaluate(() => navigator.clipboard.writeText('outro texto'));
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('bloqueado')); });
  await expect(copy).toHaveText('Copiar endereço', { timeout: 5000 });
  await copy.click();
  await expect(card.locator('.copy-status')).toHaveText('Endereço copiado: suporteNeXo@outlook.com');
  await expect(copy).toBeFocused();
  await expect(page.locator('textarea[aria-hidden="true"]')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('suporteNeXo@outlook.com');
});
