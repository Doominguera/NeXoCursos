// NeXo Cursos — comportamento das páginas públicas: menu, fileiras de cursos, catálogo com comparador e favoritos,
// indicação de curso e página de cada curso. Conteúdo inicial vem de catalogo-data.js (sem espera) e é atualizado
// pela API /api/v1/catalog, que traz o que a gestão publicou: preços, preço de referência, promoções e inscrições.
(() => {
  const byId = id => document.getElementById(id);
  const norm = text => String(text).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value; else if (value !== false && value !== undefined && value !== null) node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  // Ícones de traço (mesmo desenho dos ícones das páginas geradas).
  const ICONS = {
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>',
    cert: '<circle cx="12" cy="9" r="6"/><path d="m9 14-1.5 7L12 19l4.5 2L15 14"/>',
    prev: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>', arrow: '<path d="M7 17 17 7M9 7h8v8"/>',
    check: '<path d="m5 12 5 5 9-10"/>'
  };
  const icon = name => {
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    t.setAttribute('viewBox', '0 0 24 24'); t.setAttribute('aria-hidden', 'true'); t.setAttribute('focusable', 'false');
    t.setAttribute('fill', 'none'); t.setAttribute('stroke', 'currentColor'); t.setAttribute('stroke-width', '1.8');
    t.setAttribute('stroke-linecap', 'round'); t.setAttribute('stroke-linejoin', 'round');
    t.innerHTML = ICONS[name];
    return t;
  };
  const courseUrl = window.NEXO_COURSE_URL || (slug => '/cursos/' + encodeURIComponent(slug));
  const AREA = { 'Inteligência artificial': 'Inteligência Artificial' };
  const areaName = a => AREA[a] || a;
  // Capas e thumbnails: imagens do pacote de artes (capas.js e capas-imagens.js), com a ilustração vetorial própria
  // como contingência. Os endereços vêm do manifesto gerado no build; nada vindo do usuário entra aqui.
  const cover = (slug, kind = 'cover', options = {}) => {
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(slug, kind, options);
    const t = document.createElement('template');
    t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || '';
    return t.content.firstElementChild || el('span');
  };
  // Capa clicável: leva à página do curso, como o título.
  const coverLink = (c, options = {}) => {
    const art = cover(c.cover || c.slug, 'cover', { title: c.title, ...options });
    const link = el('a', { class: 'cover-link', href: courseUrl(c.slug) }, art);
    if (art.tagName !== 'IMG') link.setAttribute('aria-label', 'Ver o curso ' + c.title);
    return link;
  };
  const programs = window.NEXO_PROGRAMS || {};
  // Semente local: mesmo formato da API, com a carga horária somada dos módulos e inscrições fechadas até a API responder.
  const seed = (window.NEXO_CATALOG || []).map((c, i) => {
    const modules = (programs[c.slug]?.modules || []).map(([title, hours, lessons]) => ({ title, hours, lessons }));
    return { ...c, headline: programs[c.slug]?.headline || c.summary, hours: modules.reduce((s, m) => s + m.hours, 0) || null, cover: c.slug,
      featured: i < 3, order: (i + 1) * 10, modules, access: 'Acesso liberado automaticamente após a confirmação do Pix.', priceCents: 1990,
      finalCents: 1990, savingsCents: 0, discountPercent: 0, open: false, versionId: null, comboEligible: true, pedagogy: 'em_validacao' };
  });
  const store = { get(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* armazenamento indisponível */ } } };
  // Todo catálogo vindo da API registra as imagens trocadas pela gestão antes de desenhar os cartões.
  const fetchCatalog = path => fetch('/api/v1/' + path, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(data => { if (data && /catalog/.test(path)) window.NEXO_MEDIA?.use(data.items || (data.slug ? [data] : [])); return data; });
  const cart = window.NEXO_CART;
  const tier3 = () => cart?.tiers().find(t => t.size === 3 && t.enabled);

  // Preço: preço-base menor e riscado ("De"), preço final em destaque ("Por") e selo com a economia: em reais na
  // página do curso e no catálogo, em porcentagem nos cartões da página inicial (percent). A economia e o percentual
  // vêm prontos da API: de uma promoção da gestão (que tem precedência) ou do preço de referência (em produção, só
  // depois de validado na gestão). Sem nenhum dos dois, aparece só o preço final.
  const priceBlock = (c, { hint = true, big = false, pay = true, percent = false } = {}) => {
    if (c.finalCents === null || c.finalCents === undefined)
      return el('p', { class: 'price tbd' }, el('strong', { text: 'Preço em definição' }), el('span', { class: 'pay', text: 'Pagamento via Pix' }));
    const promo = c.savingsCents > 0;
    const ref = !promo && c.referenceCents && c.referenceCents > c.finalCents;
    const was = promo ? c.priceCents : ref ? c.referenceCents : null;
    const saved = promo ? c.savingsCents : ref ? c.referenceSavingsCents : 0;
    return el('p', { class: 'price' + (big ? ' price-big' : '') },
      was ? el('span', { class: 'was' }, 'De ', el('s', { text: brl(was) })) : null,
      el('span', { class: 'now' }, was ? 'Por ' : null, el('strong', { text: brl(c.finalCents) })),
      saved > 0 ? el('span', { class: 'save-badge' + (percent && c.offPercent > 0 ? ' save-pct' : ''),
        text: percent && c.offPercent > 0 ? c.offPercent + '% de desconto' : 'Economize ' + brl(saved) }) : null,
      pay ? el('span', { class: 'pay', text: 'à vista no Pix' }) : null,
      hint && c.comboEligible && tier3() ? el('span', { class: 'combo-hint', text: 'ou 3 cursos por ' + brl(tier3().priceCents) + ' no combo' }) : null);
  };
  // Funil próprio: só { evento, curso, canal }, sem cookie nem identificador; respeita "Não rastrear" e GPC.
  // Visualizações (curso, finalização e combos) contam uma vez por curso em cada sessão do navegador: recarregar a
  // página ou voltar a ela não soma de novo (prioridade 20, exclusão de eventos repetidos).
  const ONCE = ['view', 'checkout_view', 'combo_view'], sent = new Set();
  const seen = key => { try { const list = JSON.parse(sessionStorage.getItem('nexo-funil') || '[]'); if (list.includes(key)) return true;
    sessionStorage.setItem('nexo-funil', JSON.stringify([...list, key].slice(-200))); } catch { /* sem armazenamento: vale a página */ } return false; };
  const track = (event, slug) => {
    if (!slug || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    const key = event + ':' + slug;
    if (ONCE.includes(event) && (sent.has(key) || seen(key))) return;
    sent.add(key);
    const canal = window.NEXO_ORIGIN?.()?.canal;
    fetch('/api/v1/funnel', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, slug, ...(canal ? { canal } : {}) }) }).catch(() => {});
  };
  window.NEXO_TRACK = track;
  // "Comprar": coloca o curso no carrinho e o visitante continua exatamente onde estava (mesma página, rolagem,
  // filtros, foco e posição das fileiras). Não abre o carrinho nem a finalização e não gera pedido ou cobrança.
  // Todos os botões do mesmo curso passam a "No carrinho"; ao remover o curso, voltam a "Comprar".
  const buyState = slug => {
    const status = cart?.statusOf(slug);
    if (status === 'owned') return ['Você já tem este curso', true, false];
    if (status === 'pending') return ['Em um Pix pendente', true, false];
    return cart?.has(slug) ? ['No carrinho', false, true] : ['Comprar', false, false];
  };
  const syncBuy = b => {
    const [label, blocked, inCart] = buyState(b.dataset.buy);
    if (b.dataset.state !== label) {
      b.replaceChildren(...(inCart ? [icon('check'), label] : [label]));
      b.dataset.state = label;
    }
    b.classList.toggle('in-cart', inCart);
    // Nome acessível começa pelo texto visível e completa com o curso (WCAG 2.5.3).
    b.setAttribute('aria-label', label + ': ' + b.dataset.title);
    b.disabled = blocked;
  };
  const lastAdd = new Map();
  const buyAction = (c, cls = 'btn btn-solid') => {
    if (!(c.open && c.versionId)) return el('span', { class: 'soon', text: 'Em breve' });
    if (!cart) return el('a', { class: cls, href: '/carrinho', text: 'Comprar' });
    const b = el('button', { type: 'button', class: cls + ' buy', 'data-buy': c.slug, 'data-title': c.title });
    b.addEventListener('click', () => {
      // Cliques rápidos no mesmo curso: o primeiro inclui; os seguintes não duplicam nem repetem o aviso.
      if (cart.has(c.slug)) {
        if (Date.now() - (lastAdd.get(c.slug) || 0) > 1500) cart.notify('exists');
        return;
      }
      track('enroll_click', c.slug);
      const r = cart.add(c);
      if (r.ok) lastAdd.set(c.slug, Date.now());
      cart.notify(r.reason);
    });
    syncBuy(b);
    return b;
  };
  cart?.on(() => { for (const b of document.querySelectorAll('[data-buy]')) syncBuy(b); });

  // Menu móvel
  const toggle = document.querySelector('.menu-toggle');
  const nav = byId('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => toggle.setAttribute('aria-expanded', String(nav.classList.toggle('open'))));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus();
      }
    });
  }

  // Favoritos: coração em contorno neutro; marcado, fica vermelho (#FF3040). Com a conta conectada, a lista fica
  // guardada na conta (os marcados antes de entrar são somados); sem conta, só neste navegador. Todas as telas
  // e abas abertas se atualizam juntas.
  const FAV_KEY = 'nexo-favoritos';
  let favorites = new Set(store.get(FAV_KEY));
  let signedIn = false;
  const favChannel = 'BroadcastChannel' in window ? new BroadcastChannel('nexo-favoritos') : null;
  const favListeners = new Set();
  const paintFavs = () => {
    for (const x of document.querySelectorAll('[data-fav]')) {
      const on = favorites.has(x.dataset.fav);
      x.setAttribute('aria-pressed', String(on));
      x.setAttribute('aria-label', (on ? 'Remover dos favoritos: ' : 'Favoritar: ') + x.dataset.title);
    }
    for (const fn of favListeners) fn();
  };
  const keep = list => { favorites = new Set(list); store.set(FAV_KEY, [...favorites]); paintFavs(); };
  const favApi = body => fetch('/api/v1/favorites', { credentials: 'same-origin', cache: 'no-store',
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) })
    .then(r => (r.ok ? r.json() : null)).catch(() => null);
  window.NEXO_SESSION?.get().then(async state => {
    if (!state.role) return;
    signedIn = true;
    const local = [...favorites];
    const data = local.length ? await favApi({ merge: local }) : await favApi();
    if (data?.items) { keep(data.items); favChannel?.postMessage('changed'); }
  });
  favChannel?.addEventListener('message', () => { favorites = new Set(store.get(FAV_KEY)); paintFavs(); });
  addEventListener('storage', event => { if (event.key === FAV_KEY) { favorites = new Set(store.get(FAV_KEY)); paintFavs(); } });
  const favButton = (c, onChange) => {
    const on = favorites.has(c.slug);
    const b = el('button', { type: 'button', class: 'tool fav', 'data-fav': c.slug, 'data-title': c.title, 'aria-pressed': String(on),
      'aria-label': (on ? 'Remover dos favoritos: ' : 'Favoritar: ') + c.title }, icon('heart'));
    b.addEventListener('click', async () => {
      const now = !favorites.has(c.slug);
      now ? favorites.add(c.slug) : favorites.delete(c.slug);
      keep([...favorites]);
      b.classList.remove('pop'); void b.offsetWidth; if (now) b.classList.add('pop');
      favChannel?.postMessage('changed');
      if (signedIn) {
        const data = await favApi({ slug: c.slug, on: now });
        if (data?.items) { keep(data.items); favChannel?.postMessage('changed'); }
      }
    });
    if (onChange) favListeners.add(onChange);
    return b;
  };

  // Cartão de curso: capa e título clicáveis (levam à página do curso), nível, carga horária, certificado, preço e "Comprar".
  // full = catálogo (resumo, botão de carrinho e comparação); senão, cartão enxuto das fileiras.
  const card = (c, { i = 0, full = false, tools = [], sizes, percent = false } = {}) => el('article', { class: 'course', 'data-cat': c.category },
    el('div', { class: 'cover-wrap' }, coverLink(c, { eager: i < 4, sizes: sizes || '(max-width: 560px) 82vw, (max-width: 1100px) 32vw, 300px' })),
    el('div', { class: 'course-body' },
      el('div', { class: 'course-meta' },
        el('span', { class: 'lvl', text: c.level }), el('span', { class: 'bar', 'aria-hidden': 'true' }),
        el('span', { text: c.hours + ' h' }), el('span', { class: 'bar', 'aria-hidden': 'true' }),
        el('span', { title: 'Com certificado digital', class: 'meta-cert' }, el('img', { class: 'cert-icon small', src: '/assets/icons/certificado.svg', alt: '', width: '20', height: '20' }),
          el('span', { class: 'sr-only', text: 'Com certificado digital' })),
        el('span', { class: 'course-tools' }, ...tools)),
      full ? el('p', { class: 'cat' }, c.category, c.featured ? el('span', { class: 'flag', text: 'Destaque' }) : null) : null,
      el('h3', {}, el('a', { href: courseUrl(c.slug), text: c.title })),
      full ? el('p', { class: 'sum', text: c.summary }) : null,
      el('div', { class: 'course-foot' }, priceBlock(c, { hint: false, pay: false, percent }), full ? null : buyAction(c, 'btn btn-solid btn-sm'))));

  // Catálogo: pesquisa sem acentos, filtros, ordenação, favoritos e comparação
  const grid = byId('courses');
  if (grid) {
    let list = seed;
    const search = byId('search'), category = byId('category'), level = byId('level'), count = byId('count');
    const price = byId('price'), sort = byId('sort');
    const params = new URLSearchParams(location.search);
    if (params.get('area') && window.NEXO_CATEGORIES.includes(params.get('area'))) category.value = params.get('area');
    if (params.get('q')) search.value = params.get('q').slice(0, 80);
    const full = (c, i) => {
      const node = card(c, { i, full: true, tools: [favButton(c, () => { if (price?.value === 'favoritos') render(); })],
        sizes: '(max-width: 620px) 92vw, (max-width: 1100px) 46vw, 380px' });
      node.querySelector('.course-body').append(el('div', { class: 'card-actions' }, buyAction(c)));
      return node;
    };
    const value = c => c.finalCents ?? Infinity;
    // "Até R$ X" compara o preço base (o preço sem desconto, riscado no cartão), não o preço final.
    const baseOf = c => c.baseCents ?? c.referenceCents ?? c.priceCents ?? c.finalCents ?? null;
    const render = () => {
      const q = norm(search.value.trim());
      const terms = q ? q.split(/\s+/) : [];
      const has = text => terms.every(term => norm(text).includes(term));
      const base = list.filter(c => (!category.value || c.category === category.value) &&
        (!level.value || c.level === level.value) &&
        (!price?.value || (price.value === 'abertas' ? c.open : price.value === 'favoritos' ? favorites.has(c.slug)
          : baseOf(c) !== null && baseOf(c) <= Number(price.value))));
      // Pesquisa em duas camadas: nome, resumo e área primeiro; sem resultado, procura no conteúdo programático.
      let shown = base.filter(c => has(c.title + ' ' + c.summary + ' ' + c.category));
      let inProgram = false;
      if (terms.length && !shown.length) {
        shown = base.filter(c => has(c.modules.map(m => m.title + ' ' + m.lessons.join(' ')).join(' ')));
        inProgram = shown.length > 0;
      }
      if (sort?.value === 'preco') shown = [...shown].sort((a, b) => value(a) - value(b));
      if (sort?.value === 'nome') shown = [...shown].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
      grid.replaceChildren(...shown.map(full));
      count.textContent = (shown.length === 1 ? '1 curso' : shown.length + ' cursos') + (inProgram ? ' com o termo no conteúdo programático' : '');
      if (!shown.length) {
        const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
        clear.addEventListener('click', () => { search.value = ''; category.value = ''; level.value = ''; if (price) price.value = ''; render(); search.focus(); });
        grid.append(el('div', { class: 'empty' }, el('p', { text: 'Nenhum curso corresponde a esses filtros.' }), clear));
      }
    };
    for (const control of [search, category, level, price, sort]) control?.addEventListener(control === search ? 'input' : 'change', render);
    render();
    // Faixas de preço só aparecem quando a gestão publicou preços; sem preço, não há o que filtrar. As faixas vêm
    // dos preços base publicados, de R$ 50 em R$ 50 (por exemplo, até R$ 200,00 e até R$ 250,00).
    const priceBands = () => {
      if (!price || price.querySelector('[data-band]')) return;
      const bases = list.map(baseOf).filter(v => Number.isFinite(v));
      if (!bases.length) return;
      const anchor = price.querySelector('[value="favoritos"]');
      for (const cents of [...new Set(bases.map(v => Math.ceil(v / 5000) * 5000))].sort((a, b) => a - b))
        price.insertBefore(el('option', { value: String(cents), 'data-band': true, text: 'Até ' + brl(cents) + ' (preço base)' }), anchor);
    };
    fetchCatalog('catalog').then(data => { if (data?.items?.length) { list = data.items; priceBands(); render(); } });
  }

  // Fileiras da página inicial: uma por área, com navegação lateral (botões), rolagem por toque e teclado.
  const shelf = byId('vitrine');
  if (shelf) {
    let list = seed;
    const row = (area, items, n) => {
      const track = el('div', { class: 'row-track', id: 'row-' + n, role: 'group', 'aria-label': 'Cursos de ' + areaName(area) },
        ...items.map((c, i) => card(c, { i: n === 0 ? i : 9, tools: [favButton(c)], percent: true })));
      const prev = el('button', { type: 'button', 'aria-controls': track.id, 'aria-label': 'Cursos anteriores de ' + areaName(area) }, icon('prev'));
      const next = el('button', { type: 'button', 'aria-controls': track.id, 'aria-label': 'Próximos cursos de ' + areaName(area) }, icon('next'));
      const sync = () => {
        prev.disabled = track.scrollLeft <= 4;
        next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      };
      const step = dir => track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      prev.addEventListener('click', () => step(-1));
      next.addEventListener('click', () => step(1));
      track.addEventListener('scroll', sync, { passive: true });
      requestAnimationFrame(sync);
      addEventListener('resize', sync, { passive: true });
      return el('div', { class: 'row', 'data-cat': area },
        el('div', { class: 'row-head' },
          el('h3', {}, el('a', { href: '/cursos?area=' + encodeURIComponent(area) }, el('span', { class: 'dot', 'aria-hidden': 'true' }), areaName(area))),
          el('span', { class: 'row-count', text: items.length === 1 ? '1 curso' : items.length + ' cursos' }),
          el('div', { class: 'row-nav' }, prev, next)),
        track);
    };
    const draw = () => {
      const areas = (window.NEXO_CATEGORIES || []).filter(a => list.some(c => c.category === a));
      shelf.replaceChildren(...areas.map((a, n) => row(a, list.filter(c => c.category === a), n)));
    };
    draw();
    const live = items => { if (items?.length) { list = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)); draw(); } };
    if (cart) cart.ready.then(r => live(r.catalog ? [...r.catalog.values()] : null)); else fetchCatalog('catalog').then(d => live(d?.items));
  }

  // Indicação de ponto de partida: regra determinística sobre o catálogo, processada neste navegador (nada é salvo
  // nem enviado). O resultado mostra a capa, o título, a descrição e o motivo da indicação, ligado às duas respostas.
  const GUIDE_WHY = {
    'Inteligência artificial': {
      'Iniciante': 'Como você está começando, o primeiro passo é entender o que a IA faz bem, onde ela erra e como conferir as respostas antes de usá-las.',
      'Intermediário': 'Como você já usa IA no dia a dia, o próximo passo é ligar ferramentas para tirar da rotina as tarefas que se repetem toda semana.',
      'Avançado': 'Para ir além do uso avulso, o caminho é colocar a IA dentro de fluxos que rodam sozinhos, com gatilhos, ações e conferência.' },
    'Carreira': {
      'Iniciante': 'Como você está começando essa mudança, vale primeiro definir o ponto de partida e montar um plano de 90 dias com etapas possíveis.',
      'Intermediário': 'Como você já atua na área, o próximo passo é tornar seus resultados visíveis e preparar a conversa que leva à promoção.',
      'Avançado': 'Para ir além do que você já faz, o foco passa a ser a comunicação executiva e uma conversa de promoção bem preparada.' },
    'Excel': {
      'Iniciante': 'Como você está começando, o melhor caminho é dominar o primeiro arquivo, as tabelas e as fórmulas essenciais, sem medo de errar.',
      'Intermediário': 'Como você já usa planilhas no dia a dia, o próximo passo é transformar listas de dados em relatórios que ajudem a tomar decisões.',
      'Avançado': 'Para ir além do que você já faz, o próximo passo é automatizar rotinas com Power Query e macros e montar painéis para decidir com dados.' } };
  const GUIDE_DESC = {
    'ia-do-zero-na-pratica': 'Aprenda o que a IA generativa faz bem, onde ela erra e como usá-la com segurança nas tarefas do dia a dia.',
    'automacoes-sem-codigo': 'Aprenda a ligar planilhas, formulários, e-mail e IA para eliminar tarefas repetitivas sem escrever código.',
    'rota-de-transicao-de-carreira': 'Aprenda a planejar uma mudança de área com etapas, prazos e decisões que cabem na sua realidade.',
    'promocao-e-comunicacao-executiva': 'Aprenda a tornar seus resultados visíveis e a preparar as conversas que levam a uma promoção.',
    'excel-basico': 'Aprenda do primeiro arquivo às fórmulas essenciais, com planilhas organizadas e fáceis de conferir.',
    'excel-intermediario': 'Aprenda a cruzar informações com PROCX, resumir dados em tabelas dinâmicas e apresentar resultados em gráficos.',
    'excel-avancado': 'Aprenda a automatizar rotinas e a construir modelos e painéis confiáveis para a tomada de decisão.' };
  const guide = byId('guide');
  if (guide) {
    const order = ['Iniciante', 'Intermediário', 'Avançado'];
    const result = byId('guide-result');
    const recommend = (area, level) => {
      const wanted = order.indexOf(level);
      return seed.filter(c => c.category === area)
        .sort((a, b) => Math.abs(order.indexOf(a.level) - wanted) - Math.abs(order.indexOf(b.level) - wanted) || order.indexOf(a.level) - order.indexOf(b.level))[0];
    };
    window.NEXO_GUIDE = { recommend, why: (area, level) => GUIDE_WHY[area]?.[level] || '' };
    guide.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(guide);
      const area = data.get('goal'), level = data.get('level');
      const pick = recommend(area, level);
      if (!pick) return;
      const again = el('button', { type: 'button', class: 'btn btn-line', text: 'Refazer indicação' });
      again.addEventListener('click', () => {
        guide.reset();
        result.replaceChildren();
        result.hidden = true;
        guide.querySelector('input[name="goal"]')?.focus();
      });
      // Capa, título, textos e link saem do mesmo curso indicado.
      const title = el('h3', { id: 'guide-result-title', tabindex: '-1' }, el('a', { href: courseUrl(pick.slug), text: pick.title }));
      result.replaceChildren(el('article', { class: 'guide-card', 'data-slug': pick.slug, 'aria-labelledby': 'guide-result-title' },
        el('div', { class: 'guide-card-cover' }, coverLink(pick, { sizes: '(max-width: 760px) 92vw, 420px' })),
        el('div', { class: 'guide-card-body' },
          el('p', { class: 'guide-card-kicker', text: 'Curso indicado para você · ' + areaName(pick.category) + ' · ' + pick.level }),
          title,
          el('p', { class: 'guide-card-desc', text: GUIDE_DESC[pick.slug] || pick.summary }),
          el('div', { class: 'guide-card-why' }, el('strong', { text: 'Por que este curso' }), el('p', { text: GUIDE_WHY[area]?.[level] || '' })),
          el('div', { class: 'guide-card-actions' }, el('a', { class: 'btn btn-solid', href: courseUrl(pick.slug), text: 'Conhecer o curso' }), again))));
      result.hidden = false;
      // O começo do resultado fica à vista (no celular ele aparece abaixo das perguntas).
      const top = result.getBoundingClientRect().top;
      if (top < 80 || top > innerHeight * 0.55) result.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }

  // O que se ganha em cada etapa da trilha (conferido com a ementa de cada curso).
  const TRAIL_STEP = {
    'ia-do-zero-na-pratica': 'Aprenda a fazer pedidos claros à IA e a conferir as respostas antes de usá-las no trabalho.',
    'automacoes-sem-codigo': 'Agora que você já sabe orientar a IA, conecte ferramentas para reduzir tarefas repetitivas.',
    'assistente-de-trabalho': 'Reúna as instruções que você usa com frequência em um assistente voltado à sua rotina.',
    'rota-de-transicao-de-carreira': 'Defina para onde quer ir e monte um plano de 90 dias com etapas que cabem na sua realidade.',
    'curriculo-linkedin-entrevistas-ia': 'Com a direção definida, prepare currículo, perfil e respostas de entrevista para a vaga que você quer.',
    'promocao-e-comunicacao-executiva': 'Já na função, torne seus resultados visíveis e prepare a conversa que leva a uma promoção.',
    'de-clt-a-prestador-de-servicos': 'Se o próximo passo for atuar por conta própria, avalie a mudança com números, oferta, preço e contrato.',
    'excel-basico': 'Comece pelo primeiro arquivo e chegue às fórmulas essenciais, com planilhas organizadas e fáceis de conferir.',
    'excel-intermediario': 'Com a base pronta, cruze informações com PROCX e resuma dados em tabelas dinâmicas e gráficos.',
    'excel-avancado': 'Automatize rotinas com Power Query e macros e monte painéis para apoiar decisões.' };
  // Prévia do certificado: mostra o nome e a carga horária do curso em exibição. O título longo é dividido em até
  // duas linhas, como no documento emitido. Os demais dados são fictícios e levam a marca "Exemplo".
  const certLines = (title, max = 44) => {
    const words = String(title).split(/\s+/), lines = [''];
    for (const w of words) {
      const cur = lines[lines.length - 1];
      if (cur && (cur + ' ' + w).length > max && lines.length < 2) lines.push(w); else lines[lines.length - 1] = cur ? cur + ' ' + w : w;
    }
    return lines;
  };
  const certPreview = c => {
    for (const doc of document.querySelectorAll('[data-cert-doc]')) {
      const lines = certLines(c.title);
      const a = doc.querySelector('[data-cert-course]'), b = doc.querySelector('[data-cert-course2]');
      if (a) a.textContent = lines[0];
      if (b) b.textContent = lines[1] || '';
      doc.classList.toggle('two-lines', lines.length > 1);
      const size = Math.max(...lines.map(l => l.length)) > 40 ? 19 : 22;
      for (const n of [a, b]) n?.setAttribute('font-size', String(size));
      const h = doc.querySelector('[data-cert-hours]');
      if (h) h.textContent = 'com carga horária de ' + c.hours + ' horas e nota 9,0 na avaliação final,';
      doc.setAttribute('aria-label', 'Exemplo de certificado de conclusão da NeXo Cursos, com a marca Exemplo em diagonal: nome do aluno, CPF, curso ' +
        c.title + ', carga horária de ' + c.hours + ' horas, nota, datas, selo de conclusão e código de autenticidade sem validade.');
    }
  };
  // Página do curso: /cursos/<slug> (página própria) ou /curso?c=<slug> (pré-visualização da gestão e links antigos)
  const root = byId('course-root');
  if (root) {
    queueMicrotask(() => byId('course-page')?.classList.remove('pending'));
    const params = new URLSearchParams(location.search);
    const slug = params.get('c') || decodeURIComponent(location.pathname.match(/^\/cursos\/([a-z0-9-]+)\/?$/)?.[1] || '');
    let course = seed.find(c => c.slug === slug);
    if (!course) {
      document.title = 'Curso não encontrado | NeXo Cursos';
      byId('course-title').textContent = 'Curso não encontrado';
      byId('course-summary').textContent = 'O endereço pode estar incompleto. Confira os cursos disponíveis no catálogo.';
      root.replaceChildren(el('div', { class: 'wrap' }, el('a', { class: 'btn btn-solid', href: '/cursos', text: 'Ver os cursos' })));
      for (const id of ['course-hero-extra', 'mobile-cta', 'course-aside', 'course-kicker']) byId(id)?.remove();
      document.querySelector('.course-tabs')?.remove();
      return;
    }
    const preview = params.get('previa') === '1';
    if (location.pathname === '/curso' && !preview) { location.replace(courseUrl(course.slug) + location.hash); return; }
    const fill = c => {
      document.title = c.title + ' | Curso online | NeXo Cursos';
      document.querySelector('meta[name="description"]')?.setAttribute('content', c.summary);
      const hero = byId('course-hero');
      hero.dataset.cat = c.category;
      root.dataset.cat = c.category;
      root.style.setProperty('--cat', 'var(' + ({ 'Carreira': '--cat-carreira', 'Excel': '--cat-excel' }[c.category] || '--cat-ia') + ')');
      byId('course-cat').textContent = c.category;
      byId('course-cat').href = '/cursos?area=' + encodeURIComponent(c.category);
      byId('course-kicker').textContent = areaName(c.category) + ' · ' + c.level;
      byId('course-title').textContent = c.title;
      byId('course-headline').textContent = c.headline;
      byId('course-summary').textContent = c.summary;
      // Fundo cinematográfico com a capa do curso (decorativa) e, no cartão de compra, a thumbnail própria.
      byId('course-backdrop').replaceChildren(cover(c.cover || c.slug, 'cover', { decorative: true, eager: true, sizes: '100vw' }));
      byId('course-cover').replaceChildren(cover(c.cover || c.slug, 'thumbnail', { eager: true, sizes: '(max-width: 960px) 92vw, 400px' }));
      byId('course-hours').textContent = c.hours + ' horas';
      byId('course-level').textContent = c.level;
      byId('course-area').textContent = c.category;
      byId('course-audience').textContent = c.audience;
      byId('course-requirements').textContent = c.requirements;
      byId('course-notfor').textContent = c.notFor;
      byId('course-practice').replaceChildren(...c.practice.map(p => el('li', { text: p })));
      byId('course-modules').replaceChildren(...c.modules.map((m, i) => el('details', { open: i === 0 },
        el('summary', {}, el('span', { text: 'Módulo ' + (i + 1) + ' · ' + m.title }), el('span', { class: 'hrs', text: m.hours + ' h' })),
        el('ul', {}, ...m.lessons.map(l => el('li', { text: l })), el('li', { class: 'assess', text: 'Atividades práticas e material complementar do módulo' })))));
      byId('course-modules-total').textContent = c.modules.length + ' módulos · ' + c.hours + ' horas · avaliação final com aproveitamento mínimo de ' + (c.passPercent || 70) + '%';
      byId('course-price').replaceChildren(priceBlock(c, { big: true }));
      byId('invest-price').replaceChildren(priceBlock(c, { big: true }));
      byId('mobile-price').replaceChildren(priceBlock(c, { hint: false }));
      for (const id of ['course-cta', 'invest-cta', 'mobile-cta-action']) byId(id).replaceChildren(buyAction(c));
      for (const id of ['course-cta', 'invest-cta']) if (c.open && c.comboEligible) byId(id).append(el('a', { class: 'btn btn-line', href: '/combos?com=' + c.slug, text: 'Montar combo com este curso' }));
      const ref = !c.savingsCents && c.referenceCents && c.finalCents !== null && c.referenceCents > c.finalCents;
      byId('invest-lines').replaceChildren(...(c.finalCents === null
        ? [el('dt', { text: 'Valor' }), el('dd', { text: 'Em definição pela NeXo' })]
        : ref
          ? [el('dt', { text: 'Preço de referência' }), el('dd', {}, el('s', { text: brl(c.referenceCents) })),
             el('dt', { text: 'Economia' }), el('dd', { class: 'save', text: 'Economize ' + brl(c.referenceSavingsCents) }),
             el('dt', { text: 'Valor final' }), el('dd', { class: 'total', text: brl(c.finalCents) })]
          : [el('dt', { text: 'Valor do curso' }), el('dd', { text: brl(c.priceCents) }),
             ...(c.savingsCents ? [el('dt', { text: 'Desconto' + (c.promoEnds ? ' até ' + new Date(c.promoEnds * 1000).toLocaleDateString('pt-BR') : '') }), el('dd', { class: 'save', text: 'Economize ' + brl(c.savingsCents) })] : []),
             el('dt', { text: 'Valor final' }), el('dd', { class: 'total', text: brl(c.finalCents) })]));
      byId('invest-access').textContent = c.access;
      certPreview(c);
      // Trilha da área: cartões na ordem pedagógica (nível e, dentro do nível, a ordem do catálogo), com a capa,
      // o título completo, o nível e o que se ganha ao avançar. A etapa atual e a seguinte ficam identificadas;
      // na última etapa não há "próximo passo".
      const levels = ['Iniciante', 'Intermediário', 'Avançado'];
      const all = window.__nexoList || seed;
      const area = all.filter(r => r.category === c.category)
        .sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || (a.order ?? 0) - (b.order ?? 0));
      const here = area.findIndex(r => r.slug === c.slug);
      byId('trail').replaceChildren(...area.map((r, i) => {
        const current = i === here, next = i === here + 1;
        return el('li', { class: 'trail-step' + (current ? ' current' : next ? ' next' : ''), 'aria-current': current ? 'step' : null },
          el('span', { class: 'trail-n', 'aria-hidden': 'true', text: String(i + 1) }),
          el('div', { class: 'trail-cover' }, current ? cover(r.cover || r.slug, 'cover', { decorative: true, sizes: '(max-width: 760px) 40vw, 260px' })
            : coverLink(r, { sizes: '(max-width: 760px) 40vw, 260px' })),
          el('div', { class: 'trail-body' },
            el('p', { class: 'trail-meta' }, el('span', { class: 'sr-only', text: 'Etapa ' + (i + 1) + ' de ' + area.length + ': ' }), r.level,
              current ? el('span', { class: 'trail-tag here', text: 'Você está aqui' }) : next ? el('span', { class: 'trail-tag', text: 'Próximo passo' }) : null),
            el('h3', {}, current ? r.title : el('a', { href: courseUrl(r.slug), text: r.title })),
            el('p', { class: 'trail-why', text: TRAIL_STEP[r.slug] || r.summary }),
            current ? null : el('a', { class: 'trail-go', href: courseUrl(r.slug), 'aria-label': (next ? 'Ver o próximo passo: ' : 'Conhecer curso: ') + r.title,
              text: next ? 'Ver o próximo passo' : 'Conhecer curso' })));
      }));
      byId('trail-note').textContent = area.length < 2 ? 'Este é o curso da área de ' + areaName(c.category) + '.'
        : 'Os ' + area.length + ' cursos de ' + areaName(c.category) + ', do primeiro passo ao mais avançado.' +
          (here === area.length - 1 ? ' Você está na última etapa da trilha.' : '');
      // "Você também pode gostar": primeiro os cursos de outras áreas (os da trilha já aparecem acima), começando
      // pelos do mesmo nível; os da própria área só entram se faltarem opções.
      const others = all.filter(r => r.category !== c.category)
        .sort((a, b) => Number(b.level === c.level) - Number(a.level === c.level) || (a.order ?? 0) - (b.order ?? 0));
      const related = [...others, ...area.filter(r => r.slug !== c.slug)].slice(0, 4);
      byId('related').replaceChildren(...related.map(r => el('li', {}, coverLink(r, { sizes: '(max-width: 620px) 92vw, 300px' }),
        el('a', { href: courseUrl(r.slug), text: r.title }), el('p', { text: areaName(r.category) + ' · ' + r.level + ' · ' + r.hours + ' horas' }))));
    };
    fill(course);
    if (!preview) track('view', course.slug);
    // Barra de inscrição móvel some enquanto o cartão de compra ou a seção de investimento estão à vista.
    const bar = byId('mobile-cta');
    if (bar && 'IntersectionObserver' in window) {
      const seen = new Set();
      const io = new IntersectionObserver(entries => {
        for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
        bar.classList.toggle('away', seen.size > 0);
      });
      for (const id of ['course-aside', 'investimento']) if (byId(id)) io.observe(byId(id));
    }
    fetchCatalog(preview ? 'admin/catalog/' + slug + '/preview' : 'catalog/' + slug).then(data => {
      if (!data?.slug) return;
      if (preview) byId('preview-banner').hidden = false;
      course = data;
      fill(data);
    });
    fetchCatalog('catalog').then(data => { if (data?.items) { window.__nexoList = data.items; fill(course); } });
  }
})();
