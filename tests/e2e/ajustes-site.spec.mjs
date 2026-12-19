import { test, expect } from './fixture.mjs';
import { openCatalog } from './catalogo.mjs';

// Ajustes do site de captação e vendas (itens 02 a 06 e 09 a 17). O item 01 ("Comprar" sem sair da página) está em
// combos.spec.mjs e os itens 07 e 08 (avaliações dos alunos) em avaliacoes-alunos.spec.mjs.
const WIDTHS = [360, 390, 768, 1366, 1920];
const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const bottoms = (page, selector) => page.locator(selector).evaluateAll(list => list.map(n => Math.round(n.getBoundingClientRect().bottom)));
const rgb = (page, selector, prop = 'color') => page.locator(selector).first().evaluate((n, p) => getComputedStyle(n)[p], prop);

test('Página inicial: catálogo sem atalho redundante, benefícios, inclusões, encerramento e texto institucional só no rodapé', async ({ page, app }) => {
  openCatalog(app);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(app.origin + '/');
  // 02: sem "Ver catálogo completo"; a âncora, o catálogo e o botão do topo continuam.
  await expect(page.getByRole('link', { name: /Ver catálogo completo/ })).toHaveCount(0);
  await expect(page.locator('#catalogo h2')).toHaveText('Escolha seu próximo curso');
  await expect(page.locator('#vitrine article.course')).toHaveCount(10);
  await expect(page.getByRole('link', { name: /Explorar os cursos/ })).toHaveAttribute('href', '#catalogo');
  // 05: nenhum aviso de validação pedagógica.
  await expect(page.getByText(/validação pedagógica/i)).toHaveCount(0);
  await expect(page.locator('.pedagogy-all, .pedagogy-note, .pedagogy, #vitrine-pedagogy')).toHaveCount(0);
  // 11: título e introdução à esquerda, seis benefícios à direita em duas colunas, com ícones de traço.
  const why = page.locator('.why');
  await expect(why.locator('h2')).toHaveText('Por que aprender com a NeXo');
  await expect(why.locator('.why-lead')).toHaveText('Aprenda com situações do trabalho e avance no seu ritmo.');
  await expect(why.locator('.why-list h3')).toHaveText(['Prática desde o início', 'Estudo no seu ritmo', 'Critérios claros', 'Novas tentativas', 'Certificado verificável', 'Pagamento único']);
  await expect(why.locator('.why-list p')).toHaveText(['Aplique o que aprender em tarefas do dia a dia.', 'Retome a aula de onde parou, no computador ou no celular.',
    'Consulte o programa e os requisitos de conclusão antes de se inscrever.', 'Revise o conteúdo e refaça a avaliação conforme as regras do curso.',
    'Compartilhe um certificado com código de autenticidade após a aprovação.', 'Pague uma vez via Pix, sem mensalidade.']);
  await expect(why.locator('.why-list svg')).toHaveCount(6);
  await expect(why.getByRole('link', { name: /Conheça a NeXo/ })).toHaveAttribute('href', '/sobre');
  expect(new Set(await why.locator('.why-list li').evaluateAll(list => list.map(n => Math.round(n.getBoundingClientRect().left)))).size).toBe(2);
  expect(await why.locator('.why-list li').first().evaluate(n => getComputedStyle(n).borderTopWidth + getComputedStyle(n).backgroundImage)).toBe('0pxnone');
  // 12: o cartão de Pix deu lugar ao de estudo no próprio ritmo; "Acesso vitalício" só entra depois de confirmado.
  const includes = page.locator('section:has(#inclui-titulo) .feature-grid h3');
  await expect(includes).toHaveText(['Carga horária por nível', 'Aprovação com 70%', 'Certificado digital', 'Estude no seu ritmo']);
  await expect(page.locator('[data-access="ritmo"] p')).toHaveText('Retome de onde parou e acompanhe seu progresso a cada aula.');
  await expect(page.getByText('Acesso vitalício')).toHaveCount(0);
  await expect(page.locator('.hero-price')).toContainText('Pagamento via Pix');
  // 13 (foto nova de 19/12): "Como funciona" com a foto enviada, recortada para a pessoa caber inteira; WebP com
  // dimensões declaradas, texto alternativo da cena e moldura na mesma proporção da foto (nada é cortado na tela).
  const photo = page.locator('#como-funciona .how-photo img');
  await expect(photo).toHaveAttribute('src', '/assets/images/site/como-funciona-pessoa-960.webp');
  await expect(photo).toHaveAttribute('width', '960');
  await expect(photo).toHaveAttribute('height', '843');
  await expect(photo).toHaveAttribute('alt', /Mulher de cabelos cacheados.*mão no queixo/);
  await photo.scrollIntoViewIfNeeded();
  await expect.poll(() => photo.evaluate(n => n.complete && n.naturalWidth)).toBeGreaterThan(400);
  const frame = await page.locator('#como-funciona .how-photo').boundingBox();
  expect(Math.abs(frame.width / frame.height - 960 / 843)).toBeLessThan(0.02);
  await expect(page.locator('#como-funciona .how-steps li')).toHaveCount(4);
  // 15: encerramento em duas áreas, com três capas (uma de cada área) e duas ações de mesma altura que não iniciam compra.
  const closing = page.locator('.closing');
  await expect(closing.locator('h2')).toHaveText('Comece a aprender hoje');
  await expect(closing.locator('p').first()).toHaveText('Quer organizar melhor suas planilhas, automatizar tarefas ou se preparar para uma entrevista? Escolha um curso para dar o primeiro passo.');
  const primary = closing.getByRole('link', { name: 'Ver os cursos' }), secondary = closing.getByRole('link', { name: 'Montar meu combo' });
  await expect(primary).toHaveAttribute('href', '/cursos');
  await expect(secondary).toHaveAttribute('href', '/combos');
  expect((await primary.boundingBox()).height).toBe((await secondary.boundingBox()).height);
  expect(await rgb(page, '.closing .btn-solid', 'backgroundColor')).toBe('rgb(255, 255, 255)');
  await expect(closing.locator('.closing-covers img')).toHaveCount(3);
  expect(await closing.locator('.closing-covers a').evaluateAll(list => list.map(a => a.getAttribute('href')))).toEqual(['/cursos/excel-intermediario', '/cursos/automacoes-sem-codigo', '/cursos/curriculo-linkedin-entrevistas-ia']);
  for (const img of await closing.locator('.closing-covers img').all()) expect((await img.boundingBox()).width).toBeGreaterThan(200);
  await expect(closing.locator('[data-buy], button')).toHaveCount(0);
  // 16 (pedido de 19/12): o bloco "A NeXo Cursos" saiu da página, e o slogan, o texto "Acreditamos..." e o trecho
  // "com certificado de conclusão verificável" saíram do rodapé. "Institucional" fica só com os links.
  await expect(page.locator('.manifest, #nexo-titulo')).toHaveCount(0);
  const slogan = 'Conhecimento que transforma. Educação que conecta você ao futuro.';
  const about = 'Acreditamos que a educação é uma das ferramentas mais poderosas para transformar vidas, ampliar oportunidades e construir novos caminhos.';
  await expect(page.getByText(slogan)).toHaveCount(0);
  await expect(page.getByText(about)).toHaveCount(0);
  const footer = page.locator('.site-footer');
  await expect(footer.locator('.foot-about h2')).toHaveText('Institucional');
  await expect(footer.locator('.slogan, .about')).toHaveCount(0);
  await expect(footer.locator('.legal')).toContainText('Cursos online para desenvolver competências profissionais.');
  await expect(footer.locator('.legal')).not.toContainText('certificado de conclusão verificável');
  await expect(footer.locator('.foot-about').getByRole('link')).toHaveText(['Sobre a NeXo', 'Como Funciona', 'Avaliações', 'Dúvidas']);
  await expect(footer.getByRole('link', { name: 'suporteNeXo@outlook.com' })).toHaveAttribute('href', 'mailto:suporteNeXo@outlook.com');
  await expect(footer.locator('.brand svg')).toBeVisible();
  // 17: links do rodapé mudam só a cor, em cerca de 180 ms, sem sublinhado nem deslocamento; foco visível.
  const link = footer.getByRole('link', { name: 'Todos os cursos' });
  const place = () => link.evaluate(n => [n.offsetLeft, n.offsetTop, n.offsetWidth, n.offsetHeight, getComputedStyle(n).fontSize, getComputedStyle(n).fontWeight, getComputedStyle(n).transform]);
  const before = await place();
  expect(await link.evaluate(n => getComputedStyle(n).transitionDuration)).toBe('0.18s');
  expect(await link.evaluate(n => getComputedStyle(n).transitionProperty)).toBe('color');
  await link.hover();
  await expect.poll(() => link.evaluate(n => getComputedStyle(n).color)).toBe('rgb(47, 211, 223)');
  expect(await link.evaluate(n => getComputedStyle(n).textDecorationLine)).toBe('none');
  expect(await place()).toEqual(before);
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  expect(await link.evaluate(n => getComputedStyle(n).outlineStyle + ' ' + getComputedStyle(n).outlineWidth)).toBe('solid 2px');
  // A regra fica restrita ao rodapé: os links do menu não usam a mesma transição.
  expect(await page.locator('#site-nav a').first().evaluate(n => getComputedStyle(n).transitionDuration)).not.toBe('0.18s');
  // 14: fundo contínuo. Nenhuma seção troca a cor de base nem usa faixa com borda; contraste suave só nas avaliações e no encerramento.
  const base = await rgb(page, 'body', 'backgroundColor');
  const sections = await page.locator('main > section').evaluateAll(list => list.map(s => ({ id: s.id || s.className, color: getComputedStyle(s).backgroundColor, image: getComputedStyle(s).backgroundImage,
    border: getComputedStyle(s).borderTopWidth + getComputedStyle(s).borderBottomWidth })));
  for (const s of sections) {
    expect(['rgba(0, 0, 0, 0)', base], s.id).toContain(s.color);
    expect(s.border, s.id).toBe('0px0px');
    if (!/avaliacoes-home|closing|hero/.test(s.id)) expect(s.image, s.id).toBe('none');
  }
  for (const id of ['#avaliacoes-home', '.closing']) expect(await rgb(page, id, 'backgroundImage')).toMatch(/^linear-gradient\(rgb\(5, 11, 18\).*rgb\(5, 11, 18\)( 100%)?\)$/);
  expect(await rgb(page, '.site-footer', 'backgroundColor')).toBe(base);
});

test('Monte seu combo e combos recomendados: alinhamento, caixa de seleção, linha clicável e bordas iguais', async ({ page, app }) => {
  openCatalog(app);
  for (const path of ['/', '/combos']) {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(app.origin + path);
    const scope = path === '/' ? '[data-builder="home"]' : '[data-builder="combos"]';
    const builder = page.locator(scope);
    // 03: "Escolher" e "Selecionada" na mesma linha de base nos três cartões, antes e depois de escolher.
    expect(new Set(await bottoms(page, scope + ' .mod-pick')).size, path).toBe(1);
    await builder.locator('.mod-card[data-mod="2"]').click();
    expect(new Set(await bottoms(page, scope + ' .mod-pick')).size, path).toBe(1);
    await expect(builder.locator('.mod-card[data-mod="2"] .when-on')).toBeVisible();
    // Caixa de seleção visível, com área de toque de 44 × 44 e centralizada em relação à capa e ao texto.
    const row = builder.locator('.pick-list li').first();
    const hit = await row.locator('.pick-check').boundingBox(), box = await row.locator('.pick-box').boundingBox(), thumb = await row.locator('.thumb').boundingBox(), line = await row.boundingBox();
    expect(Math.min(hit.width, hit.height), path).toBeGreaterThanOrEqual(44);
    expect(Math.min(box.width, box.height), path).toBeGreaterThanOrEqual(22);
    expect(Math.abs((box.y + box.height / 2) - (thumb.y + thumb.height / 2)), path).toBeLessThanOrEqual(1.5);
    expect(Math.abs((box.y + box.height / 2) - (line.y + line.height / 2)), path).toBeLessThanOrEqual(1.5);
    expect(await row.locator('.pick-box').evaluate(n => getComputedStyle(n).borderTopWidth + ' ' + getComputedStyle(n).borderTopStyle), path).toBe('2px solid');
    // Marcar e desmarcar pelo rótulo (texto e capa) e pela borda da linha; o contador acompanha.
    const input = row.getByRole('checkbox');
    await row.locator('.pick-text strong').click();
    await expect(builder.locator('.pick-list li').first().getByRole('checkbox')).toBeChecked();
    await expect(builder.locator('[data-builder-status]')).toContainText('Você selecionou 1 de 2 cursos.');
    await builder.locator('.pick-list li').first().locator('.thumb').click();
    await expect(builder.locator('.pick-list li').first().getByRole('checkbox')).not.toBeChecked();
    const first = builder.locator('.pick-list li').first(), edge = await first.boundingBox();
    // Clique na borda direita da linha, à meia altura (fora do canto arredondado, que não pertence à linha).
    await first.click({ position: { x: edge.width - 5, y: Math.round(edge.height / 2) } });
    await expect(builder.locator('.pick-list li').first().getByRole('checkbox')).toBeChecked();
    await expect(builder.locator('.pick-list li.picked')).toHaveCount(1);
    await expect(input).toHaveCount(1);
    // O filtro por área preserva a escolha; "Ver curso" abre os detalhes sem mexer na seleção.
    await builder.getByRole('button', { name: 'Carreira', exact: true }).click();
    await builder.getByRole('button', { name: 'Todas', exact: true }).click();
    await expect(builder.locator('.pick-list li.picked')).toHaveCount(1);
    await builder.locator('.pick-list li').first().getByRole('link', { name: /^Ver curso/ }).click();
    await expect(page).toHaveURL(app.origin + '/cursos/ia-do-zero-na-pratica');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nexo-carrinho')).items.map(i => i.slug))).toEqual(['ia-do-zero-na-pratica']);
    await page.evaluate(() => window.NEXO_CART.clear());
    // 04: bordas finas, contínuas e iguais nos quatro lados de todos os cartões; preço, economia e botão pela base.
    await page.goto(app.origin + path);
    const cards = page.locator('#presets .preset');
    await expect(cards.first()).toBeVisible();
    const styles = await cards.evaluateAll(list => list.map(n => { const s = getComputedStyle(n);
      return [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth, s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor,
        s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius, s.borderTopStyle].join('|'); }));
    expect(new Set(styles).size, path).toBe(1);
    expect(styles[0], path).toBe(['1px', '1px', '1px', '1px', ...Array(4).fill('rgb(42, 70, 96)'), ...Array(4).fill('18px'), 'solid'].join('|'));
    const n = await cards.count(), perRow = path === '/' ? 3 : Math.min(3, n);
    const buttons = await bottoms(page, '#presets .preset .btn'), prices = await bottoms(page, '#presets .preset-price'), saves = await bottoms(page, '#presets .preset-save');
    for (const list of [buttons, prices, saves]) expect(new Set(list.slice(0, perRow)).size, path).toBe(1);
    // Passar o mouse, focar e escolher não mudam as dimensões do cartão.
    const dims = () => cards.first().evaluate(n => [n.offsetWidth, n.offsetHeight, n.offsetLeft, n.offsetTop]);
    const size = await cards.first().boundingBox(), fixed = await dims();
    await cards.first().hover();
    expect(await dims(), path).toEqual(fixed);
    await cards.first().getByRole('button', { name: 'Escolher este combo' }).focus();
    expect(await dims(), path).toEqual(fixed);
    await cards.first().getByRole('button', { name: 'Escolher este combo' }).click();
    await expect(cards.first()).toHaveClass(/selected/);
    await expect(cards.first().getByRole('button', { name: 'Combo escolhido' })).toHaveAttribute('aria-pressed', 'true');
    const after = await cards.first().boundingBox();
    // Mesmo tamanho (a comparação tolera só o ruído de ponto flutuante da medida, bem abaixo de um centésimo de pixel).
    expect(Math.abs(after.width - size.width), path).toBeLessThan(0.01);
    expect(Math.abs(after.height - size.height), path).toBeLessThan(0.01);
    await page.evaluate(() => window.NEXO_CART.clear());
    // No celular, o resumo vem depois da lista e a barra do montador não cobre o último curso.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(app.origin + path);
    await page.locator(scope + ' .mod-card[data-mod="2"]').click();
    await page.locator(scope + ' .pick-list li').first().getByRole('checkbox').check();
    // As duas caixas são lidas no mesmo instante (a página pode estar rolando).
    const order = await page.locator(scope).evaluate(node => ({ listBottom: node.querySelector('.pick-list').getBoundingClientRect().bottom, sumTop: node.querySelector('[data-builder-sum]').getBoundingClientRect().top }));
    expect(order.sumTop, path).toBeGreaterThanOrEqual(order.listBottom);
    expect(await page.locator(scope + ' [data-builder-sum]').evaluate(n => getComputedStyle(n).position), path).toBe('static');
    await page.locator(scope + ' .pick-list li').last().scrollIntoViewIfNeeded();
    await page.evaluate(() => scrollBy(0, 200));
    await expect(page.locator('#cart-bar')).toBeVisible();
    expect(parseFloat(await rgb(page, 'body', 'paddingBottom')), path).toBeGreaterThanOrEqual((await page.locator('#cart-bar').boundingBox()).height);
    await page.evaluate(() => window.NEXO_CART.clear());
  }
});

test('Prévia do certificado: desenho do documento emitido, marca "Exemplo" proporcional e dados do curso da página', async ({ page, app }) => {
  openCatalog(app);
  // Os dois cursos são iniciantes: 20 horas (carga por nível desde 19/12/2026).
  for (const [path, course, hours] of [['/', 'IA do Zero na Prática', 20], ['/cursos/curriculo-linkedin-entrevistas-ia', 'Currículo, LinkedIn e Entrevistas com IA', 20], ['/sobre', 'IA do Zero na Prática', 20]]) {
    for (const width of [360, 1366]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(app.origin + path);
      const doc = page.locator('svg[data-cert-doc]');
      await expect(doc).toHaveCount(1);
      await doc.scrollIntoViewIfNeeded();
      await expect(doc).toHaveAttribute('role', 'img');
      await expect(doc).toHaveAttribute('aria-label', new RegExp('Exemplo de certificado.*curso ' + course.replace(/[,]/g, '.') + '.*' + hours + ' horas.*sem validade'));
      for (const text of ['NeXo Cursos', 'CERTIFICADO DE CONCLUSÃO', 'A NeXo Cursos certifica que', 'CPF 000.000.000-00', 'com carga horária de ' + hours + ' horas', 'CONCLUÍDO', 'Verificação de autenticidade', 'NX-0000-0000'])
        await expect(doc).toContainText(text);
      expect((await doc.locator('[data-cert-course]').textContent() + ' ' + await doc.locator('[data-cert-course2]').textContent()).trim()).toBe(course);
      // A marca fica em diagonal, centralizada, e ocupa a mesma proporção do documento em qualquer largura.
      const mark = doc.locator('.cert-mark');
      await expect(mark).toHaveText('Exemplo');
      await expect(mark).toHaveAttribute('transform', 'rotate(-24 421 297)');
      // Geometria lida de uma vez, do próprio desenho (caixa do texto levada à tela pela matriz do SVG): a mesma conta em
      // todos os navegadores, sem depender de como cada um informa a caixa de um texto girado.
      const { d, m } = await mark.evaluate(node => {
        const box = node.getBBox(), ctm = node.getScreenCTM(), svg = node.ownerSVGElement.getBoundingClientRect();
        const at = (x, y) => [ctm.a * x + ctm.c * y + ctm.e, ctm.b * x + ctm.d * y + ctm.f];
        const corners = [at(box.x, box.y), at(box.x + box.width, box.y), at(box.x, box.y + box.height), at(box.x + box.width, box.y + box.height)];
        const xs = corners.map(c => c[0]), ys = corners.map(c => c[1]);
        return { d: { x: svg.x, y: svg.y, width: svg.width, height: svg.height },
          m: { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) } };
      });
      expect(d.width / d.height).toBeCloseTo(842 / 595, 1);
      expect(m.width / d.width).toBeGreaterThan(0.6);
      expect(m.width / d.width).toBeLessThan(0.95);
      expect(Math.abs((m.x + m.width / 2) - (d.x + d.width / 2)) / d.width).toBeLessThan(0.04);
      expect(Math.abs((m.y + m.height / 2) - (d.y + d.height / 2)) / d.height).toBeLessThan(0.06);
      expect(Number(await mark.getAttribute('fill-opacity'))).toBeLessThanOrEqual(0.2);
      await expect(page.locator('.cert-sample figcaption')).toContainText('código sem validade');
      await expect(page.getByText('Modelo ilustrativo')).toHaveCount(0);
    }
  }
  // O código da prévia nunca existe: a verificação pública responde que não encontrou.
  expect((await page.request.get(app.origin + '/api/v1/certificates/code/NX-0000-0000')).status()).toBe(404);
});

test('Trilha da área em cartões: IA, Carreira e Excel, com etapa atual, próximo passo e fim da trilha', async ({ page, app }) => {
  openCatalog(app);
  const TRAILS = {
    'automacoes-sem-codigo': [['IA do Zero na Prática', 'Conhecer curso', 'Aprenda a fazer pedidos claros à IA e a conferir as respostas antes de usá-las no trabalho.'],
      ['Automações Sem Código (No-Code)', 'Você está aqui', 'Agora que você já sabe orientar a IA, conecte ferramentas para reduzir tarefas repetitivas.'],
      ['Criando seu Próprio Assistente de Trabalho', 'Próximo passo', 'Reúna as instruções que você usa com frequência em um assistente voltado à sua rotina.']],
    'de-clt-a-prestador-de-servicos': [['Rota de Transição de Carreira', 'Conhecer curso', 'Defina para onde quer ir'], ['Currículo, LinkedIn e Entrevistas com IA', 'Conhecer curso', 'Com a direção definida'],
      ['Plano de Promoção e Comunicação Executiva', 'Conhecer curso', 'Já na função'], ['De CLT a Prestador de Serviços / Consultor', 'Você está aqui', 'Se o próximo passo for atuar por conta própria']],
    'excel-basico': [['Excel Básico — Domínio da Rotina sem Medo de Errar', 'Você está aqui', 'Comece pelo primeiro arquivo'],
      ['Excel Intermediário — Análise de Dados e Produtividade Corporativa', 'Próximo passo', 'Com a base pronta'], ['Excel Avançado — Automação, Modelagem e Dashboards Executivos', 'Conhecer curso', 'Automatize rotinas']]
  };
  for (const [slug, steps] of Object.entries(TRAILS)) {
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(app.origin + '/cursos/' + slug);
    const items = page.locator('#trail > li.trail-step');
    await expect(items).toHaveCount(steps.length);
    for (const [i, [title, tag, why]] of steps.entries()) {
      const item = items.nth(i);
      await expect(item.locator('h3')).toHaveText(title);
      await expect(item.locator('.trail-why')).toContainText(why);
      await expect(item.locator('.trail-n')).toHaveText(String(i + 1));
      await expect(item.locator('.trail-meta')).toContainText(/Iniciante|Intermediário|Avançado/);
      await expect(item.locator('img.cover')).toBeVisible();
      if (tag === 'Você está aqui') { await expect(item).toHaveAttribute('aria-current', 'step'); await expect(item.locator('.trail-tag')).toHaveText('Você está aqui'); await expect(item.locator('a')).toHaveCount(0); }
      else if (tag === 'Próximo passo') { await expect(item.locator('.trail-tag')).toHaveText('Próximo passo'); await expect(item.getByRole('link', { name: /^Ver o próximo passo/ })).toBeVisible(); }
      else { await expect(item.locator('.trail-tag')).toHaveCount(0); await expect(item.getByRole('link', { name: /^Conhecer curso/ })).toHaveAttribute('href', /^\/cursos\//); }
    }
    await expect(page.locator('#trail .trail-tag.here')).toHaveCount(1);
    // Na última etapa não há "Próximo passo".
    await expect(page.locator('#trail .trail-tag:not(.here)')).toHaveCount(steps.at(-1)[1] === 'Você está aqui' ? 0 : 1);
    if (steps.at(-1)[1] === 'Você está aqui') await expect(page.locator('#trail-note')).toContainText('última etapa da trilha');
    // "Você também pode gostar" não repete os cursos da trilha.
    const trail = await items.locator('h3').allTextContents(), related = await page.locator('#related li > a:not(.cover-link)').allTextContents();
    expect(related.length).toBe(4);
    expect(related.filter(t => trail.includes(t))).toEqual([]);
    expect(new Set(await items.evaluateAll(list => list.map(n => Math.round(n.getBoundingClientRect().top)))).size).toBe(1);
    // No celular, a sequência é vertical.
    await page.setViewportSize({ width: 390, height: 844 });
    const tops = await items.evaluateAll(list => list.map(n => Math.round(n.getBoundingClientRect().top)));
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(steps.length);
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  }
});

test('Indicação de curso: as nove combinações mostram capa, título, descrição, motivo e link do mesmo curso', async ({ page, app }) => {
  // Nove percursos completos em sequência: no CI carregado o Firefox passa dos 30 s padrão.
  test.setTimeout(90000);
  openCatalog(app);
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(app.origin + '/');
  const requests = [];
  page.on('request', r => { if (r.method() !== 'GET') requests.push(r.url()); });
  const EXPECTED = {
    'Usar IA no meu trabalho': { 'Estou começando': 'ia-do-zero-na-pratica', 'Já uso no dia a dia': 'automacoes-sem-codigo', 'Quero ir além do que já faço': 'automacoes-sem-codigo' },
    'Mudar ou crescer na carreira': { 'Estou começando': 'rota-de-transicao-de-carreira', 'Já uso no dia a dia': 'promocao-e-comunicacao-executiva', 'Quero ir além do que já faço': 'promocao-e-comunicacao-executiva' },
    'Dominar planilhas': { 'Estou começando': 'excel-basico', 'Já uso no dia a dia': 'excel-intermediario', 'Quero ir além do que já faço': 'excel-avancado' }
  };
  const titles = await page.evaluate(() => Object.fromEntries(window.NEXO_CATALOG.map(c => [c.slug, c.title])));
  const reasons = new Set();
  for (const [goal, levels] of Object.entries(EXPECTED)) {
    for (const [level, slug] of Object.entries(levels)) {
      await page.getByLabel(goal, { exact: true }).check();
      await page.getByLabel(level, { exact: true }).check();
      await page.getByRole('button', { name: /Ver indicação/ }).click();
      const card = page.locator('#guide-result .guide-card');
      await expect(card).toHaveCount(1);
      await expect(card).toHaveAttribute('data-slug', slug);
      await expect(card.locator('h3')).toHaveText(titles[slug]);
      await expect(card.locator('h3 a')).toHaveAttribute('href', '/cursos/' + slug);
      await expect(card.locator('.guide-card-cover a')).toHaveAttribute('href', '/cursos/' + slug);
      await expect(card.locator('.guide-card-cover img')).toHaveAttribute('src', new RegExp('/' + slug + '/'));
      await expect(card.getByRole('link', { name: 'Conhecer o curso' })).toHaveAttribute('href', '/cursos/' + slug);
      await expect(card.locator('.guide-card-desc')).toHaveText(/^Aprenda /);
      await expect(card.locator('.guide-card-why strong')).toHaveText('Por que este curso');
      const why = await card.locator('.guide-card-why p').textContent();
      expect(why.length).toBeGreaterThan(60);
      expect(why).toMatch(level === 'Estou começando' ? /^Como você está começando/ : level === 'Já uso no dia a dia' ? /^Como você já/ : /^Para ir além/);
      reasons.add(why);
      await expect(card).toBeInViewport();
    }
  }
  expect(reasons.size, 'um motivo próprio para cada combinação').toBe(9);
  // Referência do pedido: "Dominar planilhas" + "Já uso no dia a dia".
  await page.getByLabel('Dominar planilhas', { exact: true }).check();
  await page.getByLabel('Já uso no dia a dia', { exact: true }).check();
  await page.getByRole('button', { name: /Ver indicação/ }).click();
  const card = page.locator('#guide-result .guide-card');
  await expect(card.locator('h3')).toHaveText('Excel Intermediário — Análise de Dados e Produtividade Corporativa');
  await expect(card.locator('.guide-card-desc')).toHaveText('Aprenda a cruzar informações com PROCX, resumir dados em tabelas dinâmicas e apresentar resultados em gráficos.');
  await expect(card.locator('.guide-card-why p')).toHaveText('Como você já usa planilhas no dia a dia, o próximo passo é transformar listas de dados em relatórios que ajudem a tomar decisões.');
  // Capa ao lado do texto em tela ampla; "Refazer indicação" limpa o resultado e as respostas.
  const side = await card.evaluate(node => ({ coverRight: node.querySelector('.guide-card-cover').getBoundingClientRect().right, bodyLeft: node.querySelector('.guide-card-body').getBoundingClientRect().left }));
  expect(side.coverRight).toBeLessThanOrEqual(side.bodyLeft);
  await card.getByRole('button', { name: 'Refazer indicação' }).click();
  await expect(page.locator('#guide-result')).toBeHidden();
  await expect(page.locator('#guide-result .guide-card')).toHaveCount(0);
  await expect(page.getByLabel('Dominar planilhas', { exact: true })).not.toBeChecked();
  await expect(page.locator('#guide input[name="goal"]').first()).toBeFocused();
  expect(requests, 'as respostas são processadas no navegador, sem envio').toEqual([]);
  // No celular, os elementos ficam empilhados e o começo do resultado fica à vista.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel('Usar IA no meu trabalho', { exact: true }).check();
  await page.getByLabel('Estou começando', { exact: true }).check();
  await page.getByRole('button', { name: /Ver indicação/ }).click();
  const mobile = page.locator('#guide-result .guide-card');
  await expect(mobile.locator('.guide-card-cover')).toBeInViewport();
  // As duas caixas são lidas no mesmo instante (a página ainda pode estar rolando até o resultado).
  const stacked = await mobile.evaluate(card => ({ coverBottom: card.querySelector('.guide-card-cover').getBoundingClientRect().bottom,
    bodyTop: card.querySelector('.guide-card-body').getBoundingClientRect().top }));
  expect(stacked.bodyTop).toBeGreaterThanOrEqual(stacked.coverBottom);
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});

for (const width of WIDTHS) {
  test(`Layout em ${width} px: páginas de venda sem rolagem horizontal, carrinho no cabeçalho e espaçamento das seções`, async ({ page, app }) => {
    openCatalog(app);
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['/', '/cursos', '/combos', '/cursos/excel-intermediario', '/cursos/de-clt-a-prestador-de-servicos', '/carrinho', '/avaliacoes', '/sobre', '/como-funciona']) {
      await page.goto(app.origin + path);
      await page.waitForLoadState('networkidle');
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
      // Carrinho sempre visível no cabeçalho, com a Área do Aluno; a busca fica no cabeçalho ou no menu.
      const cart = page.locator('#cart-link');
      await expect(cart, path).toBeVisible();
      await expect(cart, path).toHaveAttribute('aria-label', 'Carrinho vazio');
      const box = await cart.boundingBox();
      expect(Math.min(box.width, box.height), path).toBeGreaterThanOrEqual(40);
      expect(box.x + box.width, path).toBeLessThanOrEqual(width);
      await expect(page.locator('.site-header').getByRole('link', { name: 'Área do Aluno' }), path).toBeVisible();
      if (width > 1120) await expect(page.locator('#site-q'), path).toBeVisible();
      else { await page.locator('.menu-toggle').click(); await expect(page.locator('#site-q-menu'), path).toBeVisible(); await page.keyboard.press('Escape'); }
    }
    // Espaçamento vertical das seções: 64 a 88 px no computador e 36 a 52 px no celular.
    await page.goto(app.origin + '/');
    const pad = parseFloat(await page.locator('section:has(#por-que-titulo)').evaluate(n => getComputedStyle(n).paddingTop));
    if (width >= 1366) { expect(pad).toBeGreaterThanOrEqual(64); expect(pad).toBeLessThanOrEqual(88); }
    if (width <= 390) { expect(pad).toBeGreaterThanOrEqual(36); expect(pad).toBeLessThanOrEqual(52); }
    // No celular o encerramento prioriza a mensagem e os botões, em uma coluna; a composição de capas sai.
    const closing = page.locator('.closing');
    if (width <= 768) {
      await expect(closing.locator('.closing-covers')).toBeHidden();
      const a = await closing.getByRole('link', { name: 'Ver os cursos' }).boundingBox(), b = await closing.getByRole('link', { name: 'Montar meu combo' }).boundingBox();
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height + 10);
      expect(a.height).toBe(b.height);
    } else await expect(closing.locator('.closing-covers img').first()).toBeVisible();
  });
}

test('Movimento reduzido: avisos e realces sem animação', async ({ browser, app }) => {
  openCatalog(app);
  const context = await browser.newContext({ ignoreHTTPSErrors: true, reducedMotion: 'reduce', viewport: { width: 1366, height: 900 } });
  const page = await context.newPage();
  await page.goto(app.origin + '/cursos');
  await page.getByRole('button', { name: 'Comprar: IA do Zero na Prática' }).click();
  await expect(page.locator('#cart-note')).toBeVisible();
  expect(await page.locator('#cart-note').evaluate(n => getComputedStyle(n).animationName)).toBe('none');
  expect(parseFloat(await page.locator('.site-footer a').first().evaluate(n => getComputedStyle(n).transitionDuration))).toBeLessThanOrEqual(0.001);
  await context.close();
});
