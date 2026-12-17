// NeXo Cursos — "Monte seu combo" e página do carrinho: modalidades, combos recomendados,
// escolha livre de até 3 cursos e resumo sempre atualizado. Usa o carrinho de carrinho.js.
(() => {
  const cart = window.NEXO_CART;
  if (!cart) return;
  const byId = id => document.getElementById(id);
  const { brl } = cart;
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') node.textContent = v; else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  const cover = slug => {
    const t = document.createElement('template');
    t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || '';
    return t.content.firstElementChild || el('span');
  };
  const courses = () => {
    const live = cart.catalog();
    return live ? [...live.values()] : (window.NEXO_CATALOG || []).map((c, i) => ({ ...c, hours: 80, finalCents: 1990, priceCents: 1990, cover: c.slug, open: false, comboEligible: true, order: i }));
  };
  const find = slug => courses().find(c => c.slug === slug);

  // Modalidades: valores vêm das faixas publicadas.
  function modalities() {
    const t2 = cart.tiers().find(t => t.size === 2), t3 = cart.tiers().find(t => t.size === 3);
    const single = Math.min(...courses().map(c => c.finalCents ?? 1990), 1990);
    const fill = (size, priceCents) => {
      const box = byId('mod-' + size);
      if (!box || !priceCents) return;
      box.querySelector('[data-price]').textContent = brl(priceCents);
      const per = box.querySelector('[data-per]');
      if (per) per.textContent = (size === 3 ? 'Aproximadamente ' : '') + brl(Math.round(priceCents / size)) + ' por curso';
      const saveEl = box.querySelector('[data-save]');
      if (saveEl) saveEl.textContent = 'Economia de ' + brl(single * size - priceCents);
    };
    fill(1, single);
    if (t2?.enabled) fill(2, t2.priceCents); else byId('mod-2')?.setAttribute('hidden', '');
    if (t3?.enabled) fill(3, t3.priceCents); else byId('mod-3')?.setAttribute('hidden', '');
  }

  // Combos recomendados: o visitante escolhe e depois pode trocar cursos.
  function presets(list) {
    const root = byId('presets');
    if (!root) return;
    root.replaceChildren(...list.map(p => {
      const items = p.courses.map(find).filter(Boolean);
      const sum = items.reduce((s, c) => s + (c.finalCents ?? 1990), 0);
      const t = cart.tiers().find(x => x.size === items.length && x.enabled);
      const total = t ? Math.min(sum, t.priceCents) : sum;
      const blocked = items.filter(c => ['owned', 'pending'].includes(cart.statusOf(c.slug)));
      const b = el('button', { type: 'button', class: 'btn btn-solid', 'data-preset': p.slug, text: 'Escolher este combo' });
      b.addEventListener('click', () => {
        cart.set(p.courses, p.slug);
        byId('combo-summary')?.scrollIntoView({ block: 'nearest' });
        byId('summary-title')?.focus({ preventScroll: true });
      });
      return el('article', { class: 'preset' + (p.featured ? ' featured' : '') },
        el('div', { class: 'preset-covers', 'aria-hidden': 'true' }, ...items.map(c => cover(c.cover || c.slug))),
        el('h3', { text: p.title }),
        el('p', { class: 'muted', text: p.summary }),
        el('ul', { class: 'preset-list' }, ...items.map(c => el('li', {}, el('a', { href: '/curso?c=' + c.slug, text: c.title })))),
        el('p', { class: 'preset-price' }, el('strong', { text: brl(total) }),
          el('span', { text: ' · ' + items.length * 80 + ' horas' + (sum > total ? ' · economia de ' + brl(sum - total) : '') })),
        blocked.length ? el('p', { class: 'warn', text: 'Você já tem ou está pagando: ' + blocked.map(c => c.title.split(' — ')[0]).join(', ') + '. O combo entra sem esse curso.' }) : null,
        b);
    }));
  }

  // Escolha livre: todos os cursos elegíveis, com filtro por área.
  let area = '';
  function picker() {
    const root = byId('picker');
    if (!root) return;
    const list = courses().filter(c => c.comboEligible !== false && (!area || c.category === area));
    root.replaceChildren(...list.map(c => {
      const status = cart.statusOf(c.slug), inCart = cart.has(c.slug), full = cart.get().items.length >= cart.MAX;
      const label = status === 'owned' ? 'Você já tem' : status === 'pending' ? 'Em Pix pendente' : status === 'closed' ? 'Inscrições em breve'
        : inCart ? 'Remover' : full ? 'Limite de 3 cursos' : 'Adicionar';
      const b = el('button', { type: 'button', class: 'btn ' + (inCart ? 'btn-line' : 'btn-solid'), 'data-pick': c.slug, 'aria-pressed': String(inCart),
        'aria-label': label + ': ' + c.title, text: label, disabled: !!status || (!inCart && full) });
      b.addEventListener('click', () => { inCart ? cart.remove(c.slug) : cart.add(c); byId('picker').querySelector('[data-pick="' + c.slug + '"]')?.focus(); });
      return el('li', { class: inCart ? 'picked' : '' },
        el('span', { class: 'thumb', 'aria-hidden': 'true' }, cover(c.cover || c.slug)),
        el('span', { class: 'pick-text' }, el('span', { class: 'cat', text: c.category }), el('a', { href: '/curso?c=' + c.slug, text: c.title }),
          el('span', { class: 'muted', text: (c.hours || 80) + ' horas · ' + c.level + ' · ' + brl(c.finalCents ?? 1990) })),
        b);
    }));
    byId('picker-count').textContent = cart.get().items.length + ' de ' + cart.MAX + ' cursos escolhidos';
  }
  for (const b of document.querySelectorAll('[data-area]')) b.addEventListener('click', () => {
    area = b.dataset.area;
    for (const x of document.querySelectorAll('[data-area]')) x.setAttribute('aria-pressed', String(x === b));
    picker();
  });
  for (const b of document.querySelectorAll('[data-target]')) b.addEventListener('click', () => {
    const n = Number(b.dataset.target);
    byId('picker-hint').textContent = n === 1 ? 'Escolha 1 curso. Se quiser, adicione outro depois e o combo se aplica sozinho.'
      : 'Escolha ' + n + ' cursos de qualquer área. O desconto do combo entra automaticamente.';
    byId('escolha')?.scrollIntoView({ block: 'start' });
    byId('escolha-title')?.focus({ preventScroll: true });
  });

  // Página do carrinho: cursos da mesma área para completar o combo.
  function suggest() {
    const root = byId('cart-suggest');
    if (!root) return;
    const items = cart.get().items;
    root.closest('section').hidden = !items.length || items.length >= cart.MAX;
    const areas = new Set(items.map(i => i.category));
    const options = courses().filter(c => c.open && c.comboEligible !== false && !cart.has(c.slug) && !cart.statusOf(c.slug))
      .sort((a, b) => Number(areas.has(b.category)) - Number(areas.has(a.category)) || (a.order ?? 0) - (b.order ?? 0)).slice(0, 4);
    root.replaceChildren(...options.map(c => {
      const b = el('button', { type: 'button', class: 'btn btn-line', 'data-pick': c.slug, 'aria-label': 'Adicionar ' + c.title, text: 'Adicionar' });
      b.addEventListener('click', () => cart.add(c));
      return el('li', {}, el('span', { class: 'thumb', 'aria-hidden': 'true' }, cover(c.cover || c.slug)),
        el('span', { class: 'pick-text' }, el('a', { href: '/curso?c=' + c.slug, text: c.title }), el('span', { class: 'muted', text: c.category + ' · ' + (c.hours || 80) + ' horas' })), b);
    }));
  }

  const draw = () => {
    modalities(); picker(); suggest();
    cart.summary(byId('combo-summary'), { heading: 'Seu combo' });
    cart.summary(byId('cart-summary'), { heading: 'Cursos escolhidos' });
  };
  cart.on(draw);
  draw();
  cart.ready.then(({ presets: list }) => {
    presets(list);
    const com = new URLSearchParams(location.search).get('com');
    if (com && /^[a-z0-9-]{3,80}$/.test(com) && find(com) && !cart.has(com)) cart.add(com);
    draw();
  });
})();
