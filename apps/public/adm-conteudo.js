// NeXo Cursos — Administração: telas 03 Catálogo de cursos, 04 Editor de aula, 05 Trilhas e 06 Avaliações e exercícios.
// Rascunho e publicação separados: o aluno só vê o que foi publicado. Aulas mantêm o identificador ao mudar de
// ordem ou de conteúdo, para preservar progresso, anotações e marcadores de cada aluno.
(() => {
  const A = globalThis.nexoAdm;
  if (!A) return;
  const { h, ic, btn, req, brl, num, when, badge } = A;
  const S = () => A.shell();
  const go = hash => { location.hash = hash; };
  const clone = v => structuredClone(v);
  const pad = n => String(n).padStart(2, '0');
  const mmss = sec => sec == null || sec === '' ? '' : Math.floor(sec / 60) + ':' + pad(Math.floor(sec % 60));
  const fromMmss = text => { const t = String(text).trim(); if (!t) return null; const m = t.match(/^(\d{1,4})(?::(\d{1,2}))?$/); if (!m) return NaN; return m[2] === undefined ? Number(m[1]) : Number(m[1]) * 60 + Number(m[2]); };
  let contentList = null;
  async function contents() { if (!contentList) contentList = (await req('admin/content')).items; return contentList; }

  // ======================= 03 Catálogo de cursos =======================
  const cat = { filter: 'todos', q: '', sort: 'vitrine', view: 'grid', data: null, seq: 0 };
  try { cat.view = localStorage.getItem('nexo-adm-cursos-vista') === 'lista' ? 'list' : 'grid'; } catch { /* preferência só nesta visita */ }
  A.screen('cursos', { el: 'telaCursos', open: (route, root) => catalogScreen(root), clear() { cat.data = null; contentList = null; } });
  A.screen('cursos/pagina', { el: 'ofertas', keep: true, open: route => { const slug = route.query.get('curso'); if (slug) void globalThis.nexoOfertas?.edit(slug); } });
  A.screen('cursos/imagens', { el: 'imagens', keep: true, open: route => { const slug = route.query.get('curso'); if (slug) void globalThis.nexoImagens?.pick(slug); } });
  const words = t => t.split(/\s+/);
  function posterTitle(title) {
    const w = words(A.shortTitle(title) || title), cut = Math.ceil(w.length / 2);
    return h('h3', { class: 'course-name' }, w.slice(0, cut).join(' ') + (w.length > 1 ? ' ' : ''), w.length > 1 ? h('em', {}, w.slice(cut).join(' ')) : null);
  }
  async function catalogScreen(root) {
    S().lead('Crie cursos, reorganize a vitrine e revise preços, capas e aulas. O filtro de publicação separa os cursos disponíveis dos rascunhos.');
    S().actions(A.can('cursos', 'editar') ? btn('Ordenar vitrine', { icon: 'sort', on: () => reorderShowcase(root) }) : null,
      A.can('cursos', 'criar') ? btn('Novo curso', { icon: 'plus', cls: 'btn-primary', on: () => newCourse(root) }) : null);
    const seq = ++cat.seq;
    if (!cat.data) A.fill(root, A.loading(6));
    try {
      const [catalogRes, coursesRes, contentRes] = await Promise.all([req('admin/catalog'), req('admin/courses').catch(() => ({ items: [] })),
        A.can('aulas', 'consultar') || A.can('avaliacoes', 'consultar') ? contents().catch(() => []) : Promise.resolve([])]);
      if (seq !== cat.seq) return;
      const linked = new Set(catalogRes.items.map(c => c.versionLink).filter(Boolean));
      const content = new Map(contentRes.map(c => [c.slug, c]));
      cat.data = {
        courses: catalogRes.items.map(c => {
          const info = content.get(c.slug);
          const lessons = info ? info.lessons : (c.modules || []).reduce((n, m) => n + (m.lessons?.length || 0), 0);
          return { ...c, lessons, students: info?.students ?? null, review: !!c.draft || !!info?.draftAt, state: c.draft || info?.draftAt ? 'revisao' : 'publicado' };
        }),
        drafts: coursesRes.items.filter(v => v.status === 'draft' && !linked.has(v.version_id)).map(v => ({ ...v, state: 'rascunho' }))
      };
      renderCatalog(root);
    } catch (e) { if (seq === cat.seq) A.fill(root, A.failure(e, () => catalogScreen(root))); }
  }
  function renderCatalog(root) {
    const { courses, drafts } = cat.data;
    const counts = { todos: courses.length + drafts.length, publicado: courses.filter(c => c.state === 'publicado').length, revisao: courses.filter(c => c.state === 'revisao').length, rascunho: drafts.length };
    const q = cat.q.toLowerCase();
    const sorters = { vitrine: (a, b) => (b.featured - a.featured) || (a.order - b.order) || a.title.localeCompare(b.title), recentes: (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0), nome: (a, b) => a.title.localeCompare(b.title) };
    const list = courses.filter(c => (cat.filter === 'todos' || c.state === cat.filter) && (!q || c.title.toLowerCase().includes(q))).sort(sorters[cat.sort]);
    const draftList = drafts.filter(d => (cat.filter === 'todos' || cat.filter === 'rascunho') && (!q || d.title.toLowerCase().includes(q)));
    const search = h('input', { type: 'search', placeholder: 'Buscar curso', 'aria-label': 'Buscar curso pelo nome', value: cat.q });
    search.addEventListener('input', A.debounce(() => { cat.q = search.value.trim(); renderCatalog(root); root.querySelector('.search-field input')?.focus(); }, 250));
    const sort = h('select', { 'aria-label': 'Ordenar cursos' }, [['vitrine', 'Ordem da vitrine'], ['recentes', 'Mais recentes'], ['nome', 'Nome']].map(([v, t]) => h('option', { value: v, selected: cat.sort === v }, t)));
    sort.onchange = () => { cat.sort = sort.value; renderCatalog(root); };
    const view = mode => h('button', { type: 'button', 'aria-pressed': String(cat.view === mode), 'aria-label': mode === 'grid' ? 'Ver em grade' : 'Ver em lista',
      on: { click: () => { cat.view = mode; try { localStorage.setItem('nexo-adm-cursos-vista', mode === 'list' ? 'lista' : 'grade'); } catch { /* sem armazenamento */ } renderCatalog(root); } } }, ic(mode === 'grid' ? 'grid' : 'list', 'icon sm'));
    const STATE = { publicado: ['Publicado', 'ok'], revisao: ['Em revisão', 'warn'], rascunho: ['Rascunho', 'off'] };
    const editHref = c => '#cursos/pagina?curso=' + c.slug;
    const previewHref = c => c.draft ? '/curso?c=' + c.slug + '&previa=1' : '/cursos/' + c.slug;
    const menuFor = c => A.menu([
      { label: 'Editar página e oferta', icon: 'pencil', href: editHref(c) },
      { label: 'Editar aulas', icon: 'clapper', href: '#aulas/' + c.slug, hidden: !A.can('aulas', 'consultar') },
      { label: 'Avaliações e exercícios', icon: 'checklist', href: '#avaliacoes/' + c.slug, hidden: !A.can('avaliacoes', 'consultar') },
      { label: 'Capa e thumbnail', icon: 'image', href: '#cursos/imagens?curso=' + c.slug },
      { label: c.draft ? 'Prévia com o rascunho' : 'Ver página publicada', icon: 'eye', href: previewHref(c), target: '_blank' }
    ], { label: 'Ações de ' + c.title });
    const card = c => h('article', { class: 'course-card', dataset: { cat: c.category } },
      h('div', { class: 'course-art' }, A.media(c.cover || c.slug, 'poster', { sizes: '260px' }), badge(STATE[c.state][0], STATE[c.state][1]), menuFor(c), posterTitle(c.title)),
      h('p', { class: 'course-meta' }, h('span', {}, A.plural(c.lessons, 'aula', 'aulas')), h('span', {}, c.students === null ? '' : A.plural(c.students, 'aluno', 'alunos')),
        h('b', {}, c.finalCents != null ? brl(c.finalCents) : c.priceCents != null ? brl(c.priceCents) : 'Preço em definição')),
      h('div', { class: 'course-actions' }, h('a', { class: 'btn small', href: editHref(c) }, ic('pencil', 'icon sm'), 'Editar curso'),
        h('a', { class: 'btn small icon-only', href: previewHref(c), target: '_blank', rel: 'noopener', 'aria-label': (c.draft ? 'Prévia do rascunho de ' : 'Ver página de ') + c.title }, ic('eye', 'icon sm'))));
    const row = c => h('div', { class: 'course-row' }, A.thumb(c.cover || c.slug), h('span', {}, h('strong', {}, c.title), h('small', {}, c.category + ' · ' + c.level)),
      h('small', { class: 'opt' }, A.plural(c.lessons, 'aula', 'aulas')), badge(STATE[c.state][0], STATE[c.state][1]),
      h('span', { class: 'tools' }, h('a', { class: 'btn small', href: editHref(c) }, ic('pencil', 'icon sm'), c.state === 'revisao' ? 'Revisar' : 'Editar curso'), menuFor(c)));
    const draftRow = d => h('div', { class: 'course-row' }, h('span', { class: 'thumb' }), h('span', {}, h('strong', {}, d.title), h('small', {}, 'Rascunho acadêmico · versão ' + d.version)),
      h('small', { class: 'opt' }, 'Fora do catálogo'), badge('Rascunho', 'off'), h('a', { class: 'btn small', href: '#aulas/situacao' }, ic('pencil', 'icon sm'), 'Continuar edição'));
    const parts = [h('div', { class: 'toolbar', 'data-filter': '' },
      A.chips([{ key: 'todos', label: 'Todos', count: counts.todos }, { key: 'publicado', label: 'Publicados', count: counts.publicado }, { key: 'revisao', label: 'Em revisão', count: counts.revisao },
        { key: 'rascunho', label: 'Rascunhos', count: counts.rascunho }], cat.filter, k => { cat.filter = k; renderCatalog(root); }, 'Situação dos cursos'),
      h('div', { class: 'tools' }, h('label', { class: 'search-field' }, ic('search', 'icon sm'), search), sort, h('div', { class: 'seg', role: 'group', 'aria-label': 'Visualização' }, view('grid'), view('list'))))];
    if (cat.view === 'grid' && list.length) parts.push(h('section', { class: 'course-grid', 'aria-label': 'Cursos do catálogo' }, list.map(card)));
    else if (list.length) parts.push(h('section', { class: 'card flush course-rows', 'aria-label': 'Cursos do catálogo' }, list.map(row)));
    if (draftList.length) parts.push(h('section', { class: 'tela', 'aria-labelledby': 'otherTitle' }, h('div', { class: 'section-head' }, h('h2', { id: 'otherTitle' }, 'Outros cursos'), h('small', { class: 'muted' }, A.plural(draftList.length, 'curso', 'cursos') + ' fora do catálogo')),
      h('div', { class: 'card flush course-rows' }, draftList.slice(0, 30).map(draftRow)), draftList.length > 30 ? h('p', { class: 'muted' }, 'Mostrando 30 de ' + draftList.length + '. Use a busca para encontrar os demais.') : null));
    if (!list.length && !draftList.length) parts.push(A.stateBox('empty', q ? 'Nenhum curso encontrado para "' + cat.q + '".' : 'Nenhum curso nesta situação.'));
    A.fill(root, ...parts);
  }
  async function newCourse(root) {
    const title = h('input', { name: 'title', maxLength: 140, required: true, autocomplete: 'off' });
    await A.dialog({ title: 'Novo curso', confirm: 'Criar rascunho', body: [A.field('Nome do curso', title),
      h('p', { class: 'muted', text: 'O curso nasce como rascunho acadêmico, fora do catálogo e invisível para os alunos. Para vender, vincule uma versão publicada em "Página e oferta".' })],
      onConfirm: async () => { if (title.value.trim().length < 3) throw Error('Use um nome com ao menos 3 caracteres.'); await req('admin/courses', { title: title.value.trim() }); } }) &&
      (A.toast('Rascunho criado.'), cat.filter = 'rascunho', cat.data = null, await catalogScreen(root));
  }
  async function reorderShowcase(root) {
    if (!cat.data) return;
    let order = cat.data.courses.slice().sort((a, b) => (b.featured - a.featured) || (a.order - b.order) || a.title.localeCompare(b.title));
    const list = h('ol', { class: 'reorder', 'aria-label': 'Ordem da vitrine' });
    const live = h('p', { class: 'sr-only', role: 'status' });
    const paint = focusIndex => {
      A.fill(list, ...order.map((c, i) => h('li', { draggable: 'true', tabindex: '0', 'aria-label': (i + 1) + 'º: ' + c.title + (c.featured ? ' (destaque)' : '') + '. Alt e setas para mover.' },
        h('span', { class: 'grip', 'aria-hidden': 'true' }, ic('grip', 'icon sm')), h('span', {}, h('strong', {}, (i + 1) + '. ' + c.title), c.featured ? h('small', { class: 'muted' }, ' · destaque') : null, c.draft ? h('small', { class: 'muted' }, ' · com alterações pendentes') : null),
        h('span', { class: 'move-btns' }, h('button', { type: 'button', 'aria-label': 'Subir ' + c.title, disabled: i === 0, on: { click: () => moveTo(i, i - 1) } }, ic('chevron-up', 'icon sm')),
          h('button', { type: 'button', 'aria-label': 'Descer ' + c.title, disabled: i === order.length - 1, on: { click: () => moveTo(i, i + 1) } }, ic('chevron-down', 'icon sm'))))));
      if (focusIndex !== undefined) list.children[focusIndex]?.focus();
    };
    const moveTo = (from, to, keyboard) => { order = A.move(order, from, to); paint(keyboard ? to : undefined); live.textContent = order[to].title + ' agora é o ' + (to + 1) + 'º da vitrine.'; };
    A.reorderable(list, 'li', moveTo);
    paint();
    const publishNow = h('input', { type: 'checkbox', name: 'publish', checked: A.can('cursos', 'publicar'), disabled: !A.can('cursos', 'publicar') });
    await A.dialog({ title: 'Ordenar vitrine', confirm: 'Salvar ordem', wide: true, body: [h('p', { class: 'muted', text: 'Arraste os cursos ou use Alt e as setas. Cursos em destaque aparecem primeiro na vitrine pública.' }), list, live,
      h('label', { class: 'check-line' }, publishNow, 'Publicar a nova ordem agora nos cursos sem outras alterações pendentes (os demais ficam em rascunho para revisão).')],
      onConfirm: async () => {
        const changed = order.map((c, i) => ({ c, value: (i + 1) * 10 })).filter(x => x.c.order !== x.value);
        const results = { saved: 0, published: 0, kept: [] };
        for (const { c, value } of changed) {
          const hadDraft = !!c.draft;
          await req('admin/catalog/' + c.slug, { order: value });
          results.saved++;
          if (publishNow.checked && !hadDraft) { try { await req('admin/catalog/' + c.slug + '/publish', {}); results.published++; } catch { results.kept.push(c.title); } }
          else if (publishNow.checked) results.kept.push(c.title);
        }
        A.toast(!changed.length ? 'A ordem não mudou.' : 'Nova ordem salva em ' + A.plural(results.saved, 'curso', 'cursos') + (results.published ? '; publicada em ' + results.published : '') +
          (results.kept.length ? '. Em rascunho para revisão: ' + results.kept.join(', ') + '.' : '.'));
        cat.data = null; await catalogScreen(root);
      } });
  }

  // ======================= 04 Editor de aula =======================
  const ed = { slug: '', data: null, work: null, lessonId: '', tab: 'detalhes', open: new Set(), savedAt: null, dirty: false, seq: 0 };
  A.screen('aulas', { el: 'telaAulas', open: (route, root) => lessonScreen(route, root), clear() { ed.data = null; ed.slug = ''; ed.dirty = false; } });
  function markDirty() { if (!ed.dirty) { ed.dirty = true; S().dirty('aulas'); } paintSave(); }
  function paintSave() {
    const line = document.querySelector('#telaAulas .save-state');
    if (!line) return;
    A.fill(line, ed.dirty ? h('span', { class: 'muted' }, ic('pencil', 'icon sm'), ' Alterações não salvas') : ed.savedAt ? h('span', { class: 'ok' }, ic('check', 'icon sm'), 'Rascunho salvo às ' + A.hhmm(ed.savedAt))
      : ed.data?.draft ? h('span', { class: 'muted' }, 'Rascunho de ' + when(ed.data.updatedAt)) : h('span', { class: 'muted' }, 'Igual à versão publicada'));
  }
  async function lessonScreen(route, root) {
    const slug = route.item, lessonId = route.rest[0] || '';
    S().lead('');
    if (!slug) return coursePicker(root, 'aulas', 'Escolha o curso para editar as aulas.', 'Organize módulos, substitua o vídeo e revise os materiais. Confira na prévia o que o aluno verá depois da publicação.');
    if (ed.slug && ed.slug !== slug && ed.dirty) {
      const ok = await A.dialog({ title: 'Alterações não salvas', confirm: 'Sair sem salvar', danger: true, cancel: 'Continuar editando', body: [h('p', { class: 'muted', text: 'As alterações das aulas de outro curso ainda não foram salvas.' })] });
      if (!ok) { history.replaceState(null, '', '#aulas/' + ed.slug + (ed.lessonId ? '/' + ed.lessonId : '')); return; }
      ed.dirty = false; S().clean('aulas');
    }
    if (ed.slug !== slug || !ed.data) {
      ed.slug = slug; ed.data = null; ed.savedAt = null; ed.dirty = false;
      A.fill(root, A.loading(8));
      const seq = ++ed.seq;
      try { ed.data = await req('admin/content/' + slug); } catch (e) { if (seq === ed.seq) A.fill(root, A.failure(e, () => { ed.slug = ''; lessonScreen(route, root); })); return; }
      if (seq !== ed.seq) return;
      ed.work = ed.data.course.modules.map(m => ({ id: m.id, title: m.title, status: m.status, quiz: m.quiz, lessons: clone(m.lessons) }));
    }
    const all = ed.work.filter(m => m.status === 'developed').flatMap(m => m.lessons.map(l => ({ m, l })));
    const found = all.find(x => x.l.id === lessonId) || all.find(x => x.l.id === ed.lessonId) || all[0];
    ed.lessonId = found?.l.id || '';
    if (found) ed.open.add(found.m.id);
    renderEditor(root);
  }
  async function coursePicker(root, screen, lead, screenLead) {
    S().actions();
    S().lead(screenLead);
    A.fill(root, A.loading(5));
    try {
      const items = await contents();
      A.fill(root, h('p', { class: 'muted' }, lead), h('div', { class: 'card flush course-rows' }, items.map(c => h('div', { class: 'course-row' }, A.thumb(c.slug),
        h('span', {}, h('strong', {}, c.title), h('small', {}, c.developed + ' de ' + c.modules + ' módulos desenvolvidos · ' + A.plural(c.lessons, 'aula', 'aulas'))),
        h('small', { class: 'opt' }, c.students === null ? '' : A.plural(c.students, 'aluno', 'alunos')), c.draftAt ? badge('Rascunho de ' + when(c.draftAt), 'warn') : badge('Publicado', 'ok'),
        h('a', { class: 'btn small', href: '#' + screen + '/' + c.slug }, ic(screen === 'aulas' ? 'clapper' : 'checklist', 'icon sm'), screen === 'aulas' ? 'Editar aulas' : 'Editar avaliações')))));
    } catch (e) { A.fill(root, A.failure(e, () => coursePicker(root, screen, lead, screenLead))); }
  }
  function lessonLocation() {
    for (const [mi, m] of ed.work.entries()) {
      const li = m.lessons.findIndex(l => l.id === ed.lessonId);
      if (li >= 0) return { m, l: m.lessons[li], mi, li, number: ed.work.slice(0, mi).filter(x => x.status === 'developed').reduce((n, x) => n + x.lessons.length, 0) + li + 1 };
    }
    return null;
  }
  function renderEditor(root) {
    const course = ed.data.course, loc = lessonLocation();
    const canEdit = A.can('aulas', 'editar'), canPublish = A.can('aulas', 'publicar');
    const short = A.shortTitle(course.title);
    S().crumbs([['Cursos', '#cursos'], [short, '#cursos/pagina?curso=' + ed.slug], ['Aulas', '#aulas/' + ed.slug]]);
    S().kicker(short + (loc ? ' / Módulo ' + pad(loc.mi) + ' / Aula ' + pad(loc.number) : ''));
    S().title('Editor de aula', ed.data.draft ? badge('Rascunho não publicado', 'warn') : badge('Publicado', 'ok'));
    S().actions(btn('Prévia do aluno', { icon: 'eye', on: () => previewLesson(course, loc) }),
      canEdit ? btn('Salvar rascunho', { icon: 'download', on: () => saveLessons(root) }) : null,
      canPublish ? btn('Publicar aulas', { icon: 'upload', cls: 'btn-primary', on: () => publishLessons(root) }) : null,
      A.menu([{ label: 'Descartar rascunho das aulas', icon: 'trash', danger: true, hidden: !canEdit || !ed.data.pending.lessons, onClick: () => discardLessons(root) },
        { label: 'Avaliações deste curso', icon: 'checklist', href: '#avaliacoes/' + ed.slug, hidden: !A.can('avaliacoes', 'consultar') },
        { label: 'Situação dos cursos', icon: 'layers', href: '#aulas/situacao' }], { label: 'Mais ações das aulas', cls: 'btn icon-btn' }));
    if (!loc) { A.fill(root, A.stateBox('empty', 'Este curso ainda não tem módulos desenvolvidos para editar.')); return; }
    const l = loc.l, liveIds = new Set(ed.data.liveLessons), changed = new Set(ed.data.changed.lessons);
    const form = h('form', { class: 'lesson-form', novalidate: true, 'data-keep-dirty': '', on: { submit: e => e.preventDefault() } });
    const set = (key, value) => { l[key] = value; markDirty(); };
    const input = (key, attrs = {}) => { const el = h(attrs.tag || 'input', { ...attrs, tag: undefined, value: l[key] ?? '', disabled: !canEdit }); el.addEventListener('input', () => set(key, attrs.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value)); return el; };
    // Vídeo e capa
    const vbox = h('div', { class: 'video-box' });
    const paintVideo = () => {
      A.fill(vbox, liveIds.has(l.id) ? (changed.has(l.id) || ed.dirty ? badge('Em revisão', 'warn') : badge('Publicada', 'ok')) : badge('Aula nova', 'info'));
      if (l.video?.url) vbox.append(h('video', { src: l.video.url, controls: true, preload: 'metadata', playsInline: true, 'aria-label': 'Vídeo da aula ' + l.title }, l.video.captions ? h('track', { kind: 'captions', src: l.video.captions, srclang: 'pt-BR', label: 'Português', default: true }) : null));
      else vbox.append(A.media(ed.slug, 'cover', { sizes: '720px' }), h('div', { class: 'no-video' }, ic('video', 'icon lg'), h('strong', {}, 'Aula sem vídeo'), h('small', {}, 'O aluno vê a capa do curso e o conteúdo em texto.')));
      if (canEdit) vbox.append(h('div', { class: 'video-tools' }, btn(l.video?.url ? 'Substituir vídeo' : 'Adicionar vídeo', { icon: 'upload', cls: 'small', on: () => { ed.tab = 'publicacao'; paintTabs(); setTimeout(() => form.querySelector('[name=videoUrl]')?.focus(), 0); } })));
    };
    paintVideo();
    // Abas
    const tabs = h('div', { class: 'tabs-bar', role: 'tablist', 'aria-label': 'Partes da aula' });
    const panel = h('div', { role: 'tabpanel' });
    const TABS = [['detalhes', 'Detalhes da aula'], ['materiais', 'Materiais (' + (l.materials?.length || 0) + ')'], ['transcricao', 'Transcrição'], ['publicacao', 'Publicação']];
    function paintTabs() {
      A.fill(tabs, ...TABS.map(([k, label], i) => {
        const b = h('button', { type: 'button', role: 'tab', id: 'lt-' + k, 'aria-selected': String(ed.tab === k), 'aria-controls': 'lessonPanel', tabindex: ed.tab === k ? '0' : '-1' }, k === 'materiais' ? 'Materiais (' + (l.materials?.length || 0) + ')' : label);
        b.onclick = () => { ed.tab = k; paintTabs(); };
        b.onkeydown = e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length][0]; ed.tab = n; paintTabs(); tabs.querySelector('#lt-' + n).focus(); } };
        return b;
      }));
      panel.id = 'lessonPanel'; panel.setAttribute('aria-labelledby', 'lt-' + ed.tab);
      A.fill(panel, ...tabBody());
    }
    function tabBody() {
      if (ed.tab === 'detalhes') {
        const title = input('title', { maxLength: 120, required: true, name: 'title' });
        title.addEventListener('input', () => { const a = document.querySelector('#telaAulas .lesson-item[aria-current="true"] .pick'); if (a) a.textContent = loc.number + '. ' + title.value; });
        return [A.field('Título da aula', title), A.field('Descrição', input('description', { tag: 'textarea', rows: 3, maxLength: 600 })),
          A.field('Objetivo de aprendizagem', input('objective', { tag: 'textarea', rows: 2, maxLength: 600 })),
          h('div', { class: 'field-row' }, A.field('Duração (minutos)', input('minutes', { type: 'number', min: 1, max: 600, inputMode: 'numeric' })))];
      }
      if (ed.tab === 'materiais') {
        l.materials ||= [];
        const rows = h('div', { class: 'rows-editor' });
        const paint = () => A.fill(rows, ...l.materials.map((m, i) => {
          const f = (key, label, attrs = {}) => { const el = h('input', { value: m[key] || '', disabled: !canEdit, ...attrs }); el.addEventListener('input', () => { m[key] = el.value; markDirty(); }); return A.field(label, el); };
          return h('div', { class: 'row' }, h('div', { class: 'field-row' }, f('title', 'Título', { maxLength: 120 }), f('url', 'Link (https)', { type: 'url', placeholder: 'https://', maxLength: 500 }),
            f('author', 'Autor ou fonte', { maxLength: 80 }), f('note', 'Observação', { maxLength: 200 })),
            canEdit ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remover material ' + (m.title || i + 1), on: { click: () => { l.materials.splice(i, 1); markDirty(); paint(); paintTabs(); } } }, ic('trash', 'icon sm')) : null);
        }));
        paint();
        return [h('p', { class: 'muted', style: 'margin-top:0' }, 'Links de apoio com autoria. Os arquivos para download do módulo (planilhas e roteiros) continuam gerados pela plataforma.'), rows,
          !l.materials.length ? A.stateBox('empty', 'Nenhum material nesta aula.') : null,
          canEdit && l.materials.length < 20 ? h('button', { type: 'button', class: 'add-line', on: { click: () => { l.materials.push({ title: '', url: '', author: '', note: '' }); markDirty(); paintTabs(); } } }, ic('plus', 'icon sm'), 'Adicionar material') : null];
      }
      if (ed.tab === 'transcricao') {
        l.transcript ||= [];
        const rows = h('div', { class: 'rows-editor' });
        const paint = () => A.fill(rows, ...l.transcript.map((t, i) => {
          const at = h('input', { value: mmss(t.at), 'aria-label': 'Instante da linha ' + (i + 1) + ' (minutos:segundos)', placeholder: '0:00', disabled: !canEdit, inputMode: 'numeric' });
          at.addEventListener('input', () => { const v = fromMmss(at.value); t.at = Number.isNaN(v) ? at.value : v; at.setAttribute('aria-invalid', String(Number.isNaN(v) || v === null)); markDirty(); });
          const text = h('input', { value: t.text, 'aria-label': 'Texto da linha ' + (i + 1), maxLength: 500, disabled: !canEdit });
          text.addEventListener('input', () => { t.text = text.value; markDirty(); });
          return h('div', { class: 'row transcript-row' }, at, text, canEdit ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remover linha ' + (i + 1), on: { click: () => { l.transcript.splice(i, 1); markDirty(); paint(); } } }, ic('trash', 'icon sm')) : null);
        }));
        paint();
        const paste = () => {
          const area = h('textarea', { rows: 8, placeholder: '0:00 Abertura da aula\n0:42 O que é uma célula' });
          A.dialog({ title: 'Colar transcrição', confirm: 'Adicionar linhas', body: [h('p', { class: 'muted', text: 'Uma linha por trecho, começando pelo instante (minutos:segundos).' }), area], onConfirm: () => {
            const lines = area.value.split('\n').map(s => s.trim()).filter(Boolean).map(s => s.match(/^(\d{1,4}(?::\d{1,2})?)\s+(.+)$/));
            if (lines.some(m => !m)) throw Error('Cada linha precisa começar com o instante, por exemplo 1:05.');
            l.transcript.push(...lines.map(m => ({ at: fromMmss(m[1]), text: m[2].slice(0, 500) })));
            l.transcript.sort((a, b) => a.at - b.at); markDirty(); paint();
          } });
        };
        return [h('p', { class: 'muted', style: 'margin-top:0' }, 'Cada trecho leva o aluno ao instante do vídeo. Sem vídeo, a transcrição aparece como texto de apoio.'), rows,
          !l.transcript.length ? A.stateBox('empty', 'Nenhuma linha de transcrição.') : null,
          canEdit ? h('div', { class: 'tools' }, h('button', { type: 'button', class: 'add-line', on: { click: () => { l.transcript.push({ at: (l.transcript.at(-1)?.at || 0) + 30, text: '' }); markDirty(); paint(); } } }, ic('plus', 'icon sm'), 'Adicionar linha'),
            h('button', { type: 'button', class: 'add-line', on: { click: paste } }, ic('copy', 'icon sm'), 'Colar várias linhas')) : null];
      }
      const v = l.video || {};
      const url = h('input', { name: 'videoUrl', type: 'url', placeholder: 'https://', value: v.url || '', maxLength: 500, disabled: !canEdit });
      const dur = h('input', { name: 'videoSeconds', placeholder: 'minutos:segundos', value: mmss(v.seconds), disabled: !canEdit, inputMode: 'numeric' });
      const cap = h('input', { name: 'captions', type: 'url', placeholder: 'https:// (arquivo .vtt)', value: v.captions || '', maxLength: 500, disabled: !canEdit });
      const sync = () => {
        if (!url.value.trim()) l.video = null;
        else { const s = fromMmss(dur.value); l.video = { url: url.value.trim(), seconds: Number.isNaN(s) ? dur.value : s, ...(cap.value.trim() ? { captions: cap.value.trim() } : {}) }; }
        markDirty();
      };
      for (const el of [url, dur, cap]) el.addEventListener('input', sync);
      url.addEventListener('change', paintVideo);
      return [A.field('Endereço do vídeo (https)', url, 'Use o link direto do arquivo ou do player hospedado. Sem vídeo, a aula mostra a capa e o texto.'),
        h('div', { class: 'field-row' }, A.field('Duração do vídeo', dur), A.field('Legendas (opcional)', cap)),
        h('div', { class: 'note-box' }, ic('info', 'icon sm'), h('p', {}, 'Publicar leva todas as aulas alteradas deste curso para os alunos. A aula mantém o mesmo identificador: progresso, anotações e marcadores continuam ligados a ela.'))];
    }
    paintTabs();
    const free = A.toggle('Aula de acesso gratuito', l.free, v => set('free', v));
    free.querySelector('input').disabled = !canEdit;
    form.append(vbox, tabs, panel, h('div', { class: 'save-line' }, h('span', { class: 'save-state' }), free));
    A.fill(root, h('div', { class: 'editor-grid' }, h('section', { 'aria-label': 'Aula ' + l.title }, form), outline(root, canEdit)));
    paintSave();
  }
  function outline(root, canEdit) {
    const box = h('aside', { class: 'card outline', 'aria-labelledby': 'outlineTitle' });
    const changed = new Set(ed.data.changed.lessons), liveIds = new Set(ed.data.liveLessons);
    box.append(h('div', { class: 'card-head' }, h('h2', { id: 'outlineTitle' }, 'Conteúdo do curso'),
      canEdit ? h('button', { type: 'button', class: 'btn icon-btn', 'aria-label': 'Adicionar aula ao módulo aberto', on: { click: () => { const m = lessonLocation()?.m; if (m) addLesson(root, m); } } }, ic('plus')) : null));
    let number = 0;
    for (const [mi, m] of ed.work.entries()) {
      const dev = m.status === 'developed', open = ed.open.has(m.id);
      const mod = h('div', { class: 'mod' + (open ? ' open' : '') });
      const head = h('button', { type: 'button', 'aria-expanded': String(open) }, h('span', {}, h('small', {}, 'Módulo ' + pad(mi) + (dev ? '' : ' · em preparação')), h('strong', {}, m.title)), ic('chevron-down', 'icon sm'));
      head.onclick = () => { open ? ed.open.delete(m.id) : ed.open.add(m.id); renderEditor(root); };
      mod.append(head);
      const base = number;
      if (dev) number += m.lessons.length;
      if (open) {
        const ol = h('ol', { 'aria-label': 'Aulas do módulo ' + pad(mi) });
        if (!dev) ol.append(...m.lessons.map(x => h('li', { class: 'lesson-item' }, ic('lock', 'icon sm'), h('span'), h('span', { class: 'muted' }, typeof x === 'string' ? x : x.title), h('small'))));
        else {
          for (const [i, l] of m.lessons.entries()) {
            const current = l.id === ed.lessonId;
            const li = h('li', { class: 'lesson-item', draggable: canEdit ? 'true' : undefined, 'aria-current': String(current), dataset: { id: l.id } },
              canEdit ? h('span', { class: 'grip', 'aria-hidden': 'true' }, ic('grip', 'icon sm')) : h('span'), ic(l.video?.url ? 'video' : 'file', 'icon sm'),
              h('a', { class: 'pick', href: '#aulas/' + ed.slug + '/' + l.id, 'aria-label': (base + i + 1) + '. ' + l.title + (changed.has(l.id) ? ', alterada no rascunho' : '') + (!liveIds.has(l.id) ? ', aula nova' : '') + (canEdit ? '. Alt e setas para mover.' : '') }, (base + i + 1) + '. ' + l.title),
              h('small', {}, l.video?.seconds ? mmss(l.video.seconds) : (l.minutes || 0) + ' min'));
            ol.append(li);
          }
          if (canEdit) A.reorderable(ol, '.lesson-item', (from, to, keyboard) => {
            m.lessons = A.move(m.lessons, from, to); markDirty(); renderEditor(root);
            if (keyboard) setTimeout(() => document.querySelector('#telaAulas .lesson-item[data-id="' + m.lessons[to].id + '"] .pick')?.focus(), 0);
            document.getElementById('admToast') && A.toast('Ordem das aulas alterada no rascunho.');
          });
          if (m.quiz?.length) ol.append(h('li', { class: 'lesson-item' }, h('span'), ic('checklist', 'icon sm'), h('a', { class: 'pick', href: '#avaliacoes/' + ed.slug + '/' + m.id }, 'Exercício de fixação'), h('small', {}, A.plural(m.quiz.length, 'questão', 'questões'))));
          if (canEdit) ol.append(h('li', {}, h('button', { type: 'button', class: 'add-line', on: { click: () => addLesson(root, m) } }, ic('plus', 'icon sm'), 'Adicionar aula')));
        }
        mod.append(ol);
      }
      box.append(mod);
    }
    box.append(h('button', { type: 'button', class: 'btn small', style: 'width:100%;margin-top:8px', on: { click: () => A.dialog({ title: 'Novo módulo', confirm: 'Entendi', cancel: 'Fechar',
      body: [h('p', {}, 'Módulos novos mudam a carga horária, a conclusão do curso e os certificados, por isso passam pela validação pedagógica antes de entrar no editor.'),
        h('p', { class: 'muted' }, 'Nesta versão, o editor altera aulas dos módulos já desenvolvidos. Os módulos "em preparação" ficam bloqueados até serem desenvolvidos.')] }) } }, ic('layers', 'icon sm'), 'Novo módulo'));
    return box;
  }
  function addLesson(root, m) {
    if (m.status !== 'developed') return;
    if (m.lessons.length >= 30) { A.toast('Cada módulo aceita até 30 aulas.', 'error'); return; }
    const used = new Set(ed.work.flatMap(x => x.lessons.map(l => l?.id).filter(Boolean)));
    let n = Math.max(0, ...m.lessons.map(l => Number(String(l.id).match(/-l(\d+)$/)?.[1] || 0))) + 1;
    while (used.has(m.id + '-l' + n)) n++;
    const lesson = { id: m.id + '-l' + n, title: 'Nova aula', minutes: 10, description: '', objective: '', video: null, transcript: [], materials: [], free: false };
    m.lessons.push(lesson);
    ed.lessonId = lesson.id; ed.tab = 'detalhes'; ed.open.add(m.id);
    markDirty();
    history.replaceState(null, '', '#aulas/' + ed.slug + '/' + lesson.id);
    renderEditor(root);
    setTimeout(() => document.querySelector('#telaAulas .lesson-form [name=title]')?.select(), 0);
  }
  function validLessons() {
    for (const m of ed.work.filter(x => x.status === 'developed')) for (const l of m.lessons) {
      if (!l.title || l.title.trim().length < 3) return 'Cada aula precisa de um título com ao menos 3 caracteres.';
      if (!Number.isInteger(Number(l.minutes)) || l.minutes < 1 || l.minutes > 600) return 'Informe a duração em minutos (1 a 600) da aula "' + l.title + '".';
      if (l.video && (Number.isNaN(l.video.seconds) || typeof l.video.seconds === 'string')) return 'Duração do vídeo inválida na aula "' + l.title + '". Use minutos:segundos.';
      if ((l.transcript || []).some(t => typeof t.at !== 'number')) return 'Confira os instantes da transcrição da aula "' + l.title + '" (minutos:segundos).';
    }
    return null;
  }
  async function saveLessons(root, quiet) {
    const problem = validLessons();
    if (problem) { A.toast(problem, 'error'); return false; }
    try {
      const body = { modules: ed.work.map(m => ({ id: m.id, lessons: m.status === 'developed' ? m.lessons.map(l => ({ ...l, minutes: Number(l.minutes) })) : m.lessons })) };
      const r = await req('admin/content/' + ed.slug + '/lessons', body);
      ed.dirty = false; S().clean('aulas'); ed.savedAt = r.savedAt; contentList = null;
      ed.data = await req('admin/content/' + ed.slug);
      ed.work = ed.data.course.modules.map(m => ({ id: m.id, title: m.title, status: m.status, quiz: m.quiz, lessons: clone(m.lessons) }));
      if (!quiet) A.toast('Rascunho salvo. Os alunos continuam vendo a versão publicada.');
      renderEditor(root);
      return true;
    } catch (e) { A.toast(e.message, 'error'); return false; }
  }
  async function publishLessons(root) {
    const ok = await A.dialog({ title: 'Publicar as aulas de ' + A.shortTitle(ed.data.course.title) + '?', confirm: 'Publicar aulas',
      body: [h('p', {}, 'Os alunos passam a ver a nova versão das aulas na Área do Aluno.'), h('p', { class: 'muted' }, 'Progresso, anotações e marcadores continuam ligados às mesmas aulas. Exercícios e avaliação final em rascunho não são publicados por aqui.')] });
    if (!ok) return;
    if (ed.dirty && !await saveLessons(root, true)) return;
    try {
      const r = await req('admin/content/' + ed.slug + '/lessons/publish', {});
      contentList = null; ed.data = null; ed.slug = '';
      A.toast('Aulas publicadas (revisão ' + r.revision + ').' + (r.draftKept ? ' O rascunho das avaliações continua aguardando publicação.' : ''));
      document.dispatchEvent(new CustomEvent('nexo:pendencias'));
      await lessonScreen(S().route(), root);
    } catch (e) { A.toast(e.message, 'error'); }
  }
  async function discardLessons(root) {
    const ok = await A.dialog({ title: 'Descartar o rascunho das aulas?', confirm: 'Descartar', danger: true, body: [h('p', { class: 'muted', text: 'As aulas voltam a ser iguais à versão publicada. As avaliações em rascunho não mudam.' })] });
    if (!ok) return;
    try { await req('admin/content/' + ed.slug + '/lessons/discard', {}); ed.dirty = false; S().clean('aulas'); ed.data = null; ed.slug = ''; contentList = null; A.toast('Rascunho das aulas descartado.'); await lessonScreen(S().route(), root); }
    catch (e) { A.toast(e.message, 'error'); }
  }
  function previewLesson(course, loc) {
    if (!loc) return;
    const l = loc.l;
    const media = h('div', { class: 'video-box' }, l.video?.url ? h('video', { src: l.video.url, controls: true, preload: 'metadata', playsInline: true }) : A.media(ed.slug, 'cover', { sizes: '720px' }));
    A.dialog({ title: 'Prévia do aluno', confirm: 'Fechar', cancel: 'Voltar', wide: true, body: [h('div', { class: 'preview-lesson' },
      h('p', { class: 'note-box' }, ic('eye', 'icon sm'), h('span', {}, 'Prévia do rascunho, visível só para a equipe. O aluno continua vendo a versão publicada até a publicação.')), media,
      h('p', { class: 'kicker' }, 'Módulo ' + pad(loc.mi) + ' / Aula ' + pad(loc.number)), h('h3', { style: 'font:400 2rem/1 var(--poster);text-transform:uppercase;margin:0' }, l.title),
      l.description ? h('p', {}, l.description) : null, l.objective ? h('p', { class: 'muted' }, h('strong', {}, 'Objetivo: '), l.objective) : null,
      l.materials?.length ? h('div', {}, h('h4', {}, 'Materiais'), h('ul', {}, l.materials.map(m => h('li', {}, m.title + (m.author ? ' — ' + m.author : ''))))) : null,
      l.transcript?.length ? h('div', {}, h('h4', {}, 'Transcrição'), h('ul', { class: 'list-plain' }, l.transcript.slice(0, 12).map(t => h('li', {}, h('strong', {}, mmss(t.at) + ' '), t.text)))) : null)] });
  }

  // ======================= 05 Trilhas =======================
  const tr = { data: null, slug: '', work: null, moved: new Set(), dirty: false, seq: 0 };
  A.screen('trilhas', { el: 'telaTrilhas', open: (route, root) => pathsScreen(route, root), clear() { tr.data = null; tr.dirty = false; } });
  function pathDirty() { tr.dirty = true; S().dirty('trilhas'); }
  async function pathsScreen(route, root) {
    if (!tr.data) {
      A.fill(root, A.loading(6));
      const seq = ++tr.seq;
      try { tr.data = await req('admin/paths'); } catch (e) { if (seq === tr.seq) A.fill(root, A.failure(e, () => pathsScreen(route, root))); return; }
      if (seq !== tr.seq) return;
    }
    const wanted = route.item || tr.slug || tr.data.items[0]?.slug || '';
    if (wanted !== tr.slug) {
      if (tr.dirty && tr.slug) {
        const ok = await A.dialog({ title: 'Alterações não salvas', confirm: 'Sair sem salvar', danger: true, cancel: 'Continuar editando', body: [h('p', { class: 'muted', text: 'A trilha aberta tem alterações que ainda não foram salvas.' })] });
        if (!ok) { history.replaceState(null, '', '#trilhas/' + tr.slug); return; }
      }
      tr.slug = wanted; tr.moved.clear(); tr.dirty = false; S().clean('trilhas');
      const p = tr.data.items.find(x => x.slug === wanted);
      tr.work = p ? { title: p.title, summary: p.summary || '', level: p.level || '', sequential: !!p.sequential, certificate: !!p.certificate, steps: p.steps.map(s => ({ ...s })) } : null;
    }
    renderPath(root);
  }
  function renderPath(root) {
    const p = tr.data.items.find(x => x.slug === tr.slug), w = tr.work;
    const canEdit = A.can('cursos', 'editar'), canPublish = A.can('cursos', 'publicar'), canCreate = A.can('cursos', 'criar');
    const switcher = h('div', { class: 'path-switch', role: 'group', 'aria-label': 'Trilhas', 'data-filter': '' }, tr.data.items.map(x => h('a', { class: 'chip btn', href: '#trilhas/' + x.slug, 'aria-current': x.slug === tr.slug ? 'page' : undefined,
      style: x.slug === tr.slug ? 'background:#fff;color:#111;border-color:#fff' : '' }, x.title)), canCreate ? btn('Nova trilha', { icon: 'plus', cls: 'small', on: () => newPath(root) }) : null);
    if (!p || !w) {
      S().title('Trilhas de aprendizagem'); S().actions();
      A.fill(root, switcher, A.stateBox('empty', 'Nenhuma trilha cadastrada ainda.', canCreate ? btn('Criar trilha', { icon: 'plus', cls: 'btn-primary', on: () => newPath(root) }) : null));
      return;
    }
    const stateBadge = p.status === 'published' ? (p.hasDraft || tr.dirty ? badge('Alterações em rascunho', 'warn') : badge('Publicada', 'ok')) : badge('Rascunho', 'off');
    const hours = w.steps.reduce((n, s) => n + (s.hours || 0), 0);
    S().title(w.title, stateBadge);
    S().crumbs([['Trilhas', '#trilhas'], [w.title, '#trilhas/' + p.slug]]);
    S().lead('');
    S().actions(canEdit ? btn('Editar trilha', { icon: 'pencil', cls: 'btn-light', on: () => editPathInfo(root) }) : null, btn('Prévia', { icon: 'eye', on: () => previewPath() }));
    document.getElementById('panelLead').hidden = false;
    document.getElementById('panelLead').replaceChildren(h('span', { class: 'screen-facts' }, h('span', {}, ic('layers', 'icon sm'), A.plural(w.steps.length, 'curso', 'cursos')),
      h('span', {}, ic('clock', 'icon sm'), num(hours) + ' horas'), h('span', {}, ic('users', 'icon sm'), A.plural(p.students, 'aluno', 'alunos'))));
    const steps = h('div', { class: 'steps', 'aria-label': 'Etapas da trilha' });
    const courseTitle = slug => tr.data.courses.find(c => c.slug === slug)?.title || slug;
    w.steps.forEach((s, i) => {
      const unlock = h('select', { 'aria-label': 'Liberar acesso da etapa ' + (i + 1), disabled: !canEdit || i === 0 },
        h('option', { value: 'enter', selected: s.unlock === 'enter' }, 'Ao entrar na trilha'),
        i > 0 ? h('option', { value: 'after', selected: s.unlock === 'after', disabled: !w.sequential }, 'Após concluir ' + A.shortTitle(courseTitle(w.steps[i - 1].slug))) : null);
      unlock.onchange = () => { s.unlock = unlock.value; tr.moved.delete(s.slug); pathDirty(); renderPath(root); };
      steps.append(h('article', { class: 'step', draggable: canEdit ? 'true' : undefined, tabindex: '0', 'aria-label': 'Etapa ' + (i + 1) + ': ' + (s.title || courseTitle(s.slug)) + (canEdit ? '. Alt e setas para mover.' : '') },
        h('div', { class: 'step-top' }, h('span', {}, canEdit ? ic('grip', 'icon sm') : null, 'Etapa ' + pad(i + 1)), canEdit ? A.menu([
          { label: 'Mover para antes', icon: 'arrow-left', disabled: i === 0, onClick: () => moveStep(root, i, i - 1) },
          { label: 'Mover para depois', icon: 'arrow-right', disabled: i === w.steps.length - 1, onClick: () => moveStep(root, i, i + 1) },
          { label: 'Remover da trilha', icon: 'trash', danger: true, disabled: w.steps.length === 1, onClick: () => { w.steps.splice(i, 1); if (w.steps[0]) w.steps[0].unlock = 'enter'; pathDirty(); renderPath(root); } }
        ], { label: 'Ações da etapa ' + (i + 1) }) : null),
        h('div', { class: 'step-art' }, A.media(s.slug, 'poster', { sizes: '320px' }), h('div', {}, h('strong', {}, A.shortTitle(s.title || courseTitle(s.slug))), h('small', {}, A.plural(s.lessons || 0, 'aula', 'aulas') + ' · ' + (s.hours || 0) + ' horas'))),
        h('div', { class: 'step-body' }, h('label', { class: 'field' }, h('span', {}, 'Liberar acesso'), unlock),
          tr.moved.has(s.slug) && i > 0 ? h('p', { class: 'step-warn', role: 'status' }, 'A etapa anterior mudou: revise o pré-requisito.') : null,
          h('div', { class: 'row' }, s.published === false ? badge('Fora do catálogo', 'off') : badge('Publicado', 'ok'), h('a', { href: '#cursos/pagina?curso=' + s.slug, class: 'more-link' }, 'Abrir curso', ic('arrow-up-right', 'icon sm'))))));
    });
    if (canEdit) A.reorderable(steps, '.step', (from, to, keyboard) => { moveStep(root, from, to); if (keyboard) setTimeout(() => document.querySelectorAll('#telaTrilhas .step')[to]?.focus(), 0); });
    const seqToggle = A.toggle('Exigir conclusão das etapas', w.sequential, v => {
      w.sequential = v;
      if (!v) for (const s of w.steps) s.unlock = 'enter';
      pathDirty(); renderPath(root);
    });
    const certToggle = A.toggle('Certificado da trilha', w.certificate, v => { w.certificate = v; pathDirty(); renderPath(root); });
    for (const t of [seqToggle, certToggle]) t.querySelector('input').disabled = !canEdit;
    const option = (icon, tone, title, text, toggleEl) => h('div', { class: 'option-card' }, h('span', { class: 'kpi-icon', dataset: { tone } }, ic(icon)), h('span', {}, h('strong', {}, title), h('small', {}, text)), toggleEl);
    for (const t of [seqToggle, certToggle]) t.querySelector('span').classList.add('sr-only');
    A.fill(root, switcher,
      h('section', { class: 'tela', 'aria-labelledby': 'stepsTitle' }, h('div', { class: 'section-head' }, h('div', {}, h('h2', { id: 'stepsTitle' }, 'Ordem dos cursos'), h('small', { class: 'muted' }, canEdit ? 'Arraste os cursos (ou use Alt e as setas) para mudar a sequência da trilha.' : 'Sequência da trilha.')),
        canEdit && w.steps.length < 10 ? btn('Adicionar curso', { icon: 'plus', on: () => addStep(root) }) : null), steps),
      h('div', { class: 'path-options' }, option('checklist', 'ok', 'Exigir conclusão das etapas', 'O próximo curso abre após a conclusão do anterior.', seqToggle),
        option('award', 'warn', 'Certificado da trilha', 'Emitir após a aprovação ' + (w.steps.length === 1 ? 'no curso' : w.steps.length === 2 ? 'nos dois cursos' : 'nos ' + w.steps.length + ' cursos') + '.', certToggle)),
      h('div', { class: 'footer-bar' }, h('span', {}, ic('info', 'icon sm'), 'As alterações entram em vigor após a publicação.'), h('div', { class: 'btns' },
        canEdit && p.hasDraft && p.status === 'published' ? btn('Descartar rascunho', { icon: 'trash', cls: 'ghost', on: () => pathAction(root, 'discard') }) : null,
        canEdit ? btn('Salvar rascunho', { icon: 'download', on: () => savePath(root) }) : null,
        canPublish ? btn('Publicar alterações', { icon: 'upload', cls: 'btn-primary', on: () => pathAction(root, 'publish') }) : null)));
  }
  function moveStep(root, from, to) {
    const w = tr.work;
    w.steps = A.move(w.steps, from, to);
    w.steps[0].unlock = 'enter';
    for (const s of w.steps.slice(1)) if (s.unlock === 'after') tr.moved.add(s.slug);
    pathDirty(); renderPath(root);
    A.toast('Ordem alterada. Revise os pré-requisitos das etapas marcadas.');
  }
  function pathValid() {
    const w = tr.work;
    if (!w.steps.length) return 'A trilha precisa de ao menos um curso.';
    if (new Set(w.steps.map(s => s.slug)).size !== w.steps.length) return 'O mesmo curso não pode aparecer duas vezes (ciclo de pré-requisitos).';
    if (w.steps[0].unlock !== 'enter') return 'A primeira etapa precisa liberar ao entrar na trilha.';
    if (!w.sequential && w.steps.some(s => s.unlock === 'after')) return 'Ative "Exigir conclusão das etapas" para liberar uma etapa após a anterior.';
    return null;
  }
  const pathBody = () => { const w = tr.work; return { title: w.title, summary: w.summary, level: w.level, sequential: w.sequential, certificate: w.certificate, steps: w.steps.map(s => ({ slug: s.slug, unlock: s.unlock })) }; };
  async function savePath(root, quiet) {
    const problem = pathValid();
    if (problem) { A.toast(problem, 'error'); return false; }
    try {
      await req('admin/paths/' + tr.slug, pathBody());
      tr.dirty = false; tr.moved.clear(); S().clean('trilhas');
      tr.data = await req('admin/paths');
      const p = tr.data.items.find(x => x.slug === tr.slug);
      tr.work = { title: p.title, summary: p.summary || '', level: p.level || '', sequential: !!p.sequential, certificate: !!p.certificate, steps: p.steps.map(s => ({ ...s })) };
      if (!quiet) A.toast('Rascunho da trilha salvo. Os alunos continuam vendo a versão publicada.');
      renderPath(root);
      return true;
    } catch (e) { A.toast(e.message, 'error'); return false; }
  }
  async function pathAction(root, action) {
    const publish = action === 'publish';
    const ok = await A.dialog({ title: publish ? 'Publicar a trilha ' + tr.work.title + '?' : 'Descartar o rascunho da trilha?', confirm: publish ? 'Publicar' : 'Descartar', danger: !publish,
      body: [h('p', { class: 'muted', text: publish ? 'A nova ordem, as condições de acesso e o certificado passam a valer para os alunos.' : 'A trilha volta a ser igual à versão publicada.' })] });
    if (!ok) return;
    if (publish && (tr.dirty || !tr.data.items.find(x => x.slug === tr.slug)?.hasDraft) && !await savePath(root, true)) return;
    try {
      await req('admin/paths/' + tr.slug + '/' + action, {});
      A.toast(publish ? 'Trilha publicada.' : 'Rascunho descartado.');
      tr.data = null; const slug = tr.slug; tr.slug = ''; tr.dirty = false; S().clean('trilhas');
      document.dispatchEvent(new CustomEvent('nexo:pendencias'));
      await pathsScreen({ item: slug }, root);
    } catch (e) { A.toast(e.message, 'error'); }
  }
  function editPathInfo(root) {
    const w = tr.work;
    const title = h('input', { value: w.title, maxLength: 60 }), summary = h('textarea', { rows: 3, maxLength: 200, value: w.summary }), level = h('input', { value: w.level, maxLength: 40, placeholder: 'Ex.: Iniciante' });
    A.dialog({ title: 'Editar trilha', confirm: 'Aplicar', body: [A.field('Título', title), A.field('Resumo', summary), A.field('Nível', level)], onConfirm: () => {
      if (title.value.trim().length < 3) throw Error('Dê um título com ao menos 3 caracteres.');
      Object.assign(w, { title: title.value.trim(), summary: summary.value.trim(), level: level.value.trim() }); pathDirty(); renderPath(root);
    } });
  }
  function addStep(root) {
    const w = tr.work, used = new Set(w.steps.map(s => s.slug));
    const options = tr.data.courses.filter(c => !used.has(c.slug));
    if (!options.length) { A.toast('Todos os cursos do catálogo já estão nesta trilha.', 'error'); return; }
    const sel = h('select', {}, options.map(c => h('option', { value: c.slug }, c.title)));
    A.dialog({ title: 'Adicionar curso à trilha', confirm: 'Adicionar', body: [A.field('Curso do catálogo', sel), h('p', { class: 'muted', text: 'O curso entra no fim da trilha. Cada curso aparece uma só vez, o que impede ciclos de pré-requisito.' })], onConfirm: () => {
      const c = tr.data.courses.find(x => x.slug === sel.value);
      w.steps.push({ slug: c.slug, title: c.title, unlock: w.sequential && w.steps.length ? 'after' : 'enter', hours: null, lessons: null, published: true });
      pathDirty(); renderPath(root);
      A.toast('Curso adicionado. Salve o rascunho para atualizar horas e aulas.');
    } });
  }
  function newPath(root) {
    const title = h('input', { maxLength: 60 }), first = h('select', {}, tr.data.courses.map(c => h('option', { value: c.slug }, c.title)));
    A.dialog({ title: 'Nova trilha', confirm: 'Criar rascunho', body: [A.field('Título', title), A.field('Primeiro curso', first), h('p', { class: 'muted', text: 'A trilha nasce como rascunho, invisível para os alunos até a publicação.' })], onConfirm: async () => {
      const r = await req('admin/paths', { title: title.value, summary: '', level: '', sequential: true, certificate: false, steps: [{ slug: first.value, unlock: 'enter' }] });
      tr.data = null; tr.slug = ''; go('trilhas/' + r.slug); A.toast('Trilha criada em rascunho.');
    } });
  }
  function previewPath() {
    const w = tr.work;
    A.dialog({ title: 'Prévia: ' + w.title, confirm: 'Fechar', cancel: 'Voltar', body: [h('p', { class: 'muted', text: 'Como o aluno verá as etapas (sem progresso).' }), h('ol', { class: 'list-plain' }, w.steps.map((s, i) => h('li', { class: 'enroll' },
      h('div', { class: 'mini-course' }, A.thumb(s.slug), h('div', {}, h('strong', {}, 'Etapa ' + (i + 1) + ': ' + A.shortTitle(s.title || s.slug)),
        h('small', {}, i === 0 || s.unlock === 'enter' ? 'Liberada ao entrar na trilha' : 'Abre após concluir a etapa ' + i)))))), w.certificate ? h('p', {}, ic('award', 'icon sm'), ' Certificado da trilha ao concluir todas as etapas.') : null] });
  }

  // ======================= 06 Avaliações e exercícios =======================
  const ev = { slug: '', data: null, work: null, target: '', index: 0, dirty: false, seq: 0 };
  const LETTERS = 'ABCD';
  A.screen('avaliacoes', { el: 'telaAvaliacoes', open: (route, root) => assessScreen(route, root), clear() { ev.data = null; ev.slug = ''; ev.dirty = false; } });
  function assessDirty() { if (!ev.dirty) { ev.dirty = true; S().dirty('avaliacoes'); } }
  async function assessScreen(route, root) {
    const slug = route.item;
    if (!slug) return coursePicker(root, 'avaliacoes', 'Escolha o curso para editar os exercícios de fixação e a avaliação final.', 'Edite o enunciado, marque a resposta correta e defina quando revelar a explicação.');
    if (ev.slug && ev.slug !== slug && ev.dirty) {
      const ok = await A.dialog({ title: 'Alterações não salvas', confirm: 'Sair sem salvar', danger: true, cancel: 'Continuar editando', body: [h('p', { class: 'muted', text: 'As avaliações do curso aberto têm alterações que ainda não foram salvas.' })] });
      if (!ok) { history.replaceState(null, '', '#avaliacoes/' + ev.slug + '/' + ev.target); return; }
      ev.dirty = false; S().clean('avaliacoes');
    }
    if (ev.slug !== slug || !ev.data) {
      ev.slug = slug; ev.data = null; ev.dirty = false;
      A.fill(root, A.loading(8));
      const seq = ++ev.seq;
      try { ev.data = await req('admin/content/' + slug); } catch (e) { if (seq === ev.seq) A.fill(root, A.failure(e, () => { ev.slug = ''; assessScreen(route, root); })); return; }
      if (seq !== ev.seq) return;
      const c = ev.data.course;
      ev.work = { modules: c.modules.filter(m => m.status === 'developed' && m.quiz?.length).map(m => ({ id: m.id, title: m.title, index: c.modules.indexOf(m), quiz: clone(m.quiz),
        rules: { attempts: null, shuffle: false, explain: true, graded: false, ...(m.quizRules || {}) } })), exam: clone(c.exam || []) };
    }
    const target = route.rest[0] || ev.target || ev.work.modules[0]?.id || 'final';
    if (target !== ev.target) ev.index = 0;
    ev.target = ev.work.modules.some(m => m.id === target) || target === 'final' ? target : ev.work.modules[0]?.id || 'final';
    const qn = Number(route.query.get('q'));
    if (qn >= 1) ev.index = qn - 1;
    renderAssess(root);
  }
  const current = () => ev.target === 'final' ? { final: true, list: ev.work.exam } : (m => ({ final: false, module: m, list: m.quiz }))(ev.work.modules.find(m => m.id === ev.target));
  function questionProblem(q, final) {
    if (!q.prompt || q.prompt.trim().length < 5) return 'escreva o enunciado';
    if (final ? q.options.length !== 4 : q.options.length < 2 || q.options.length > 4) return final ? 'use quatro alternativas' : 'use de duas a quatro alternativas';
    if (q.options.some(o => !String(o).trim())) return 'preencha todas as alternativas';
    if (new Set(q.options.map(o => String(o).trim().toLowerCase())).size !== q.options.length) return 'há alternativas repetidas';
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) return 'marque a resposta correta';
    if (!q.explanation || q.explanation.trim().length < 5) return 'escreva a explicação da resposta';
    return null;
  }
  function renderAssess(root) {
    const c = ev.data.course, cur = current(), canEdit = A.can('avaliacoes', 'editar'), canPublish = A.can('avaliacoes', 'publicar');
    const list = cur.list, final = cur.final;
    ev.index = Math.min(Math.max(0, ev.index), Math.max(0, list.length - 1));
    const q = list[ev.index];
    const short = A.shortTitle(c.title);
    const changedHere = final ? ev.data.changed.exam : ev.data.changed.quizzes.includes(ev.target);
    S().crumbs([['Avaliações', '#avaliacoes'], [short, '#avaliacoes/' + ev.slug], [final ? 'Avaliação final' : 'Exercícios', '#avaliacoes/' + ev.slug + '/' + ev.target]]);
    S().kicker(short + ' / ' + (final ? 'Avaliação final' : 'Módulo ' + pad(cur.module.index)));
    S().title(final ? 'Avaliação final' : cur.module.title, ev.dirty || changedHere ? badge('Rascunho', 'warn') : badge('Publicado', 'ok'));
    const targetSel = h('select', { 'aria-label': 'Exercício em edição' }, ev.work.modules.map(m => h('option', { value: m.id, selected: m.id === ev.target }, 'Exercício de fixação · Módulo ' + pad(m.index))),
      c.exam?.length ? h('option', { value: 'final', selected: final }, 'Avaliação final (10 questões)') : null);
    targetSel.onchange = () => go('avaliacoes/' + ev.slug + '/' + targetSel.value);
    S().actions(h('span', { 'data-filter': '' }, targetSel), btn('Prévia do aluno', { icon: 'eye', on: () => previewQuestion(q, final ? { explain: true } : cur.module.rules) }));
    S().lead('');
    if (!q) { A.fill(root, A.stateBox('empty', 'Nenhuma questão neste exercício.')); return; }
    const problems = list.map(x => questionProblem(x, final));
    const qnav = h('div', { class: 'qnav', role: 'group', 'aria-label': 'Questões' }, list.map((x, i) => h('button', { type: 'button', 'aria-current': String(i === ev.index), class: problems[i] ? 'bad' : '',
      'aria-label': 'Questão ' + (i + 1) + (problems[i] ? ' (incompleta: ' + problems[i] + ')' : ''), on: { click: () => { ev.index = i; renderAssess(root); } } }, String(i + 1))),
      canEdit && !final && list.length < 20 ? h('button', { type: 'button', 'aria-label': 'Adicionar questão', on: { click: () => { list.push({ prompt: '', options: ['', ''], correct: 0, explanation: '' }); ev.index = list.length - 1; assessDirty(); renderAssess(root); } } }, ic('plus', 'icon sm')) : null);
    const prompt = h('textarea', { rows: 3, maxLength: 600, value: q.prompt, disabled: !canEdit, 'aria-label': 'Enunciado da questão ' + (ev.index + 1) });
    prompt.addEventListener('input', () => { q.prompt = prompt.value; assessDirty(); });
    const alts = h('ol', { class: 'alts', 'aria-label': 'Alternativas' });
    const paintAlts = focusIndex => {
      A.fill(alts, ...q.options.map((o, i) => {
        const text = h('input', { type: 'text', value: o, maxLength: 300, disabled: !canEdit, 'aria-label': 'Alternativa ' + LETTERS[i] });
        text.addEventListener('input', () => { q.options[i] = text.value; assessDirty(); });
        const radio = h('input', { type: 'radio', name: 'correct-' + ev.target + '-' + ev.index, checked: q.correct === i, disabled: !canEdit, 'aria-label': 'Marcar a alternativa ' + LETTERS[i] + ' como correta' });
        radio.onchange = () => { q.correct = i; assessDirty(); paintAlts(); };
        return h('li', { class: 'alt' + (q.correct === i ? ' correct' : ''), draggable: canEdit ? 'true' : undefined, tabindex: '-1' },
          canEdit ? h('span', { class: 'grip', 'aria-hidden': 'true' }, ic('grip', 'icon sm')) : h('span'), h('span', { class: 'letter', 'aria-hidden': 'true' }, LETTERS[i]), text,
          h('label', { class: 'mark' }, radio, q.correct === i ? 'Correta' : ''),
          canEdit && !final && q.options.length > 2 ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remover alternativa ' + LETTERS[i], on: { click: () => {
            q.options.splice(i, 1); if (q.correct === i) q.correct = 0; else if (q.correct > i) q.correct--; assessDirty(); paintAlts(); } } }, ic('trash', 'icon sm')) : h('span'));
      }));
      if (focusIndex !== undefined) alts.children[focusIndex]?.querySelector('input[type=text]')?.focus();
    };
    paintAlts();
    if (canEdit) A.reorderable(alts, '.alt', (from, to, keyboard) => {
      const right = q.options[q.correct];
      q.options = A.move(q.options, from, to); q.correct = q.options.indexOf(right);
      assessDirty(); paintAlts(keyboard ? to : undefined);
    });
    const expl = h('textarea', { rows: 3, maxLength: 1000, value: q.explanation || '', disabled: !canEdit, 'aria-label': 'Explicação após a resposta' });
    expl.addEventListener('input', () => { q.explanation = expl.value; assessDirty(); });
    const editor = h('section', { class: 'card', 'aria-labelledby': 'qTitle' },
      h('div', { class: 'card-head' }, h('h2', { id: 'qTitle' }, 'Questão ' + (ev.index + 1) + ' de ' + list.length), qnav),
      h('div', { class: 'toolbar' }, h('strong', { style: 'font-size:.86rem' }, 'Enunciado'), h('small', { class: 'muted' }, ic('checklist', 'icon sm'), ' Escolha única')), prompt,
      h('div', { class: 'toolbar', style: 'margin-top:14px' }, h('strong', { style: 'font-size:.86rem' }, 'Alternativas'), h('small', { class: 'muted' }, 'Marque a resposta correta' + (canEdit ? '; Alt e setas reordenam.' : '.'))), alts,
      canEdit && !final && q.options.length < 4 ? h('button', { type: 'button', class: 'add-line', on: { click: () => { q.options.push(''); assessDirty(); paintAlts(q.options.length - 1); } } }, ic('plus', 'icon sm'), 'Adicionar alternativa') : null,
      h('p', { style: 'margin:14px 0 6px;font-weight:700;font-size:.86rem' }, 'Explicação após a resposta'), expl,
      problems[ev.index] ? h('p', { class: 'form-status', 'data-kind': 'error', role: 'status' }, 'Questão incompleta: ' + problems[ev.index] + '.') : null,
      canEdit && !final && list.length > 1 ? h('p', { style: 'margin:12px 0 0' }, btn('Remover questão', { icon: 'trash', cls: 'small ghost', on: () => { list.splice(ev.index, 1); ev.index = Math.max(0, ev.index - 1); assessDirty(); renderAssess(root); } })) : null);
    const sheet = supportCard(root, q, canEdit);
    const rules = final ? h('section', { class: 'card' }, h('h2', {}, 'Regras da avaliação final'), h('ul', { class: 'list-plain', style: 'font-size:.86rem;color:var(--soft)' },
      h('li', {}, '10 questões com quatro alternativas cada'), h('li', {}, 'Correção no servidor; o resultado sai no envio completo'), h('li', {}, 'Aproveitamento mínimo e tentativas definidos em Aulas › Situação dos cursos'),
      h('li', {}, 'As tentativas já feitas continuam no histórico de cada aluno'))) : rulesCard(root, cur.module, canEdit);
    const actions = h('div', { class: 'btn-row' }, canEdit ? btn('Salvar', { icon: 'download', on: () => saveAssess(root) }) : null,
      canPublish ? btn('Publicar avaliações', { icon: 'upload', cls: 'btn-primary', on: () => publishAssess(root) }) : null);
    A.fill(root, h('div', { class: 'split wide-aside' }, editor, h('aside', { class: 'detail', 'aria-label': 'Apoio e regras' }, sheet, rules, actions,
      canEdit && ev.data.pending.assessments ? h('button', { type: 'button', class: 'link-btn', on: { click: () => discardAssess(root) } }, 'Descartar rascunho das avaliações') : null)));
  }
  function supportCard(root, q, canEdit) {
    const s = q.support;
    const box = h('section', { class: 'card', 'aria-labelledby': 'sheetTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'sheetTitle' }, ic('spreadsheet', 'icon sm'), ' ' + (s?.title || 'Planilha de apoio'))));
    if (s?.rows?.length || s?.text) {
      const cols = s.columns?.length ? s.columns : (s.rows[0] || []).map((_, i) => String.fromCharCode(65 + i));
      box.append(s.rows?.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'sheet' }, h('thead', {}, h('tr', {}, h('th', {}, ''), cols.map(c => h('th', { scope: 'col' }, c)))),
        h('tbody', {}, s.rows.map((r, i) => h('tr', {}, h('th', { scope: 'row' }, String(i + 1)), r.map(v => typeof v === 'object' ? h('td', { class: v.hl || '' }, v.v) : h('td', {}, v))))))) : null,
        s.text ? h('p', { class: 'muted', style: 'font-size:.8rem;margin:8px 0 0' }, s.text) : null);
    } else box.append(h('p', { class: 'muted', style: 'font-size:.84rem;margin:0' }, 'Nenhuma planilha de apoio nesta questão.'));
    if (canEdit) box.append(h('div', { class: 'tools', style: 'margin-top:10px' }, btn(s ? 'Editar planilha' : 'Adicionar planilha', { icon: s ? 'pencil' : 'plus', cls: 'small', on: () => editSupport(root, q) }),
      s ? btn('Remover', { icon: 'trash', cls: 'small ghost', on: () => { delete q.support; assessDirty(); renderAssess(root); } }) : null));
    box.append(h('p', { class: 'muted', style: 'font-size:.74rem;margin:8px 0 0' }, 'O apoio é uma tabela exibida junto da questão; o envio de arquivos anexos não está disponível nesta versão.'));
    return box;
  }
  function editSupport(root, q) {
    const s = q.support || { title: 'Planilha de apoio', columns: [], rows: [], text: '' };
    const cell = v => typeof v === 'object' ? (v.hl === 'find' ? '!' : v.hl === 'ok' ? '+' : '') + v.v : v;
    const title = h('input', { value: s.title || '', maxLength: 80 });
    const cols = h('input', { value: (s.columns || []).join('; '), placeholder: 'Código; Produto; Preço', maxLength: 400 });
    const rows = h('textarea', { rows: 6, value: (s.rows || []).map(r => r.map(cell).join('; ')).join('\n'), placeholder: '101; Caderno; R$ 25,00\n!103; Mochila; +R$ 89,00' });
    const text = h('textarea', { rows: 2, maxLength: 300, value: s.text || '' });
    A.dialog({ title: 'Planilha de apoio', confirm: 'Aplicar', wide: true, body: [A.field('Título', title), A.field('Colunas (separadas por ponto e vírgula)', cols),
      A.field('Linhas (uma por linha; células separadas por ponto e vírgula)', rows, 'Comece a célula com ! para destacar o valor procurado e com + para destacar o resultado.'), A.field('Observação', text)],
      onConfirm: () => {
        const parse = v => { v = v.trim(); return v.startsWith('!') ? { v: v.slice(1).trim(), hl: 'find' } : v.startsWith('+') ? { v: v.slice(1).trim(), hl: 'ok' } : v; };
        const r = rows.value.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 12).map(line => line.split(';').slice(0, 8).map(parse));
        if (!r.length && !text.value.trim()) throw Error('Preencha ao menos uma linha ou a observação.');
        q.support = { title: title.value.trim() || 'Planilha de apoio', columns: cols.value.split(';').map(x => x.trim()).filter(Boolean).slice(0, 8), rows: r, text: text.value.trim(), legend: s.legend || [] };
        assessDirty(); renderAssess(root);
      } });
  }
  function rulesCard(root, m, canEdit) {
    const r = m.rules;
    const attempts = h('select', { 'aria-label': 'Tentativas', disabled: !canEdit }, h('option', { value: '' }, 'Ilimitadas'), Array.from({ length: 10 }, (_, i) => h('option', { value: i + 1, selected: r.attempts === i + 1 }, String(i + 1))));
    attempts.onchange = () => { r.attempts = attempts.value ? Number(attempts.value) : null; assessDirty(); renderAssess(root); };
    const t = (label, key) => { const el = A.toggle(label, r[key], v => { r[key] = v; assessDirty(); renderAssess(root); }); el.querySelector('input').disabled = !canEdit; return el; };
    return h('section', { class: 'card', 'aria-labelledby': 'rulesTitle' }, h('h2', { id: 'rulesTitle' }, 'Regras do exercício'),
      h('label', { class: 'toggle' }, h('span', {}, 'Tentativas'), attempts), t('Embaralhar alternativas', 'shuffle'), t('Exibir explicação', 'explain'), t('Contar na nota final', 'graded'),
      h('p', { class: 'muted', style: 'font-size:.76rem;margin:6px 0 0' }, r.graded ? 'Avaliado: a correção sai no envio completo e o gabarito não é mostrado questão a questão.' : 'Neste exercício, a resposta não altera a nota final. As tentativas já feitas continuam no histórico de cada aluno.'));
  }
  function assessBody() { return { modules: ev.work.modules.map(m => ({ id: m.id, quiz: m.quiz, rules: m.rules })), exam: ev.work.exam }; }
  function assessValid() {
    for (const m of ev.work.modules) for (const [i, q] of m.quiz.entries()) { const p = questionProblem(q, false); if (p) return 'Módulo ' + pad(m.index) + ', questão ' + (i + 1) + ': ' + p + '.'; }
    if (ev.work.exam.length && ev.work.exam.length !== 10) return 'A avaliação final precisa de exatamente dez questões.';
    for (const [i, q] of ev.work.exam.entries()) { const p = questionProblem(q, true); if (p) return 'Avaliação final, questão ' + (i + 1) + ': ' + p + '.'; }
    return null;
  }
  async function saveAssess(root, quiet) {
    const problem = assessValid();
    if (problem) { A.toast(problem, 'error'); return false; }
    try {
      await req('admin/content/' + ev.slug + '/assessments', assessBody());
      ev.dirty = false; S().clean('avaliacoes'); contentList = null;
      const keep = { target: ev.target, index: ev.index };
      ev.data = null; ev.slug = '';
      await assessScreen({ item: keep.target ? S().route().item : '', rest: [keep.target], query: new URLSearchParams('q=' + (keep.index + 1)) }, root);
      if (!quiet) A.toast('Avaliações salvas em rascunho. Os alunos continuam vendo a versão publicada.');
      return true;
    } catch (e) { A.toast(e.message, 'error'); return false; }
  }
  async function publishAssess(root) {
    const ok = await A.dialog({ title: 'Publicar as avaliações de ' + A.shortTitle(ev.data.course.title) + '?', confirm: 'Publicar avaliações',
      body: [h('p', {}, 'Publica todos os exercícios de fixação e a avaliação final em rascunho deste curso.'), h('p', { class: 'muted' }, 'As tentativas e notas já registradas são preservadas; as novas regras valem para as próximas tentativas.')] });
    if (!ok) return;
    if (ev.dirty && !await saveAssess(root, true)) return;
    try {
      const r = await req('admin/content/' + ev.slug + '/assessments/publish', {});
      A.toast('Avaliações publicadas (revisão ' + r.revision + ').' + (r.draftKept ? ' O rascunho das aulas continua aguardando publicação.' : ''));
      contentList = null; const route = S().route(); ev.data = null; ev.slug = '';
      document.dispatchEvent(new CustomEvent('nexo:pendencias'));
      await assessScreen(route, root);
    } catch (e) { A.toast(e.message, 'error'); }
  }
  async function discardAssess(root) {
    const ok = await A.dialog({ title: 'Descartar o rascunho das avaliações?', confirm: 'Descartar', danger: true, body: [h('p', { class: 'muted', text: 'Exercícios e avaliação final voltam a ser iguais à versão publicada. As aulas em rascunho não mudam.' })] });
    if (!ok) return;
    try { await req('admin/content/' + ev.slug + '/assessments/discard', {}); ev.dirty = false; S().clean('avaliacoes'); const route = S().route(); ev.data = null; ev.slug = ''; contentList = null; A.toast('Rascunho das avaliações descartado.'); await assessScreen(route, root); }
    catch (e) { A.toast(e.message, 'error'); }
  }
  function previewQuestion(q, rules = {}) {
    if (!q) return;
    const result = h('div', { role: 'status' });
    const options = h('div', { class: 'list-plain' }, q.options.map((o, i) => h('button', { type: 'button', style: 'justify-content:flex-start;white-space:normal;text-align:left', on: { click: () => {
      const right = i === q.correct;
      A.fill(result, h('p', { class: 'form-status', 'data-kind': right ? 'success' : 'error' }, right ? 'Resposta correta.' : 'Resposta incorreta.'),
        rules.graded ? h('p', { class: 'muted' }, 'Exercício avaliado: o aluno vê a correção só no envio completo.') : rules.explain === false ? null : h('p', { class: 'muted' }, q.explanation));
    } } }, h('strong', {}, LETTERS[i] + ') '), o)));
    A.dialog({ title: 'Prévia do aluno', confirm: 'Fechar', cancel: 'Voltar', body: [h('p', { class: 'note-box' }, ic('eye', 'icon sm'), h('span', {}, 'Prévia do rascunho, visível só para a equipe.')), h('p', { style: 'font-weight:600' }, q.prompt), options, result] });
  }
})();
