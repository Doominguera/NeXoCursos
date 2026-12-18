// NeXo Cursos — prévia das avaliações de exemplo (somente homologação).
// Liga só quando a API informa a configuração explícita (REVIEWS_PREVIEW=on). Os dados vêm de arquivos separados
// (/exemplos/avaliacoes.json e /exemplos/retratos), nunca do banco, e toda seção leva o aviso de exemplo.
// Nada daqui entra nas médias reais, nos dados estruturados de SEO ou na versão de produção.
(() => {
  const NOTICE = 'Avaliações de exemplo · Perfis e relatos criados para testes, com retratos gerados por IA';
  const path = location.pathname.replace(/\/+$/, '').replace(/\.html$/, '') || '/';
  const courseSlug = path.match(/^\/cursos\/([a-z0-9-]{3,80})$/)?.[1] || '';
  const where = path === '/avaliacoes' ? 'lista' : courseSlug ? 'curso' : path === '/cursos' ? 'catalogo' : path === '/' || path === '/index' ? 'inicio' : '';
  if (!where) return;

  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') node.textContent = v; else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  const STAR = 'm12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z';
  const star = off => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (off) s.setAttribute('class', 'off');
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('fill', 'currentColor'); p.setAttribute('d', STAR);
    s.append(p);
    return s;
  };
  const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const stars = n => {
    const box = el('span', { class: 'stars', role: 'img', 'aria-label': n + ' de 5 estrelas' });
    for (let i = 1; i <= 5; i++) box.append(star(i > n));
    return box;
  };
  const mean = list => list.reduce((s, r) => s + r.nota, 0) / list.length;
  const count = n => n + (n === 1 ? ' avaliação de exemplo' : ' avaliações de exemplo');
  const plain = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const courseUrl = window.NEXO_COURSE_URL || (s => '/cursos/' + s);
  const notice = () => el('p', { class: 'ex-notice', role: 'note', text: NOTICE });
  const heading = (tag, id, text) => el('div', { class: 'ex-title' }, el(tag, { id, text }), notice());
  const average = (value, label) => el('p', { class: 'ex-avg' },
    el('span', { class: 'stars', role: 'img', 'aria-label': two(value) + ' de 5 estrelas' }, star(false)),
    el('strong', { text: two(value) }), el('span', { text: label }));

  // Cartão: retrato circular (espaço reservado; iniciais se a imagem falhar), nome, idade, cidade/UF, estrelas e relato.
  const initials = name => { const p = name.trim().split(/\s+/); return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase(); };
  const card = (r, withCourse) => {
    const img = el('img', { src: '/exemplos/' + r.foto, alt: '', width: '204', height: '204', loading: 'lazy', decoding: 'async' });
    const photo = el('span', { class: 'ex-photo' }, el('span', { class: 'ex-initials', 'aria-hidden': 'true', text: initials(r.nome) }), img);
    img.addEventListener('error', () => { img.remove(); photo.classList.add('no-photo'); });
    const text = el('p', { class: 'ex-text clamp', id: 'ex-texto-' + r.id, text: r.comentario });
    const more = el('button', { type: 'button', class: 'ex-more', 'aria-expanded': 'false', 'aria-controls': text.id, hidden: true, text: 'Ler mais' });
    more.addEventListener('click', () => {
      const open = more.getAttribute('aria-expanded') !== 'true';
      text.classList.toggle('clamp', !open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Mostrar menos' : 'Ler mais';
    });
    return el('article', { class: 'ex-card', 'data-id': r.id, 'data-curso': r.curso_slug, 'aria-label': 'Avaliação de exemplo de ' + r.nome },
      el('header', { class: 'ex-head' }, photo,
        el('div', { class: 'ex-who' }, el('strong', { text: r.nome }), el('span', { text: r.idade + ' anos · ' + r.cidade + '/' + r.uf })),
        stars(r.nota)),
      text, more,
      withCourse ? el('a', { class: 'ex-course', href: courseUrl(r.curso_slug), text: r.curso }) : null);
  };
  // "Ler mais" só aparece quando o relato não cabe no cartão; o texto completo continua na página.
  const fit = root => {
    for (const more of root.querySelectorAll('.ex-more')) {
      if (more.getAttribute('aria-expanded') === 'true') continue;
      const text = more.previousElementSibling;
      // Altura com e sem o limite de linhas: funciona também onde o texto recolhido não informa a altura total.
      const closed = text.clientHeight;
      text.classList.remove('clamp');
      const open = text.clientHeight;
      text.classList.add('clamp');
      more.hidden = open <= closed + 1;
    }
  };
  const grid = (items, withCourse) => el('div', { class: 'ex-grid' }, ...items.map(r => card(r, withCourse)));

  // ---------- Página de avaliações: lista completa com filtros, busca e "Carregar mais" ----------
  const PAGE = 12;
  function list(all, courses) {
    const params = new URLSearchParams(location.search);
    const fCourse = el('select', { id: 'ex-curso' }, el('option', { value: '', text: 'Todos os cursos' }), ...courses.map(c => el('option', { value: c.slug, text: c.titulo })));
    const grades = [...new Set(all.map(r => r.nota))].sort((a, b) => b - a);
    const fGrade = el('select', { id: 'ex-nota' }, el('option', { value: '', text: 'Todas as notas' }), ...grades.map(n => el('option', { value: String(n), text: n + (n === 1 ? ' estrela' : ' estrelas') })));
    const fText = el('input', { id: 'ex-busca', type: 'search', autocomplete: 'off', placeholder: 'Ex.: planilha, Recife, Laís', maxlength: '60' });
    const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
    const status = el('p', { class: 'count', role: 'status' });
    const courseBox = el('div', { class: 'ex-course-avg', hidden: true });
    const filtered = el('p', { class: 'ex-filtered', hidden: true });
    const results = el('div', { class: 'ex-grid', id: 'ex-lista' });
    const empty = el('div', { class: 'ex-empty', hidden: true },
      el('strong', { text: 'Nenhuma avaliação de exemplo encontrada' }),
      el('p', { text: 'Tente outra palavra, outro curso ou outra nota.' }));
    const emptyClear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
    empty.append(emptyClear);
    const more = el('button', { type: 'button', class: 'btn btn-line', text: 'Carregar mais' });
    const pos = el('span', { class: 'ex-pos' });
    if (courses.some(c => c.slug === params.get('curso'))) fCourse.value = params.get('curso');
    if (grades.includes(Number(params.get('nota')))) fGrade.value = params.get('nota');
    fText.value = (params.get('q') || '').slice(0, 60);
    let limit = Math.max(PAGE, Math.min(all.length, Number(history.state?.exemplos) || PAGE));

    const draw = () => {
      const q = plain(fText.value.trim());
      const inCourse = fCourse.value ? all.filter(r => r.curso_slug === fCourse.value) : all;
      const shown = inCourse.filter(r => (!fGrade.value || r.nota === Number(fGrade.value)) &&
        (!q || plain(r.nome + ' ' + r.cidade + ' ' + r.uf + ' ' + r.comentario + ' ' + r.curso).includes(q)));
      const narrowed = shown.length !== inCourse.length;
      status.textContent = count(shown.length) + (fCourse.value ? ' de ' + courses.find(c => c.slug === fCourse.value).titulo : '') + (narrowed ? ' com os filtros aplicados' : '');
      // A média do curso vem de todas as avaliações de exemplo dele: não muda com a página, a nota ou a busca.
      courseBox.hidden = !fCourse.value;
      if (fCourse.value) {
        const c = courses.find(x => x.slug === fCourse.value);
        courseBox.replaceChildren(el('strong', { class: 'ex-course-title', text: c.titulo }),
          average(c.media, 'Média de exemplo do curso · ' + count(c.total)),
          el('a', { class: 'link', href: courseUrl(c.slug), text: 'Abrir a página do curso' }));
      }
      filtered.hidden = !narrowed || !shown.length;
      if (!filtered.hidden) filtered.textContent = 'Média dos resultados filtrados: ' + two(mean(shown)) + ' (' + count(shown.length) + ')';
      results.replaceChildren(...shown.slice(0, limit).map(r => card(r, true)));
      empty.hidden = shown.length > 0;
      more.hidden = shown.length <= limit;
      pos.textContent = shown.length ? 'Mostrando ' + Math.min(limit, shown.length) + ' de ' + shown.length : '';
      clear.disabled = !fCourse.value && !fGrade.value && !fText.value;
      const next = new URLSearchParams();
      if (fCourse.value) next.set('curso', fCourse.value);
      if (fGrade.value) next.set('nota', fGrade.value);
      if (fText.value.trim()) next.set('q', fText.value.trim());
      // O endereço guarda os filtros: ao voltar da página de um curso, a lista reabre no mesmo ponto.
      const qs = next.toString();
      history.replaceState({ ...(history.state || {}), exemplos: limit }, '', location.pathname + (qs ? '?' + qs : '') + (qs || location.hash === '#exemplos' ? '#exemplos' : location.hash));
      requestAnimationFrame(() => fit(results));
    };
    const reset = () => { fCourse.value = ''; fGrade.value = ''; fText.value = ''; limit = PAGE; draw(); fText.focus(); };
    for (const f of [fCourse, fGrade]) f.addEventListener('change', () => { limit = PAGE; draw(); });
    let timer;
    fText.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { limit = PAGE; draw(); }, 150); });
    clear.addEventListener('click', reset);
    emptyClear.addEventListener('click', reset);
    more.addEventListener('click', () => {
      const from = limit;
      limit += PAGE; draw();
      results.children[from]?.querySelector('a, button:not([hidden])')?.focus({ preventScroll: true });
    });
    addEventListener('resize', () => fit(results), { passive: true });

    const five = all.filter(r => r.nota === 5).length;
    const overview = el('div', { class: 'ex-summary' },
      el('div', { class: 'ex-score' }, el('strong', { text: two(mean(all)) }), stars(Math.round(mean(all))), el('span', { text: 'Média geral de exemplo · ' + count(all.length) })),
      el('ul', { class: 'ex-dist', 'aria-label': 'Distribuição das notas de exemplo' }, ...grades.map(n => {
        const total = all.filter(r => r.nota === n).length;
        return el('li', {}, el('span', { text: n + (n === 1 ? ' estrela' : ' estrelas') }), el('progress', { max: String(all.length), value: String(total), 'aria-hidden': 'true' }), el('span', { text: String(total) }));
      })),
      el('p', { class: 'ex-ages', text: five + ' notas de 5 estrelas · perfis de ' + Math.min(...all.map(r => r.idade)) + ' a ' + Math.max(...all.map(r => r.idade)) + ' anos' }));
    // No celular a relação por curso abre recolhida, para os filtros e os relatos aparecerem logo.
    const table = el('details', { class: 'ex-by-course', open: matchMedia('(min-width: 700px)').matches },
      el('summary', {}, el('h3', { id: 'ex-por-curso', text: 'Avaliações de exemplo por curso' }), el('span', { class: 'ex-by-n', text: courses.length + ' cursos' })),
      el('ul', { 'aria-labelledby': 'ex-por-curso' }, ...courses.map(c => {
        const b = el('button', { type: 'button', class: 'ex-row' }, el('span', { class: 'ex-row-title', text: c.titulo }),
          el('span', { class: 'ex-row-n', text: c.total + (c.total === 1 ? ' avaliação' : ' avaliações') }), el('span', { class: 'ex-row-avg', text: two(c.media) }),
          el('span', { class: 'sr-only', text: ' de média de exemplo. Filtrar a lista por este curso.' }));
        b.addEventListener('click', () => { fCourse.value = c.slug; fGrade.value = ''; fText.value = ''; limit = PAGE; draw(); status.scrollIntoView({ block: 'center' }); fCourse.focus({ preventScroll: true }); });
        return el('li', {}, b);
      })));
    const section = el('section', { class: 'section', id: 'exemplos', 'aria-labelledby': 'ex-titulo' }, el('div', { class: 'wrap' },
      heading('h2', 'ex-titulo', 'Avaliações de exemplo'),
      overview, table,
      el('div', { class: 'ex-tools', role: 'search', 'aria-label': 'Filtrar avaliações de exemplo' },
        el('div', {}, el('label', { for: 'ex-curso', text: 'Curso' }), fCourse),
        el('div', {}, el('label', { for: 'ex-nota', text: 'Nota' }), fGrade),
        el('div', { class: 'ex-search' }, el('label', { for: 'ex-busca', text: 'Buscar por palavra, nome ou cidade' }), fText),
        clear),
      status, courseBox, filtered, results, empty,
      el('p', { class: 'ex-more-row' }, pos, more)));
    const anchor = document.querySelector('[data-reviews="page"]')?.closest('section');
    if (anchor) anchor.after(section); else document.querySelector('main')?.append(section);
    draw();
    if (location.hash === '#exemplos') section.scrollIntoView();
  }

  // ---------- Página do curso: média e quantidade do curso, três primeiros relatos e link para a lista filtrada ----------
  function course(all, courses) {
    const c = courses.find(x => x.slug === courseSlug);
    const host = document.querySelector('[data-reviews="course"]');
    if (!c || !host) return;
    const items = all.filter(r => r.curso_slug === c.slug);
    const box = el('div', { class: 'ex-block', id: 'exemplos' },
      heading('h3', 'ex-titulo', 'Avaliações de exemplo'),
      average(c.media, 'Média de exemplo · ' + count(c.total) + ' deste curso'),
      grid(items.slice(0, 3), false),
      el('p', { class: 'ex-more-row' }, el('a', { class: 'btn btn-line', href: '/avaliacoes?curso=' + encodeURIComponent(c.slug) + '#exemplos', text: 'Ver todas as avaliações' })));
    host.after(box);
    requestAnimationFrame(() => fit(box));
    addEventListener('resize', () => fit(box), { passive: true });
  }

  // ---------- Página inicial: três relatos de cursos diferentes no espaço de avaliações ----------
  function home(all, courses) {
    const host = document.querySelector('[data-reviews="home"]');
    if (!host) return;
    const picks = courses.slice(0, 3).map(c => all.find(r => r.curso_slug === c.slug)).filter(Boolean);
    const box = el('div', { class: 'ex-block', id: 'exemplos' },
      heading('h3', 'ex-titulo', 'Avaliações de exemplo'),
      average(mean(all), 'Média de exemplo · ' + count(all.length)),
      grid(picks, true),
      el('p', { class: 'ex-more-row' }, el('a', { class: 'btn btn-line', href: '/avaliacoes#exemplos', text: 'Ver todas as avaliações' })));
    host.after(box);
    requestAnimationFrame(() => fit(box));
  }

  // ---------- Cartões de curso (catálogo e fileiras): nota isolada, sempre como "Média de exemplo" ----------
  function cards(courses) {
    const by = new Map(courses.map(c => [c.slug, c]));
    const mark = node => {
      if (node.querySelector('.ex-rating')) return;
      const slug = node.querySelector('h3 a[href]')?.getAttribute('href').match(/\/cursos\/([a-z0-9-]{3,80})$/)?.[1];
      const c = by.get(slug), meta = node.querySelector('.course-meta');
      if (!c || !meta) return;
      meta.after(el('p', { class: 'ex-rating' },
        el('span', { class: 'stars', role: 'img', 'aria-label': 'Média de exemplo: ' + two(c.media) + ' de 5 estrelas' }, star(false)),
        el('strong', { 'aria-hidden': 'true', text: two(c.media) }), el('span', { 'aria-hidden': 'true', text: 'Média de exemplo' })));
    };
    const scan = () => document.querySelectorAll('article.course').forEach(mark);
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
    scan();
  }

  const get = url => fetch(url, { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null);
  (async () => {
    const config = await get('/api/v1/reviews/exemplos');
    if (!config?.enabled) return;
    const data = await get('/exemplos/avaliacoes.json');
    if (!data || !Array.isArray(data.cursos)) return;
    // Só entram registros marcados como exemplo de homologação e que pertencem ao curso do próprio grupo.
    const valid = r => r && r.simulada === true && r.foto_sintetica === true && r.ambiente === 'homologacao' && typeof r.id === 'string' &&
      Number.isInteger(r.nota) && r.nota >= 1 && r.nota <= 5 && /^retratos\/[a-z0-9_-]+\.webp$/.test(r.foto || '');
    const seen = new Set(), all = [], courses = [];
    for (const g of data.cursos) {
      const items = (g.avaliacoes || []).filter(r => valid(r) && r.curso_slug === g.slug && !seen.has(r.id) && seen.add(r.id)).map(r => ({ ...r, curso: g.titulo }));
      if (!items.length) continue;
      courses.push({ slug: g.slug, titulo: g.titulo, total: items.length, media: mean(items) });
      all.push(...items);
    }
    if (!all.length) return;
    // O estilo é carregado antes de desenhar: as medidas de "Ler mais" dependem dele (e das fontes, conferidas depois).
    await new Promise(done => {
      const link = el('link', { rel: 'stylesheet', href: '/exemplos.css' });
      link.addEventListener('load', done);
      link.addEventListener('error', done);
      document.head.append(link);
    });
    document.documentElement.dataset.exemplos = 'on';
    document.fonts?.ready.then(() => fit(document));
    if (where === 'lista') list(all, courses);
    if (where === 'curso') course(all, courses);
    if (where === 'inicio') home(all, courses);
    if (where !== 'lista') cards(courses);
  })();
})();
