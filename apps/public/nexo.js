// NeXo Cursos — comportamento das páginas públicas (menu, catálogo e página do curso).
// Sem dependências, sem rastreamento e sem armazenamento no navegador.
(() => {
  const byId = id => document.getElementById(id);
  const catalog = window.NEXO_CATALOG || [];
  const norm = text => text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[̀-ͯ]/g, '');
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === 'text') node.textContent = value; else node.setAttribute(key, value);
    }
    node.append(...children);
    return node;
  };

  // Capas: arte vetorial própria por área (rede, degraus ou grade) e densidade pelo nível. Sem imagens externas.
  const NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
  const hash = text => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const cover = course => {
    const tone = { 'Inteligência artificial': '#18a9be', 'Carreira': '#e0a526', 'Excel': '#2fa36b' }[course.category] || '#18a9be';
    const level = ['Iniciante', 'Intermediário', 'Avançado'].indexOf(course.level) + 1;
    let seed = hash(course.slug);
    const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    const svg = svgEl('svg', { viewBox: '0 0 320 140', class: 'cover', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'xMidYMid slice' });
    svg.append(svgEl('rect', { width: 320, height: 140, fill: '#0f2b4a' }));
    if (course.category === 'Inteligência artificial') {
      const n = 6 + level * 3, cols = Math.ceil(n / 3);
      const pts = Array.from({ length: n }, (_, i) => [24 + (i % cols) * (272 / (cols - 1 || 1)) + (rnd() - .5) * 30,
        24 + Math.floor(i / cols) * 46 + (rnd() - .5) * 26]);
      pts.forEach((a, i) => pts.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 90) svg.append(svgEl('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: tone, 'stroke-opacity': .35, 'stroke-width': 1.2 })); }));
      pts.forEach(([x, y], i) => svg.append(svgEl('circle', { cx: x, cy: y, r: i % 4 ? 3 : 5.5, fill: i % 4 ? '#e8f3f7' : tone })));
    } else if (course.category === 'Carreira') {
      const steps = 3 + level, w = 230 / steps, lit = Math.floor(rnd() * steps);
      for (let i = 0; i < steps; i++) {
        const h = 18 + i * (84 / steps) + rnd() * 18;
        svg.append(svgEl('rect', { x: 45 + i * w, y: 130 - h, width: w - 6, height: h, rx: 2, fill: i === lit ? tone : '#1d4f80' }));
      }
      const endY = 18 + rnd() * 20, midY = 60 + rnd() * 40;
      svg.append(svgEl('path', { d: `M40 ${118 - rnd() * 10} C 120 ${midY + 30}, 200 ${midY}, 285 ${endY}`, fill: 'none', stroke: '#e8f3f7', 'stroke-width': 2, 'stroke-dasharray': '4 6' }));
      svg.append(svgEl('circle', { cx: 285, cy: endY, r: 6, fill: tone }));
    } else {
      const cols = 6 + level * 2, rows = 4 + level, cw = 260 / cols, ch = 100 / rows;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const lit = rnd() < .18 + level * .05;
        svg.append(svgEl('rect', { x: 30 + c * cw, y: 20 + r * ch, width: cw - 3, height: ch - 3, rx: 1.5, fill: lit ? tone : '#1d4f80', 'fill-opacity': lit ? .9 : .55 }));
      }
    }
    return svg;
  };

  // Menu móvel
  const toggle = document.querySelector('.menu-toggle');
  const nav = byId('site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  // Catálogo: pesquisa sem acentos, área e nível combináveis
  const grid = byId('courses');
  if (grid) {
    const search = byId('search'), category = byId('category'), level = byId('level'), count = byId('count');
    const params = new URLSearchParams(location.search);
    if (params.get('area') && window.NEXO_CATEGORIES.includes(params.get('area'))) category.value = params.get('area');
    if (params.get('q')) search.value = params.get('q').slice(0, 80);
    const card = course => el('article', { class: 'course', 'data-cat': course.category },
      cover(course),
      el('p', { class: 'cat', text: course.category }),
      el('h3', {}, el('a', { href: '/curso?c=' + course.slug, text: course.title })),
      el('p', { class: 'sum', text: course.summary }),
      el('ul', { class: 'meta', 'aria-label': 'Características' },
        el('li', { text: course.level }), el('li', { text: '80 h mínimas' }), el('li', { text: 'Em preparação' })));
    const render = () => {
      const q = norm(search.value.trim());
      const list = catalog.filter(c => (!category.value || c.category === category.value) &&
        (!level || !level.value || c.level === level.value) &&
        (!q || q.split(/\s+/).every(term => norm(c.title + ' ' + c.summary + ' ' + c.category).includes(term))));
      grid.replaceChildren(...list.map(card));
      count.textContent = list.length === 1 ? '1 curso planejado' : list.length + ' cursos planejados';
      if (!list.length) {
        const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
        clear.addEventListener('click', () => { search.value = ''; category.value = ''; if (level) level.value = ''; render(); search.focus(); });
        grid.append(el('div', { class: 'empty' }, el('p', { text: 'Nenhum curso corresponde a esses filtros.' }), clear));
      }
    };
    search.addEventListener('input', render);
    category.addEventListener('change', render);
    level?.addEventListener('change', render);
    render();
  }

  // Matrículas abertas: ofertas reais do servidor, com preço e promoção vigentes
  const offerList = byId('offer-list');
  if (offerList) {
    const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    fetch('/api/v1/offers', { cache: 'no-store' }).then(r => r.ok ? r.json() : { items: [] }).then(({ items, mode }) => {
      if (!items?.length) return;
      offerList.replaceChildren(...items.map(o => el('article', { class: 'course offer' },
        el('p', { class: 'cat', text: mode === 'sandbox' ? 'Matrícula aberta' : 'Matrícula de homologação (simulada)' }),
        el('h3', {}, el('a', { href: '/checkout?versao=' + encodeURIComponent(o.versionId), text: o.title })),
        el('p', { class: 'price' }, ...(o.discountCents ? [el('s', { text: brl(o.priceCents) }), ' '] : []), el('strong', { text: brl(o.priceCents - o.discountCents) })),
        el('ul', { class: 'meta' }, el('li', { text: 'Pix' }), el('li', { text: '80 h mínimas' })))));
      byId('ofertas').hidden = false;
    }).catch(() => {});
  }

  // Indicação de ponto de partida: regra determinística sobre o catálogo, sem coleta de dados
  const guide = byId('guide');
  if (guide) {
    const order = ['Iniciante', 'Intermediário', 'Avançado'];
    guide.addEventListener('submit', event => {
      event.preventDefault();
      const data = new FormData(guide);
      const area = data.get('goal'), wanted = order.indexOf(data.get('level'));
      const options = catalog.filter(c => c.category === area)
        .sort((a, b) => Math.abs(order.indexOf(a.level) - wanted) - Math.abs(order.indexOf(b.level) - wanted) ||
          order.indexOf(a.level) - order.indexOf(b.level));
      const pick = options[0];
      const out = byId('guide-result');
      out.replaceChildren(
        el('p', { class: 'cat', text: 'Indicação para você' }),
        el('h3', {}, el('a', { href: '/curso?c=' + pick.slug, text: pick.title })),
        el('p', { text: pick.summary }),
        el('p', { class: 'small', text: options.length > 1 ? 'Também na área: ' + options.slice(1).map(c => c.title).join('; ') + '.' : '' }));
      out.focus?.();
    });
  }

  // Página do curso
  const root = byId('course-root');
  if (root) {
    // A página fica oculta até ser preenchida, evitando deslocamento de layout; o CSS a revela após 2 s em caso de falha.
    queueMicrotask(() => byId('course-page')?.classList.remove('pending'));
    const slug = new URLSearchParams(location.search).get('c');
    const course = catalog.find(c => c.slug === slug);
    if (!course) {
      document.title = 'Curso não encontrado | NeXo Cursos';
      byId('course-title').textContent = 'Curso não encontrado';
      byId('course-summary').textContent = 'O endereço pode estar incompleto. Confira os cursos disponíveis no catálogo.';
      root.replaceChildren(el('a', { class: 'btn btn-solid', href: '/cursos', text: 'Ver o catálogo' }));
      return;
    }
    document.title = course.title + ' | NeXo Cursos';
    document.querySelector('meta[name="description"]')?.setAttribute('content', course.summary);
    byId('course-cat').textContent = course.category;
    byId('course-cat').href = '/cursos?area=' + encodeURIComponent(course.category);
    byId('course-title').textContent = course.title;
    byId('course-cover').replaceChildren(cover(course));
    byId('course-summary').textContent = course.summary;
    byId('course-audience').textContent = course.audience;
    byId('course-requirements').textContent = course.requirements;
    byId('course-notfor').textContent = course.notFor;
    byId('course-practice').replaceChildren(...course.practice.map(p => el('li', { text: p })));
    byId('course-level').textContent = course.level;
    byId('course-area').textContent = course.category;
    const cat = { 'Carreira': '--cat-carreira', 'Excel': '--cat-excel' }[course.category] || '--cat-ia';
    byId('course-aside').style.setProperty('--cat', 'var(' + cat + ')');
    const related = catalog.filter(c => c.category === course.category && c.slug !== course.slug);
    byId('related').replaceChildren(...related.map(c => el('li', {}, el('a', { href: '/curso?c=' + c.slug, text: c.title }))));
  }
})();
