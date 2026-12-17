// NeXo Cursos — avaliações: resumo (média, total e distribuição), carrossel e lista com filtros.
// Só mostra avaliações reais, aprovadas na moderação e autorizadas pelos alunos (GET /api/v1/reviews).
// Sem avaliações suficientes, mostra a apresentação institucional com o que cada curso garante.
// Pré-visualização interna: com ?amostra=1 e sessão da gestão em homologação, usa as amostras sintéticas,
// sempre marcadas como "Amostra sintética" e nunca enviadas para dados estruturados.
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
  const svg = (paths, cls) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = paths;
    return s;
  };
  const STAR = '<path fill="currentColor" d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8L12 2.8Z"/>';
  const LINE = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = { prev: `<path ${LINE} d="m15 18-6-6 6-6"/>`, next: `<path ${LINE} d="m9 18 6-6-6-6"/>`,
    pause: '<path fill="currentColor" d="M7 5h3v14H7zM14 5h3v14h-3z"/>', play: '<path fill="currentColor" d="M8 5v14l11-7z"/>',
    check: `<path ${LINE} d="m5 12 5 5 9-10"/>` };
  const stars = (n, size) => {
    const box = el('span', { class: 'stars', role: 'img', 'aria-label': 'Nota ' + n.toLocaleString('pt-BR') + ' de 5' });
    for (let i = 1; i <= 5; i++) box.append(svg(STAR, i <= Math.round(n) ? '' : 'off'));
    if (size) for (const s of box.children) { s.style.width = size; s.style.height = size; }
    return box;
  };
  const params = new URLSearchParams(location.search);
  const slug = params.get('c') || decodeURIComponent(location.pathname.match(/^\/cursos\/([a-z0-9-]+)\/?$/)?.[1] || '');
  const courseUrl = window.NEXO_COURSE_URL || (s => '/cursos/' + s);
  const dateOf = r => r.createdAt ? new Date(r.createdAt * 1000) : r.day ? new Date(r.day + 'T12:00:00Z') : null;

  // Cartão de avaliação
  const review = (r, sample) => el('figure', { class: 'review' },
    stars(r.rating),
    el('blockquote', {}, el('p', { text: r.comment })),
    el('figcaption', {},
      el('strong', { text: r.name }),
      dateOf(r) ? el('span', { text: dateOf(r).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }) }) : null,
      sample ? el('span', { class: 'badge sample', text: 'Amostra sintética' })
        : el('span', { class: 'badge ok' }, svg(ICON.check), 'Aluno verificado'),
      r.course && !slug ? el('a', { class: 'course-name', href: courseUrl(r.slug), text: r.course }) : null));

  // Carrossel acessível: setas, posição, pausa (botão, mouse e foco), toque por rolagem e "reduzir movimento".
  let uid = 0;
  const carousel = (items, label) => {
    const id = 'carrossel-' + (++uid);
    const track = el('div', { class: 'carousel-track', id, role: 'group', tabindex: '0', 'aria-roledescription': 'carrossel', 'aria-label': label, 'aria-live': 'off' }, ...items);
    for (const [i, item] of items.entries()) { item.setAttribute('role', 'group'); item.setAttribute('aria-roledescription', 'item'); item.setAttribute('aria-label', (i + 1) + ' de ' + items.length); }
    const pos = el('span', { class: 'carousel-pos', 'aria-hidden': 'true' });
    const prev = el('button', { type: 'button', 'aria-controls': id, 'aria-label': 'Anterior' }, svg(ICON.prev));
    const next = el('button', { type: 'button', 'aria-controls': id, 'aria-label': 'Próximo' }, svg(ICON.next));
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let playing = !reduce && items.length > 1, hover = false, timer;
    const play = el('button', { type: 'button', class: 'carousel-play', 'aria-controls': id });
    const width = () => (items[0]?.getBoundingClientRect().width || track.clientWidth) + 18;
    const index = () => Math.round(track.scrollLeft / width());
    const sync = () => {
      const visible = Math.max(1, Math.round(track.clientWidth / width()));
      const i = Math.min(index(), items.length - 1);
      pos.textContent = (i + 1) + '–' + Math.min(items.length, i + visible) + ' de ' + items.length;
      prev.disabled = track.scrollLeft <= 4;
      next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
    };
    const go = dir => {
      const end = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      track.scrollTo({ left: dir > 0 && end ? 0 : track.scrollLeft + dir * width(), behavior: reduce ? 'auto' : 'smooth' });
    };
    const label2 = () => {
      play.replaceChildren(svg(playing ? ICON.pause : ICON.play), playing ? 'Pausar' : 'Reproduzir');
      play.setAttribute('aria-label', playing ? 'Pausar a rotação automática' : 'Reproduzir a rotação automática');
      track.setAttribute('aria-live', playing ? 'off' : 'polite');
    };
    const schedule = () => { clearInterval(timer); if (playing) timer = setInterval(() => { if (!hover && !document.hidden) go(1); }, 6000); };
    play.addEventListener('click', () => { playing = !playing; label2(); schedule(); });
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    const box = el('div', { class: 'carousel' }, track,
      el('div', { class: 'carousel-bar' }, pos, items.length > 1 ? play : null, el('div', { class: 'row-nav' }, prev, next)));
    box.addEventListener('mouseenter', () => { hover = true; });
    box.addEventListener('mouseleave', () => { hover = false; });
    box.addEventListener('focusin', () => { hover = true; });
    box.addEventListener('focusout', e => { if (!box.contains(e.relatedTarget)) hover = false; });
    track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
    addEventListener('resize', sync, { passive: true });
    requestAnimationFrame(sync);
    label2(); schedule();
    return box;
  };

  const summary = data => {
    const total = data.count;
    return el('div', { class: 'rating-summary' },
      el('div', { class: 'rating-score' }, el('strong', { text: data.average.toLocaleString('pt-BR', { minimumFractionDigits: 1 }) }), stars(data.average),
        el('span', { class: 'meta', text: total + (total === 1 ? ' avaliação' : ' avaliações') + ' · ' + data.written + ' com comentário' })),
      el('ul', { class: 'dist', 'aria-label': 'Distribuição das notas' }, ...data.distribution.map(d => el('li', {},
        el('span', { text: d.stars + (d.stars === 1 ? ' estrela' : ' estrelas') }),
        el('span', { class: 'track', 'aria-hidden': 'true' }, Object.assign(el('span', { class: 'fill' }), { style: 'width:' + d.percent + '%' })),
        el('span', { text: d.percent + '%' })))));
  };

  const PROMISES = [
    ['Carga horária mínima de 80 horas', 'Cada curso informa a sua carga horária total antes da compra.'],
    ['Avaliação com segunda chance', 'Três tentativas e duas recuperações antes de recomeçar o curso.'],
    ['Certificado verificável', 'Código único que qualquer pessoa confere no site.'],
    ['Progresso sempre salvo', 'Retome de onde parou, no computador ou no celular.'],
    ['Pagamento transparente', 'Pix único, sem mensalidade e sem taxa de certificado.'],
    ['Suporte por e-mail', 'suporteNeXo@outlook.com para dúvidas sobre cursos, acesso e certificados.']];
  const fallback = kind => el('div', { class: 'reviews-empty' },
    el('div', {},
      el('h3', { text: kind === 'course' ? 'Este curso ainda não tem avaliações publicadas' : 'Avaliações de quem fez o curso' }),
      el('p', { text: 'As notas e os depoimentos aparecem aqui depois que alunos matriculados avaliam o curso e a moderação aprova. '
        + 'Enquanto isso, veja o que todo curso da NeXo garante.' }),
      el('a', { class: 'btn btn-line', href: kind === 'course' ? '#investimento' : '/cursos', text: kind === 'course' ? 'Ver condições do curso' : 'Conheça os cursos' })),
    carousel(PROMISES.map(([t, d]) => el('p', { class: 'promise' }, el('strong', { text: t }), el('span', { text: d }))), 'O que todo curso da NeXo garante'));

  // Lista completa (página de avaliações): filtros por curso e nota, ordenação e "mostrar mais".
  const fullList = (items, sample) => {
    const courses = [...new Map(items.map(r => [r.slug, r.course])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'));
    const fCourse = el('select', { id: 'rv-curso' }, el('option', { value: '', text: 'Todos os cursos' }), ...courses.map(([s, t]) => el('option', { value: s, text: t })));
    const fStars = el('select', { id: 'rv-nota' }, el('option', { value: '', text: 'Todas as notas' }), ...[5, 4, 3, 2, 1].map(n => el('option', { value: String(n), text: n + (n === 1 ? ' estrela' : ' estrelas') })));
    const fOrder = el('select', { id: 'rv-ordem' }, el('option', { value: 'recentes', text: 'Mais recentes' }), el('option', { value: 'maior', text: 'Maior nota' }), el('option', { value: 'menor', text: 'Menor nota' }));
    const status = el('p', { class: 'count', role: 'status' });
    const list = el('div', { class: 'review-list' });
    const more = el('button', { type: 'button', class: 'btn btn-line', text: 'Mostrar mais avaliações' });
    let limit = 12;
    const draw = () => {
      let shown = items.filter(r => (!fCourse.value || r.slug === fCourse.value) && (!fStars.value || r.rating === Number(fStars.value)));
      const t = r => dateOf(r)?.getTime() || 0;
      shown = [...shown].sort(fOrder.value === 'maior' ? (a, b) => b.rating - a.rating || t(b) - t(a) : fOrder.value === 'menor' ? (a, b) => a.rating - b.rating || t(b) - t(a) : (a, b) => t(b) - t(a));
      status.textContent = shown.length + (shown.length === 1 ? ' avaliação com comentário' : ' avaliações com comentário');
      list.replaceChildren(...shown.slice(0, limit).map(r => review(r, sample)));
      more.hidden = shown.length <= limit;
    };
    for (const f of [fCourse, fStars, fOrder]) f.addEventListener('change', () => { limit = 12; draw(); });
    more.addEventListener('click', () => { limit += 12; draw(); });
    draw();
    return el('div', {},
      el('h2', { text: 'Todas as avaliações', class: 'spaced' }),
      el('div', { class: 'review-tools' },
        el('div', {}, el('label', { for: 'rv-curso', text: 'Curso' }), fCourse),
        el('div', {}, el('label', { for: 'rv-nota', text: 'Nota' }), fStars),
        el('div', {}, el('label', { for: 'rv-ordem', text: 'Ordenar por' }), fOrder)),
      status, list, el('p', { class: 'actions-row' }, more));
  };

  const render = (root, data, sample) => {
    const kind = root.dataset.reviews;
    const lead = root.closest('section')?.querySelector('[data-reviews-lead]');
    if (!data || !data.items?.length || (!sample && !data.enough)) { root.replaceChildren(fallback(kind)); return; }
    const items = data.items;
    const banner = sample ? el('p', { class: 'sample-banner', role: 'note', text: data.notice || 'Amostras sintéticas para testar a aparência. Não são avaliações reais.' }) : null;
    if (lead) lead.textContent = 'Média ' + data.average.toLocaleString('pt-BR', { minimumFractionDigits: 1 }) + ' de 5 em ' + data.count + ' avaliações de alunos matriculados.';
    const featured = carousel(items.slice(0, 12).map(r => review(r, sample)), 'Avaliações em destaque');
    if (kind === 'home') root.replaceChildren(...[banner, featured].filter(Boolean));
    else if (kind === 'course') root.replaceChildren(...[banner, summary(data), featured].filter(Boolean));
    else root.replaceChildren(...[banner, summary(data), featured, fullList(items, sample)].filter(Boolean));
    // Dados estruturados apenas com avaliações reais publicadas, nunca com amostras.
    if (!sample && kind === 'course' && data.enough) {
      const title = document.getElementById('course-title')?.textContent;
      const ld = el('script', { type: 'application/ld+json' });
      ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Course', name: title, url: location.origin + courseUrl(slug),
        provider: { '@type': 'EducationalOrganization', name: 'NeXo Cursos' },
        aggregateRating: { '@type': 'AggregateRating', ratingValue: data.average, reviewCount: data.count, bestRating: 5, worstRating: 1 } });
      document.head.append(ld);
    }
  };

  const get = path => fetch(path, { cache: 'no-store', credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const query = slug ? '?curso=' + encodeURIComponent(slug) : '';
  (async () => {
    let data = null, sample = false;
    if (params.get('amostra') === '1') {
      data = await get('/api/v1/admin/reviews/amostras' + query);
      sample = !!data?.synthetic;
    }
    if (!sample) data = await get('/api/v1/reviews' + query);
    for (const root of roots) render(root, data, sample);
  })();
})();
