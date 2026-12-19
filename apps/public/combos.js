// NeXo Cursos — "Monte seu combo" (página inicial e página de combos) e página do carrinho.
// Fluxo único: escolher a modalidade (Individual, Combo Duplo ou Combo Triplo) e, em seguida, os cursos.
// O total e a economia se atualizam a cada escolha; nada entra ou sai do carrinho sem a ação do visitante.
// Usa o carrinho de carrinho.js (salvo neste navegador, inclusive depois de entrar na conta).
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
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(slug, 'cover', { decorative: true, sizes: '160px' });
    const t = document.createElement('template');
    t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || '';
    return t.content.firstElementChild || el('span');
  };
  const courses = () => {
    const live = cart.catalog();
    return live ? [...live.values()] : (window.NEXO_CATALOG || []).map((c, i) => ({ ...c, hours: (window.NEXO_PROGRAMS?.[c.slug]?.modules || []).reduce((s, m) => s + m[1], 0) || 80, finalCents: 1990, priceCents: 1990, cover: c.slug, open: false, comboEligible: true, order: i }));
  };
  const find = slug => courses().find(c => c.slug === slug);
  const NAME = { 1: 'Individual', 2: 'Combo Duplo', 3: 'Combo Triplo' };
  const plural = n => n === 1 ? '1 curso' : n + ' cursos';
  // Preço de cada curso: "De R$ X por R$ Y" com a economia do curso (vinda da API, em centavos).
  const was = c => c.savingsCents > 0 ? c.priceCents : (c.referenceCents > (c.finalCents ?? 0) ? c.referenceCents : null);
  const courseSave = c => c.savingsCents > 0 ? c.savingsCents : (c.referenceSavingsCents || 0);

  // ---------- Montador: modalidade + cursos + resumo ----------
  function builders() { return document.querySelectorAll('[data-builder]'); }
  let area = '';

  // O que falta para prosseguir, sempre em palavras: escolher a modalidade, completar ou reduzir a seleção.
  function status(n, mode) {
    if (!mode) return ['Escolha uma modalidade para começar.', ''];
    if (n > mode) return ['Você escolheu ' + plural(n) + ', mas o ' + NAME[mode] + ' inclui ' + plural(mode) + '. Desmarque ' + plural(n - mode) + ' para continuar.', 'warn'];
    if (n === mode) return [mode === 1 ? 'Curso escolhido. Confira o resumo e continue para a compra.' : 'Seu combo está completo!', 'ok'];
    return ['Você selecionou ' + n + ' de ' + plural(mode) + '. ' + (n ? 'Escolha mais ' + plural(mode - n) : 'Marque ' + plural(mode)) + ' para continuar.', ''];
  }
  const missing = (n, mode) => !mode ? 'Escolha uma modalidade para continuar.' : n < mode ? 'Falta escolher ' + plural(mode - n) + ' para continuar.'
    : n > mode ? 'Desmarque ' + plural(n - mode) + ' para continuar.' : '';

  // Cada linha é um curso: a caixa de seleção (visível, com área de toque de 44 × 44), a capa e o texto ficam no
  // mesmo rótulo, então marcar ou desmarcar funciona pelo rótulo e pela linha inteira. "Ver curso" fica fora do
  // rótulo e abre os detalhes sem mexer na seleção.
  function options(root, mode) {
    const n = cart.get().items.length;
    const list = courses().filter(c => c.comboEligible !== false && (!area || c.category === area));
    return el('ul', { class: 'pick-list', 'aria-label': 'Cursos disponíveis' }, ...list.map(c => {
      const state = cart.statusOf(c.slug), inCart = cart.has(c.slug);
      const blocked = state === 'owned' || state === 'pending' || state === 'closed';
      const full = !inCart && n >= (mode || cart.MAX);
      const id = (root.dataset.builder || 'b') + '-pick-' + c.slug;
      const box = el('input', { type: 'checkbox', id, 'data-pick': c.slug, checked: inCart, disabled: blocked || full,
        'aria-describedby': id + '-info' });
      box.addEventListener('change', () => {
        if (box.checked) cart.add(c); else cart.remove(c.slug);
        root.querySelector('[data-pick="' + c.slug + '"]')?.focus();
      });
      const note = state === 'owned' ? 'Você já tem este curso' : state === 'pending' ? 'Em um Pix pendente' : state === 'closed' ? 'Inscrições em breve'
        : full ? 'Limite da modalidade atingido' : '';
      const before = was(c);
      const row = el('li', { class: (inCart ? 'picked' : '') + (blocked || full ? ' off' : '') },
        el('label', { for: id, class: 'pick-label' },
          el('span', { class: 'pick-check' }, box, el('span', { class: 'pick-box', 'aria-hidden': 'true' })),
          el('span', { class: 'thumb', 'aria-hidden': 'true' }, cover(c.cover || c.slug)),
          el('span', { class: 'pick-text' }, el('span', { class: 'cat', text: c.category }), el('strong', { text: c.title }),
            el('span', { class: 'muted', id: id + '-info' }, (c.hours || 80) + ' horas · ' + c.level + ' · ',
              before ? el('s', { text: brl(before) }) : null, before ? ' ' : null, el('b', { text: brl(c.finalCents ?? 1990) }),
              note ? ' · ' + note : null))),
        el('a', { class: 'pick-more', href: window.NEXO_COURSE_URL(c.slug), 'aria-label': 'Ver curso: ' + c.title, text: 'Ver curso' }));
      // Clique na borda da linha (fora do rótulo e do link) também marca ou desmarca.
      row.addEventListener('click', event => { if (event.target === row && !box.disabled) box.click(); });
      return row;
    }));
  }

  // Quando a modalidade escolhida comporta menos cursos do que os já marcados, as escolhas aparecem aqui para
  // revisão, mesmo que o filtro por área as esconda da lista. Nada é retirado sem a ação do visitante.
  function review(n, mode) {
    if (!mode || n <= mode) return null;
    return el('div', { class: 'builder-review', role: 'group', 'aria-label': 'Escolhas para revisar' },
      el('p', {}, el('strong', { text: 'Revise as suas escolhas.' }), ' O ' + NAME[mode] + ' inclui ' + plural(mode) + ' e você marcou ' + n + '. Retire ' + plural(n - mode) + ':'),
      el('ul', {}, ...cart.get().items.map(i => el('li', {}, el('span', { text: i.title }),
        el('button', { type: 'button', class: 'btn btn-line btn-sm', 'data-remove': i.slug, 'aria-label': 'Retirar ' + i.title, text: 'Retirar' })))));
  }

  function summary(mode) {
    const p = cart.price(), items = cart.get().items;
    const ready = mode && items.length === mode;
    const go = el('a', { class: 'btn btn-solid wide' + (ready ? '' : ' is-disabled'), href: ready ? cart.checkoutUrl() : '#',
      'aria-disabled': ready ? null : 'true', text: 'Continuar para a compra' });
    go.addEventListener('click', event => { if (!ready) event.preventDefault(); });
    const target = mode >= 2 ? cart.tiers().find(t => t.size === mode && t.enabled) : null;
    return el('div', { class: 'builder-sum' },
      el('h3', { text: mode ? 'Resumo · ' + NAME[mode] : 'Resumo' }),
      items.length ? el('ul', { class: 'sum-list' }, ...items.map(i => el('li', {},
        el('span', { text: i.title }),
        el('span', { class: 'sum-price' }, i.wasCents ? el('s', { text: brl(i.wasCents) }) : null, ' ', el('strong', { text: brl(i.priceCents) })),
        el('button', { type: 'button', class: 'linklike', 'data-remove': i.slug, 'aria-label': 'Remover ' + i.title, text: 'Remover' })))) :
        el('p', { class: 'muted', text: 'Nenhum curso escolhido ainda.' }),
      el('dl', { class: 'sum-lines' },
        el('dt', { text: items.length > 1 ? 'Soma dos valores individuais' : 'Valor do curso' }), el('dd', { text: brl(p.sum) }),
        p.save ? el('dt', { text: 'Desconto do ' + p.label }) : null, p.save ? el('dd', { class: 'save', text: '− ' + brl(p.save) }) : null,
        el('dt', { class: 'total', text: 'Total à vista no Pix' }), el('dd', { class: 'total', text: brl(p.total) })),
      p.save ? el('p', { class: 'cart-save', text: 'Economia do combo: ' + brl(p.save) + ' em relação à compra avulsa · ' + brl(Math.round(p.perCourse)) + ' por curso' }) : null,
      target && items.length < mode ? el('p', { class: 'hint', text: 'Com ' + plural(mode) + ', o total fica em ' + brl(target.priceCents) + '.' }) : null,
      el('p', { class: 'hint', text: 'O valor de cada curso já tem o desconto individual. O desconto do combo é calculado sobre esses valores.' }),
      go,
      ready ? null : el('p', { class: 'sum-missing', text: missing(items.length, mode) }));
  }

  function drawBuilder(root) {
    const mode = cart.mode();
    for (const r of root.querySelectorAll('input[name$="modalidade"]')) {
      r.checked = Number(r.value) === mode;
      r.closest('.mod-card')?.classList.toggle('active', r.checked);
    }
    const pick = root.querySelector('[data-pick-area]');
    if (!pick) return;
    // Na página inicial, a escolha dos cursos abre no mesmo bloco depois que a modalidade é escolhida.
    pick.hidden = !mode && root.dataset.builder === 'home';
    const n = cart.get().items.length;
    const [message, kind] = status(n, mode);
    const live = root.querySelector('[data-builder-status]');
    if (live && live.textContent !== message) live.textContent = message;
    if (live) live.dataset.kind = kind;
    const chips = el('div', { class: 'area-tabs', role: 'group', 'aria-label': 'Filtrar por área' }, ...['', 'Inteligência artificial', 'Carreira', 'Excel'].map(a => {
      const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(area === a), text: a || 'Todas' });
      b.addEventListener('click', () => { area = a; draw(); root.querySelector('.area-tabs [aria-pressed="true"]')?.focus(); });
      return b;
    }));
    root.querySelector('[data-builder-list]')?.replaceChildren(...[review(n, mode), chips, options(root, mode)].filter(Boolean));
    const sum = root.querySelector('[data-builder-sum]');
    sum?.replaceChildren(summary(mode));
    for (const b of root.querySelectorAll('[data-builder-list] [data-remove], [data-builder-sum] [data-remove]')) b.addEventListener('click', () => {
      cart.remove(b.dataset.remove);
      root.querySelector('[data-builder-status]')?.focus({ preventScroll: true });
    });
  }

  for (const root of builders()) {
    for (const r of root.querySelectorAll('input[name$="modalidade"]')) {
      r.addEventListener('change', () => {
        cart.setMode(Number(r.value));
        // Ao escolher a modalidade, o foco segue para a escolha dos cursos (mesmo fluxo).
        requestAnimationFrame(() => root.querySelector('[data-builder-status]')?.scrollIntoView({ block: 'nearest' }));
      });
    }
  }

  // ---------- Combos recomendados ----------
  function presets(list) {
    const root = byId('presets');
    if (!root) return;
    // Na página inicial aparecem só os primeiros (data-limit); a escolha preenche o montador.
    const limit = Number(root.dataset.limit) || list.length;
    root.replaceChildren(...list.slice(0, limit).map(p => {
      const items = p.courses.map(find).filter(Boolean);
      const sum = items.reduce((s, c) => s + (c.finalCents ?? 1990), 0);
      const t = cart.tiers().find(x => x.size === items.length && x.enabled);
      const total = t ? Math.min(sum, t.priceCents) : sum;
      const blocked = items.filter(c => ['owned', 'pending'].includes(cart.statusOf(c.slug)));
      const b = el('button', { type: 'button', class: 'btn btn-solid', 'data-preset': p.slug, 'aria-pressed': 'false', text: 'Escolher este combo' });
      b.addEventListener('click', () => {
        const added = cart.set(p.courses, p.slug);
        cart.setMode(Math.max(1, added));
        const target = document.querySelector('[data-builder]');
        if (!target) { location.href = '/carrinho'; return; }
        target.querySelector('[data-builder-sum]')?.scrollIntoView({ block: 'nearest' });
        target.querySelector('[data-builder-status]')?.focus({ preventScroll: true });
      });
      return el('article', { class: 'preset' + (p.featured ? ' featured' : '') },
        el('div', { class: 'preset-covers', 'aria-hidden': 'true' }, ...items.map(c => cover(c.cover || c.slug))),
        el('h3', { text: p.title }),
        el('p', { class: 'muted', text: p.summary }),
        el('ul', { class: 'preset-list' }, ...items.map(c => el('li', {}, el('a', { href: window.NEXO_COURSE_URL(c.slug), text: c.title })))),
        blocked.length ? el('p', { class: 'warn', text: 'Você já tem ou está pagando: ' + blocked.map(c => c.title.split(' — ')[0]).join(', ') + '. O combo entra sem esse curso.' }) : null,
        el('div', { class: 'preset-foot' },
          el('p', { class: 'preset-price' }, el('strong', { text: brl(total) }), el('span', { class: 'preset-hours', text: items.reduce((h, c) => h + (c.hours || 80), 0) + ' horas' })),
          el('p', { class: 'preset-save', text: sum > total ? 'Economia do combo de ' + brl(sum - total) : 'Valor dos cursos somados' }),
          b));
    }));
    markPresets();
  }
  function markPresets() {
    const chosen = cart.get().preset;
    for (const b of document.querySelectorAll('[data-preset]')) {
      const on = b.dataset.preset === chosen;
      b.closest('.preset')?.classList.toggle('selected', on);
      b.setAttribute('aria-pressed', String(on));
      const label = on ? 'Combo escolhido' : 'Escolher este combo';
      if (b.textContent !== label) b.textContent = label;
    }
  }

  // ---------- Página do carrinho: cursos para completar o combo ----------
  function suggest() {
    const root = byId('cart-suggest');
    if (!root) return;
    const items = cart.get().items;
    root.closest('section').hidden = !items.length || items.length >= cart.MAX;
    const areas = new Set(items.map(i => i.category));
    const list = courses().filter(c => c.open && c.comboEligible !== false && !cart.has(c.slug) && !cart.statusOf(c.slug))
      .sort((a, b) => Number(areas.has(b.category)) - Number(areas.has(a.category)) || (a.order ?? 0) - (b.order ?? 0)).slice(0, 4);
    root.replaceChildren(...list.map(c => {
      const b = el('button', { type: 'button', class: 'btn btn-line', 'data-pick': c.slug, 'aria-label': 'Adicionar ' + c.title, text: 'Adicionar' });
      b.addEventListener('click', () => { cart.add(c); cart.setMode(cart.get().items.length); });
      return el('li', {}, el('span', { class: 'thumb', 'aria-hidden': 'true' }, cover(c.cover || c.slug)),
        el('span', { class: 'pick-text' }, el('a', { href: window.NEXO_COURSE_URL(c.slug), text: c.title }), el('span', { class: 'muted', text: c.category + ' · ' + (c.hours || 80) + ' horas' })), b);
    }));
  }

  const draw = () => {
    for (const root of builders()) drawBuilder(root);
    markPresets();
    suggest();
    cart.summary(byId('cart-summary'), { heading: 'Cursos escolhidos' });
  };
  cart.on(draw);
  draw();
  cart.ready.then(({ presets: list }) => {
    presets(list);
    // "Montar combo com este curso" (página do curso): já começa com o curso escolhido.
    const com = new URLSearchParams(location.search).get('com');
    if (com && /^[a-z0-9-]{3,80}$/.test(com) && find(com) && !cart.has(com)) cart.add(com);
    // Quem chega com cursos no carrinho e sem modalidade vê a modalidade correspondente à escolha atual.
    if (!cart.mode() && cart.get().items.length) cart.setMode(cart.get().items.length);
    draw();
  });
})();
