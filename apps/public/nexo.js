// NeXo Cursos — comportamento das páginas públicas: menu, catálogo comercial, comparador, favoritos,
// indicação de curso e página de inscrição. Conteúdo inicial vem de catalogo-data.js (sem espera) e é
// atualizado pela API /api/v1/catalog, que traz o que a gestão publicou: preços, promoções e inscrições.
(() => {
  const byId = id => document.getElementById(id);
  const norm = text => String(text).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value; else if (value !== false && value !== undefined) node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  // Capas e thumbnails: imagens do pacote de artes (capas.js e capas-imagens.js), com a ilustração vetorial própria
  // como contingência. Os endereços vêm do manifesto gerado no build; nada vindo do usuário entra aqui.
  const cover = (slug, kind = 'cover', options = {}) => {
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(slug, kind, options);
    const t = document.createElement('template');
    t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || '';
    return t.content.firstElementChild || el('span');
  };
  // Capa clicável: leva à página do curso, como o título e o botão "Conhecer o curso". O favorito fica fora do link.
  const coverLink = (c, options = {}) => {
    const art = cover(c.cover || c.slug, 'cover', { title: c.title, ...options });
    const link = el('a', { class: 'cover-link', href: '/curso?c=' + encodeURIComponent(c.slug) }, art);
    if (art.tagName !== 'IMG') link.setAttribute('aria-label', 'Ver o curso ' + c.title);
    return link;
  };
  const programs = window.NEXO_PROGRAMS || {};
  // Semente local: mesmo formato da API, com preço "a definir" e inscrições fechadas.
  const seed = (window.NEXO_CATALOG || []).map((c, i) => ({
    ...c, headline: programs[c.slug]?.headline || c.summary, hours: 80, cover: c.slug, featured: i < 3, order: (i + 1) * 10,
    modules: (programs[c.slug]?.modules || []).map(([title, hours, lessons]) => ({ title, hours, lessons })),
    access: 'Acesso liberado automaticamente após a confirmação do Pix.', priceCents: 1990, finalCents: 1990, savingsCents: 0, discountPercent: 0,
    open: false, versionId: null, comboEligible: true, pedagogy: 'em_validacao'
  }));
  const store = { get(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } },
    set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* armazenamento indisponível */ } } };
  // Todo catálogo vindo da API registra as imagens trocadas pela gestão antes de desenhar os cartões.
  const fetchCatalog = path => fetch('/api/v1/' + path, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null)
    .then(data => { if (data && /catalog/.test(path)) window.NEXO_MEDIA?.use(data.items || (data.slug ? [data] : [])); return data; });
  const cart = window.NEXO_CART;
  const tier3 = () => cart?.tiers().find(t => t.size === 3 && t.enabled);
  const priceBlock = (c, { hint = true } = {}) => c.finalCents === null || c.finalCents === undefined
    ? el('p', { class: 'price tbd' }, el('strong', { text: 'Preço em definição' }), el('span', { text: 'Pagamento via Pix' }))
    : el('p', { class: 'price' },
        c.savingsCents ? el('s', { text: brl(c.priceCents), 'aria-label': 'Preço regular ' + brl(c.priceCents) }) : null,
        el('strong', { text: brl(c.finalCents) }),
        c.savingsCents ? el('span', { class: 'off', text: c.discountPercent.toLocaleString('pt-BR') + '% de desconto' }) : null,
        el('span', { text: 'à vista no Pix' }),
        hint && c.comboEligible && tier3() ? el('span', { class: 'combo-hint', text: 'ou 3 cursos por ' + brl(tier3().priceCents) + ' no combo' }) : null);
  // Funil próprio: só { evento, curso }, sem cookie nem identificador; respeita "Não rastrear" e GPC.
  const track = (event, slug) => {
    if (!slug || navigator.doNotTrack === '1' || navigator.globalPrivacyControl) return;
    fetch('/api/v1/funnel', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, slug }) }).catch(() => {});
  };
  window.NEXO_TRACK = track;
  // "Inscrever-se" coloca o curso no carrinho (até 3); o carrinho mostra o combo e leva ao checkout.
  const cartLabel = slug => {
    const status = cart?.statusOf(slug);
    if (status === 'owned') return ['Você já tem este curso', true];
    if (status === 'pending') return ['Em um Pix pendente', true];
    if (cart?.has(slug)) return ['No carrinho', false];
    return ['Inscrever-se', false];
  };
  const syncCartButton = b => {
    const [label, blocked] = cartLabel(b.dataset.cart);
    // Nome acessível começa pelo texto visível e completa com o curso (WCAG 2.5.3).
    b.textContent = label;
    b.setAttribute('aria-label', label + ': ' + b.dataset.title);
    b.setAttribute('aria-pressed', String(!!cart?.has(b.dataset.cart)));
    b.disabled = blocked;
    b.classList.toggle('in-cart', !!cart?.has(b.dataset.cart));
  };
  const enrollAction = (c, cls = 'btn btn-solid') => {
    if (!(c.open && c.versionId)) return el('span', { class: 'soon', text: 'Inscrições em breve' });
    if (!cart) return el('a', { class: cls, href: '/checkout?itens=' + c.slug, text: 'Inscrever-se' });
    const b = el('button', { type: 'button', class: cls + ' cart-toggle', 'data-cart': c.slug, 'data-title': c.title });
    b.addEventListener('click', () => {
      if (cart.has(c.slug)) { cart.remove(c.slug); return; }
      track('enroll_click', c.slug);
      const r = cart.add(c);
      if (!r.ok && r.reason === 'full') { b.textContent = 'Carrinho completo (3 cursos)'; b.setAttribute('aria-label', 'Carrinho completo (3 cursos): ' + c.title); setTimeout(() => syncCartButton(b), 2500); }
    });
    syncCartButton(b);
    return b;
  };
  cart?.on(() => { for (const b of document.querySelectorAll('[data-cart]')) syncCartButton(b); });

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

  // Catálogo: pesquisa sem acentos, filtros, ordenação, favoritos e comparação
  const grid = byId('courses');
  if (grid) {
    let list = seed;
    const search = byId('search'), category = byId('category'), level = byId('level'), count = byId('count');
    const price = byId('price'), sort = byId('sort');
    const params = new URLSearchParams(location.search);
    if (params.get('area') && window.NEXO_CATEGORIES.includes(params.get('area'))) category.value = params.get('area');
    if (params.get('q')) search.value = params.get('q').slice(0, 80);
    let favorites = new Set(store.get('nexo-favoritos'));
    let compare = [];
    const card = (c, i) => {
      const fav = favorites.has(c.slug);
      const favButton = el('button', { type: 'button', class: 'fav', 'data-fav': c.slug, 'aria-pressed': String(fav), 'aria-label': (fav ? 'Remover dos favoritos: ' : 'Favoritar: ') + c.title, text: fav ? '★' : '☆' });
      favButton.addEventListener('click', () => {
        favorites.has(c.slug) ? favorites.delete(c.slug) : favorites.add(c.slug);
        store.set('nexo-favoritos', [...favorites]); render();
        grid.querySelector('[data-fav="' + c.slug + '"]')?.focus();
      });
      const box = el('input', { type: 'checkbox', id: 'cmp-' + c.slug, checked: compare.includes(c.slug) });
      box.addEventListener('change', () => {
        if (box.checked && compare.length >= 3) { box.checked = false; byId('compare-msg').textContent = 'Compare até 3 cursos por vez.'; return; }
        compare = box.checked ? [...compare, c.slug] : compare.filter(s => s !== c.slug);
        tray();
      });
      return el('article', { class: 'course', 'data-cat': c.category },
        // O selo de destaque fica junto da área, fora da arte: a capa (com o título e a marca) aparece inteira.
        el('div', { class: 'cover-wrap' }, coverLink(c, { eager: i < 4, sizes: '(max-width: 620px) 92vw, (max-width: 1100px) 46vw, 340px' }), favButton),
        el('p', { class: 'cat' }, c.category, c.featured ? el('span', { class: 'flag', text: 'Destaque' }) : null),
        el('h3', {}, el('a', { href: '/curso?c=' + c.slug, text: c.title })),
        el('p', { class: 'sum', text: c.summary }),
        el('ul', { class: 'meta', 'aria-label': 'Características' },
          el('li', { text: c.level }), el('li', { text: c.hours + ' h' }), el('li', { text: 'Online' }), el('li', { text: 'Certificado' })),
        c.pedagogy === 'em_validacao' && !allValidating() ? el('p', { class: 'pedagogy', text: 'Programa em validação pedagógica' }) : null,
        priceBlock(c),
        el('div', { class: 'card-actions' }, enrollAction(c), el('a', { class: 'btn btn-line', href: '/curso?c=' + c.slug, text: 'Conhecer o curso' })),
        el('label', { class: 'cmp', for: 'cmp-' + c.slug }, box, ' Comparar', el('span', { class: 'sr-only', text: ' ' + c.title })));
    };
    const value = c => c.finalCents ?? Infinity;
    // Se todos os programas estão em validação, um aviso único substitui a repetição em cada cartão.
    const allValidating = () => list.length > 0 && list.every(c => c.pedagogy === 'em_validacao');
    const render = () => {
      const note = byId('pedagogy-all');
      if (note) note.hidden = !allValidating();
      const q = norm(search.value.trim());
      const terms = q ? q.split(/\s+/) : [];
      const has = text => terms.every(term => norm(text).includes(term));
      const base = list.filter(c => (!category.value || c.category === category.value) &&
        (!level.value || c.level === level.value) &&
        (!price?.value || (price.value === 'abertas' ? c.open : price.value === 'favoritos' ? favorites.has(c.slug)
          : c.finalCents !== null && c.finalCents <= Number(price.value))));
      // Pesquisa em duas camadas: nome, resumo e área primeiro; sem resultado, procura no conteúdo programático.
      let shown = base.filter(c => has(c.title + ' ' + c.summary + ' ' + c.category));
      let inProgram = false;
      if (terms.length && !shown.length) {
        shown = base.filter(c => has(c.modules.map(m => m.title + ' ' + m.lessons.join(' ')).join(' ')));
        inProgram = shown.length > 0;
      }
      if (sort?.value === 'preco') shown = [...shown].sort((a, b) => value(a) - value(b));
      if (sort?.value === 'nome') shown = [...shown].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
      grid.replaceChildren(...shown.map(card));
      count.textContent = (shown.length === 1 ? '1 curso' : shown.length + ' cursos') + (inProgram ? ' com o termo no conteúdo programático' : '');
      if (!shown.length) {
        const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
        clear.addEventListener('click', () => { search.value = ''; category.value = ''; level.value = ''; if (price) price.value = ''; render(); search.focus(); });
        grid.append(el('div', { class: 'empty' }, el('p', { text: 'Nenhum curso corresponde a esses filtros.' }), clear));
      }
    };
    const tray = () => {
      const bar = byId('compare-tray');
      if (!bar) return;
      bar.hidden = !compare.length;
      byId('compare-msg').textContent = compare.length + (compare.length === 1 ? ' curso selecionado' : ' cursos selecionados') + ' para comparar';
      byId('compare-open').disabled = compare.length < 2;
    };
    byId('compare-open')?.addEventListener('click', () => {
      const chosen = compare.map(s => list.find(c => c.slug === s)).filter(Boolean);
      const rows = [['Área', c => c.category], ['Nível', c => c.level], ['Carga horária', c => c.hours + ' h'],
        ['Módulos', c => String(c.modules.length)], ['Preço', c => c.finalCents === null ? 'Em definição' : brl(c.finalCents) + (c.savingsCents ? ' (de ' + brl(c.priceCents) + ')' : '')],
        ['Pré-requisitos', c => c.requirements], ['Inscrições', c => c.open ? 'Abertas' : 'Em breve']];
      byId('compare-table').replaceChildren(
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', text: 'Critério' }), ...chosen.map(c => el('th', { scope: 'col' },
          el('span', { class: 'cmp-cover', 'aria-hidden': 'true' }, cover(c.cover || c.slug, 'cover', { decorative: true, sizes: '220px' })),
          el('a', { href: '/curso?c=' + c.slug, text: c.title }))))),
        el('tbody', {}, ...rows.map(([label, get]) => el('tr', {}, el('th', { scope: 'row', text: label }), ...chosen.map(c => el('td', { text: get(c) }))))));
      byId('compare-dialog').showModal();
    });
    byId('compare-clear')?.addEventListener('click', () => { compare = []; tray(); render(); });
    for (const control of [search, category, level, price, sort]) control?.addEventListener(control === search ? 'input' : 'change', render);
    render();
    // Faixas de preço só aparecem quando a gestão publicou preços; sem preço, não há o que filtrar.
    const priceBands = () => {
      if (!price || price.querySelector('[data-band]') || !list.some(c => c.finalCents !== null && c.finalCents !== undefined)) return;
      const anchor = price.querySelector('[value="favoritos"]');
      for (const cents of [10000, 30000]) price.insertBefore(el('option', { value: String(cents), 'data-band': true, text: 'Até ' + brl(cents) }), anchor);
    };
    fetchCatalog('catalog').then(data => { if (data?.items?.length) { list = data.items; priceBands(); render(); } });
  }

  // Vitrine da página inicial: cartões enxutos (capa, benefício, carga horária, preço e inscrição) com filtro por área.
  const shelf = byId('vitrine');
  if (shelf) {
    let list = seed, area = '';
    const mini = c => el('article', { class: 'course mini', 'data-cat': c.category },
      el('div', { class: 'cover-wrap' }, coverLink(c, { sizes: '(max-width: 620px) 92vw, (max-width: 1100px) 46vw, 300px' })),
      el('p', { class: 'cat', text: c.category }),
      el('h3', {}, el('a', { href: '/curso?c=' + c.slug, text: c.title })),
      el('p', { class: 'sum', text: c.summary }),
      el('ul', { class: 'meta', 'aria-label': 'Características' }, el('li', { text: c.level }), el('li', { text: c.hours + ' horas' }), el('li', { text: 'Certificado' })),
      el('div', { class: 'mini-foot' }, priceBlock(c, { hint: false }), enrollAction(c)));
    // Com todas as áreas, o último bloco da grade convida a montar o combo (valores da faixa publicada).
    const promo = () => {
      const t3 = tier3();
      if (area || !t3) return null;
      return el('aside', { class: 'shelf-promo', 'aria-labelledby': 'shelf-promo-t' },
        el('h3', { id: 'shelf-promo-t', text: 'Monte seu combo' }),
        el('p', { text: 'Junte três cursos de qualquer área por ' + brl(t3.priceCents) + ', cerca de ' + brl(Math.round(t3.priceCents / 3)) + ' cada. Com dois, o valor também cai.' }),
        el('a', { class: 'btn btn-cyan', href: '/combos', text: 'Montar meu combo' }));
    };
    const draw = () => {
      shelf.replaceChildren(...list.filter(c => !area || c.category === area).map(mini), promo());
      byId('vitrine-pedagogy').hidden = !list.every(c => c.pedagogy === 'em_validacao');
    };
    for (const b of document.querySelectorAll('[data-vitrine]')) b.addEventListener('click', () => {
      area = b.dataset.vitrine;
      for (const x of document.querySelectorAll('[data-vitrine]')) x.setAttribute('aria-pressed', String(x === b));
      draw();
    });
    draw();
    const live = items => { if (items?.length) { list = [...items].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)); draw(); } };
    if (cart) cart.ready.then(r => live(r.catalog ? [...r.catalog.values()] : null)); else fetchCatalog('catalog').then(d => live(d?.items));
  }

  // Matrículas de homologação: ofertas do servidor que não fazem parte dos dez cursos do catálogo
  const offerList = byId('offer-list');
  if (offerList) {
    Promise.all([fetchCatalog('offers'), fetchCatalog('catalog')]).then(([shop, cat]) => {
      const linked = new Set((cat?.items || []).map(c => c.versionId).filter(Boolean));
      const items = (shop?.items || []).filter(o => !linked.has(o.versionId));
      if (!items.length) return;
      offerList.replaceChildren(...items.map(o => el('article', { class: 'course offer' },
        el('div', { class: 'cover-wrap' }, cover('')),
        el('p', { class: 'cat', text: shop.mode === 'sandbox' ? 'Inscrição aberta' : 'Inscrição de homologação (pagamento simulado)' }),
        el('h3', {}, el('a', { href: '/checkout?versao=' + encodeURIComponent(o.versionId), text: o.title })),
        priceBlock({ priceCents: o.priceCents, finalCents: o.priceCents - o.discountCents, savingsCents: o.discountCents,
          discountPercent: Math.round(o.discountCents * 10000 / o.priceCents) / 100 }),
        el('div', { class: 'card-actions' }, el('a', { class: 'btn btn-solid', href: '/checkout?versao=' + encodeURIComponent(o.versionId), text: 'Inscrever-se' })))));
      byId('ofertas').hidden = false;
    });
  }

  // Indicação de ponto de partida: regra determinística sobre o catálogo, sem coleta de dados
  const guide = byId('guide');
  if (guide) {
    const order = ['Iniciante', 'Intermediário', 'Avançado'];
    guide.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(guide);
      const area = data.get('goal'), wanted = order.indexOf(data.get('level'));
      const options = seed.filter(c => c.category === area)
        .sort((a, b) => Math.abs(order.indexOf(a.level) - wanted) - Math.abs(order.indexOf(b.level) - wanted) || order.indexOf(a.level) - order.indexOf(b.level));
      const pick = options[0];
      byId('guide-result').replaceChildren(
        el('p', { class: 'cat', text: 'Indicação para você' }),
        el('h3', {}, el('a', { href: '/curso?c=' + pick.slug, text: pick.title })),
        el('p', { text: pick.summary }),
        el('p', { class: 'small', text: options.length > 1 ? 'Também na área: ' + options.slice(1).map(c => c.title).join('; ') + '.' : '' }));
    });
  }

  // Página de inscrição do curso
  const root = byId('course-root');
  if (root) {
    queueMicrotask(() => byId('course-page')?.classList.remove('pending'));
    const params = new URLSearchParams(location.search);
    const slug = params.get('c');
    let course = seed.find(c => c.slug === slug);
    if (!course) {
      document.title = 'Curso não encontrado | NeXo Cursos';
      byId('course-title').textContent = 'Curso não encontrado';
      byId('course-summary').textContent = 'O endereço pode estar incompleto. Confira os cursos disponíveis no catálogo.';
      root.replaceChildren(el('a', { class: 'btn btn-solid', href: '/cursos', text: 'Ver o catálogo' }));
      for (const id of ['course-hero-extra', 'mobile-cta', 'course-aside', 'course-pedagogy']) byId(id)?.remove();
      return;
    }
    const fill = c => {
      document.title = c.title + ' | NeXo Cursos';
      document.querySelector('meta[name="description"]')?.setAttribute('content', c.summary);
      byId('course-cat').textContent = c.category;
      byId('course-cat').href = '/cursos?area=' + encodeURIComponent(c.category);
      byId('course-title').textContent = c.title;
      byId('course-headline').textContent = c.headline;
      byId('course-summary').textContent = c.summary;
      // Cartão de inscrição: thumbnail própria do curso (não a capa), carregada com prioridade por estar no topo.
      byId('course-cover').replaceChildren(cover(c.cover || c.slug, 'thumbnail', { eager: true, sizes: '(max-width: 900px) 92vw, 400px' }));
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
      byId('course-modules-total').textContent = c.modules.length + ' módulos · ' + c.hours + ' horas · avaliação final com nota mínima 7';
      for (const id of ['course-price', 'invest-price', 'mobile-price']) byId(id).replaceChildren(priceBlock(c));
      for (const id of ['course-cta', 'invest-cta', 'mobile-cta-action']) byId(id).replaceChildren(enrollAction(c));
      for (const id of ['course-cta', 'invest-cta']) if (c.open && c.comboEligible) byId(id).append(el('a', { class: 'btn btn-line', href: '/combos?com=' + c.slug, text: 'Montar combo com este curso' }));
      const ped = byId('course-pedagogy');
      if (ped) ped.hidden = c.pedagogy !== 'em_validacao';
      byId('invest-lines').replaceChildren(...(c.finalCents === null
        ? [el('dt', { text: 'Valor' }), el('dd', { text: 'Em definição pela NeXo' })]
        : [el('dt', { text: 'Valor do curso' }), el('dd', { text: brl(c.priceCents) }),
           ...(c.savingsCents ? [el('dt', { text: 'Desconto' + (c.promoEnds ? ' até ' + new Date(c.promoEnds * 1000).toLocaleDateString('pt-BR') : '') }), el('dd', { text: '− ' + brl(c.savingsCents) + ' (' + c.discountPercent.toLocaleString('pt-BR') + '%)' })] : []),
           el('dt', { text: 'Valor final' }), el('dd', { class: 'total', text: brl(c.finalCents) })]));
      byId('invest-access').textContent = c.access;
      // Trilha: cursos da mesma área em ordem de nível; relacionados: os demais da área com capa e nível.
      const levels = ['Iniciante', 'Intermediário', 'Avançado'];
      const area = (window.__nexoList || seed).filter(r => r.category === c.category)
        .sort((a, b) => levels.indexOf(a.level) - levels.indexOf(b.level) || (a.order ?? 0) - (b.order ?? 0));
      byId('trail').replaceChildren(...area.map(r => el('li', {}, r.slug === c.slug
        ? el('span', { 'aria-current': 'step', text: r.title.split(' — ')[0] })
        : el('a', { href: '/curso?c=' + r.slug, text: r.title.split(' — ')[0] }))));
      byId('trail-note').textContent = 'Os ' + area.length + ' cursos de ' + c.category + ' em ordem de nível. Você está em ' + c.title.split(' — ')[0] + '.';
      const related = area.filter(r => r.slug !== c.slug);
      byId('related').replaceChildren(...related.map(r => el('li', {}, coverLink(r, { sizes: '(max-width: 620px) 92vw, 300px' }),
        el('a', { href: '/curso?c=' + r.slug, text: r.title }), el('p', { text: r.level + ' · ' + r.hours + ' horas' }))));
      root.closest('section')?.style.setProperty('--cat', 'var(' + ({ 'Carreira': '--cat-carreira', 'Excel': '--cat-excel' }[c.category] || '--cat-ia') + ')');
    };
    fill(course);
    if (params.get('previa') !== '1') track('view', course.slug);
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
    const preview = params.get('previa') === '1';
    fetchCatalog(preview ? 'admin/catalog/' + slug + '/preview' : 'catalog/' + slug).then(data => {
      if (!data?.slug) return;
      if (preview) byId('preview-banner').hidden = false;
      fill(data);
    });
    fetchCatalog('catalog').then(data => { if (data?.items) { window.__nexoList = data.items; } });
  }
})();
