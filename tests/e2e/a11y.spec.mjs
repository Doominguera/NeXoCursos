import AxeBuilder from '@axe-core/playwright';
import { test, expect, enter, openPanel } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
async function audit(page, label) {
  // O contraste é medido no estado final: as transições e animações de entrada são levadas ao fim de uma vez (o fundo
  // da página inicial se move por 18 segundos, e esperar por ele deixava o teste a poucos segundos do limite).
  await page.evaluate(() => Promise.all(document.getAnimations().map(a => {
    try { a.finish(); } catch { return null; } // animação sem fim (indicador pulsante): segue como está
    return a.finished.catch(() => null);
  })));
  const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
  const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${label}: ${v.id} (${v.impact}) em ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  expect(serious, serious.join('\n')).toEqual([]);
}

for (const path of ['/', '/cursos', '/combos', '/carrinho', '/cursos/excel-avancado', '/curso?c=excel-avancado', '/sobre', '/como-funciona', '/avaliacoes', '/duvidas',
  '/contato', '/privacidade', '/termos', '/certificado', '/aluno', '/gestao', '/inexistente',
  '/entrar', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/confirmar-email', '/checkout?versao=x', '/acesso-homologacao']) {
  test(`Acessibilidade WCAG 2.2 AA sem falhas graves em ${path}`, async ({ page, app }) => {
    await page.goto(app.origin + path);
    // Sem sessão, a Área do Aluno e a Administração levam à entrada; endereços antigos redirecionam. A auditoria é feita
    // na página final, depois do redirecionamento.
    if (['/aluno', '/gestao'].includes(path)) await page.waitForURL(url => url.pathname === '/entrar');
    if (['/confirmar-email', '/acesso-homologacao'].includes(path)) await page.waitForURL(url => url.pathname === '/entrar');
    await page.waitForLoadState('load');
    await expect(page.locator('h1')).toBeVisible();
    await audit(page, path);
  });
}

test('Acessibilidade do montador de combo, do carrinho e do botão Comprar', async ({ page, app }) => {
  openCatalog(app);
  await page.goto(app.origin + '/combos');
  const builder = page.locator('[data-builder="combos"]');
  await page.locator('#mod-3').click();
  await builder.getByRole('checkbox', { name: /IA do Zero na Prática/ }).check();
  await builder.getByRole('checkbox', { name: /Excel Básico/ }).check();
  await expect(builder.locator('[data-builder-status]')).toHaveText('Você selecionou 2 de 3 cursos. Escolha mais 1 curso para continuar.');
  await audit(page, 'combo montado');
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Comprar: Rota de Transição de Carreira' }).click();
  // "Comprar" mantém o visitante no catálogo: aviso discreto, botão "No carrinho" e contador no cabeçalho.
  await expect(page).toHaveURL(app.origin + '/cursos');
  await expect(page.locator('#cart-note')).toContainText('Curso adicionado ao carrinho.');
  await expect(page.getByRole('button', { name: 'No carrinho: Rota de Transição de Carreira' })).toBeVisible();
  await audit(page, 'catálogo com o aviso de inclusão');
  await page.getByRole('link', { name: /^Carrinho: 3 cursos/ }).click();
  await expect(page).toHaveURL(app.origin + '/carrinho');
  await expect(page.locator('#cart-summary .cart-items li')).toHaveCount(3);
  await audit(page, 'carrinho com cursos');
  await page.goto(app.origin + '/');
  await page.locator('#home-mod-2').click();
  await expect(page.locator('[data-builder="home"] [data-pick-area]')).toBeVisible();
  await audit(page, 'montador na página inicial');
});

test('Acessibilidade sem falhas graves com sessão do aluno e da gestão', async ({ page, app, browser, browserName }) => {
  await enter(page, app, 'aluno', app.student);
  await expect(page.locator('#sessionStatus')).toHaveText('Sessão ativa');
  await audit(page, 'aluno autenticado');
  const context = await browser.newContext({ locale: 'pt-BR' });
  const staff = await context.newPage();
  try {
    await enter(staff, app, 'gestao#cursos-ofertas', app.admin);
    await expect(staff.locator('#management')).toBeVisible();
    await audit(staff, 'gestão autenticada');
    await expect(staff.locator('#catalogRows tr')).toHaveCount(10);
    await staff.getByRole('button', { name: /^Editar Excel Avançado/ }).click();
    await expect(staff.locator('#catalogHistory')).toContainText('Sem alterações registradas.');
    await audit(staff, 'editor de ofertas');
    await openPanel(staff, 'Avaliações dos alunos');
    await staff.locator('#samplesCreate').click();
    await expect(staff.locator('#samplesStatus')).toContainText('avaliações sintéticas');
    // As amostras da gestão ficam na gestão: a vitrine pública mostra só avaliações reais aprovadas.
    await staff.goto(app.origin + '/avaliacoes?amostra=1');
    await expect(staff.locator('[data-reviews="page"][data-ready="1"]')).toBeVisible();
    await expect(staff.locator('.sample-banner, .rv-card')).toHaveCount(0);
    await expect(staff.locator('[data-reviews="page"] .rv-empty')).toHaveText('Ainda não há avaliações publicadas.');
    await audit(staff, 'avaliações dos alunos sem publicações');
  } finally { await context.close(); }
});

test('Acessibilidade da Área do Aluno: as nove telas, sala de aula, exercícios, avaliação, Meus dados e celular', async ({ page, app }) => {
  // Dezoito auditorias completas em sequência: no Firefox da CI passa dos 30 s padrão.
  test.setTimeout(90_000);
  const { randomUUID } = await import('node:crypto');
  const course = randomUUID(), version = randomUUID();
  app.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel (teste)');
  app.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
  app.sql.prepare("UPDATE catalog_courses SET version_id=? WHERE slug='excel-basico'").run(version);
  app.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), app.student.id, version);
  await enter(page, app, 'aluno', app.student);
  for (const [hash, title] of [['inicio', /^Olá/], ['cursos', 'Cursos'], ['favoritos', 'Favoritos'], ['trilhas', 'Excel Corporativo Completo'], ['agenda', 'Minha semana'],
    ['anotacoes', 'Anotações'], ['anotacoes/excel-basico/m1-l1', 'Interface e navegação'], ['exercicios', 'Exercícios'], ['certificados', 'Minhas conquistas'], ['evolucao', /Nível 1/],
    // Telas de 19/12/2026: compra na própria área, Minhas compras e a caixa de entrada com os avisos da equipe.
    ['loja', 'Comprar cursos'], ['compras', 'Minhas compras'], ['mensagens', 'Mensagens']]) {
    await page.goto(app.origin + '/aluno#' + hash);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await page.waitForTimeout(300);
    await audit(page, 'tela ' + hash);
  }
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
  await expect(page.getByRole('heading', { name: 'Interface e navegação', level: 1 })).toBeVisible();
  await audit(page, 'aula');
  await page.getByRole('tab', { name: /^Materiais/ }).click();
  await audit(page, 'materiais da aula');
  await page.getByRole('tab', { name: /^Anotações/ }).click();
  await audit(page, 'anotações da aula');
  await page.goto(app.origin + '/aluno#exercicios/excel-basico/m1');
  await page.locator('.ex-options button').first().click();
  await expect(page.locator('.ex-feedback')).toBeVisible();
  await audit(page, 'exercício com resposta');
  await page.goto(app.origin + '/aluno#curso/excel-basico/avaliacao');
  await expect(page.getByRole('heading', { name: 'Avaliação final', level: 1 })).toBeVisible();
  await audit(page, 'avaliação');
  await page.getByRole('link', { name: 'Voltar para Cursos' }).click();
  await page.goto(app.origin + '/aluno#dados');
  await expect(page.locator('#dados')).toBeVisible();
  await audit(page, 'Meus dados');
  await page.goto(app.origin + '/aluno#agenda');
  await page.locator('#agenda .hero').getByRole('button', { name: 'Agendar estudo' }).click();
  await audit(page, 'diálogo da agenda');
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(app.origin + '/aluno#curso/excel-basico/m1-l1');
  await expect(page.getByRole('heading', { name: 'Interface e navegação', level: 1 })).toBeVisible();
  await audit(page, 'aula no celular');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await audit(page, 'menu do celular');
});
