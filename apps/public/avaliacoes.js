// NeXo Cursos — "Avaliações dos alunos": uma única seção, ligada só às avaliações autênticas (GET /api/v1/reviews):
// as de alunos matriculados, aprovadas na moderação e com autorização de publicação, e as que os alunos fizeram em outra
// plataforma, registradas pela equipe com o texto, a nota e a data originais e a autorização (com a origem indicada no
// cartão). Não há perfis, retratos, relatos, médias ou contagens de teste: sem avaliações publicadas, a página inicial
// esconde a seção e as páginas dos cursos e de avaliações mostram apenas uma mensagem curta. A média e a distribuição
// aparecem a partir do mínimo de avaliações informado pela API.
(() => {
  const roots = [...document.querySelectorAll('[data-reviews]')];
  if (!roots.length) return;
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
  // Nota em estrelas com nome acessível: "4 de 5 estrelas".
  const stars = n => {
    const box = el('span', { class: 'stars', role: 'img', 'aria-label': n.toLocaleString('pt-BR') + ' de 5 estrelas' });
    for (let i = 1; i <= 5; i++) box.append(star(i > Math.round(n)));
    return box;
  };
  const one = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const count = n => n + (n === 1 ? ' avaliação' : ' avaliações');
  const plain = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const params = new URLSearchParams(location.search);
  const slug = params.get('c') || decodeURIComponent(location.pathname.match(/^\/cursos\/([a-z0-9-]+)\/?$/)?.[1] || '');
  const courseUrl = window.NEXO_COURSE_URL || (s => '/cursos/' + s);
  const when = r => r.createdAt ? new Date(r.createdAt * 1000) : null;
  const initials = name => { const p = String(name).trim().split(/\s+/); return ((p[0]?.[0] || '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase(); };

  // Cartão: identificação pública autorizada pelo aluno (o nome que ele escolheu, a idade, a cidade, o estado e a foto
  // do perfil aprovada pela equipe), nota em estrelas, relato e, quando a tela reúne vários cursos, o curso.
  const card = (r, withCourse) => {
    const text = el('p', { class: 'rv-text clamp', id: 'rv-texto-' + r.id, text: r.comment });
    const more = el('button', { type: 'button', class: 'rv-read', 'aria-expanded': 'false', 'aria-controls': text.id, hidden: true, text: 'Ler mais' });
    more.addEventListener('click', () => {
      const open = more.getAttribute('aria-expanded') !== 'true';
      text.classList.toggle('clamp', !open);
      more.setAttribute('aria-expanded', String(open));
      more.textContent = open ? 'Mostrar menos' : 'Ler mais';
    });
    const date = when(r);
    // Foto do perfil aprovada pela equipe (ou as iniciais) e, nas avaliações feitas na NeXo, idade, cidade e estado.
    const avatar = el('span', { class: 'rv-avatar' + (r.photo ? ' has-photo' : ''), 'aria-hidden': 'true' });
    if (r.photo) avatar.append(el('img', { src: r.photo, alt: '', width: '96', height: '96', loading: 'lazy', decoding: 'async' }));
    else avatar.textContent = initials(r.name);
    const place = Number.isInteger(r.age) && r.city && r.uf ? r.age + ' anos · ' + r.city + '/' + r.uf : null;
    return el('article', { class: 'rv-card', 'data-id': r.id, 'data-curso': r.slug, 'aria-label': 'Avaliação de ' + r.name },
      el('header', { class: 'rv-head' },
        avatar,
        el('div', { class: 'rv-who' }, el('strong', { text: r.name }),
          place ? el('span', { class: 'rv-place', text: place }) : null,
          el('span', { text: (r.origin === 'importada' ? 'Aluno' : 'Aluno matriculado') + (date ? ' · ' + date.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) : '') })),
        stars(r.rating)),
      text, more,
      // Origem discreta das avaliações feitas em outra plataforma de ensino.
      r.origin === 'importada' ? el('p', { class: 'rv-origin', text: 'Avaliação feita em ' + r.platform + ' e trazida para a NeXo com autorização.' }) : null,
      withCourse && r.course ? el('a', { class: 'rv-course', href: courseUrl(r.slug), text: r.course }) : null);
  };
  // "Ler mais" só aparece quando o relato não cabe no cartão; o texto completo continua na página.
  const fit = root => {
    for (const more of root.querySelectorAll('.rv-read')) {
      if (more.getAttribute('aria-expanded') === 'true') continue;
      const text = more.previousElementSibling;
      const closed = text.clientHeight;
      text.classList.remove('clamp');
      const open = text.clientHeight;
      text.classList.add('clamp');
      more.hidden = open <= closed + 1;
    }
  };
  const grid = (items, withCourse) => el('div', { class: 'rv-grid' }, ...items.map(r => card(r, withCourse)));
  const average = (data, label) => el('p', { class: 'rv-avg' },
    el('span', { class: 'stars', role: 'img', 'aria-label': one(data.average) + ' de 5 estrelas' }, star(false)),
    el('strong', { text: one(data.average) }), el('span', { text: label }));
  // Uma única ação para abrir a lista completa: linha própria, centralizada em relação à grade.
  const seeAll = href => el('p', { class: 'rv-all' }, el('a', { class: 'btn btn-line', href, text: 'Ver todas as avaliações' }));
  const empty = text => el('p', { class: 'rv-empty', text });
  // Com avaliações trazidas de outra plataforma na lista, uma linha explica a origem indicada nos cartões e o texto
  // de abertura deixa de dizer que todas são de alunos matriculados na NeXo.
  const originNote = data => data?.imported ? el('p', { class: 'rv-note', text: 'Algumas avaliações foram feitas por alunos na plataforma de ensino anterior e trazidas para a NeXo com autorização; a origem aparece no cartão.' }) : null;
  const lead = document.querySelector('[data-reviews-lead]');
  const has = data => Boolean(data && Array.isArray(data.items) && data.items.length);

  // Página inicial: até três relatos, de cursos diferentes quando houver. Sem avaliação publicada, a seção inteira fica
  // oculta (ela já vem oculta na página e só aparece quando há relatos para mostrar).
  function home(root, data) {
    const section = root.closest('section');
    if (!has(data)) { root.replaceChildren(); if (section) section.hidden = true; return; }
    if (section) section.hidden = false;
    const picks = [], seen = new Set();
    for (const r of data.items) { if (picks.length < 3 && !seen.has(r.slug)) { picks.push(r); seen.add(r.slug); } }
    for (const r of data.items) { if (picks.length < 3 && !picks.includes(r)) picks.push(r); }
    if (lead && data.imported) lead.textContent = 'Relatos de alunos publicados com autorização: os feitos na NeXo, após moderação, e os da plataforma de ensino anterior, com a origem indicada.';
    root.replaceChildren(...[data.enough ? average(data, 'Média de ' + count(data.count) + (data.imported ? ' de alunos' : ' de alunos matriculados')) : null,
      grid(picks, true), seeAll('/avaliacoes')].filter(Boolean));
  }

  // Página do curso: só as avaliações daquele curso; sem avaliações, a mensagem curta e nenhum controle vazio.
  function course(root, data) {
    if (!has(data)) { root.replaceChildren(empty('Este curso ainda não recebeu avaliações publicadas.')); return; }
    root.replaceChildren(
      data.enough ? average(data, 'Média de ' + count(data.count) + ' deste curso') : el('p', { class: 'rv-avg', text: count(data.count) + (data.count === 1 ? ' publicada' : ' publicadas') + ' deste curso' }),
      grid(data.items.slice(0, 3), false),
      ...[originNote(data)].filter(Boolean),
      seeAll('/avaliacoes?curso=' + encodeURIComponent(slug)));
    // Dados estruturados só com as avaliações feitas na NeXo (as trazidas de outra plataforma não entram) e a partir do
    // mínimo exigido para a média.
    if (data.structured && slug) {
      const title = document.getElementById('course-title')?.textContent;
      const ld = el('script', { type: 'application/ld+json' });
      ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Course', name: title, url: location.origin + courseUrl(slug),
        provider: { '@type': 'EducationalOrganization', name: 'NeXo Cursos' },
        aggregateRating: { '@type': 'AggregateRating', ratingValue: data.structured.average, reviewCount: data.structured.count, bestRating: 5, worstRating: 1 } });
      document.head.append(ld);
    }
  }

  // Página de avaliações: resumo, filtros por curso e nota, busca, ordenação e "Carregar mais".
  const PAGE = 12;
  function page(root, data) {
    if (!has(data)) {
      root.replaceChildren(empty('Ainda não há avaliações publicadas.'),
        el('p', { class: 'rv-all' }, el('a', { class: 'btn btn-line', href: '/cursos', text: 'Ver os cursos' })));
      return;
    }
    const all = data.items;
    const courses = [...new Map(all.map(r => [r.slug, r.course])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    const fCourse = el('select', { id: 'rv-curso' }, el('option', { value: '', text: 'Todos os cursos' }), ...courses.map(([s, t]) => el('option', { value: s, text: t })));
    const grades = [...new Set(all.map(r => r.rating))].sort((a, b) => b - a);
    const fGrade = el('select', { id: 'rv-nota' }, el('option', { value: '', text: 'Todas as notas' }), ...grades.map(n => el('option', { value: String(n), text: n + (n === 1 ? ' estrela' : ' estrelas') })));
    const fOrder = el('select', { id: 'rv-ordem' }, el('option', { value: 'recentes', text: 'Mais recentes' }), el('option', { value: 'maior', text: 'Maior nota' }), el('option', { value: 'menor', text: 'Menor nota' }));
    const fText = el('input', { id: 'rv-busca', type: 'search', autocomplete: 'off', placeholder: 'Ex.: planilha, entrevista', maxlength: '60' });
    const clear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
    const status = el('p', { class: 'count', role: 'status' });
    const courseBox = el('div', { class: 'rv-course-avg', hidden: true });
    const results = el('div', { class: 'rv-grid', id: 'rv-lista' });
    const none = el('div', { class: 'rv-none', hidden: true }, el('strong', { text: 'Nenhuma avaliação encontrada com estes filtros' }), el('p', { text: 'Tente outra palavra, outro curso ou outra nota.' }));
    const noneClear = el('button', { type: 'button', class: 'btn btn-line', text: 'Limpar filtros' });
    none.append(noneClear);
    const more = el('button', { type: 'button', class: 'btn btn-line', text: 'Carregar mais' });
    const pos = el('span', { class: 'rv-pos' });
    // O endereço guarda o filtro: /avaliacoes?curso=<curso> abre a lista já filtrada.
    if (courses.some(([s]) => s === params.get('curso'))) fCourse.value = params.get('curso');
    if (grades.includes(Number(params.get('nota')))) fGrade.value = params.get('nota');
    fText.value = (params.get('q') || '').slice(0, 60);
    let limit = PAGE, summaryFor = null;
    const time = r => when(r)?.getTime() || 0;
    const courseSummary = async value => {
      summaryFor = value;
      courseBox.hidden = true;
      if (!value) return;
      const info = await get('/api/v1/reviews?curso=' + encodeURIComponent(value));
      if (summaryFor !== value || !info) return;
      const title = courses.find(([s]) => s === value)?.[1] || '';
      courseBox.replaceChildren(el('strong', { class: 'rv-course-title', text: title }),
        info.enough ? average(info, 'Média de ' + count(info.count) + ' deste curso') : el('p', { class: 'rv-avg', text: count(info.count) + (info.count === 1 ? ' publicada' : ' publicadas') + ' deste curso' }),
        el('a', { class: 'link', href: courseUrl(value), text: 'Abrir a página do curso' }));
      courseBox.hidden = false;
    };
    const draw = () => {
      const q = plain(fText.value.trim());
      let shown = all.filter(r => (!fCourse.value || r.slug === fCourse.value) && (!fGrade.value || r.rating === Number(fGrade.value)) &&
        (!q || plain(r.name + ' ' + r.comment + ' ' + r.course).includes(q)));
      shown = [...shown].sort(fOrder.value === 'maior' ? (a, b) => b.rating - a.rating || time(b) - time(a)
        : fOrder.value === 'menor' ? (a, b) => a.rating - b.rating || time(b) - time(a) : (a, b) => time(b) - time(a));
      status.textContent = count(shown.length) + ' com relato' + (fCourse.value ? ' de ' + (courses.find(([s]) => s === fCourse.value)?.[1] || '') : '');
      results.replaceChildren(...shown.slice(0, limit).map(r => card(r, !fCourse.value)));
      none.hidden = shown.length > 0;
      more.hidden = shown.length <= limit;
      pos.textContent = shown.length ? 'Mostrando ' + Math.min(limit, shown.length) + ' de ' + shown.length : '';
      clear.disabled = !fCourse.value && !fGrade.value && !fText.value;
      const next = new URLSearchParams();
      if (fCourse.value) next.set('curso', fCourse.value);
      if (fGrade.value) next.set('nota', fGrade.value);
      if (fText.value.trim()) next.set('q', fText.value.trim());
      const qs = next.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : ''));
      if (summaryFor !== fCourse.value) courseSummary(fCourse.value);
      requestAnimationFrame(() => fit(results));
    };
    const reset = () => { fCourse.value = ''; fGrade.value = ''; fText.value = ''; limit = PAGE; draw(); fCourse.focus(); };
    for (const f of [fCourse, fGrade, fOrder]) f.addEventListener('change', () => { limit = PAGE; draw(); });
    let timer;
    fText.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { limit = PAGE; draw(); }, 150); });
    clear.addEventListener('click', reset);
    noneClear.addEventListener('click', reset);
    more.addEventListener('click', () => {
      const from = limit;
      limit += PAGE; draw();
      results.children[from]?.querySelector('a, button:not([hidden])')?.focus({ preventScroll: true });
    });
    addEventListener('resize', () => fit(results), { passive: true });
    const overview = data.enough ? el('div', { class: 'rating-summary' },
      el('div', { class: 'rating-score' }, el('strong', { text: one(data.average) }), stars(data.average),
        el('span', { class: 'meta', text: count(data.count) + ' · ' + data.written + ' com relato' })),
      el('ul', { class: 'dist', 'aria-label': 'Distribuição das notas' }, ...data.distribution.map(d => el('li', {},
        el('span', { text: d.stars + (d.stars === 1 ? ' estrela' : ' estrelas') }),
        el('progress', { max: '100', value: String(d.percent), 'aria-hidden': 'true' }),
        el('span', { text: d.percent + '%' }))))) : null;
    root.replaceChildren(...[overview, originNote(data),
      el('div', { class: 'rv-tools', role: 'search', 'aria-label': 'Filtrar avaliações' },
        el('div', {}, el('label', { for: 'rv-curso', text: 'Curso' }), fCourse),
        el('div', {}, el('label', { for: 'rv-nota', text: 'Nota' }), fGrade),
        el('div', {}, el('label', { for: 'rv-ordem', text: 'Ordenar por' }), fOrder),
        el('div', { class: 'rv-search' }, el('label', { for: 'rv-busca', text: 'Buscar no relato' }), fText),
        clear),
      status, courseBox, results, none, el('p', { class: 'rv-more-row' }, pos, more)].filter(Boolean));
    draw();
  }

  const get = path => fetch(path, { cache: 'no-store', credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null);
  (async () => {
    const data = await get('/api/v1/reviews' + (slug ? '?curso=' + encodeURIComponent(slug) : ''));
    for (const root of roots) {
      const kind = root.dataset.reviews;
      if (kind === 'home') home(root, data); else if (kind === 'course') course(root, data); else page(root, data);
      root.dataset.ready = '1';
      requestAnimationFrame(() => fit(root));
    }
    document.fonts?.ready.then(() => roots.forEach(fit));
    addEventListener('resize', () => roots.forEach(fit), { passive: true });
  })();
})();
