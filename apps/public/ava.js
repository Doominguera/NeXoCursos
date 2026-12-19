// NeXo Cursos — Área do Aluno (referências "NeXo AVA — Referências com Menu Lateral", 17/12/2026).
// Menu lateral recolhível (a preferência fica neste navegador), menu de celular, rotas por endereço e as telas
// Início, Cursos/Favoritos, Trilhas, Agenda, Anotações, Exercícios e Certificados, além da busca do topo e do
// registro do tempo de estudo. Os dados vêm sempre da conta autenticada (/api/v1); nenhuma senha, código ou token
// fica no navegador. A sala de aula (#curso/...) fica em estudo.js e usa os componentes expostos em nexoAva.ui.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const body = document.body;

  // ---------- Utilitários ----------
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('data-') || key.startsWith('aria-') || key === 'role' || key === 'for') node.setAttribute(key, value === true ? '' : value);
      else node[key] = value;
    }
    for (const child of children.flat(Infinity)) if (child !== null && child !== undefined && child !== false) node.append(child);
    return node;
  }
  function icon(name, cls = 'icon') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '/assets/icons/app.svg#' + name);
    svg.append(use);
    return svg;
  }
  async function api(path, payload, options = {}) {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store', keepalive: !!options.keepalive,
      ...(payload === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }) });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      location.replace('/entrar?next=' + encodeURIComponent('/aluno' + location.hash));
      throw Object.assign(Error('Sessão encerrada. Entre de novo.'), { status: 401 });
    }
    if (!response.ok) throw Object.assign(Error(data.error || 'Operação indisponível no momento. Tente de novo.'), { status: response.status, data });
    return data;
  }
  const store = {
    get(key) { try { return localStorage.getItem(key); } catch { return null; } },
    set(key, value) { try { localStorage.setItem(key, value); } catch { /* sem armazenamento: vale só nesta visita */ } }
  };
  const pad = n => String(n).padStart(2, '0');
  const fold = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
  const clock = total => {
    const s = Math.max(0, Math.floor(total || 0)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return (h ? h + ':' + pad(m) : String(m).padStart(2, '0')) + ':' + pad(s % 60);
  };
  const num1 = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const grade = correct => num1(correct);
  function dur(seconds) {
    const s = Math.max(0, Math.round(seconds || 0));
    if (!s) return '0 min';
    const m = Math.max(1, Math.round(s / 60));
    if (m < 60) return m + ' min';
    const h = Math.round(m / 6) / 10;
    return (Number.isInteger(h) ? h : h.toLocaleString('pt-BR')) + ' h';
  }
  const shortTitle = title => String(title || '').split(' — ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const lessonHref = (slug, lessonId, seconds) => '#curso/' + slug + '/' + lessonId + (seconds > 0 ? '/t' + Math.floor(seconds) : '');
  function toast(message) {
    for (const old of document.querySelectorAll('.toast')) old.remove();
    const t = el('div', { class: 'toast', role: 'status', text: message });
    body.append(t);
    setTimeout(() => t.remove(), 4200);
  }
  function saveFile(name, mime, content) {
    const blob = new Blob([mime === 'text/csv' ? '\ufeff' + content : content], { type: mime + ';charset=utf-8' });
    const a = el('a', { href: URL.createObjectURL(blob), download: name });
    body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  // Imagem de curso (capa 16:9 ou pôster) com fallback para a arte vetorial; decorativa por padrão.
  function media(slug, kind = 'cover', options = {}) {
    if (!window.NEXO_MEDIA) return el('span', { class: 'art-fallback', 'aria-hidden': 'true' });
    const node = window.NEXO_MEDIA.image(slug, kind, { decorative: true, ...options });
    return node;
  }
  const progressBar = (percent, done, label) => {
    const bar = el('div', { class: 'progress' + (done ? ' done' : ''), role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(percent), 'aria-label': label || 'Progresso' });
    const fill = el('span'); fill.style.width = Math.max(0, Math.min(100, percent)) + '%';
    bar.append(fill);
    return bar;
  };

  // ---------- Datas (dia de Brasília, igual ao servidor) ----------
  const WEEK = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
  const WEEK_SHORT = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const WEEK_INITIAL = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const brToday = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10);
  const today = () => S.ws?.today ?? brToday();
  const validDay = d => typeof d === 'string' && DAY.test(d) && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().startsWith(d);
  const parts = day => { const d = new Date(day + 'T12:00:00Z'); return { dow: (d.getUTCDay() + 6) % 7, date: d.getUTCDate(), month: d.getUTCMonth(), year: d.getUTCFullYear() }; };
  const addDays = (day, n) => new Date(Date.parse(day + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const weekStartOf = day => addDays(day, -parts(day).dow);
  const longDay = day => { const p = parts(day); return WEEK[p.dow] + ', ' + p.date + ' de ' + MONTHS[p.month]; };
  const monthLabel = day => { const p = parts(day); return cap(MONTHS[p.month]) + ' de ' + p.year; };
  function agendaLabel(day) {
    const p = parts(day), t = today();
    const prefix = day === t ? 'Hoje' : day === addDays(t, 1) ? 'Amanhã' : WEEK[p.dow];
    return prefix + ', ' + p.date + ' ' + MONTHS_SHORT[p.month];
  }
  function nextLabel(day) {
    const p = parts(day), t = today();
    if (day === t) return 'Hoje, ' + p.date;
    if (day === addDays(t, 1)) return 'Amanhã, ' + p.date;
    return (p.dow >= 5 ? 'No ' : 'Na ') + WEEK[p.dow].toLowerCase() + ', ' + p.date;
  }
  const hhmm = minute => pad(Math.floor(minute / 60)) + ':' + pad(minute % 60);

  // ---------- Estado ----------
  const S = {
    on: false, epoch: 0, me: null,
    ws: null, wsLoading: null,
    fav: new Set(),
    paths: null, pathsLoading: null, evolution: null, library: null, libraryLoading: null, plan: null, planDraft: null,
    study: new Map(),
    lib: { filter: 'todos', sort: 'recentes', layout: 'grid', q: '' },
    agenda: { day: null, data: null },
    route: { view: 'inicio' },
    playing: false, lastActive: Date.now(), pending: 0, lastTick: Date.now(), editing: null
  };
  globalThis.nexoFavorites = S.fav;
  try { Object.assign(S.lib, JSON.parse(store.get('nexo-ava-biblioteca') || '{}')); } catch { /* preferência ausente */ }
  if (!['grid', 'list'].includes(S.lib.layout)) S.lib.layout = 'grid';
  if (!['recentes', 'progresso', 'titulo'].includes(S.lib.sort)) S.lib.sort = 'recentes';
  S.lib.filter = 'todos'; S.lib.q = '';
  const saveLib = () => store.set('nexo-ava-biblioteca', JSON.stringify({ layout: S.lib.layout, sort: S.lib.sort }));

  const studyItems = () => globalThis.nexoCourses?.study ?? [];
  const courseInfo = slug => studyItems().find(c => c.slug === slug);
  const catalogItem = slug => globalThis.nexoCatalog?.get?.(slug);
  const positionOf = slug => S.ws?.positions?.find(p => p.slug === slug);
  const wsCourse = slug => S.ws?.courses?.find(c => c.slug === slug);
  const passPercent = () => globalThis.nexoCourses?.passPercent ?? 70;

  // ---------- Menu lateral, menu do celular e conta ----------
  const small = matchMedia('(max-width: 1023px)');
  const main = document.querySelector('.app-main');
  function setSidebar(collapsed, save) {
    body.dataset.sidebar = collapsed ? 'collapsed' : 'open';
    const toggle = $('sideToggle');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    toggle.setAttribute('aria-label', collapsed ? 'Expandir menu' : 'Recolher menu');
    toggle.title = collapsed ? 'Expandir menu' : 'Recolher menu';
    if (save) store.set('nexo-ava-menu', collapsed ? 'collapsed' : 'open');
  }
  setSidebar(store.get('nexo-ava-menu') === 'collapsed', false);
  $('sideToggle').addEventListener('click', () => setSidebar(body.dataset.sidebar !== 'collapsed', true));
  function syncDrawer() {
    const open = body.dataset.drawer === 'open';
    $('appSide').inert = small.matches && !open;
    main.inert = small.matches && open;
    $('menuOpen').setAttribute('aria-expanded', String(open));
  }
  function openDrawer() {
    body.dataset.drawer = 'open'; syncDrawer();
    ($('appSide').querySelector('.side-nav a[aria-current="page"]') || $('appSide').querySelector('.side-nav a'))?.focus();
  }
  function closeDrawer(focusBack) {
    if (body.dataset.drawer !== 'open') return;
    body.dataset.drawer = 'closed'; syncDrawer();
    if (focusBack) $('menuOpen').focus();
  }
  $('menuOpen').addEventListener('click', openDrawer);
  $('sideBackdrop').addEventListener('click', () => closeDrawer(true));
  $('appSide').addEventListener('click', event => { if (event.target.closest('a[href]') && small.matches) closeDrawer(false); });
  small.addEventListener('change', () => { body.dataset.drawer = 'closed'; syncDrawer(); });
  syncDrawer();
  function accountMenu(open, focus) {
    $('accountMenu').hidden = !open;
    $('accountBtn').setAttribute('aria-expanded', String(open));
    if (open && focus) $('accountMenu').querySelector('a, button')?.focus();
  }
  $('accountBtn').addEventListener('click', event => { event.stopPropagation(); accountMenu($('accountMenu').hidden, true); });
  $('accountMenu').addEventListener('click', event => { if (event.target.closest('a')) accountMenu(false); });
  document.addEventListener('click', event => {
    if (!$('accountMenu').hidden && !event.target.closest('.account')) accountMenu(false);
    if (!event.target.closest('.top-search')) closeResults();
    if (!event.target.closest('.pop-wrap')) closePops();
  });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    if (body.dataset.drawer === 'open') { closeDrawer(true); return; }
    if (!$('accountMenu').hidden) { accountMenu(false); $('accountBtn').focus(); return; }
    if (!$('searchResults').hidden) { closeResults(); $('topSearchInput').focus(); return; }
    const pop = document.querySelector('.pop-wrap .menu-pop:not([hidden])');
    if (pop) { const button = pop.parentElement.querySelector('.kebab, [aria-haspopup]'); closePops(); button?.focus(); }
  });
  // Link "Ir para o conteúdo": leva o foco ao conteúdo sem trocar de tela.
  document.querySelector('.skip')?.addEventListener('click', event => { event.preventDefault(); $('conteudo').focus(); });

  // Menus "mais ações" (⋮) das listas: um aberto por vez; Esc e clique fora fecham.
  function closePops() {
    for (const pop of document.querySelectorAll('.pop-wrap .menu-pop')) {
      if (pop.hidden) continue;
      pop.hidden = true;
      pop.parentElement.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', 'false');
      for (const b of pop.querySelectorAll('[data-confirm]')) { b.textContent = b.dataset.label; delete b.dataset.confirm; }
    }
  }
  function popMenu(label, entries, cls = 'kebab') {
    const wrap = el('div', { class: 'pop-wrap' });
    const button = el('button', { type: 'button', class: cls, 'aria-label': label, 'aria-expanded': 'false', 'aria-haspopup': 'true' }, icon('more'));
    const pop = el('div', { class: 'menu-pop', hidden: true });
    for (const entry of entries.filter(Boolean)) {
      if (entry instanceof Node) { pop.append(entry); continue; }
      const b = el('button', { type: 'button', class: entry.danger ? 'danger' : null, text: entry.label });
      b.dataset.label = entry.label;
      b.addEventListener('click', async event => {
        event.stopPropagation();
        if (entry.confirm && !b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = entry.confirm; return; }
        closePops();
        await entry.run();
      });
      pop.append(b);
    }
    button.addEventListener('click', event => {
      event.stopPropagation();
      const open = pop.hidden;
      closePops();
      pop.hidden = !open; button.setAttribute('aria-expanded', String(open));
      if (open) pop.querySelector('a, button')?.focus();
    });
    wrap.append(button, pop);
    return wrap;
  }

  // ---------- Rotas ----------
  const TITLES = { inicio: 'Início', cursos: 'Cursos', favoritos: 'Favoritos', trilhas: 'Trilhas', agenda: 'Agenda', anotacoes: 'Anotações', exercicios: 'Exercícios',
    certificados: 'Certificados', evolucao: 'Evolução', materiais: 'Biblioteca de materiais', webbook: 'WebBook', conta: 'Minha conta', mensagens: 'Mensagens', suporte: 'Ajuda e suporte', player: 'Sala de aula',
    loja: 'Comprar cursos', compras: 'Minhas compras' };
  const HOME = { label: 'Início', href: '#inicio', home: true };
  const SLUG = /^[a-z0-9-]{3,80}$/, ITEM = /^[a-z0-9-]{1,40}$/;
  function parseHash() {
    let hash = location.hash.slice(1);
    try { hash = decodeURIComponent(hash); } catch { return null; }
    if (/^curso\//.test(hash)) return { view: 'player' };
    const [head, a, b] = hash.split('/');
    switch (head) {
      // ?qa=1 abre a ferramenta interna de pagamento de teste da homologação, em Minha conta.
      case '': return new URLSearchParams(location.search).get('qa') === '1' ? { view: 'conta', anchor: 'qaCheckout' } : { view: 'inicio' };
      case 'inicio': case 'painel': return { view: 'inicio' };
      // #cursos/novos/<curso>,<curso>: cursos recém-liberados por uma compra, em destaque no topo da lista.
      case 'cursos': return { view: 'cursos', lib: 'todos', fresh: a === 'novos' && b ? b.split(',').filter(s => SLUG.test(s)).slice(0, 10) : [] };
      case 'favoritos': return { view: 'cursos', lib: 'favoritos', nav: 'favoritos' };
      // #avaliar/<curso>: link do e-mail de pedido de avaliação; a lista de cursos abre o formulário (student.js).
      case 'avaliar': return { view: 'cursos', lib: 'todos', fresh: [] };
      case 'trilhas': return { view: 'trilhas', slug: SLUG.test(a ?? '') ? a : null };
      case 'agenda': return { view: 'agenda', day: validDay(a) ? a : null };
      case 'anotacoes': return { view: 'anotacoes', slug: SLUG.test(a ?? '') ? a : null, lesson: SLUG.test(a ?? '') && ITEM.test(b ?? '') ? b : null };
      case 'exercicios': return { view: 'exercicios', slug: SLUG.test(a ?? '') ? a : null, module: SLUG.test(a ?? '') && ITEM.test(b ?? '') ? b : null };
      case 'certificados': return { view: 'certificados' };
      case 'evolucao': return { view: 'evolucao' };
      case 'materiais': return { view: 'materiais', slug: SLUG.test(a ?? '') ? a : null };
      // #webbook (lista), #webbook/<curso> (livro) e #webbook/<curso>/<capítulo>.
      case 'webbook': return { view: 'webbook', slug: SLUG.test(a ?? '') ? a : null, chapter: SLUG.test(a ?? '') && ITEM.test(b ?? '') ? b : null };
      case 'conta': return { view: 'conta' };
      case 'dados': case 'qaCheckout': return { view: 'conta', anchor: head };
      // Minhas compras é uma tela própria (sem os dados pessoais de Minha conta); #loja/<curso> já abre com o curso escolhido.
      case 'compras': return { view: 'compras' };
      case 'loja': return { view: 'loja', slug: SLUG.test(a ?? '') ? a : null };
      case 'mensagens': return { view: 'mensagens' };
      case 'suporte': return { view: 'suporte' };
      default: return null;
    }
  }
  function crumbs(items) {
    const list = $('crumbs');
    list.replaceChildren(...items.map((item, i) => {
      const last = i === items.length - 1;
      if (last && !item.href) return el('li', {}, el('span', { 'aria-current': 'page', text: item.label }));
      return el('li', { class: item.back ? 'back' : null }, el('a', { href: item.href, 'aria-label': item.aria || null, title: item.aria || null },
        item.back ? icon('arrow-left', 'icon sm') : item.home ? icon('home', 'icon sm') : null, item.label));
    }));
    list.closest('nav').hidden = !items.length;
  }
  function topExtra(node) {
    const box = $('topExtra');
    box.replaceChildren(...(node ? [node] : []));
    box.hidden = !node;
  }
  function setNav(key) {
    for (const a of document.querySelectorAll('#appSide [data-nav]')) {
      if (a.dataset.nav === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    }
  }
  function searchMode() {
    const view = S.route.view, input = $('topSearchInput');
    const lib = view === 'cursos';
    const course = view === 'exercicios' && S.route.slug;
    input.placeholder = lib ? 'Pesquisar na biblioteca' : course ? 'Buscar no curso' : 'Buscar aulas ou cursos';
    document.querySelector('label[for="topSearchInput"]').textContent = input.placeholder;
    $('topSearch').dataset.mode = lib ? 'library' : 'lessons';
    $('topSearch').classList.toggle('off', view === 'player' || view === 'anotacoes');
    input.value = lib ? S.lib.q : '';
    closeResults();
  }
  let firstRoute = true;
  function route() {
    const parsed = parseHash();
    if (!parsed && !firstRoute) return;
    const r = parsed || { view: 'inicio' };
    if (location.hash === '#painel') history.replaceState(null, '', '#inicio');
    const changed = r.view !== S.route.view || JSON.stringify(r) !== JSON.stringify(S.route);
    S.route = r;
    body.dataset.view = r.view;
    body.dataset.lib = r.lib === 'favoritos' ? 'favoritos' : 'todos';
    for (const view of document.querySelectorAll('#conteudo > .view')) view.hidden = view.dataset.view !== r.view;
    if (r.view !== 'player') { $('player').hidden = true; topExtra(null); }
    setNav(r.nav || (r.view === 'player' ? 'cursos' : r.view));
    document.title = (TITLES[r.nav || r.view] || 'Área do Aluno') + ' | Área do Aluno | NeXo Cursos';
    if (r.view !== 'player') crumbs(defaultCrumbs(r));
    searchMode();
    closeDrawer(false);
    closePops();
    if (S.on) renderView();
    if (!firstRoute && changed) {
      const target = r.anchor ? $(r.anchor) : null;
      if (target) target.scrollIntoView({ block: 'start' }); else scrollTo({ top: 0 });
      if (r.view !== 'player') focusHeading(target || document.querySelector('#conteudo > .view:not([hidden])'));
    } else if (firstRoute && r.anchor && S.on) $(r.anchor)?.scrollIntoView({ block: 'start' });
    firstRoute = false;
  }
  function focusHeading(scope) {
    const h = scope?.querySelector('h1, h2');
    if (!h) return;
    if (!h.hasAttribute('tabindex')) h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  function defaultCrumbs(r) {
    switch (r.view) {
      case 'inicio': return [];
      case 'cursos': return [HOME, { label: r.lib === 'favoritos' ? 'Favoritos' : 'Biblioteca de cursos' }];
      case 'conta': return [HOME, { label: 'Minha conta' }];
      case 'compras': return [HOME, { label: 'Minha conta', href: '#conta' }, { label: 'Minhas compras' }];
      default: return [HOME, { label: TITLES[r.view] }];
    }
  }
  function renderView() {
    const v = S.route.view;
    if (v === 'inicio') { renderHome(); void renderPlanReminder(); }
    else if (v === 'cursos') { applyLibrary(); renderSaved(); renderMini(); }
    else if (v === 'trilhas') void renderPaths();
    else if (v === 'agenda') { void renderAgenda(); void renderSmartPlan(); }
    else if (v === 'anotacoes') void renderNotes();
    else if (v === 'exercicios') void renderExercises();
    else if (v === 'certificados') renderCertificates();
    else if (v === 'evolucao') void renderEvolution();
    else if (v === 'materiais') void renderLibrary();
    else if (v === 'webbook') void renderWebbook();
    else if (v === 'loja' || v === 'compras') void globalThis.nexoShop?.render(v);
  }
  addEventListener('hashchange', route);

  // ---------- WebBook (19/12/2026) ----------
  // Lista dos livros dos cursos do aluno e leitura por capítulo; marcar a seção como lida conclui a aula.
  const wbCache = new Map();
  // O livro guardado nesta visita vale enquanto a pessoa está no WebBook; ao sair (sala de aula, por exemplo), as
  // seções lidas podem mudar, e a próxima abertura busca de novo.
  addEventListener('hashchange', () => { if (!location.hash.startsWith('#webbook')) wbCache.clear(); });
  async function renderWebbook() {
    const epoch = S.epoch, r = S.route, view = $('webbookView'), reader = window.NexoWebbook;
    if (!reader) return;
    $('wbStatus').textContent = '';
    const images = window.NEXO_COURSE_IMAGES || {};
    try {
      if (!r.slug) {
        $('wbTitulo').textContent = 'WebBook'; $('wbIntro').hidden = false;
        const data = await api('webbook');
        if (epoch !== S.epoch || S.route.view !== 'webbook' || S.route.slug) return;
        reader.list(view, data.items, { images, href: slug => '#webbook/' + slug });
        crumbs([HOME, { label: 'WebBook' }]);
        return;
      }
      let book = wbCache.get(r.slug);
      if (!book) { book = await api('webbook/' + r.slug); wbCache.set(r.slug, book); }
      if (epoch !== S.epoch || S.route.view !== 'webbook' || S.route.slug !== r.slug) return;
      $('wbTitulo').textContent = book.title; $('wbIntro').hidden = true;
      crumbs([HOME, { label: 'WebBook', href: '#webbook' }, { label: book.title }]);
      document.title = book.title + ' | WebBook | Área do Aluno | NeXo Cursos';
      const shown = reader.render(view, book, { chapter: r.chapter, images, chapterHref: id => '#webbook/' + r.slug + '/' + id,
        classroomHref: lessonId => '#curso/' + r.slug + '/' + lessonId,
        onRead: async (lessonId, done, answer) => {
          await api('study/' + r.slug + '/lesson', { lessonId, done, ...(answer ? { answer } : {}) });
          const set = new Set(book.read); if (done) set.add(lessonId); else set.delete(lessonId); book.read = [...set];
        },
        onError: e => { $('wbStatus').textContent = e.message; } });
      if (r.chapter && r.chapter !== shown.chapter) history.replaceState(null, '', '#webbook/' + r.slug + '/' + shown.chapter);
      if (r.chapter) document.getElementById('wb-chapter-title')?.focus({ preventScroll: true });
    } catch (e) {
      if (epoch !== S.epoch) return;
      view.replaceChildren();
      $('wbStatus').textContent = e.status === 404 ? (e.data?.state ? e.message : 'Este WebBook não está disponível para a sua conta.') : e.message;
    }
  }

  // ---------- Dados do espaço de estudo ----------
  async function loadWs() {
    const epoch = S.epoch;
    const data = await api('workspace');
    if (epoch !== S.epoch) return null;
    S.ws = data;
    if (S.agenda.data && S.agenda.data.weekStart === data.weekStart) S.agenda.data = data;
    return data;
  }
  let wsTimer;
  function refreshWs(delay = 300) {
    clearTimeout(wsTimer);
    wsTimer = setTimeout(async () => {
      try { await loadWs(); } catch { return; }
      if (S.route.view === 'inicio') renderHome();
      if (S.route.view === 'cursos') { applyLibrary(); renderSaved(); renderMini(); }
      if (S.route.view === 'agenda') void renderAgenda(true);
    }, delay);
  }
  async function loadPaths(force = false) {
    if (S.paths && !force) return S.paths;
    const epoch = S.epoch;
    S.pathsLoading ??= api('paths').then(d => { if (epoch === S.epoch) S.paths = d.items; return d.items; }).finally(() => { S.pathsLoading = null; });
    return S.pathsLoading;
  }
  const pathOf = slug => S.paths?.find(p => p.steps.some(s => s.slug === slug && s.enrolled));
  async function studyData(slug, force = false) {
    const cached = S.study.get(slug);
    if (cached && !force && Date.now() - cached.at < 60000) return cached.data;
    const data = await api('study/' + slug);
    S.study.set(slug, { data, at: Date.now() });
    return data;
  }

  // ---------- Favoritos (cursos) e marcadores (aulas favoritas e salvas) ----------
  const favChannel = 'BroadcastChannel' in window ? new BroadcastChannel('nexo-favoritos') : null;
  function setFavs(list) {
    S.fav.clear();
    for (const slug of list) S.fav.add(slug);
    store.set('nexo-favoritos', JSON.stringify([...S.fav]));
    paintHearts();
  }
  function paintHearts() {
    for (const b of document.querySelectorAll('#myEnrollments .course-card .heart')) {
      const li = b.closest('.course-card'), on = S.fav.has(li.dataset.slug);
      b.setAttribute('aria-pressed', String(on));
      b.setAttribute('aria-label', (on ? 'Remover dos favoritos: ' : 'Favoritar: ') + li.dataset.title);
    }
  }
  async function toggleFavorite(slug, button) {
    const on = !S.fav.has(slug);
    on ? S.fav.add(slug) : S.fav.delete(slug);
    paintHearts(); applyLibrary();
    if (button) button.disabled = true;
    try {
      const data = await api('favorites', { slug, on });
      setFavs(data.items);
      favChannel?.postMessage('changed');
      toast(on ? 'Curso adicionado aos favoritos.' : 'Curso removido dos favoritos.');
    } catch (error) {
      on ? S.fav.delete(slug) : S.fav.add(slug);
      toast(error.message);
    } finally {
      if (button) button.disabled = false;
      paintHearts(); applyLibrary();
    }
  }
  favChannel?.addEventListener('message', async () => {
    if (!S.on) return;
    try { setFavs((await api('favorites')).items); applyLibrary(); } catch { /* mantém a lista atual */ }
  });
  const marks = kind => (S.ws?.marks ?? []).filter(m => m.kind === kind);
  const hasMark = (slug, lessonId, kind) => marks(kind).some(m => m.slug === slug && m.lessonId === lessonId);
  async function toggleMark(slug, lessonId, kind, on, seconds = null) {
    await api('workspace/marks', { slug, lessonId, kind, on, ...(Number.isInteger(seconds) ? { seconds } : {}) });
    try { await loadWs(); } catch { /* a lista volta no próximo carregamento */ }
    if (S.route.view === 'cursos') { applyLibrary(); renderSaved(); }
    toast(kind === 'favorite' ? (on ? 'Aula adicionada às favoritas.' : 'Aula removida das favoritas.') : (on ? 'Aula salva para rever depois.' : 'Aula removida das salvas.'));
    return on;
  }

  // ---------- Início ----------
  function renderHome() {
    if (!S.on) return;
    $('todayLabel').textContent = longDay(today());
    renderNext(); renderGoal(); renderHomeCourses(); renderHomeAgenda();
  }
  function renderNext() {
    const box = $('nextLesson');
    if (!S.ws) { box.replaceChildren(el('div', { class: 'skeleton' })); return; }
    const n = S.ws.next, items = studyItems();
    if (!n) {
      const done = items.length > 0 && items.every(c => c.certificate || c.exam === 'approved');
      box.replaceChildren(
        el('p', { class: 'eyebrow', text: done ? 'Tudo concluído' : 'Comece a estudar' }),
        el('h2', { class: 'next-title', id: 'nextTitle', text: done ? 'Cursos concluídos' : 'Nenhuma aula por aqui' }),
        el('p', { class: 'next-lesson', text: done ? 'Você concluiu todos os seus cursos. Veja as suas conquistas ou conheça novos cursos.'
          : 'Quando a sua matrícula for liberada, a próxima aula aparece aqui.' }),
        el('div', { class: 'next-actions' }, done ? el('a', { class: 'btn btn-primary', href: '#certificados', text: 'Ver conquistas' }) : null,
          el('a', { class: 'btn btn-light', href: '/cursos', text: 'Conheça os cursos' })));
      return;
    }
    const path = pathOf(n.slug), pos = positionOf(n.slug);
    const started = n.seconds > 0 || pos?.lessonId === n.lessonId;
    const art = media(n.slug, 'poster', { eager: true, sizes: '(max-width: 640px) 100vw, 40vw' });
    art.classList.add('next-art');
    box.replaceChildren(art,
      el('p', { class: 'eyebrow', text: path ? 'Na trilha ' + path.title : started ? 'Continue de onde parou' : 'Próxima aula' }),
      el('h2', { class: 'next-title', id: 'nextTitle', text: shortTitle(n.courseTitle) }),
      el('p', { class: 'next-lesson', text: 'Aula ' + pad(n.number) + ' · ' + n.title }),
      el('p', { class: 'next-time' }, icon('clock', 'icon sm'), n.hasVideo && n.seconds > 0 ? 'Parou em ' + clock(n.seconds) : n.minutes ? 'Cerca de ' + n.minutes + ' min' : 'Aula em texto'),
      el('div', { class: 'next-actions' },
        el('a', { class: 'btn btn-primary', href: lessonHref(n.slug, n.lessonId) }, icon('play', 'icon sm fill'), started ? 'Retomar aula' : 'Começar aula'),
        el('a', { class: 'btn btn-dark', href: '#curso/' + n.slug + '/apresentacao', text: 'Ver curso' })));
  }
  function renderGoal() {
    const ws = S.ws;
    if (!ws) return;
    const goal = ws.goal?.weeklyMinutes ?? null;
    const studied = ws.week.reduce((s, d) => s + d.seconds, 0);
    const pct = goal ? Math.min(1, studied / (goal * 60)) : 0;
    const r = 54, c = 2 * Math.PI * r;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 132 132'); svg.setAttribute('aria-hidden', 'true');
    for (const [cls, offset] of [['track', 0], ['value', c * (1 - pct)]]) {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', '66'); circle.setAttribute('cy', '66'); circle.setAttribute('r', String(r)); circle.setAttribute('class', cls);
      if (cls === 'value') { circle.setAttribute('stroke-dasharray', String(c)); circle.setAttribute('stroke-dashoffset', String(offset)); if (!pct) circle.style.display = 'none'; }
      svg.append(circle);
    }
    const ring = $('goalRing');
    ring.setAttribute('role', 'img');
    ring.setAttribute('aria-label', goal ? 'Meta semanal: ' + dur(studied) + ' de ' + dur(goal * 60) + ' estudados' : 'Sem meta semanal. Estudo na semana: ' + dur(studied));
    ring.replaceChildren(svg, el('div', { class: 'center', 'aria-hidden': 'true' }, el('strong', { text: dur(studied) }), el('small', { text: goal ? 'de ' + dur(goal * 60) : 'sem meta definida' })));
    const t = today();
    $('goalDays').replaceChildren(...ws.week.map((d, i) => {
      const state = d.day === t ? 'today' : d.day < t ? (d.seconds >= 60 ? 'done' : 'past') : 'future';
      return el('li', { 'data-state': state },
        el('span', { 'aria-hidden': 'true', text: WEEK_INITIAL[i] }),
        el('span', { class: 'd-dot', 'aria-hidden': 'true' }, state === 'done' ? icon('check') : null),
        el('span', { class: 'sr-only', text: WEEK[i] + (d.day === t ? ' (hoje)' : '') + ': ' + (d.seconds ? dur(d.seconds) + ' de estudo' : 'sem estudo registrado') }));
    }));
    $('goalNote').textContent = goal ? (studied >= goal * 60 ? 'Meta da semana cumprida.' : 'Faltam ' + dur(goal * 60 - studied) + ' para a meta desta semana.')
      : 'Defina uma meta para acompanhar o seu ritmo.';
  }
  function orderedCourses(items) {
    const order = new Map((S.ws?.positions ?? []).map((p, i) => [p.slug, i]));
    const rank = c => (c.certificate || c.exam === 'approved') ? 2 : c.started || order.has(c.slug) ? 0 : 1;
    return [...items].sort((a, b) => rank(a) - rank(b) || (order.get(a.slug) ?? 99) - (order.get(b.slug) ?? 99));
  }
  function certLink(c, cls = 'cert-btn') {
    return el('a', { class: cls, href: '/api/v1/certificates/' + c.certificate.id + '/pdf?ver=1', target: '_blank', rel: 'noopener', 'aria-label': 'Ver certificado: ' + c.title, title: 'Ver certificado' },
      el('img', { src: '/assets/icons/certificado.svg', alt: '', width: 20, height: 20 }));
  }
  function courseRow(c, i, { hot = false, chevron = false } = {}) {
    const done = !!(c.certificate || c.exam === 'approved');
    const href = c.current && !done ? lessonHref(c.slug, c.current.lessonId) : '#curso/' + c.slug;
    const line = done ? c.lessonsTotal + ' aulas concluídas' + (c.grade != null ? ' · Nota final ' + grade(c.grade) : '')
      : c.current ? 'Aula ' + pad(c.current.number) + ' · ' + c.current.title : c.lessonsDone + ' de ' + c.lessonsTotal + ' aulas';
    const thumb = el('a', { class: 'thumb', href, tabIndex: -1, 'aria-hidden': 'true' }, media(c.slug, 'cover', { sizes: '112px' }));
    const action = chevron ? el('span', { class: 'chev', 'aria-hidden': 'true' }, icon('chevron-right'))
      : done && c.certificate ? certLink(c)
        : el('a', { class: 'play-btn' + (hot && i === 0 ? ' hot' : ''), href, 'aria-label': (c.started ? 'Continuar: ' : 'Começar: ') + c.title }, icon('play'));
    return el('div', { class: 'course-row' }, thumb,
      el('div', { class: 'row-text' },
        el('strong', {}, el('a', { href, class: 'row-link', text: shortTitle(c.title) })),
        el('small', { text: chevron ? c.lessonsDone + ' de ' + c.lessonsTotal + ' aulas' : line }),
        el('div', { class: 'row-progress' }, progressBar(c.percent, done, 'Progresso em ' + c.title), el('span', { class: 'pct' + (done ? ' done' : ''), text: c.percent + '%' }))),
      el('div', { class: 'row-action' }, action));
  }
  function renderHomeCourses() {
    const box = $('homeCourses');
    if (!globalThis.nexoCourses) { box.replaceChildren(el('div', { class: 'skeleton' })); return; }
    const items = orderedCourses(studyItems()).slice(0, 4);
    if (!items.length) {
      const legacy = globalThis.nexoCourses.enrollments?.length;
      box.replaceChildren(el('div', { class: 'empty' }, el('strong', { text: legacy ? 'Seus cursos estão na biblioteca' : 'Nenhuma matrícula ainda' }),
        el('span', { text: legacy ? 'Abra a biblioteca para continuar.' : 'Quando a matrícula for liberada, o curso aparece aqui.' }),
        el('a', { class: 'btn btn-primary', href: legacy ? '#cursos' : '/cursos', text: legacy ? 'Abrir a biblioteca' : 'Conheça os cursos' })));
      return;
    }
    box.replaceChildren(...items.map((c, i) => courseRow(c, i, { hot: true })));
  }
  function planInfo(p) {
    const course = wsCourse(p.slug);
    const item = course?.items.find(x => x.id === p.itemId);
    let href = null, label = null;
    if (p.slug && p.itemId && /-questionario$/.test(p.itemId)) { href = '#exercicios/' + p.slug + '/' + p.itemId.replace(/-questionario$/, ''); label = 'Praticar'; }
    else if (p.slug && p.itemId) { href = lessonHref(p.slug, p.itemId); label = positionOf(p.slug)?.lessonId === p.itemId ? 'Retomar' : p.kind === 'lesson' ? 'Abrir aula' : 'Abrir'; }
    else if (p.slug) { href = '#curso/' + p.slug; label = 'Abrir curso'; }
    const kind = p.kind === 'lesson' ? 'Aula' : p.kind === 'exercise' ? 'Exercício' : 'Estudo';
    return { course, item, href, label, kind };
  }
  function renderHomeAgenda() {
    const box = $('homeAgenda');
    if (!S.ws) { box.replaceChildren(el('div', { class: 'skeleton' })); return; }
    const t = today();
    const upcoming = S.ws.plans.filter(p => p.day >= t);
    const days = [...new Set(upcoming.map(p => p.day))].slice(0, 2);
    const nodes = [];
    let count = 0;
    for (const day of days) {
      const plans = upcoming.filter(p => p.day === day).slice(0, 4 - count);
      if (!plans.length) break;
      count += plans.length;
      if (nodes.length) nodes.push(el('div', { class: 'agenda-sep', 'aria-hidden': 'true' }));
      nodes.push(el('p', { class: 'agenda-label' + (day === t ? ' today' : ''), text: agendaLabel(day) }),
        el('ul', { class: 'agenda-list' }, plans.map(p => {
          const info = planInfo(p);
          const head = hhmm(p.startMinute) + ' · ' + (info.course ? shortTitle(info.course.title) : info.kind);
          return el('li', { class: 'agenda-item' + (p.doneAt ? ' done' : '') },
            el('span', { class: 'agenda-ico', 'data-kind': p.kind, 'aria-hidden': 'true' }, icon(p.kind === 'lesson' ? 'video' : p.kind === 'exercise' ? 'checklist' : 'book')),
            el('div', {}, info.href ? el('a', { href: info.href }, el('strong', { text: head }), el('small', { text: p.title })) : [el('strong', { text: head }), el('small', { text: p.title })],
              p.doneAt ? el('span', { class: 'sr-only', text: ' (feito)' }) : null));
        })));
    }
    if (!nodes.length) nodes.push(el('div', { class: 'agenda-empty' }, el('p', { class: 'muted', text: 'Nada agendado para os próximos dias.' }),
      el('button', { type: 'button', class: 'btn btn-ghost sm', 'data-action': 'new-plan' }, icon('plus', 'icon sm'), 'Agendar estudo')));
    nodes.push(el('a', { class: 'btn btn-dark wide', href: '#agenda' }, icon('calendar', 'icon sm'), 'Abrir agenda'));
    box.replaceChildren(...nodes);
  }

  // ---------- Cursos e Favoritos (biblioteca) ----------
  const LIB_FILTERS = [['todos', 'Todos'], ['andamento', 'Em andamento'], ['concluidos', 'Concluídos'], ['favoritos', 'Favoritos']];
  function applyLibrary() {
    const list = $('myEnrollments');
    if (!list || !S.on) return;
    const favMode = S.route.view === 'cursos' && S.route.lib === 'favoritos';
    const filter = favMode ? 'favoritos' : S.lib.filter === 'favoritos' ? 'todos' : S.lib.filter;
    const cards = [...list.querySelectorAll(':scope > li.course-card')];
    const test = {
      todos: () => true,
      andamento: li => li.dataset.state === 'progress' || li.dataset.state === 'exam',
      concluidos: li => li.dataset.state === 'done',
      favoritos: li => S.fav.has(li.dataset.slug)
    };
    $('libFilters').replaceChildren(...LIB_FILTERS.map(([key, label]) => {
      const n = cards.filter(test[key]).length;
      const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(key === filter) }, key === 'favoritos' ? icon('heart', 'icon sm') : null, label + ' (' + n + ')');
      b.addEventListener('click', () => {
        if (key === 'favoritos') { if (!favMode) location.hash = '#favoritos'; return; }
        S.lib.filter = key;
        if (favMode) location.hash = '#cursos'; else applyLibrary();
      });
      return b;
    }));
    $('cursosTitulo').textContent = favMode ? 'Favoritos' : 'Cursos';
    const q = fold(S.lib.q.trim());
    let shown = 0;
    for (const li of cards) {
      const ok = test[filter](li) && (!q || fold(li.dataset.title).includes(q) || fold(li.dataset.category).includes(q));
      li.hidden = !ok;
      if (ok) shown++;
    }
    // Ordenação: atividade recente na conta, maior progresso ou título.
    const order = new Map((S.ws?.positions ?? []).map((p, i) => [p.slug, i]));
    const sorted = [...cards].sort((a, b) => S.lib.sort === 'progresso' ? Number(b.dataset.progress) - Number(a.dataset.progress)
      : S.lib.sort === 'titulo' ? a.dataset.title.localeCompare(b.dataset.title, 'pt-BR')
        : (order.get(a.dataset.slug) ?? 99) - (order.get(b.dataset.slug) ?? 99));
    const fresh = new Set(S.route.fresh || []);
    if (fresh.size) sorted.sort((a, b) => Number(fresh.has(b.dataset.slug)) - Number(fresh.has(a.dataset.slug)));
    for (const li of sorted) {
      const on = fresh.has(li.dataset.slug);
      li.classList.toggle('is-fresh', on);
      let tag = li.querySelector(':scope > .fresh-tag');
      if (on && !tag) li.prepend(el('span', { class: 'fresh-tag', text: 'Liberado agora' }));
      if (!on && tag) tag.remove();
      list.append(li);
    }
    const note = $('libFresh');
    if (note) {
      const names = cards.filter(li => fresh.has(li.dataset.slug)).map(li => li.dataset.title);
      note.hidden = !names.length;
      note.textContent = names.length ? (names.length === 1 ? 'Curso liberado agora: ' : names.length + ' cursos liberados agora: ') + names.join(', ') + '.' : '';
    }
    let none = list.querySelector('.lib-none');
    if (cards.length && !shown) {
      if (!none) none = el('li', { class: 'empty lib-none' });
      none.replaceChildren(el('strong', { text: q ? 'Nenhum curso encontrado para “' + S.lib.q.trim() + '”' : filter === 'favoritos' ? 'Nenhum curso favorito ainda' : 'Nenhum curso neste filtro' }),
        el('span', { text: filter === 'favoritos' && !q ? 'Toque no coração de um curso para guardá-lo aqui.' : 'Mude o filtro ou a pesquisa para ver os outros cursos.' }),
        el('a', { class: 'btn btn-primary', href: '#cursos', text: 'Ver todos os cursos' }));
      none.querySelector('a').addEventListener('click', () => { S.lib.filter = 'todos'; S.lib.q = ''; $('topSearchInput').value = ''; if (!favMode) applyLibrary(); });
      list.append(none);
    } else none?.remove();
    list.classList.toggle('as-list', S.lib.layout === 'list');
    for (const b of document.querySelectorAll('.view-toggle [data-layout]')) b.setAttribute('aria-pressed', String(b.dataset.layout === S.lib.layout));
    $('libSort').value = S.lib.sort;
    $('favLessons').hidden = !favMode;
    if (favMode) renderFavLessons();
    paintHearts();
  }
  $('libSort').addEventListener('change', event => { S.lib.sort = event.target.value; saveLib(); applyLibrary(); });
  for (const b of document.querySelectorAll('.view-toggle [data-layout]')) b.addEventListener('click', () => { S.lib.layout = b.dataset.layout; saveLib(); applyLibrary(); });
  function lessonThumb(slug, time, href) {
    const inner = [media(slug, 'cover', { sizes: '128px' }), time ? el('span', { class: 'time', text: time }) : null];
    return href ? el('a', { class: 'lesson-thumb', href, tabIndex: -1, 'aria-hidden': 'true' }, inner) : el('span', { class: 'lesson-thumb', 'aria-hidden': 'true' }, inner);
  }
  function renderFavLessons() {
    const list = $('favLessonList'), favs = marks('favorite');
    if (!favs.length) { list.replaceChildren(el('li', { class: 'muted empty-row', text: 'Nenhuma aula favorita. Na sala de aula, toque no coração para guardar uma aula aqui.' })); return; }
    list.replaceChildren(...favs.map(m => {
      const href = lessonHref(m.slug, m.lessonId);
      const remove = el('button', { type: 'button', class: 'heart', 'aria-pressed': 'true', 'aria-label': 'Remover das aulas favoritas: ' + m.title }, icon('heart'));
      remove.addEventListener('click', async () => { remove.disabled = true; try { await toggleMark(m.slug, m.lessonId, 'favorite', false); } catch (e) { toast(e.message); remove.disabled = false; } });
      return el('li', {}, lessonThumb(m.slug, m.minutes ? m.minutes + ' min' : '', href),
        el('div', {}, el('small', { text: m.courseTitle }), el('strong', { text: m.title }),
          el('a', { class: 'go-lesson', href }, el('span', { class: 'ring-ico', 'aria-hidden': 'true' }, icon('play', 'icon sm fill')), 'Aula ' + pad(m.number), el('span', { class: 'sr-only', text: ': ' + m.title }))),
        remove);
    }));
  }
  function savedItem(m) {
    const href = lessonHref(m.slug, m.lessonId, m.seconds);
    return el('li', {}, el('a', { href }, lessonThumb(m.slug, m.seconds ? clock(m.seconds) : m.minutes ? m.minutes + ' min' : ''),
      el('span', {}, el('strong', { text: m.title }), el('small', { text: m.courseTitle + ' · ' + m.module }))));
  }
  function renderSaved() {
    const list = $('savedLessons'), saved = marks('saved');
    if (!S.ws) { list.replaceChildren(); return; }
    list.replaceChildren(...(saved.length ? saved.slice(0, 6).map(savedItem)
      : [el('li', { class: 'muted empty-row', text: 'Nenhuma aula salva. Na sala de aula, use o marcador para guardar uma aula e rever depois.' })]));
  }
  function renderMini() {
    const box = $('miniPlayer'), n = S.ws?.next;
    if (!n) { box.hidden = true; return; }
    const href = lessonHref(n.slug, n.lessonId);
    const c = courseInfo(n.slug);
    const progress = n.hasVideo && n.videoSeconds ? Math.min(100, Math.round((n.seconds || 0) * 100 / n.videoSeconds)) : c?.percent ?? 0;
    box.replaceChildren(
      el('a', { class: 'thumb', href, tabIndex: -1, 'aria-hidden': 'true' }, media(n.slug, 'cover', { sizes: '96px' })),
      el('a', { class: 'play-btn hot', href, 'aria-label': 'Continuar: ' + n.title }, icon('play')),
      el('div', { class: 'mini-text' }, el('strong', { text: n.title }), el('small', { text: shortTitle(n.courseTitle) + ' · Aula ' + pad(n.number) })),
      el('div', { class: 'row-progress' }, n.hasVideo && n.videoSeconds ? el('span', { text: clock(n.seconds || 0) }) : el('span', { text: c ? c.lessonsDone + ' de ' + c.lessonsTotal + ' aulas' : '' }),
        progressBar(progress, false, n.hasVideo ? 'Ponto do vídeo' : 'Progresso no curso'), n.hasVideo && n.videoSeconds ? el('span', { text: clock(n.videoSeconds) }) : el('span', { text: progress + '%' })),
      el('a', { class: 'icon-btn', href, 'aria-label': 'Abrir na sala de aula', title: 'Abrir na sala de aula' }, icon('maximize')));
    box.hidden = false;
  }

  // ---------- Trilhas ----------
  async function renderPaths() {
    const box = $('pathsView'), epoch = S.epoch;
    if (!S.paths) box.replaceChildren(el('div', { class: 'skeleton hero-skeleton' }));
    let items;
    try { items = await loadPaths(true); } catch (error) {
      if (epoch === S.epoch) box.replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: 'Não foi possível carregar as trilhas. ' + error.message }),
        el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Tentar de novo', onclick: () => renderPaths() })));
      return;
    }
    if (epoch !== S.epoch || S.route.view !== 'trilhas') return;
    if (!items.length) { box.replaceChildren(el('div', { class: 'view-head' }, el('h1', { class: 'display', text: 'Trilhas' })), el('div', { class: 'empty' }, el('strong', { text: 'Nenhuma trilha publicada ainda' }), el('span', { text: 'As trilhas organizam cursos em sequência. Quando houver uma, ela aparece aqui.' }))); return; }
    const path = items.find(p => p.slug === S.route.slug) || items[0];
    const steps = path.steps;
    const doneCount = steps.filter(s => s.done).length;
    const currentIndex = steps.findIndex(s => s.enrolled && !s.done && !s.blocked);
    const resume = currentIndex >= 0 ? steps[currentIndex] : null;
    const state = (s, i) => s.done ? 'done' : i === currentIndex ? 'current' : s.blocked ? 'locked' : 'next';
    const stateLabel = { done: 'Concluído', current: 'Em andamento', next: 'Próxima etapa', locked: 'Próxima etapa' };
    const hero = el('div', { class: 'hero path-hero' },
      el('img', { class: 'hero-art', src: '/assets/images/app/hero-trilha.webp', srcset: '/assets/images/app/hero-trilha-720.webp 720w, /assets/images/app/hero-trilha.webp 1200w', sizes: '(max-width: 720px) 100vw, 70vw', alt: '', width: 1200, height: 560 }),
      el('p', { class: 'eyebrow', text: 'Trilha de aprendizagem' }),
      el('h1', { class: 'display', id: 'trilhasTitulo', text: path.title }),
      el('p', { class: 'lead', text: path.summary }),
      el('p', { class: 'hero-meta' }, el('span', {}, icon('layers', 'icon sm'), steps.length + (steps.length === 1 ? ' curso' : ' cursos')),
        el('span', {}, icon('clock', 'icon sm'), path.hours + ' horas'), path.level ? el('span', {}, icon('chart', 'icon sm'), path.level) : null),
      el('div', { class: 'hero-actions' },
        resume?.next ? el('a', { class: 'btn btn-light', href: lessonHref(resume.slug, resume.next.lessonId) }, icon('play', 'icon sm fill'), doneCount || resume.lessonsDone ? 'Retomar a trilha' : 'Começar a trilha')
          : doneCount === steps.length ? (path.trailCertificate
            ? el('a', { class: 'btn btn-light', href: '/api/v1/certificates/' + path.trailCertificate.id + '/pdf?ver=1', target: '_blank', rel: 'noopener' }, icon('award', 'icon sm'), 'Ver certificado da trilha')
            : el('a', { class: 'btn btn-light', href: '#certificados' }, icon('award', 'icon sm'), 'Ver conquistas')) : null,
        el('a', { class: 'btn btn-dark', href: '#jornada' }, icon('list', 'icon sm'), 'Ver programa')));
    hero.querySelector('a[href="#jornada"]').addEventListener('click', event => {
      event.preventDefault();
      const journey = document.getElementById('jornada');
      journey.scrollIntoView({ block: 'start' });
      focusHeading(journey.parentElement);
    });
    const switcher = items.length > 1 ? el('div', { class: 'chips path-switch', role: 'group', 'aria-label': 'Trilhas publicadas' },
      items.map(p => el('a', { class: 'chip', href: '#trilhas/' + p.slug, 'aria-current': p.slug === path.slug ? 'true' : null, text: p.title }))) : null;
    // Trilhas longas (a formação completa tem dez cursos): sem a barra de etapas; cada cartão mostra a própria etapa.
    const many = steps.length > 4;
    const stepper = many ? null : el('ol', { class: 'stepper', 'aria-hidden': 'true' }, steps.map((s, i) => el('li', { 'data-state': state(s, i) },
      el('span', { class: 'num' }, s.done ? icon('check', 'icon sm') : pad(i + 1)), el('span', { text: stateLabel[state(s, i)] }))));
    stepper?.style.setProperty('--steps', String(steps.length));
    const cards = el('ol', { class: 'step-cards' }, steps.map((s, i) => {
      const st = state(s, i);
      let action, line;
      if (s.done) {
        line = [el('span', { text: s.lessonsDone + ' de ' + s.total + ' aulas' }), progressBar(100, true, 'Progresso em ' + s.title), el('span', { class: 'pct', text: '100%' })];
        const cert = courseInfo(s.slug)?.certificate;
        action = cert ? el('a', { class: 'btn btn-dark wide', href: '/api/v1/certificates/' + cert.id + '/pdf?ver=1', target: '_blank', rel: 'noopener' },
          el('img', { src: '/assets/icons/certificado.svg', alt: '', width: 18, height: 18 }), 'Ver certificado')
          : el('a', { class: 'btn btn-dark wide', href: '#curso/' + s.slug, text: 'Rever o curso' });
      } else if (s.enrolled) {
        line = [el('span', { text: s.lessonsDone + ' de ' + s.total + ' aulas' }), progressBar(s.percent, false, 'Progresso em ' + s.title), el('span', { class: 'pct', text: s.percent + '%' })];
        action = s.blocked
          ? el('div', { class: 'step-lock' }, el('p', { class: 'muted' }, icon('lock', 'icon sm'), 'Etapa seguinte: conclua ' + shortTitle(steps[i - 1].title) + ' para seguir a sequência.'),
            el('a', { class: 'btn btn-ghost wide', href: '#curso/' + s.slug, text: 'Abrir o curso' }))
          : el('a', { class: 'btn btn-primary wide', href: s.next ? lessonHref(s.slug, s.next.lessonId) : '#curso/' + s.slug }, icon('play', 'icon sm fill'), s.lessonsDone ? 'Continuar curso' : 'Iniciar curso');
      } else {
        // Curso da trilha que o aluno ainda não tem: a compra acontece aqui mesmo, em Comprar cursos.
        line = [el('a', { class: 'link-more', href: '/cursos/' + s.slug, target: '_blank', rel: 'noopener', 'aria-label': 'Ver programa: ' + shortTitle(s.title) + ' (abre em nova aba)' }, 'Ver programa', icon('arrow-up-right', 'icon sm'))];
        action = el('a', { class: 'btn btn-dark wide', href: '#loja/' + s.slug }, icon('cart', 'icon sm'), 'Comprar curso');
      }
      // Capa 16:9 inteira (a arte do curso com o título impresso), sem recorte do rosto; a carga horária fica no texto
      // do cartão, no mesmo corpo das outras informações (pedido de 19/12/2026: relógio e número desproporcionais).
      return el('li', { class: 'step-card', 'data-state': st },
        el('div', { class: 'banner' }, media(s.slug, 'cover', { sizes: '(max-width: 900px) 92vw, 30vw' })),
        el('h3', { text: shortTitle(s.title) }), el('p', { class: many ? 'step-tag' : 'sr-only', 'data-state': st, text: 'Etapa ' + (i + 1) + ': ' + stateLabel[st] }),
        el('p', { class: 'step-hours' }, icon('clock', 'icon sm'), s.hours + (s.hours === 1 ? ' hora' : ' horas')),
        el('div', { class: 'step-line' }, line), action);
    }));
    cards.style.setProperty('--steps', String(steps.length));
    if (many) cards.dataset.many = 'true';
    const nodes = [hero, switcher,
      el('div', { class: 'journey-head' }, el('h2', { id: 'jornada', text: 'Sua jornada' }), el('small', { text: 'Progresso da trilha · ' + doneCount + ' de ' + steps.length + (steps.length === 1 ? ' curso' : ' cursos') })),
      stepper, cards];
    if (resume?.upcoming?.length) {
      nodes.push(el('div', { class: 'section-head' }, el('h2', { text: 'Próximas aulas de ' + shortTitle(resume.title) }),
        el('a', { class: 'link-more', href: '#curso/' + resume.slug }, 'Ver todas', icon('chevron-right', 'icon sm'))),
      el('ul', { class: 'upcoming' }, resume.upcoming.map(u => el('li', {}, el('a', { href: lessonHref(resume.slug, u.lessonId) },
        el('span', { class: 'lesson-thumb' }, media(resume.slug, 'cover', { sizes: '112px' }), el('span', { class: 'play-ring', 'aria-hidden': 'true' }, icon('play', 'icon sm fill'))),
        el('span', {}, el('small', { text: u.module + (u.minutes ? ' · ' + u.minutes + ' min' : '') }), el('strong', { text: u.title })))))));
    }
    // Certificado da trilha (prioridade 17): emitido uma vez quando todos os cursos têm certificado válido.
    if (path.certificate) {
      const tc = path.trailCertificate, missing = steps.length - doneCount;
      nodes.push(el('section', { class: 'trail-cert', 'data-state': tc ? 'issued' : 'pending', 'aria-labelledby': 'trailCertTitle' },
        el('img', { src: '/assets/icons/certificado.svg', alt: '', width: 44, height: 44 }),
        el('div', {}, el('h2', { id: 'trailCertTitle', text: tc ? 'Certificado da trilha emitido' : 'Certificado da trilha' }),
          el('p', { text: tc ? tc.hours + ' horas somadas dos ' + steps.length + ' cursos · Código ' + tc.code
            : 'Conclua os ' + steps.length + ' cursos, com certificado em cada um, para receber também o certificado da trilha. '
              + (missing === steps.length ? 'Nenhum concluído ainda.' : missing === 1 ? 'Falta 1 curso.' : 'Faltam ' + missing + ' cursos.') })),
        tc ? el('div', { class: 'trail-cert-actions' },
          el('a', { class: 'btn btn-primary', href: '/api/v1/certificates/' + tc.id + '/pdf?ver=1', target: '_blank', rel: 'noopener' }, icon('award', 'icon sm'), 'Ver certificado'),
          el('a', { class: 'btn btn-ghost', href: '/certificado?codigo=' + tc.code, target: '_blank', rel: 'noopener', text: 'Página de verificação' })) : null));
    }
    if (path.sequential) nodes.push(el('p', { class: 'cert-foot' }, icon('info', 'icon sm'), el('span', { text: 'A trilha segue em ordem: cada curso libera a etapa seguinte quando é concluído. Cursos já comprados continuam disponíveis na biblioteca a qualquer momento.' })));
    box.replaceChildren(...nodes.filter(Boolean));
  }

  // ---------- Agenda ----------
  async function renderAgenda(fresh = false) {
    const t = today();
    const day = S.route.day || S.agenda.day || t;
    S.agenda.day = day;
    const start = weekStartOf(day);
    const epoch = S.epoch;
    if (fresh || !S.agenda.data || S.agenda.data.weekStart !== start) {
      if (S.ws && S.ws.weekStart === start && !fresh) S.agenda.data = S.ws;
      else {
        if (!S.agenda.data) $('weekCard').replaceChildren(el('div', { class: 'skeleton' }));
        try { S.agenda.data = start === S.ws?.weekStart ? (await loadWs()) : await api('workspace?semana=' + day); }
        catch (error) { if (epoch === S.epoch) $('weekCard').replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: error.message }))); return; }
        if (epoch !== S.epoch || S.route.view !== 'agenda') return;
      }
    }
    const data = S.agenda.data, cur = S.ws;
    // Resumo da semana atual (tempo registrado e meta), como no Início.
    if (cur) {
      const studied = cur.week.reduce((s, d) => s + d.seconds, 0), goal = cur.goal?.weeklyMinutes;
      $('agendaSummary').textContent = goal ? 'Nesta semana, você estudou ' + dur(studied) + ' de ' + dur(goal * 60) + ' planejados.'
        : studied ? 'Nesta semana, você estudou ' + dur(studied) + '. Defina uma meta para acompanhar o seu ritmo.' : 'Organize os seus horários de estudo e defina uma meta para a semana.';
    }
    const monthBtn = el('input', { type: 'date', class: 'month-input', value: day, 'aria-label': 'Ir para a data' });
    monthBtn.addEventListener('change', () => { if (validDay(monthBtn.value)) location.hash = '#agenda/' + monthBtn.value; });
    const monthPick = el('span', { class: 'month-pick', title: 'Escolher outra data' }, icon('chevron-down', 'icon sm'), monthBtn);
    monthPick.addEventListener('click', event => { if (event.target === monthBtn) return; try { monthBtn.showPicker(); } catch { monthBtn.focus(); } });
    const go = (label, target, iconName, cls) => {
      const b = el('button', { type: 'button', class: cls, 'aria-label': iconName ? label : null, title: iconName ? label : null }, iconName ? icon(iconName, 'icon sm') : label);
      b.addEventListener('click', () => { location.hash = '#agenda/' + target; });
      return b;
    };
    $('weekCard').replaceChildren(
      el('div', { class: 'week-head' },
        el('div', { class: 'month' }, el('h2', { id: 'weekTitle', text: monthLabel(day) }), monthPick),
        el('div', { class: 'week-nav' }, go('Hoje', t, null, 'btn btn-dark sm'), go('Semana anterior', addDays(start, -7), 'chevron-left', 'round-btn'), go('Próxima semana', addDays(start, 7), 'chevron-right', 'round-btn'))),
      el('ol', { class: 'week-days', 'aria-labelledby': 'weekTitle' }, data.week.map((d, i) => {
        const plans = data.plans.filter(p => p.day === d.day).length;
        const studied = d.day <= t && d.seconds >= 60;
        const info = studied ? dur(d.seconds) + ' de estudo' : plans ? plans + (plans === 1 ? ' atividade' : ' atividades') : 'Livre';
        const b = el('button', { type: 'button', class: 'day-tile', 'aria-pressed': String(d.day === day), 'aria-current': d.day === t ? 'date' : null },
          el('span', { class: 'dow' }, el('span', { 'aria-hidden': 'true', text: WEEK_SHORT[i] }), el('span', { class: 'sr-only', text: WEEK[i] + ', ' }),
            d.day === t ? el('span', { class: 'today-tag', text: 'Hoje' }) : studied ? el('span', { class: 'ok', 'aria-hidden': 'true' }, icon('check-circle', 'icon sm')) : null),
          el('span', { class: 'dnum', text: String(parts(d.day).date) }),
          el('span', { class: 'dinfo' + (studied ? ' studied' : plans ? ' has' : ''), text: (d.day === t && plans ? plans + (plans === 1 ? ' atividade' : ' atividades') : info) }));
        b.addEventListener('click', () => { history.replaceState(null, '', '#agenda/' + d.day); S.route.day = d.day; S.agenda.day = d.day; void renderAgenda(); });
        return el('li', {}, b);
      })));
    const plans = data.plans.filter(p => p.day === day).sort((a, b) => a.startMinute - b.startMinute);
    const timeline = plans.length ? el('ol', { class: 'timeline' }, plans.map(p => {
      const info = planInfo(p);
      const action = info.href ? el('a', { class: p.kind === 'exercise' ? 'btn btn-ghost sm' : 'btn btn-light sm', href: info.href },
        p.kind === 'exercise' ? null : icon('play', 'icon sm fill'), info.label, p.kind === 'exercise' ? icon('arrow-right', 'icon sm') : null) : null;
      const menu = popMenu('Mais ações: ' + p.title, [
        { label: 'Editar', run: () => openPlan(p) },
        { label: p.doneAt ? 'Desmarcar como feito' : 'Marcar como feito', run: () => planDone(p, !p.doneAt) },
        { label: 'Remover', confirm: 'Confirmar remoção', danger: true, run: () => removePlan(p) }]);
      menu.classList.add('plan-menu');
      return el('li', { 'data-kind': p.kind },
        el('span', { class: 't-time', text: hhmm(p.startMinute) }), el('span', { class: 't-dot', 'aria-hidden': 'true' }),
        el('div', { class: 'card t-card' + (p.doneAt ? ' done' : '') },
          el('span', { class: 't-art', 'aria-hidden': 'true' }, p.slug ? media(p.slug, 'cover', { sizes: '104px' }) : icon('book'), el('span', { class: 'time', text: p.minutes + ' min' })),
          el('div', {}, el('small', { text: info.kind + (info.course ? ' · ' + shortTitle(info.course.title) : '') + ' · ' + p.minutes + ' min' }), el('strong', { text: p.title }),
            p.doneAt ? el('span', { class: 'badge ok', text: 'Feito' }) : null),
          action || el('span'), menu));
    })) : el('div', { class: 'empty' }, el('strong', { text: 'Nenhum estudo agendado para este dia' }), el('span', { text: 'Reserve um horário para uma aula ou um exercício.' }),
      el('button', { type: 'button', class: 'btn btn-primary', 'data-action': 'new-plan' }, icon('plus', 'icon sm'), 'Agendar estudo'));
    const later = (data.plans.concat(cur && cur !== data ? cur.plans : [])).filter(p => p.day > day).sort((a, b) => a.day.localeCompare(b.day) || a.startMinute - b.startMinute)[0];
    let side;
    if (later) {
      const info = planInfo(later);
      const ics = el('button', { type: 'button', class: 'icon-btn ics', 'aria-label': 'Adicionar ao meu calendário (arquivo .ics): ' + later.title, title: 'Adicionar ao meu calendário' }, icon('calendar'));
      ics.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); downloadIcs(later); });
      const cardInner = [later.slug ? media(later.slug, 'cover', { sizes: '(max-width: 1023px) 92vw, 30vw' }) : null,
        el('span', { class: 'when' }, icon('clock', 'icon sm'), hhmm(later.startMinute)),
        el('small', { text: info.kind + (info.item?.number ? ' · Aula ' + pad(info.item.number) : '') + (info.course ? ' · ' + shortTitle(info.course.title) : '') }),
        el('strong', { text: later.title })];
      side = el('aside', { class: 'next-side', 'aria-labelledby': 'nextPlanTitle' }, el('h2', { id: 'nextPlanTitle', text: nextLabel(later.day) }),
        el('div', { class: 'next-plan-wrap' }, info.href ? el('a', { class: 'next-plan', href: info.href }, cardInner) : el('div', { class: 'next-plan' }, cardInner), ics));
    } else side = el('aside', { class: 'next-side' }, el('h2', { text: 'Próximos dias' }), el('p', { class: 'muted', text: 'Sem compromissos depois deste dia na semana exibida.' }));
    $('dayDetail').replaceChildren(
      el('section', { class: 'day-main', 'aria-labelledby': 'dayTitle' },
        el('h2', { class: 'day-title', id: 'dayTitle' }, longDay(day).replace(/ de [a-zç]+$/, ''), day === t ? el('span', { class: 'badge accent plain', text: 'Hoje' }) : null),
        timeline), side);
  }
  async function planDone(p, done) {
    try { await api('workspace/plans/' + p.id, { done }); toast(done ? 'Compromisso marcado como feito.' : 'Compromisso desmarcado.'); await afterPlans(); }
    catch (error) { toast(error.message); }
  }
  async function removePlan(p) {
    try { await api('workspace/plans/' + p.id + '/delete', {}); toast('Compromisso removido.'); await afterPlans(); }
    catch (error) { toast(error.message); }
  }
  async function afterPlans() {
    try { await loadWs(); } catch { /* segue com a última versão */ }
    if (S.route.view === 'agenda') await renderAgenda(true);
    if (S.route.view === 'inicio') renderHome();
  }
  function downloadIcs(p) {
    const [y, m, d] = p.day.split('-').map(Number);
    const at = Date.UTC(y, m - 1, d, 0, 0) + (p.startMinute + 180) * 60000; // Brasília = UTC−3
    const stamp = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const esc = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
    const course = wsCourse(p.slug)?.title;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//NeXo Cursos//Agenda de estudos//PT-BR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + p.id + '@nexocursos', 'DTSTAMP:' + stamp(Date.now()), 'DTSTART:' + stamp(at), 'DTEND:' + stamp(at + p.minutes * 60000),
      'SUMMARY:' + esc(p.title), 'DESCRIPTION:' + esc('Estudo agendado na Área do Aluno da NeXo Cursos' + (course ? ' — ' + course : '') + '.'), 'END:VEVENT', 'END:VCALENDAR'];
    saveFile('estudo-nexo-' + p.day + '.ics', 'text/calendar', lines.join('\r\n') + '\r\n');
  }

  // Diálogo "Agendar estudo": aula, exercício ou estudo livre, dia, horário e duração. Compromissos são pessoais
  // e não mudam prazos nem regras do curso.
  function fillPlanOptions(selected) {
    const select = $('planWhat');
    const groups = (S.ws?.courses ?? []).map(c => el('optgroup', { label: shortTitle(c.title) }, c.items.map(x => el('option', {
      value: c.slug + '|' + x.id + '|' + x.kind, text: x.kind === 'lesson' ? 'Aula ' + pad(x.number) + ' · ' + x.title : x.title,
      selected: selected === c.slug + '|' + x.id }))));
    select.replaceChildren(el('option', { value: '', text: 'Estudo livre (sem aula definida)' }), ...groups);
  }
  function openPlan(plan = null, dayHint = null) {
    if (!S.ws) return;
    const form = $('planForm');
    form.reset();
    $('planStatus').textContent = '';
    S.editing = plan?.id ?? null;
    fillPlanOptions(plan?.slug && plan?.itemId ? plan.slug + '|' + plan.itemId : null);
    $('planTitle').textContent = plan ? 'Editar compromisso' : 'Agendar estudo';
    $('planSave').textContent = plan ? 'Salvar alterações' : 'Salvar compromisso';
    const t = today();
    $('planDay').value = plan?.day ?? dayHint ?? (S.route.view === 'agenda' && S.agenda.day >= t ? S.agenda.day : t);
    $('planDay').min = plan ? '' : t;
    const now = new Date(Date.now() - 3 * 3600 * 1000);
    const next = Math.min(23 * 60, (now.getUTCHours() + 1) * 60);
    $('planTime').value = plan ? hhmm(plan.startMinute) : $('planDay').value === t ? hhmm(next) : '19:00';
    $('planMinutes').value = String(plan?.minutes ?? 30);
    $('planName').value = plan?.title ?? '';
    $('planName').dataset.auto = plan ? '' : '1';
    $('planDialog').showModal();
    $('planWhat').focus();
  }
  $('planWhat').addEventListener('change', () => {
    const [slug, id] = $('planWhat').value.split('|');
    const item = slug ? wsCourse(slug)?.items.find(x => x.id === id) : null;
    if ($('planName').dataset.auto === '1' || !$('planName').value.trim()) { $('planName').value = item ? item.title : ''; $('planName').dataset.auto = '1'; }
    if (item?.minutes) $('planMinutes').value = String(Math.max(5, Math.ceil(item.minutes / 5) * 5));
  });
  $('planName').addEventListener('input', () => { $('planName').dataset.auto = ''; });
  $('planForm').addEventListener('submit', async event => {
    event.preventDefault();
    const say = text => { $('planStatus').textContent = text; };
    const [slug, itemId, kind] = $('planWhat').value.split('|');
    const time = $('planTime').value.match(/^(\d{2}):(\d{2})$/);
    const payload = { day: $('planDay').value, startMinute: time ? Number(time[1]) * 60 + Number(time[2]) : NaN, minutes: Number($('planMinutes').value),
      kind: slug ? (kind === 'exercise' ? 'exercise' : 'lesson') : 'study', title: $('planName').value.trim(), ...(slug ? { slug, itemId } : {}) };
    if (!validDay(payload.day)) return say('Escolha o dia do estudo.');
    if (!time) return say('Informe o horário.');
    if (!Number.isInteger(payload.minutes) || payload.minutes < 5 || payload.minutes > 600) return say('A duração vai de 5 a 600 minutos.');
    if (!payload.title) return say('Dê um título ao compromisso.');
    $('planSave').disabled = true;
    try {
      await api('workspace/plans' + (S.editing ? '/' + S.editing : ''), payload);
      $('planDialog').close();
      toast(S.editing ? 'Compromisso atualizado.' : 'Estudo agendado para ' + agendaLabel(payload.day).toLowerCase() + ' às ' + hhmm(payload.startMinute) + '.');
      if (S.route.view === 'agenda' && !S.editing) { S.route.day = payload.day; S.agenda.day = payload.day; history.replaceState(null, '', '#agenda/' + payload.day); }
      await afterPlans();
    } catch (error) { say(error.message); }
    finally { $('planSave').disabled = false; }
  });
  function openGoal() {
    if (!S.ws) return;
    $('goalStatus').textContent = '';
    const g = S.ws.goal?.weeklyMinutes;
    $('goalHours').value = g ? String(Math.round(g / 30) / 2) : '5';
    $('goalDialog').showModal();
    $('goalHours').focus();
  }
  $('goalForm').addEventListener('submit', async event => {
    event.preventDefault();
    const hours = Number(String($('goalHours').value).replace(',', '.'));
    const minutes = Math.round(hours * 60);
    if (!Number.isFinite(hours) || minutes < 30 || minutes > 3360) { $('goalStatus').textContent = 'Informe uma meta entre meia hora e 56 horas por semana.'; return; }
    const button = $('goalForm').querySelector('[type=submit]');
    button.disabled = true;
    try {
      await api('workspace/goal', { weeklyMinutes: minutes });
      $('goalDialog').close();
      toast('Meta semanal salva: ' + dur(minutes * 60) + ' por semana.');
      await loadWs();
      if (S.route.view === 'inicio') renderHome();
      if (S.route.view === 'agenda') await renderAgenda();
    } catch (error) { $('goalStatus').textContent = error.message; }
    finally { button.disabled = false; }
  });
  document.addEventListener('click', event => {
    const close = event.target.closest('dialog [data-close]');
    if (close) { close.closest('dialog').close(); return; }
    const action = event.target.closest('[data-action]');
    if (!action || !S.on) return;
    if (action.dataset.action === 'new-plan') openPlan(null, action.dataset.day || null);
    else if (action.dataset.action === 'edit-goal') openGoal();
    else if (action.dataset.action === 'grades') void openGrades();
  });

  // ---------- Anotações ----------
  // Texto das anotações: parágrafos, listas com "- ", **negrito**, _itálico_ e links http(s). Nada vira HTML.
  function inline(text) {
    const out = [];
    const re = /(\*\*[^*\n]+\*\*|_[^_\n]+_|\[[^\]\n]{1,200}\]\(https?:\/\/[^\s)]{1,500}\)|https?:\/\/[^\s<>]{1,500})/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) out.push(text.slice(last, m.index));
      const t = m[0];
      if (t.startsWith('**')) out.push(el('strong', { text: t.slice(2, -2) }));
      else if (t.startsWith('_')) out.push(el('em', { text: t.slice(1, -1) }));
      else if (t.startsWith('[')) { const [, label, url] = t.match(/^\[([^\]]+)\]\((.+)\)$/); out.push(el('a', { href: url, target: '_blank', rel: 'noopener noreferrer nofollow', text: label })); }
      else out.push(el('a', { href: t, target: '_blank', rel: 'noopener noreferrer nofollow', text: t }));
      last = m.index + t.length;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
  }
  function noteBody(text) {
    const box = el('div', { class: 'note-body' });
    let lines = String(text).split('\n');
    if (lines.length > 1 && lines[0].trim() && lines[0].length <= 90 && !/^\s*[-*•]\s/.test(lines[0])) {
      box.append(el('strong', { class: 'note-title' }, inline(lines[0].replace(/^\*\*(.+)\*\*$/, '$1'))));
      lines = lines.slice(1);
    }
    let list = null, para = [];
    const flush = () => { if (para.length) { const p = el('p'); para.forEach((l, i) => { if (i) p.append(el('br')); p.append(...inline(l)); }); box.append(p); para = []; } };
    for (const line of lines) {
      const item = line.match(/^\s*[-*•]\s+(.*)$/);
      if (item) { flush(); if (!list) { list = el('ul'); box.append(list); } list.append(el('li', {}, inline(item[1]))); continue; }
      list = null;
      if (!line.trim()) { flush(); continue; }
      para.push(line);
    }
    flush();
    return box;
  }
  function wrapSelection(area, before, after = before, placeholder = 'texto') {
    const { selectionStart: a, selectionEnd: b, value } = area;
    const chosen = value.slice(a, b) || placeholder;
    area.setRangeText(before + chosen + after, a, b, 'select');
    area.focus();
    area.dispatchEvent(new Event('input'));
  }
  function listSelection(area) {
    const { selectionStart: a, selectionEnd: b, value } = area;
    const start = value.lastIndexOf('\n', a - 1) + 1;
    const end = value.indexOf('\n', b) === -1 ? value.length : value.indexOf('\n', b);
    const block = value.slice(start, end).split('\n').map(l => /^\s*[-*•]\s/.test(l) ? l : '- ' + l).join('\n');
    area.setRangeText(block, start, end, 'end');
    area.focus();
    area.dispatchEvent(new Event('input'));
  }
  // Editor de anotação: instante do vídeo (quando a aula tem vídeo), formatação simples e gravação na conta.
  function noteEditor({ slug, lessonId, getTime, note = null, onSaved, onCancel, label = 'Nova anotação' }) {
    const form = el('form', { class: 'note-editor', noValidate: true });
    const area = el('textarea', { rows: 3, maxLength: 5000, placeholder: 'Escreva uma anotação…', 'aria-label': label, value: note?.body ?? '' });
    let seconds = note ? note.seconds : null;
    const chip = el('button', { type: 'button', class: 'time-chip', title: 'Usar o instante atual do vídeo' });
    const paintChip = () => { chip.replaceChildren(icon('clock', 'icon sm'), seconds == null ? 'Sem instante' : clock(seconds)); chip.setAttribute('aria-label', seconds == null ? 'Anotação sem instante do vídeo. Usar o instante atual' : 'Instante ' + clock(seconds) + '. Usar o instante atual'); };
    const hasVideo = typeof getTime === 'function' && getTime() !== null;
    if (hasVideo && seconds == null && !note) seconds = Math.floor(getTime());
    paintChip();
    chip.addEventListener('click', () => { const t = getTime?.(); seconds = t == null ? null : Math.floor(t); paintChip(); });
    area.addEventListener('focus', () => { if (!note && hasVideo && !area.value) { seconds = Math.floor(getTime()); paintChip(); } });
    const fmt = (name, title, run) => { const b = el('button', { type: 'button', 'aria-label': title, title }, icon(name, 'icon sm')); b.addEventListener('click', run); return b; };
    const status = el('p', { class: 'form-status', role: 'status' });
    const save = el('button', { type: 'submit', class: 'btn btn-primary sm' }, icon(note ? 'check' : 'plus', 'icon sm'), note ? 'Salvar alterações' : 'Salvar anotação');
    form.append(
      el('div', { class: 'editor-bar' }, hasVideo ? chip : el('span', { class: 'muted small', text: 'Anotação desta aula' }),
        el('div', { class: 'fmt', role: 'group', 'aria-label': 'Formatação' },
          fmt('bold', 'Negrito', () => wrapSelection(area, '**')), fmt('italic', 'Itálico', () => wrapSelection(area, '_')),
          fmt('list', 'Lista', () => listSelection(area)), fmt('link', 'Link', () => wrapSelection(area, '[', '](https://)', 'texto do link')))),
      area,
      el('div', { class: 'editor-foot' }, status, el('div', { class: 'editor-actions' }, onCancel ? el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Cancelar', onclick: onCancel }) : null, save)));
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const text = area.value.trim();
      if (!text) { status.textContent = 'Escreva a anotação antes de salvar.'; area.focus(); return; }
      save.disabled = true;
      try {
        if (note) await api('notes/' + note.id, { body: text, seconds });
        else await api('notes', { slug, lessonId, body: text, ...(seconds != null ? { seconds } : {}) });
        if (!note) { area.value = ''; }
        status.textContent = '';
        toast(note ? 'Anotação atualizada.' : 'Anotação salva.');
        await onSaved?.();
      } catch (error) { status.textContent = error.message; }
      finally { save.disabled = false; }
    });
    form.focusText = () => area.focus();
    return form;
  }
  const noteDate = n => new Date((n.updatedAt || n.createdAt) * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  // Lista de anotações: instante clicável, edição no lugar, cópia e exclusão com confirmação.
  function notesList(items, { seek, reload, context = false, getTime } = {}) {
    if (!items.length) return el('p', { class: 'muted empty-row', text: 'Nenhuma anotação nesta aula ainda.' });
    return el('ul', { class: 'notes-list' }, items.map(n => {
      const li = el('li', { 'data-note': n.id });
      const timeBtn = n.seconds != null ? el('button', { type: 'button', class: 'time-chip', 'aria-label': 'Ir para ' + clock(n.seconds) + ' do vídeo', title: 'Ir para este instante' }, icon('play', 'icon sm fill'), clock(n.seconds)) : null;
      timeBtn?.addEventListener('click', () => seek ? seek(n.seconds) : (location.hash = lessonHref(n.slug, n.lessonId, n.seconds)));
      const edit = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Editar anotação', title: 'Editar' }, icon('pencil', 'icon sm'));
      const view = () => li.replaceChildren(top, noteBody(n.body), el('small', { class: 'note-meta', text: (context ? n.courseTitle + ' · ' + n.module + ' · ' + n.lessonTitle + ' · ' : '') + 'Atualizada em ' + noteDate(n) }));
      edit.addEventListener('click', () => {
        const form = noteEditor({ slug: n.slug, lessonId: n.lessonId, note: n, getTime, label: 'Editar anotação', onCancel: view, onSaved: reload });
        li.replaceChildren(form);
        form.focusText();
      });
      const menu = popMenu('Mais ações da anotação', [
        { label: 'Abrir na aula', run: () => { location.hash = lessonHref(n.slug, n.lessonId, n.seconds); } },
        { label: 'Copiar texto', run: async () => { try { await navigator.clipboard.writeText(n.body); toast('Texto copiado.'); } catch { toast('Não foi possível copiar neste navegador.'); } } },
        { label: 'Excluir', confirm: 'Confirmar exclusão', danger: true, run: async () => { try { await api('notes/' + n.id + '/delete', {}); toast('Anotação excluída.'); await reload?.(); } catch (e) { toast(e.message); } } }]);
      const top = el('div', { class: 'note-top' }, timeBtn || el('span', { class: 'muted small', text: 'Sem instante' }), el('div', { class: 'note-actions' }, edit, menu));
      view();
      return li;
    }));
  }
  function exportNotes(items, scope) {
    const by = new Map();
    for (const n of items) {
      const key = n.slug;
      if (!by.has(key)) by.set(key, { title: n.courseTitle, lessons: new Map() });
      const lessons = by.get(key).lessons;
      if (!lessons.has(n.lessonId)) lessons.set(n.lessonId, { title: n.lessonTitle, module: n.module, notes: [] });
      lessons.get(n.lessonId).notes.push(n);
    }
    const lines = ['# Anotações — NeXo Cursos', '', 'Exportadas em ' + new Date().toLocaleString('pt-BR') + '.', ''];
    for (const course of by.values()) {
      lines.push('## ' + course.title, '');
      for (const lesson of course.lessons.values()) {
        lines.push('### ' + lesson.title + (lesson.module ? ' (' + lesson.module + ')' : ''), '');
        for (const n of lesson.notes.sort((a, b) => (a.seconds ?? 1e9) - (b.seconds ?? 1e9))) {
          const [first, ...rest] = n.body.split('\n');
          lines.push('- ' + (n.seconds != null ? '[' + clock(n.seconds) + '] ' : '') + first, ...rest.map(l => '  ' + l));
        }
        lines.push('');
      }
    }
    saveFile('anotacoes-nexo-' + scope + '-' + today() + '.md', 'text/markdown', lines.join('\n'));
  }
  function exportButton(getItems, scope) {
    const b = el('button', { type: 'button', class: 'btn btn-ghost sm export-btn' }, icon('download', 'icon sm'), 'Exportar anotações');
    b.addEventListener('click', async () => {
      try { const items = await getItems(); if (!items.length) { toast('Não há anotações para exportar.'); return; } exportNotes(items, scope); toast('Arquivo de anotações gerado.'); }
      catch (error) { toast(error.message); }
    });
    return b;
  }
  // Mídia da aula: vídeo (com retomada no instante salvo e marcas das anotações) ou capa da aula em texto.
  function lessonMedia({ slug, lesson, courseTitle, start = 0, markers = [], onTime } = {}) {
    const box = el('div', { class: 'lesson-media ' + (lesson.video?.url ? 'is-video' : 'is-cover') });
    if (!lesson.video?.url) {
      const cover = el('div', { class: 'media-cover' }, media(slug, 'poster', { sizes: '(max-width: 640px) 100vw, 40vw', eager: true }),
        el('span', { class: 'kind' }, icon('book', 'icon sm'), 'Aula em texto'),
        el('strong', { text: lesson.title }),
        el('small', { text: (courseTitle ? shortTitle(courseTitle) + ' · ' : '') + (lesson.minutes ? 'leitura de cerca de ' + lesson.minutes + ' min' : 'leitura') }));
      box.append(cover);
      box.getTime = () => null;
      box.seek = () => {};
      return box;
    }
    const video = el('video', { controls: true, preload: 'metadata', playsInline: true, src: lesson.video.url, 'aria-label': 'Vídeo da aula: ' + lesson.title });
    video.setAttribute('controlslist', 'nodownload');
    if (lesson.video.captions) video.append(el('track', { kind: 'captions', srclang: 'pt-BR', label: 'Português', src: lesson.video.captions, default: true }));
    const marks = el('div', { class: 'note-marks', hidden: true, role: 'group', 'aria-label': 'Anotações no vídeo' });
    const paintMarks = list => {
      const d = video.duration;
      if (!Number.isFinite(d) || !d || !list.length) { marks.hidden = true; return; }
      marks.replaceChildren(...list.filter(n => n.seconds != null && n.seconds <= d).map(n => {
        const b = el('button', { type: 'button', class: 'mark', 'aria-label': 'Anotação em ' + clock(n.seconds), title: clock(n.seconds) + ' · ' + n.body.split('\n')[0].slice(0, 60) });
        b.style.left = (n.seconds / d * 100) + '%';
        b.addEventListener('click', () => { video.currentTime = n.seconds; video.focus(); });
        return b;
      }));
      marks.hidden = false;
    };
    video.addEventListener('loadedmetadata', () => {
      if (start > 0 && start < video.duration - 3) video.currentTime = start;
      paintMarks(markers);
    }, { once: true });
    video.addEventListener('play', () => playing(true));
    video.addEventListener('pause', () => playing(false));
    video.addEventListener('ended', () => playing(false));
    if (onTime) video.addEventListener('timeupdate', () => onTime(video.currentTime, video));
    // Controles da aula em vídeo: velocidade (lembrada neste navegador), legendas e tela cheia, todos pelo teclado.
    const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2];
    const saved = Number(store.get('nexo-velocidade'));
    const speed = el('select', { class: 'speed-select', 'aria-label': 'Velocidade do vídeo' }, speeds.map(v => el('option', { value: String(v), text: v.toLocaleString('pt-BR') + '×', selected: v === (speeds.includes(saved) ? saved : 1) })));
    const applySpeed = () => { video.playbackRate = Number(speed.value); video.defaultPlaybackRate = Number(speed.value); };
    speed.addEventListener('change', () => { applySpeed(); store.set('nexo-velocidade', speed.value); });
    video.addEventListener('loadedmetadata', applySpeed);
    applySpeed();
    const track = () => video.textTracks?.[0];
    const captions = lesson.video.captions ? el('button', { type: 'button', class: 'media-btn', 'aria-pressed': 'true' }, icon('captions', 'icon sm'), 'Legendas') : null;
    captions?.addEventListener('click', () => {
      const on = captions.getAttribute('aria-pressed') !== 'true';
      if (track()) track().mode = on ? 'showing' : 'hidden';
      captions.setAttribute('aria-pressed', String(on));
    });
    const full = el('button', { type: 'button', class: 'media-btn' }, icon('maximize', 'icon sm'), 'Tela cheia');
    full.addEventListener('click', () => {
      if (document.fullscreenElement) void document.exitFullscreen();
      else (box.requestFullscreen?.() ?? video.webkitEnterFullscreen?.())?.catch?.(() => video.webkitEnterFullscreen?.());
    });
    box.addEventListener('fullscreenchange', () => { full.lastChild.textContent = document.fullscreenElement === box ? 'Sair da tela cheia' : 'Tela cheia'; });
    const bar = el('div', { class: 'media-bar' }, el('label', { class: 'speed' }, el('span', { text: 'Velocidade' }), speed), captions, full);
    box.append(video, marks, bar);
    box.speed = speed;
    box.video = video;
    box.getTime = () => video.currentTime || 0;
    box.seek = s => { video.currentTime = s; void video.play().catch(() => {}); video.focus(); };
    box.setMarkers = list => { markers = list; paintMarks(list); };
    return box;
  }
  // Transcrição com busca e o trecho atual em destaque; cada linha leva ao instante do vídeo.
  function transcriptPanel(lesson, mediaBox) {
    const items = Array.isArray(lesson.transcript) ? lesson.transcript.filter(x => x && typeof x.text === 'string') : [];
    if (!items.length) return el('p', { class: 'muted', text: lesson.video?.url ? 'Esta aula ainda não tem transcrição publicada.' : 'Esta é uma aula em texto: o conteúdo completo está em “Sobre a aula”.' });
    const search = el('input', { type: 'search', placeholder: 'Buscar na transcrição', 'aria-label': 'Buscar na transcrição' });
    const list = el('ol', { class: 'transcript' }, items.map(x => {
      const b = el('button', { type: 'button', 'data-at': String(x.at ?? 0) }, el('time', { text: clock(x.at ?? 0) }), el('span', { text: x.text }));
      b.addEventListener('click', () => mediaBox.seek(x.at ?? 0));
      return el('li', {}, b);
    }));
    search.addEventListener('input', () => { const q = fold(search.value.trim()); for (const li of list.children) li.hidden = !!q && !fold(li.textContent).includes(q); });
    mediaBox.video?.addEventListener('timeupdate', () => {
      const t = mediaBox.video.currentTime;
      let current = null;
      for (const b of list.querySelectorAll('button')) { if (Number(b.dataset.at) <= t) current = b; b.removeAttribute('aria-current'); }
      current?.setAttribute('aria-current', 'true');
    });
    return el('div', { class: 'transcript-box' }, el('div', { class: 'transcript-tools' }, icon('search', 'icon sm'), search), list);
  }
  // Materiais da aula e do módulo: links dos autores e arquivos gerados no navegador (roteiro e planilhas de prática).
  function guideText(courseTitle, moduleLabel, m) {
    const lines = [courseTitle, moduleLabel, '', 'Objetivo do módulo: ' + m.goal, ''];
    for (const l of m.lessons) lines.push(l.title, 'Objetivo: ' + l.objective, ...(l.summary || []).map(s => '- ' + s), '');
    lines.push('Atividade: ' + m.activity.title, m.activity.instructions, 'Entrega: ' + m.activity.deliverable, '', 'Materiais complementares:');
    for (const x of m.materials) lines.push('- ' + x.title + ' (' + x.author + '): ' + x.url);
    return lines.join('\n') + '\n';
  }
  function materialsPanel({ slug, courseTitle, module: m, moduleLabel, lesson }) {
    const kb = s => Math.max(1, Math.round(new Blob([s]).size / 1024)) + ' KB';
    const ext = name => (name.split('.').pop() || '').toUpperCase();
    const downloads = [{ name: 'roteiro-' + slug + '-' + m.id + '.txt', label: 'Roteiro de estudo do módulo', mime: 'text/plain', content: guideText(courseTitle, moduleLabel, m) }, ...(m.downloads || [])];
    const links = [...(lesson?.materials || []), ...(m.materials || [])];
    const out = [el('p', { class: 'muted', text: 'Baixe os arquivos de prática e consulte os materiais indicados para esta aula.' }),
      el('ul', { class: 'study-downloads downloads' }, downloads.map(d => {
        const b = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Baixar ' + d.name, title: 'Baixar' }, icon('download'));
        b.addEventListener('click', () => saveFile(d.name, d.mime, d.content));
        return el('li', { class: 'download' }, el('span', { class: 'file-ico', 'aria-hidden': 'true' }, icon(d.mime === 'text/csv' ? 'spreadsheet' : 'file')),
          el('span', {}, el('strong', { text: d.label }), el('small', { text: ext(d.name) + ' · ' + kb(d.content) + ' · ' + d.name })), b);
      }))];
    const fromLibrary = el('div', { class: 'lesson-library' });
    loadLibrary().then(d => {
      const mine = d.items.filter(i => i.slug === slug && i.moduleId === m.id && (!i.lessonId || i.lessonId === lesson?.id));
      if (!mine.length) return;
      fromLibrary.replaceChildren(el('h2', { class: 'panel-sub', text: 'Da biblioteca de materiais' }),
        el('ul', { class: 'mat-list compact' }, mine.map(x => materialRow(x, { showCourse: false }))),
        el('a', { class: 'link-more', href: '#materiais/' + slug }, 'Ver todos os materiais do curso', icon('chevron-right', 'icon sm')));
    }).catch(() => {});
    out.push(fromLibrary);
    if (links.length) out.push(el('h2', { class: 'panel-sub', text: 'Materiais complementares' }),
      el('p', { class: 'muted small', text: 'Conteúdos de acesso gratuito, publicados pelos próprios autores. A NeXo indica o link e não reproduz o material; ele abre no site do autor.' }),
      el('ul', { class: 'study-materials' }, links.map(x => el('li', {},
        el('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer', text: x.title }), x.author ? el('span', { class: 'author', text: x.author }) : null, x.note ? el('span', { text: x.note }) : null))));
    return out;
  }
  // Abas acessíveis (setas, Home e End) para Sobre a aula, Materiais, Transcrição e Anotações.
  function tabs(id, entries, selected = 0) {
    const list = el('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Conteúdo da aula' });
    const panels = [];
    const buttons = entries.map((entry, i) => {
      const b = el('button', { type: 'button', role: 'tab', id: id + '-tab-' + entry.key, 'aria-controls': id + '-panel-' + entry.key, 'aria-selected': String(i === selected), tabIndex: i === selected ? 0 : -1, text: entry.label });
      const panel = el('div', { class: 'tab-panel', role: 'tabpanel', id: id + '-panel-' + entry.key, 'aria-labelledby': b.id, tabIndex: 0, hidden: i !== selected });
      let built = false;
      const build = () => { if (built) return; built = true; panel.append(...[entry.render()].flat(Infinity).filter(Boolean)); };
      if (i === selected) build();
      panel.build = build;
      panels.push(panel);
      b.addEventListener('click', () => select(i, false));
      b.addEventListener('keydown', event => {
        const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: entries.length - 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        select((keys[event.key] + entries.length) % entries.length, true);
      });
      return b;
    });
    function select(i, focus) {
      buttons.forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; panels[j].hidden = i !== j; });
      panels[i].build();
      if (focus) buttons[i].focus();
    }
    list.append(...buttons);
    const box = el('div', { class: 'lesson-tabs' }, list, ...panels);
    box.select = key => { const i = entries.findIndex(e => e.key === key); if (i >= 0) select(i, false); };
    box.setLabel = (key, label) => { const i = entries.findIndex(e => e.key === key); if (i >= 0) buttons[i].textContent = label; };
    box.panel = key => panels[entries.findIndex(e => e.key === key)];
    return box;
  }
  function lessonFrom(data, lessonId) {
    let number = 0;
    for (const [mi, m] of data.modules.entries()) {
      for (const [li, l] of m.lessons.entries()) {
        number++;
        if (m.status === 'developed' && l.id === lessonId) return { module: m, moduleIndex: mi, lesson: l, lessonIndex: li, number };
      }
    }
    return null;
  }
  const moduleLabelOf = (data, m) => 'Módulo ' + (data.modules.indexOf(m) + 1) + ': ' + m.title;
  async function renderNotes() {
    const box = $('notesView'), r = S.route, epoch = S.epoch;
    if (r.slug && r.lesson) return lessonNotes(box, r.slug, r.lesson, epoch);
    return notesOverview(box, r.slug, epoch);
  }
  async function lessonNotes(box, slug, lessonId, epoch) {
    box.replaceChildren(el('div', { class: 'skeleton' }));
    let data, notes;
    try { [data, notes] = await Promise.all([studyData(slug), api('notes?curso=' + slug + '&aula=' + lessonId)]); }
    catch (error) {
      if (epoch === S.epoch) box.replaceChildren(el('div', { class: 'view-head' }, el('h1', { class: 'display', id: 'notasTitulo', text: 'Anotações' })),
        el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: error.status === 404 ? 'Esta aula não está disponível para a sua conta.' : error.message })));
      return;
    }
    if (epoch !== S.epoch || S.route.view !== 'anotacoes' || S.route.lesson !== lessonId) return;
    const found = lessonFrom(data, lessonId);
    if (!found) { box.replaceChildren(el('div', { class: 'notice err', role: 'status', text: 'Aula não encontrada neste curso.' })); return; }
    const { module: m, lesson: l, number } = found;
    crumbs([{ label: 'Voltar ao curso', href: lessonHref(slug, lessonId), back: true, aria: 'Voltar ao curso: ' + l.title }, { label: 'Anotações' }]);
    topExtra(exportButton(async () => (await api('notes?curso=' + slug)).items, slug));
    const category = catalogItem(slug)?.category || shortTitle(data.course.title);
    let items = notes.items, sort = 'tempo', q = '';
    const reload = async () => {
      const fresh = await api('notes?curso=' + slug + '&aula=' + lessonId);
      items = fresh.items; paintList(); mediaBox.setMarkers?.(items);
    };
    const pos = data.resume === lessonId ? data.resumeSeconds : 0;
    const mediaBox = lessonMedia({ slug, lesson: l, courseTitle: data.course.title, start: pos, markers: items });
    const listBox = el('div', { class: 'notes-list-box' });
    const count = el('span', { class: 'count', text: String(items.length) });
    function paintList() {
      count.textContent = String(items.length);
      const shown = items.filter(n => !q || fold(n.body).includes(q))
        .sort((a, b) => sort === 'tempo' ? (a.seconds ?? 1e9) - (b.seconds ?? 1e9) || a.createdAt - b.createdAt : (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
      listBox.replaceChildren(notesList(shown, { seek: s => mediaBox.seek(s), reload, getTime: mediaBox.getTime }));
    }
    const searchInput = el('input', { type: 'search', placeholder: 'Buscar nas anotações', 'aria-label': 'Buscar nas anotações desta aula', hidden: true });
    searchInput.addEventListener('input', () => { q = fold(searchInput.value.trim()); paintList(); });
    const searchToggle = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Buscar nas anotações', 'aria-expanded': 'false' }, icon('search'));
    searchToggle.addEventListener('click', () => { searchInput.hidden = !searchInput.hidden; searchToggle.setAttribute('aria-expanded', String(!searchInput.hidden)); if (!searchInput.hidden) searchInput.focus(); else { searchInput.value = ''; q = ''; paintList(); } });
    const sortSelect = el('select', { 'aria-label': 'Ordenar anotações' }, el('option', { value: 'tempo', text: 'Por tempo' }), el('option', { value: 'recentes', text: 'Mais recentes' }));
    sortSelect.addEventListener('change', () => { sort = sortSelect.value; paintList(); });
    const heart = el('button', { type: 'button', class: 'mark-btn', 'aria-pressed': String(hasMark(slug, lessonId, 'favorite')), 'aria-label': 'Aula favorita', title: 'Aula favorita' }, icon('heart'));
    heart.addEventListener('click', async () => { const on = heart.getAttribute('aria-pressed') !== 'true'; heart.disabled = true; try { await toggleMark(slug, lessonId, 'favorite', on); heart.setAttribute('aria-pressed', String(on)); } catch (e) { toast(e.message); } finally { heart.disabled = false; } });
    const lessonTabs = tabs('notas', [
      { key: 'transcricao', label: 'Transcrição', render: () => transcriptPanel(l, mediaBox) },
      { key: 'materiais', label: 'Materiais', render: () => materialsPanel({ slug, courseTitle: data.course.title, module: m, moduleLabel: moduleLabelOf(data, m), lesson: l }) },
      { key: 'resumo', label: 'Resumo da aula', render: () => [el('p', { text: l.objective }), el('ul', {}, (l.summary || []).map(t => el('li', { text: t })))] }]);
    const saved = marks('saved').filter(x => x.slug === slug);
    box.replaceChildren(
      el('div', { class: 'notes-layout' },
        el('div', { class: 'notes-main' },
          el('div', { class: 'lesson-head' },
            el('div', {}, el('p', { class: 'lesson-kicker', text: category + ' / Aula ' + pad(number) }), el('h1', { class: 'lesson-title', id: 'notasTitulo', text: l.title })),
            el('div', { class: 'lesson-marks' }, heart)),
          mediaBox, lessonTabs),
        el('aside', { class: 'card notes-panel', 'aria-labelledby': 'minhasNotas' },
          el('div', { class: 'panel-title' }, el('h2', { id: 'minhasNotas', text: 'Minhas anotações' }), count, el('span', { class: 'grow' }), searchToggle),
          el('p', { class: 'muted small', text: l.video?.url ? 'Cada anotação leva ao trecho correspondente do vídeo.' : 'As anotações ficam ligadas a esta aula e só você as vê.' }),
          searchInput,
          noteEditor({ slug, lessonId, getTime: l.video?.url ? mediaBox.getTime : null, onSaved: reload }),
          el('div', { class: 'notes-section-label' }, el('span', { text: 'Nesta aula' }), sortSelect),
          listBox,
          el('a', { class: 'btn btn-dark wide', href: '#anotacoes/' + slug }, 'Ver todas as anotações do curso', icon('arrow-up-right', 'icon sm')))),
      saved.length ? el('div', { class: 'section-head' }, el('h2', { text: 'Para rever depois' }), el('a', { class: 'link-more', href: '#anotacoes' }, 'Ver trechos salvos', icon('chevron-right', 'icon sm'))) : null,
      saved.length ? el('ul', { class: 'saved-row' }, saved.slice(0, 3).map(savedItem)) : null);
    paintList();
  }
  async function notesOverview(box, slug, epoch) {
    if (!box.querySelector('.all-notes')) box.replaceChildren(el('div', { class: 'skeleton' }));
    let items;
    try { items = (await api('notes' + (slug ? '?curso=' + slug : ''))).items; }
    catch (error) { if (epoch === S.epoch) box.replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: error.message }))); return; }
    if (epoch !== S.epoch || S.route.view !== 'anotacoes' || S.route.lesson) return;
    const courseTitle = slug ? (courseInfo(slug)?.title || items[0]?.courseTitle || slug) : null;
    crumbs(slug ? [HOME, { label: 'Anotações', href: '#anotacoes' }, { label: shortTitle(courseTitle) }] : [HOME, { label: 'Anotações' }]);
    topExtra(null);
    let q = '', sort = 'recentes';
    const search = el('input', { type: 'search', placeholder: 'Buscar nas anotações', 'aria-label': 'Buscar nas anotações' });
    const courseSelect = el('select', { 'aria-label': 'Curso' }, el('option', { value: '', text: 'Todos os cursos' }),
      studyItems().map(c => el('option', { value: c.slug, text: shortTitle(c.title), selected: c.slug === slug })));
    courseSelect.addEventListener('change', () => { location.hash = '#anotacoes' + (courseSelect.value ? '/' + courseSelect.value : ''); });
    const sortSelect = el('select', { 'aria-label': 'Ordenar' }, el('option', { value: 'recentes', text: 'Mais recentes' }), el('option', { value: 'aula', text: 'Por curso e aula' }));
    const listBox = el('div', { class: 'all-notes' });
    const reload = async () => { items = (await api('notes' + (slug ? '?curso=' + slug : ''))).items; paint(); };
    function paint() {
      const shown = items.filter(n => !q || fold(n.body + ' ' + n.lessonTitle + ' ' + n.courseTitle).includes(q));
      if (!shown.length) {
        const next = S.ws?.next;
        listBox.replaceChildren(el('div', { class: 'empty' }, el('strong', { text: q ? 'Nenhuma anotação encontrada' : 'Você ainda não tem anotações' + (slug ? ' neste curso' : '') }),
          el('span', { text: q ? 'Tente outras palavras.' : 'Abra uma aula e escreva na aba Anotações: cada anotação fica ligada à aula e ao instante do vídeo.' }),
          !q && next ? el('a', { class: 'btn btn-primary', href: '#anotacoes/' + next.slug + '/' + next.lessonId }, icon('pencil', 'icon sm'), 'Anotar na próxima aula') : null));
        return;
      }
      if (sort === 'recentes') { listBox.replaceChildren(el('section', { class: 'card card-pad' }, notesList(shown, { reload, context: true }))); return; }
      const groups = new Map();
      for (const n of shown) {
        const key = n.slug + '/' + n.lessonId;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(n);
      }
      const byCourse = new Map();
      for (const [key, list] of groups) { const s = key.split('/')[0]; if (!byCourse.has(s)) byCourse.set(s, []); byCourse.get(s).push(list); }
      listBox.replaceChildren(...[...byCourse.values()].map(lessons => el('section', { class: 'card card-pad note-course' },
        el('h2', { text: lessons[0][0].courseTitle }),
        lessons.map(list => el('div', { class: 'note-group' },
          el('div', { class: 'note-group-head' }, el('h3', { text: list[0].lessonTitle }), el('small', { class: 'muted', text: list[0].module }),
            el('span', { class: 'grow' }), el('a', { class: 'link-more', href: '#anotacoes/' + list[0].slug + '/' + list[0].lessonId }, icon('pencil', 'icon sm'), 'Anotar nesta aula')),
          notesList(list.sort((a, b) => (a.seconds ?? 1e9) - (b.seconds ?? 1e9)), { reload })))) ));
    }
    search.addEventListener('input', () => { q = fold(search.value.trim()); paint(); });
    sortSelect.addEventListener('change', () => { sort = sortSelect.value; paint(); });
    const saved = marks('saved').filter(x => !slug || x.slug === slug);
    box.replaceChildren(
      el('div', { class: 'view-head' }, el('div', {}, el('h1', { class: 'display', id: 'notasTitulo', text: slug ? 'Anotações do curso' : 'Anotações' }),
        el('p', { text: items.length ? items.length + (items.length === 1 ? ' anotação' : ' anotações') + (slug ? ' em ' + courseTitle : ' nos seus cursos') : 'Suas anotações ficam ligadas a cada aula e ao instante do vídeo. Só você as vê.' })),
      el('div', { class: 'view-head-side' }, exportButton(async () => items, slug || 'todas'), globalThis.NEXO_AVA_IMAGES?.headArt('anote-do-seu-jeito'))),
      el('div', { class: 'notes-tools' }, el('label', { class: 'search-field' }, icon('search', 'icon sm'), search), courseSelect, sortSelect),
      listBox,
      el('div', { class: 'section-head', id: 'trechos' }, el('h2', { text: 'Para rever depois' })),
      el('ul', { class: 'saved-row saved-all' }, saved.length ? saved.map(m => {
        const li = savedItem(m);
        const remove = el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Remover das aulas salvas: ' + m.title, title: 'Remover' }, icon('bookmark', 'icon sm fill'));
        remove.addEventListener('click', async () => { remove.disabled = true; try { await toggleMark(m.slug, m.lessonId, 'saved', false); void renderNotes(); } catch (e) { toast(e.message); remove.disabled = false; } });
        li.append(remove);
        return li;
      }) : [el('li', { class: 'muted empty-row', text: 'Nenhuma aula salva. Na sala de aula, use o marcador para guardar um trecho e rever depois.' })]));
    paint();
  }

  // ---------- Exercícios ----------
  const LETTERS = 'ABCDEFGH';
  async function renderExercises() {
    const r = S.route, box = $('exercisesView');
    if (r.slug && r.module) return exercisePlayer(box, r.slug, r.module);
    return exerciseList(box, r.slug);
  }
  async function exerciseList(box, onlySlug) {
    const epoch = S.epoch;
    crumbs(onlySlug ? [HOME, { label: 'Exercícios', href: '#exercicios' }, { label: shortTitle(courseInfo(onlySlug)?.title || onlySlug) }] : [HOME, { label: 'Exercícios' }]);
    const courses = studyItems().filter(c => !onlySlug || c.slug === onlySlug);
    if (!globalThis.nexoCourses) { box.replaceChildren(el('div', { class: 'skeleton' })); return; }
    const head = el('div', { class: 'view-head' }, el('div', {}, el('h1', { class: 'display', id: 'exTitulo', text: 'Exercícios' }),
      el('p', { text: 'Exercícios de fixação de cada módulo, para treinar com correção na hora, e a avaliação final de cada curso, que vale o certificado.' })),
      globalThis.NEXO_AVA_IMAGES?.headArt('aprendeu-pratique'));
    if (!courses.length) {
      box.replaceChildren(head, el('div', { class: 'empty' }, el('strong', { text: 'Nenhum exercício disponível' }), el('span', { text: 'Os exercícios aparecem aqui quando você tiver um curso com conteúdo liberado.' }),
        el('a', { class: 'btn btn-primary', href: '/cursos', text: 'Conheça os cursos' })));
      return;
    }
    if (!box.querySelector('.ex-course')) box.replaceChildren(head, el('div', { class: 'skeleton' }));
    const sections = [];
    for (const c of courses) {
      let data;
      try { data = await studyData(c.slug); } catch (error) { sections.push(el('section', { class: 'ex-course' }, el('h2', { text: c.title }), el('p', { class: 'muted', text: error.message }))); continue; }
      if (epoch !== S.epoch || S.route.view !== 'exercicios' || S.route.module) return;
      const quizzes = data.modules.filter(m => m.status === 'developed' && m.quiz?.questions?.length);
      const exam = data.exam;
      const examText = exam.state === 'approved' ? 'Aprovado com ' + exam.percent + '% (nota ' + grade(exam.grade) + ').'
        : exam.state === 'open' ? 'Disponível: restam ' + exam.left + ' de ' + exam.perWindow + ' tentativas nas próximas 24 horas.'
          : exam.state === 'wait' ? 'Nova tentativa em ' + new Date(exam.nextAt * 1000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) + '.'
            : exam.reason === 'content' ? 'Liberada quando todo o conteúdo do curso estiver publicado e concluído.' : 'Conclua aulas, atividades e exercícios de todos os módulos para liberar.';
      sections.push(el('section', { class: 'ex-course', 'aria-labelledby': 'ex-' + c.slug },
        el('div', { class: 'section-head' }, el('h2', { id: 'ex-' + c.slug, text: c.title }), el('a', { class: 'link-more', href: '#curso/' + c.slug }, 'Abrir o curso', icon('arrow-up-right', 'icon sm'))),
        el('ul', { class: 'ex-list' },
          quizzes.map(m => {
            const res = m.quiz.result, rules = m.quiz.rules || {}, total = m.quiz.questions.length;
            const left = rules.attempts ? rules.attempts - (res?.tries ?? 0) : null;
            const mi = data.modules.indexOf(m) + 1;
            return el('li', { class: 'card ex-item' },
              el('small', { text: 'Módulo ' + pad(mi) + ' · Exercícios de fixação' }), el('strong', { text: m.title }),
              el('p', { class: 'muted small', text: total + (total === 1 ? ' questão' : ' questões') + ' · ' + (res ? 'melhor resultado: ' + res.best + ' de ' + res.total + ' · ' + res.tries + (res.tries === 1 ? ' tentativa' : ' tentativas') : 'ainda não realizado')
                + (left !== null ? ' · ' + Math.max(0, left) + ' restantes' : '') + (rules.graded ? ' · vale nota' : '') }),
              el('div', { class: 'ex-foot' }, progressBar(res ? Math.round(res.best * 100 / res.total) : 0, res && res.best === res.total, 'Melhor resultado'),
                left === 0 ? el('span', { class: 'badge', text: 'Tentativas esgotadas' })
                  : el('a', { class: res ? 'btn btn-dark sm' : 'btn btn-primary sm', href: '#exercicios/' + c.slug + '/' + m.id, text: res ? 'Refazer' : 'Praticar' })));
          }),
          el('li', { class: 'card ex-item final' },
            el('small', { text: 'Avaliação final · vale o certificado' }), el('strong', { text: 'Avaliação final do curso' }),
            el('p', { class: 'muted small', text: exam.questions + ' questões · aprovação com ' + exam.passPercent + '% ou mais. ' + examText }),
            el('div', { class: 'ex-foot' }, el('span', { class: 'badge ' + (exam.state === 'approved' ? 'ok' : exam.state === 'open' ? 'accent' : exam.state === 'wait' ? 'warn' : ''), text: { approved: 'Aprovado', open: 'Disponível', wait: 'Aguardando', locked: 'Bloqueada' }[exam.state] }),
              el('a', { class: 'btn btn-ghost sm', href: '#curso/' + c.slug + '/avaliacao', text: exam.state === 'approved' ? 'Ver resultado' : 'Abrir avaliação' }))))));
    }
    if (epoch !== S.epoch || S.route.view !== 'exercicios' || S.route.module) return;
    box.replaceChildren(head, ...sections);
  }
  function shuffled(n) {
    const order = [...Array(n).keys()];
    const rnd = crypto.getRandomValues(new Uint32Array(n));
    for (let i = n - 1; i > 0; i--) { const j = rnd[i] % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    return order;
  }
  async function exercisePlayer(box, slug, moduleId) {
    const epoch = S.epoch;
    box.replaceChildren(el('div', { class: 'skeleton hero-skeleton' }));
    let data;
    try { data = await studyData(slug, true); } catch (error) {
      if (epoch === S.epoch) box.replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: error.status === 404 ? 'Este curso não está disponível para a sua conta.' : error.message })));
      return;
    }
    if (epoch !== S.epoch || S.route.module !== moduleId) return;
    const m = data.modules.find(x => x.id === moduleId && x.status === 'developed');
    if (!m?.quiz?.questions?.length) { box.replaceChildren(el('div', { class: 'notice err', role: 'status', text: 'Exercício não encontrado neste curso.' })); return; }
    const mi = data.modules.indexOf(m) + 1, rules = m.quiz.rules || {}, questions = m.quiz.questions;
    const courseShort = shortTitle(data.course.title);
    crumbs([{ label: 'Cursos', href: '#cursos', back: true, aria: 'Voltar para Cursos' }, { label: courseShort, href: '#curso/' + slug + '/apresentacao' }, { label: 'Exercícios' }]);
    const tries = m.quiz.result?.tries ?? 0;
    const exhausted = rules.attempts && tries >= rules.attempts;
    const st = { i: 0, answers: Array(questions.length).fill(null), checks: Array(questions.length).fill(null), order: questions.map(q => rules.shuffle ? shuffled(q.options.length) : [...q.options.keys()]) };
    const firstLesson = m.lessons[0];
    const lessonNumber = firstLesson ? lessonFrom(data, firstLesson.id)?.number : null;
    const hero = el('div', { class: 'hero ex-hero' },
      el('img', { class: 'hero-art', src: '/assets/images/app/hero-exercicio.webp', srcset: '/assets/images/app/hero-exercicio-720.webp 720w, /assets/images/app/hero-exercicio.webp 1200w', sizes: '(max-width: 720px) 100vw, 70vw', alt: '', width: 1200, height: 520 }),
      el('p', { class: 'eyebrow', text: rules.graded ? 'Exercício avaliado' : 'Exercício de fixação' }),
      el('h1', { class: 'display', id: 'exTitulo', text: m.title }),
      el('p', { class: 'hero-meta crumbs-meta' }, el('span', { text: courseShort }), el('span', { text: '/ Módulo ' + pad(mi) }), el('span', { text: '/ Exercícios' })));
    const mainCol = el('div', { class: 'ex-main' });
    const side = el('aside', { class: 'ex-side' });
    box.replaceChildren(hero, el('div', { class: 'ex-layout' }, mainCol, side));
    if (exhausted) {
      mainCol.append(el('div', { class: 'notice warn', role: 'status' }, icon('info'), el('span', { text: 'Você já usou as ' + rules.attempts + ' tentativas deste exercício. O melhor resultado (' + m.quiz.result.best + ' de ' + m.quiz.result.total + ') continua registrado.' })),
        el('a', { class: 'btn btn-ghost', href: '#exercicios/' + slug, text: 'Voltar aos exercícios' }));
      return;
    }
    const review = firstLesson ? el('a', { class: 'review-card', href: lessonHref(slug, firstLesson.id) }, media(slug, 'cover', { sizes: '(max-width: 1023px) 92vw, 30vw' }),
      el('span', { class: 'row' }, el('span', { class: 'play-btn hot', 'aria-hidden': 'true' }, icon('play')),
        el('span', {}, el('strong', { text: firstLesson.title }), el('small', { text: 'Aula ' + pad(lessonNumber) + (firstLesson.minutes ? ' · ' + firstLesson.minutes + ' min' : '') })))) : null;
    function paintSide() {
      const q = questions[st.i];
      side.replaceChildren(
        q.support ? supportCard(q.support) : null,
        el('h2', { class: 'side-title', text: 'Revisar o conteúdo' }), review,
        el('p', { class: 'muted small', text: rules.graded ? 'Exercício avaliado: as respostas são conferidas só no envio final.' : rules.explain === false ? 'Neste exercício, a resposta correta não é exibida: você vê só se acertou.' : 'Correção na hora, com explicação. Os exercícios de fixação não valem nota.' }));
    }
    function paint(focus) {
      const q = questions[st.i], check = st.checks[st.i], chosen = st.answers[st.i];
      const segs = el('div', { class: 'ex-segments', 'aria-hidden': 'true' }, questions.map((_, j) => el('span', { 'data-state': j === st.i ? 'current' : st.checks[j] ? (st.checks[j].right ? 'right' : 'wrong') : st.answers[j] != null ? 'answered' : '' })));
      segs.style.setProperty('--n', String(questions.length));
      const qid = 'exq-' + st.i;
      // Apoio visual (questoes.js): planilha com as células citadas, barra de fórmulas e valores do enunciado; tipos de
      // gráfico desenhados ao lado das alternativas quando a questão compara gráficos.
      const Q = globalThis.NexoQuestoes;
      const aid = Q?.visual(q, { slug, index: st.i, art: false }) || null;
      const charts = Q ? q.options.map(o => Q.chartArt(o)) : [];
      const withCharts = charts.filter(Boolean).length >= 2;
      const options = el('ul', { class: 'ex-options' + (withCharts ? ' with-art' : '') }, st.order[st.i].map((orig, pos) => {
        let state = null, verdict = null;
        if (check) {
          if (orig === chosen) { state = check.right ? 'right' : 'wrong'; verdict = check.right ? 'Correta' : 'Incorreta'; }
          else if (!check.right && check.correct === orig) { state = 'right'; verdict = 'Resposta correta'; }
        } else if (orig === chosen) state = 'chosen';
        const b = el('button', { type: 'button', 'data-state': state, 'aria-pressed': String(orig === chosen), disabled: !!check, 'aria-describedby': qid },
          el('span', { class: 'letter', 'aria-hidden': 'true', text: LETTERS[pos] }), withCharts ? (charts[orig] || el('span', { 'aria-hidden': 'true' })) : null, el('span', { class: 'opt-text', text: q.options[orig] }),
          verdict ? el('span', { class: 'verdict' }, icon(state === 'right' ? 'check-circle' : 'x', 'icon sm'), verdict) : el('span', { class: 'mark', 'aria-hidden': 'true' }));
        b.addEventListener('click', () => answer(orig));
        return el('li', {}, b);
      }));
      const feedback = el('div', { class: 'ex-feedback-box', role: 'status' }, check ? el('div', { class: 'ex-feedback' + (check.right ? '' : ' wrong') },
        el('span', { 'aria-hidden': 'true' }, icon(check.right ? 'check-circle' : 'alert', 'icon lg')),
        el('div', {}, el('strong', { text: check.right ? 'Resposta correta' : 'Resposta incorreta' }),
          el('p', { text: check.explanation || (check.right ? 'Muito bem.' : rules.explain === false ? 'Revise o conteúdo do módulo e siga para a próxima questão.' : '') }))) : rules.graded && chosen != null ? el('p', { class: 'muted', text: 'Resposta registrada. A correção sai no envio final.' }) : null);
      const last = st.i === questions.length - 1;
      const canGo = rules.graded ? chosen != null : !!check;
      const prev = el('button', { type: 'button', class: 'btn btn-ghost', disabled: st.i === 0 }, icon('chevron-left', 'icon sm'), 'Questão anterior');
      prev.addEventListener('click', () => { st.i--; paint(true); });
      const next = el('button', { type: 'button', class: 'btn btn-primary', disabled: !canGo || (last && st.answers.some(a => a == null)) }, last ? 'Concluir exercício' : 'Próxima questão', icon(last ? 'check' : 'arrow-right', 'icon sm'));
      next.addEventListener('click', () => { if (last) void finish(); else { st.i++; paint(true); } });
      mainCol.replaceChildren(
        el('div', { class: 'ex-progress' }, el('h2', { class: 'ex-count', text: 'Questão ' + (st.i + 1) + ' de ' + questions.length }), segs),
        el('p', { class: 'ex-question', id: qid, text: q.prompt }), aid, options, feedback,
        el('div', { class: 'ex-nav' }, prev, next));
      paintSide();
      if (focus) mainCol.querySelector('.ex-count').focus?.();
    }
    async function answer(orig) {
      if (st.checks[st.i]) return;
      st.answers[st.i] = orig;
      if (rules.graded) { paint(false); return; }
      const index = st.i;
      for (const b of mainCol.querySelectorAll('.ex-options button')) b.disabled = true;
      try { st.checks[index] = await api('study/' + slug + '/check', { moduleId, index, answer: orig }); }
      catch (error) { st.answers[index] = null; toast(error.message); }
      if (st.i === index) paint(false);
      mainCol.querySelector('.ex-options button[data-state]')?.focus();
    }
    async function finish() {
      const button = mainCol.querySelector('.ex-nav .btn-primary');
      if (button) button.disabled = true;
      let result;
      try { result = await api('study/' + slug + '/quiz', { moduleId, answers: st.answers }); }
      catch (error) { toast(error.message); if (button) button.disabled = false; return; }
      S.study.delete(slug);
      globalThis.dispatchEvent(new CustomEvent('nexo:progresso'));
      const items = sequenceAfter(data, m);
      mainCol.replaceChildren(
        el('div', { class: 'ex-summary card card-pad' },
          el('h2', { class: 'ex-count', tabIndex: -1, text: 'Você acertou ' + result.correct + ' de ' + result.total }),
          el('p', { class: 'muted', text: 'Resultado registrado na sua conta. ' + (rules.graded ? 'Este exercício vale nota.' : 'Os exercícios de fixação não valem nota; refaça quando quiser revisar.') }),
          el('ol', { class: 'ex-review' }, result.results.map((r, i) => el('li', { 'data-result': r.right ? 'right' : 'wrong' },
            el('strong', { text: (i + 1) + '. ' + questions[i].prompt }),
            el('span', { text: r.right ? 'Correta' : 'Incorreta' + (r.correct != null ? ' · resposta: ' + questions[i].options[r.correct] : '') }),
            r.explanation ? el('small', { text: r.explanation }) : null))),
          el('div', { class: 'ex-nav' }, el('a', { class: 'btn btn-ghost', href: '#exercicios/' + slug, text: 'Voltar aos exercícios' }),
            el('button', { type: 'button', class: 'btn btn-dark', text: 'Refazer exercício', onclick: () => exercisePlayer(box, slug, moduleId) }),
            items ? el('a', { class: 'btn btn-primary', href: '#curso/' + slug + '/' + items }, 'Continuar o curso', icon('arrow-right', 'icon sm')) : null)));
      mainCol.querySelector('.ex-count').focus();
    }
    paint(false);
  }
  // Próximo item da sala de aula depois dos exercícios de um módulo.
  function sequenceAfter(data, m) {
    const developed = data.modules.filter(x => x.status === 'developed');
    const next = developed[developed.indexOf(m) + 1];
    return next ? next.lessons[0]?.id : 'avaliacao';
  }
  function supportCard(support) {
    const rows = Array.isArray(support?.rows) ? support.rows : [];
    const head = Array.isArray(support?.columns) ? support.columns : [];
    const cell = (v, key) => el(key ? 'th' : 'td', { class: v && typeof v === 'object' && v.hl ? 'hl-' + v.hl : null, scope: key || null, text: v && typeof v === 'object' ? String(v.v ?? '') : String(v ?? '') });
    return el('section', { class: 'card card-pad support-card-ex', 'aria-labelledby': 'supportTitle' },
      el('div', { class: 'card-head' }, el('h2', { id: 'supportTitle' }, icon('spreadsheet', 'icon'), support.title || 'Material de apoio')),
      rows.length ? el('div', { class: 'sheet-wrap' }, el('table', { class: 'sheet' }, head.length ? el('thead', {}, el('tr', {}, head.map(h => cell(h, 'col')))) : null, el('tbody', {}, rows.map(r => el('tr', {}, r.map(v => cell(v))))))) : null,
      support.text ? el('p', { class: 'muted small', text: support.text }) : null,
      Array.isArray(support.legend) ? el('ul', { class: 'sheet-legend' }, support.legend.map(l => el('li', { 'data-tone': l.tone || 'find', text: l.text }))) : null);
  }

  // ---------- Certificados ----------
  function renderCertificates() {
    if (!S.on) return;
    const certs = globalThis.nexoCertificates ?? [];
    const valid = certs.filter(c => c.kind === 'conclusao' && !c.revokedAt);
    const trails = certs.filter(c => c.kind === 'trilha' && !c.revokedAt);
    const latest = valid[0];
    const items = studyItems();
    const inProgress = items.filter(c => !c.certificate && c.exam !== 'approved' && (c.started || c.percent > 0));
    if (globalThis.nexoCertificates) {
      $('certificateStatus').textContent = trails.length ? 'Seu certificado da trilha ' + trails[0].title + ' já está disponível.'
        : latest ? 'Seu certificado de ' + shortTitle(latest.title) + ' já está disponível.'
        : inProgress.length ? 'Conclua um curso e seja aprovado na avaliação final para receber o seu primeiro certificado.'
          : 'Nenhum certificado emitido ainda. Comece um curso para dar o primeiro passo.';
    }
    const latestBtn = $('latestCert');
    latestBtn.hidden = !latest;
    if (latest) { latestBtn.href = '/api/v1/certificates/' + latest.id + '/pdf?ver=1'; latestBtn.target = '_blank'; latestBtn.rel = 'noopener'; }
    const hours = valid.reduce((s, c) => s + (c.hours || 0), 0);
    const stat = (ico, value, label) => el('div', {}, el('span', { class: 's-ico', 'aria-hidden': 'true' }, icon(ico)), el('span', {}, el('strong', { text: value }), el('small', { text: label })));
    $('certStats').replaceChildren(
      stat('cap', String(valid.length), valid.length === 1 ? 'Curso concluído' : 'Cursos concluídos'),
      stat('clock', hours + ' h', 'Carga horária certificada'),
      stat('checklist', latest ? num1(latest.gradeTenths / 10) : '—', latest ? 'Nota em ' + shortTitle(latest.title) : 'Nota mais recente'),
      stat('library', String(inProgress.length), inProgress.length === 1 ? 'Curso em andamento' : 'Cursos em andamento'));
    const list = $('myCertificates');
    if (globalThis.nexoCertificates && !certs.length) list.replaceChildren(el('li', { class: 'empty' }, el('strong', { text: 'Nenhum certificado ainda' }),
      el('span', { text: 'O certificado é emitido automaticamente quando você conclui o curso e é aprovado na avaliação final.' }),
      items.length ? el('a', { class: 'btn btn-primary', href: '#cursos', text: 'Continuar estudando' }) : el('a', { class: 'btn btn-primary', href: '/cursos', text: 'Conheça os cursos' })));
    $('certProgress').replaceChildren(...(inProgress.length ? orderedCourses(inProgress).map((c, i) => courseRow(c, i, { chevron: true }))
      : [el('p', { class: 'muted empty-row', text: items.length ? 'Nenhum curso em andamento agora.' : 'Nenhum curso por enquanto.' })]));
    $('certRule').querySelector('span').textContent = 'Para receber o certificado, conclua a carga horária do curso e tire pelo menos ' + num1(passPercent() / 10) + ' na avaliação final.';
  }
  async function openGrades() {
    const dialog = $('gradesDialog'), out = $('gradesBody');
    out.replaceChildren(el('p', { class: 'muted', role: 'status', text: 'Carregando o histórico…' }));
    dialog.showModal();
    const rows = [];
    try {
      for (const c of studyItems()) {
        const data = await studyData(c.slug);
        for (const h of data.exam.history) rows.push({ course: shortTitle(c.title), ...h });
      }
    } catch (error) { out.replaceChildren(el('p', { class: 'form-status err', text: error.message })); return; }
    rows.sort((a, b) => b.at - a.at);
    out.replaceChildren(rows.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'grades-table' },
      el('caption', { class: 'sr-only', text: 'Tentativas da avaliação final' }),
      el('thead', {}, el('tr', {}, ['Curso', 'Data', 'Acertos', 'Nota', 'Resultado'].map(t => el('th', { scope: 'col', text: t })))),
      el('tbody', {}, rows.map(r => el('tr', {}, el('td', { text: r.course + ' · tentativa ' + r.n }), el('td', { text: new Date(r.at * 1000).toLocaleDateString('pt-BR') }),
        el('td', { text: r.correct + ' de 10' }), el('td', { text: grade(r.correct) }), el('td', {}, el('span', { class: 'badge ' + (r.passed ? 'ok' : 'danger'), text: r.passed ? 'Aprovado' : 'Não aprovado' })))))))
      : el('p', { class: 'muted', text: 'Nenhuma avaliação final realizada até agora. As notas das avaliações aparecem aqui.' }));
  }

  // ---------- Plano de estudos inteligente (prioridade 15) ----------
  const DOW = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  const DOW_LONG = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  const hm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const fullDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortDay = d => new Date(d + 'T12:00:00Z').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: 'UTC' });
  const hours = min => min >= 60 ? (Math.round(min / 6) / 10).toLocaleString('pt-BR') + ' h' : min + ' min';
  async function loadPlan() { S.plan = await api('workspace/plano'); return S.plan; }
  async function renderPlanReminder() {
    const box = $('planReminder');
    if (!box) return;
    let d;
    try { d = await loadPlan(); } catch { box.hidden = true; return; }
    if (S.route.view !== 'inicio' || !d.plan) { box.hidden = true; return; }
    const p = d.plan, t = p.sessions.today;
    box.replaceChildren(icon(p.missed.sessions ? 'alert' : 'calendar', 'icon sm'),
      el('span', { text: p.missed.sessions ? 'Seu plano tem ' + p.missed.sessions + (p.missed.sessions === 1 ? ' sessão atrasada' : ' sessões atrasadas') + '. Veja a nova previsão.'
        : t.length ? 'Hoje no seu plano: ' + t.length + (t.length === 1 ? ' sessão' : ' sessões') + ' (' + t.reduce((a, b) => a + b.minutes, 0) + ' min), a partir das ' + hm(t[0].start) + '.'
          : p.sessions.next[0] ? 'Próxima sessão do plano: ' + shortDay(p.sessions.next[0].day) + ', ' + hm(p.sessions.next[0].start) + '.' : 'Plano em dia.' }),
      el('a', { href: '#agenda', text: p.missed.sessions ? 'Ver o ajuste' : 'Ver o plano' }));
    box.dataset.tone = p.missed.sessions ? 'warn' : '';
    box.hidden = false;
  }
  function planForm(d, current) {
    const draft = S.planDraft ?? { courses: current?.courses.map(c => c.slug) ?? d.options.map(o => o.slug).slice(0, 1), weekdays: current?.weekdays ?? [0, 1, 2, 3, 4],
      minutesPerDay: current?.minutesPerDay ?? 30, startMinute: current?.startMinute ?? 19 * 60 };
    S.planDraft = draft;
    const courses = el('fieldset', { class: 'plan-courses' }, el('legend', { text: 'Cursos, na ordem em que você quer estudar' }),
      ...d.options.map(o => {
        const id = 'pc-' + o.slug;
        const box = el('input', { type: 'checkbox', id, checked: draft.courses.includes(o.slug) });
        box.addEventListener('change', () => { draft.courses = box.checked ? [...draft.courses, o.slug] : draft.courses.filter(x => x !== o.slug); drawOrder(); });
        return el('div', { class: 'plan-check' }, box, el('label', { for: id, text: o.title }));
      }));
    const order = el('p', { class: 'plan-order muted' });
    const drawOrder = () => { order.textContent = draft.courses.length ? 'Ordem: ' + draft.courses.map((s, i) => (i + 1) + '. ' + (d.options.find(o => o.slug === s)?.title ?? s)).join('  ') : 'Escolha pelo menos um curso.'; };
    drawOrder();
    const days = el('fieldset', { class: 'plan-days' }, el('legend', { text: 'Dias em que você pode estudar' }),
      ...DOW.map((label, i) => {
        const b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(draft.weekdays.includes(i)), 'aria-label': DOW_LONG[i], text: label });
        b.addEventListener('click', () => { draft.weekdays = draft.weekdays.includes(i) ? draft.weekdays.filter(x => x !== i) : [...draft.weekdays, i].sort(); b.setAttribute('aria-pressed', String(draft.weekdays.includes(i))); });
        return b;
      }));
    const minutes = el('select', { id: 'planMinutes' }, [15, 20, 30, 45, 60, 90, 120, 180, 240].map(m => el('option', { value: String(m), text: m < 60 ? m + ' minutos' : hours(m) + ' por dia', selected: m === draft.minutesPerDay })));
    minutes.addEventListener('change', () => { draft.minutesPerDay = Number(minutes.value); });
    const start = el('input', { type: 'time', id: 'planStart', value: hm(draft.startMinute), step: '900', required: true });
    start.addEventListener('change', () => { const [h, m] = start.value.split(':').map(Number); if (Number.isInteger(h) && Number.isInteger(m)) draft.startMinute = h * 60 + m; });
    const status = el('p', { class: 'form-status', role: 'status' });
    const result = el('div', { class: 'plan-preview', 'aria-live': 'polite' });
    const see = el('button', { type: 'submit', class: 'btn btn-primary' }, icon('calendar', 'icon sm'), 'Ver previsão');
    const form = el('form', { class: 'plan-form', noValidate: true }, courses, order, days,
      el('div', { class: 'plan-row' }, el('div', { class: 'plan-field' }, el('label', { for: 'planMinutes', text: 'Tempo por dia' }), minutes),
        el('div', { class: 'plan-field' }, el('label', { for: 'planStart', text: 'Horário de início' }), start)),
      el('div', { class: 'plan-actions' }, see, current ? el('button', { type: 'button', class: 'btn btn-ghost', text: 'Cancelar', onclick: () => { S.planDraft = null; void renderSmartPlan(); } }) : null),
      status, result);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      see.disabled = true; status.textContent = 'Calculando a previsão…'; result.replaceChildren();
      try {
        const p = await api('workspace/plano/previa', draft);
        status.textContent = '';
        const apply = el('button', { type: 'button', class: 'btn btn-primary' }, icon('check', 'icon sm'), current ? 'Trocar o plano na agenda' : 'Aplicar o plano na agenda');
        apply.addEventListener('click', async () => {
          apply.disabled = true;
          try {
            await api('workspace/plano', { ...draft, confirm: true });
            S.planDraft = null; S.agenda.data = null;
            toast(current ? 'Plano atualizado. As sessões feitas e as que você editou foram mantidas.' : 'Plano aplicado na sua agenda.');
            await Promise.all([renderSmartPlan(), renderAgenda(true)]);
          } catch (error) { status.textContent = error.message; apply.disabled = false; }
        });
        result.replaceChildren(
          el('p', { class: 'plan-forecast' }, el('span', { text: 'Previsão de conclusão' }), el('strong', { text: fullDate(p.forecastOn) }),
            el('small', { text: p.estimated ? 'Previsão estimada' : 'Previsão pelas durações cadastradas' })),
          el('p', { class: 'muted', text: p.blocks + ' sessões em ' + p.sessions + ' dias · ' + hours(p.totalMinutes) + ' de estudo no total. Ordem do plano: '
            + p.courses.map((c, i) => (i + 1) + '. ' + c.title).join(', ') + '.' }),
          p.notes?.length ? el('ul', { class: 'plan-notes' }, p.notes.map(n => el('li', { text: n }))) : null,
          el('ol', { class: 'plan-first' }, p.first.map(b => el('li', {}, el('time', { text: shortDay(b.day) + ' · ' + hm(b.start) }), el('span', { text: b.title + ' · ' + b.minutes + ' min' })))),
          el('p', { class: 'cert-foot' }, icon('info', 'icon sm'), el('span', { text: 'As aulas usam a duração cadastrada; a atividade prática usa o restante da carga horária do módulo; exercícios e revisões têm 15 minutos estimados. O plano não marca nada no horário dos compromissos que você já tem.' })),
          el('div', { class: 'plan-actions' }, apply));
      } catch (error) { status.textContent = error.message; }
      finally { see.disabled = false; }
    });
    return form;
  }
  async function renderSmartPlan() {
    const box = $('smartPlan'), epoch = S.epoch;
    if (!box) return;
    if (!S.plan) box.replaceChildren(el('div', { class: 'skeleton' }));
    let d;
    try { d = await loadPlan(); } catch (error) {
      if (epoch === S.epoch) box.replaceChildren(el('p', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: 'Não foi possível carregar o plano de estudos. ' + error.message })));
      return;
    }
    if (epoch !== S.epoch || S.route.view !== 'agenda') return;
    const head = (title, sub) => el('div', { class: 'plan-head' }, el('div', {}, el('h2', { id: 'smartPlanTitle', text: title }), sub ? el('p', { class: 'muted', text: sub }) : null));
    if (!d.options.length) { box.replaceChildren(head('Plano de estudos', 'Quando você tiver um curso, o plano monta as sessões na sua agenda.')); return; }
    const p = d.plan;
    if (!p) {
      box.replaceChildren(head('Monte seu plano de estudos', 'Escolha os cursos, os dias e o tempo por dia. O plano distribui aulas, atividades, exercícios e revisões na sua agenda e mostra a previsão de conclusão.'),
        S.planDraft ? planForm(d, null) : el('div', { class: 'plan-actions' }, el('button', { type: 'button', class: 'btn btn-primary', onclick: () => { S.planDraft = null; box.replaceChildren(head('Monte seu plano de estudos'), planForm(d, null)); } }, icon('plus', 'icon sm'), 'Montar meu plano')));
      return;
    }
    if (S.planDraft) { box.replaceChildren(head('Mudar a disponibilidade', 'A nova previsão aparece antes de qualquer mudança na agenda.'), planForm(d, p)); return; }
    const pct = p.sessions.total ? Math.round(p.sessions.done * 100 / p.sessions.total) : 0;
    const nodes = [head('Seu plano de estudos', p.courses.map(c => c.title).join(' · ')),
      el('div', { class: 'plan-stats' },
        el('p', {}, el('span', { text: 'Previsão de conclusão' }), el('strong', { text: fullDate(p.forecastOn) }), el('small', { text: p.estimated ? 'estimada' : 'pelas durações cadastradas' })),
        el('p', {}, el('span', { text: 'Disponibilidade' }), el('strong', { text: p.weekdays.map(i => DOW[i]).join(', ') }), el('small', { text: p.minutesPerDay + ' min por dia, a partir das ' + hm(p.startMinute) })),
        el('p', {}, el('span', { text: 'Sessões feitas' }), el('strong', { text: p.sessions.done + ' de ' + p.sessions.total }), progressBar(pct, pct === 100, 'Sessões feitas do plano')))];
    if (p.missed.sessions) {
      const ok = el('button', { type: 'button', class: 'btn btn-primary' }, icon('check', 'icon sm'), 'Aprovar o novo cronograma');
      const msg = el('p', { class: 'form-status', role: 'status' });
      ok.addEventListener('click', async () => {
        ok.disabled = true;
        try {
          const r = await api('workspace/plano/ajuste', { confirm: true });
          S.agenda.data = null;
          toast('Cronograma ajustado. Nova previsão: ' + fullDate(r.forecastOn) + '.');
          await Promise.all([renderSmartPlan(), renderAgenda(true)]);
        } catch (error) { msg.textContent = error.message; ok.disabled = false; }
      });
      nodes.push(el('div', { class: 'plan-alert', role: 'group', 'aria-label': 'Ajuste do plano' },
        icon('alert', 'icon sm'),
        el('div', {}, el('strong', { text: 'Você perdeu ' + p.missed.sessions + (p.missed.sessions === 1 ? ' sessão' : ' sessões') + ' (' + p.missed.minutes + ' min).' }),
          el('p', { text: p.suggestion ? 'Se remarcarmos o que ficou para trás a partir de hoje, a nova previsão é ' + fullDate(p.suggestion.forecastOn) + ' (antes: ' + fullDate(p.forecastOn) + '). Nada que você concluiu volta para a agenda, e as sessões que você editou ficam como estão.' : 'Não foi possível calcular a nova previsão agora.' }),
          el('div', { class: 'plan-actions' }, p.suggestion ? ok : null), msg)));
    }
    const list = (items, label) => items.length ? el('div', {}, el('h3', { text: label }), el('ul', { class: 'plan-next' }, items.map(b => el('li', {},
      el('time', { text: (b.day ? shortDay(b.day) + ' · ' : '') + hm(b.start) }), el('span', { text: b.title }), el('small', { text: b.minutes + ' min' }))))) : null;
    nodes.push(el('div', { class: 'plan-lists' }, list(p.sessions.today, 'Hoje'), list(p.sessions.next.filter(b => !p.sessions.today.some(t => t.id === b.id)).slice(0, 4), 'Próximas sessões')));
    nodes.push(el('div', { class: 'plan-actions' },
      el('button', { type: 'button', class: 'btn btn-dark', onclick: () => { S.planDraft = { courses: p.courses.map(c => c.slug), weekdays: p.weekdays, minutesPerDay: p.minutesPerDay, startMinute: p.startMinute }; void renderSmartPlan(); } }, icon('sliders', 'icon sm'), 'Mudar disponibilidade'),
      el('button', { type: 'button', class: 'btn btn-ghost', onclick: event => {
        // Confirmação no próprio cartão: diz o que sai e o que fica antes de encerrar.
        const bar = event.currentTarget.parentElement;
        const yes = el('button', { type: 'button', class: 'btn btn-primary', text: 'Encerrar o plano' });
        yes.addEventListener('click', async () => {
          yes.disabled = true;
          try { await api('workspace/plano/encerrar', {}); S.agenda.data = null; toast('Plano encerrado.'); await Promise.all([renderSmartPlan(), renderAgenda(true)]); }
          catch (error) { toast(error.message); yes.disabled = false; }
        });
        bar.replaceChildren(el('p', { class: 'muted', text: 'As sessões futuras ainda não feitas saem da agenda; as feitas e as que você editou ficam.' }), yes,
          el('button', { type: 'button', class: 'btn btn-ghost', text: 'Manter o plano', onclick: () => void renderSmartPlan() }));
        yes.focus();
      } }, 'Encerrar plano')));
    box.replaceChildren(...nodes.filter(Boolean));
  }

  // ---------- Biblioteca de materiais (prioridade 13) ----------
  // A lista vem do servidor só com os cursos de matrícula ativa; cada download é conferido de novo no servidor.
  function loadLibrary(fresh = false) {
    if (S.library && !fresh) return Promise.resolve(S.library);
    if (!S.libraryLoading) S.libraryLoading = api('biblioteca').then(d => (S.library = d)).finally(() => { S.libraryLoading = null; });
    return S.libraryLoading;
  }
  const fileSize = n => n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const FORMAT_ICON = { XLSX: 'spreadsheet', CSV: 'spreadsheet', DOCX: 'file', PDF: 'file', PPTX: 'template', TXT: 'file' };
  function materialRow(m, { showCourse = true } = {}) {
    const where = [showCourse ? m.course : null, m.module, m.lesson ? 'Aula: ' + m.lesson : null].filter(Boolean).join(' · ');
    return el('li', { class: 'mat-item' },
      el('span', { class: 'file-ico', 'aria-hidden': 'true' }, icon(FORMAT_ICON[m.format] || 'file')),
      el('div', { class: 'mat-body' },
        el('p', { class: 'mat-kind', text: m.kindLabel }),
        el('h3', { text: m.title }),
        el('p', { class: 'mat-desc', text: m.description }),
        el('p', { class: 'mat-meta', text: [where, m.format + ' · ' + fileSize(m.size), 'Versão ' + m.version].filter(Boolean).join(' · ') })),
      el('a', { class: 'btn btn-dark sm', href: m.url, download: '', 'aria-label': 'Baixar ' + m.title + ' (' + m.format + ', ' + fileSize(m.size) + ')' }, icon('download', 'icon sm'), 'Baixar'));
  }
  async function renderLibrary() {
    const list = $('libraryView'), epoch = S.epoch;
    if (!S.library) list.replaceChildren(el('li', { class: 'skeleton' }));
    let d;
    try { d = await loadLibrary(true); } catch (error) {
      if (epoch === S.epoch) list.replaceChildren(el('li', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: 'Não foi possível carregar a biblioteca. ' + error.message }),
        el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Tentar de novo', onclick: () => renderLibrary() })));
      return;
    }
    if (epoch !== S.epoch || S.route.view !== 'materiais') return;
    const course = $('matCourse'), module = $('matModule'), lesson = $('matLesson'), format = $('matFormat'), kind = $('matKind'), q = $('matQ');
    const fill = (sel, items, all) => { const keep = sel.value; sel.replaceChildren(el('option', { value: '', text: all }), ...items.map(([v, t]) => el('option', { value: v, text: t }))); sel.value = items.some(([v]) => v === keep) ? keep : ''; };
    fill(course, d.courses.map(c => [c.slug, c.title]), 'Todos os cursos');
    if (S.route.slug && d.courses.some(c => c.slug === S.route.slug) && !course.dataset.touched) course.value = S.route.slug;
    fill(format, [...new Set(d.items.map(i => i.format))].sort().map(f => [f, f]), 'Todos os formatos');
    fill(kind, [...new Map(d.items.map(i => [i.kind, i.kindLabel]))].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')), 'Todos os tipos');
    const fold = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const syncModules = () => {
      const c = d.courses.find(x => x.slug === course.value);
      fill(module, c ? c.modules.map(m => [m.id, m.title]) : [], 'Todos os módulos');
      module.disabled = !c;
      const m = c?.modules.find(x => x.id === module.value);
      fill(lesson, m ? m.lessons.map(l => [l.id, l.title]) : [], 'Todas as aulas');
      lesson.disabled = !m;
    };
    const apply = () => {
      const words = fold(q.value.trim()).split(/\s+/).filter(Boolean);
      const shown = d.items.filter(i => (!course.value || i.slug === course.value) && (!module.value || i.moduleId === module.value)
        && (!lesson.value || i.lessonId === lesson.value || (i.moduleId === module.value && !i.lessonId)) && (!format.value || i.format === format.value)
        && (!kind.value || i.kind === kind.value) && words.every(w => fold(i.title + ' ' + i.description + ' ' + i.kindLabel).includes(w)));
      $('matCount').textContent = !d.items.length ? '' : shown.length === d.items.length ? d.items.length + (d.items.length === 1 ? ' material' : ' materiais') + ' nos seus cursos.'
        : shown.length + ' de ' + d.items.length + ' materiais com estes filtros.';
      if (!d.items.length) {
        list.replaceChildren(el('li', { class: 'empty' }, el('strong', { text: 'Nenhum material disponível ainda' }),
          el('span', { text: 'Os materiais aparecem aqui quando você tem matrícula ativa em um curso.' }), el('a', { class: 'btn btn-primary', href: '/cursos', text: 'Conheça os cursos' })));
        return;
      }
      list.replaceChildren(...(shown.length ? shown.map(m => materialRow(m)) : [el('li', { class: 'empty' }, el('strong', { text: 'Nenhum material com estes filtros' }),
        el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Limpar filtros', onclick: () => { $('matFilters').reset(); course.dataset.touched = '1'; syncModules(); apply(); } }))]));
    };
    syncModules();
    if (!$('matFilters').dataset.bound) {
      $('matFilters').dataset.bound = '1';
      course.addEventListener('change', () => { course.dataset.touched = '1'; module.value = ''; lesson.value = ''; syncModules(); apply(); });
      module.addEventListener('change', () => { lesson.value = ''; syncModules(); apply(); });
      for (const x of [lesson, format, kind]) x.addEventListener('change', apply);
      q.addEventListener('input', apply);
      $('matFilters').addEventListener('submit', event => event.preventDefault());
      $('matFilters').addEventListener('reset', () => setTimeout(() => { course.dataset.touched = '1'; syncModules(); apply(); }));
    }
    apply();
  }

  // ---------- Evolução: pontos, níveis e conquistas (prioridade 14) ----------
  const ptsLabel = v => v.toLocaleString('pt-BR') + (v === 1 ? ' ponto' : ' pontos');
  const dayBR = s => new Date(s * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });
  // Extrato: os dez mais recentes; o restante abre no mesmo lugar.
  function ledger(items) {
    const row = h => el('li', {}, el('span', {}, el('strong', { text: h.what }), el('small', { text: h.kind === 'dia' ? h.detail : h.detail + ' · ' + dayBR(h.at) })),
      el('b', { text: '+' + h.points }));
    const list = el('ul', { class: 'evo-ledger' }, items.slice(0, 10).map(row));
    if (items.length <= 10) return list;
    const more = el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Mostrar os ' + items.length + ' registros recentes' });
    more.addEventListener('click', () => { list.append(...items.slice(10).map(row)); more.remove(); list.children[10]?.querySelector('strong')?.setAttribute('tabindex', '-1'); list.children[10]?.querySelector('strong')?.focus(); });
    return el('div', {}, list, more);
  }
  async function renderEvolution() {
    const box = $('evolutionView'), epoch = S.epoch;
    if (!S.evolution) box.replaceChildren(el('div', { class: 'skeleton hero-skeleton' }));
    let d;
    try { d = S.evolution = await api('evolucao'); } catch (error) {
      if (epoch === S.epoch) box.replaceChildren(el('div', { class: 'notice err', role: 'status' }, icon('alert'), el('span', { text: 'Não foi possível carregar a sua evolução. ' + error.message }),
        el('button', { type: 'button', class: 'btn btn-ghost sm', text: 'Tentar de novo', onclick: () => renderEvolution() })));
      return;
    }
    if (epoch !== S.epoch || S.route.view !== 'evolucao') return;
    const L = d.level;
    // Escada de níveis: cada degrau mostra o nome e o limite; o atual é preenchido até o progresso.
    const ladder = el('ol', { class: 'evo-ladder', 'aria-label': 'Níveis da NeXo' }, d.levels.map((l, i) => {
      const state = i + 1 < L.number ? 'done' : i + 1 === L.number ? 'current' : 'next';
      const seg = el('span', { class: 'evo-seg', 'aria-hidden': 'true' }, el('span'));
      seg.firstChild.style.width = (state === 'done' ? 100 : state === 'current' ? (L.next ? L.progress : 100) : 0) + '%';
      return el('li', { 'data-state': state }, seg, el('strong', { text: l.name }), el('small', { text: 'a partir de ' + ptsLabel(l.min) }),
        el('span', { class: 'sr-only', text: state === 'current' ? 'Nível atual' : state === 'done' ? 'Nível alcançado' : 'Próximo nível' }));
    }));
    const hero = el('div', { class: 'hero evo-hero' },
      el('img', { class: 'hero-art', src: '/assets/images/app/hero-n-laranja.webp', srcset: '/assets/images/app/hero-n-laranja-720.webp 720w, /assets/images/app/hero-n-laranja.webp 1200w',
        sizes: '(max-width: 720px) 100vw, 70vw', alt: '', width: 1200, height: 560 }),
      el('p', { class: 'eyebrow', text: 'Minha evolução' }),
      el('h1', { class: 'display', id: 'evoTitulo' }, el('span', { class: 'evo-num', text: 'Nível ' + L.number }), el('span', { class: 'evo-name', text: L.name })),
      el('p', { class: 'lead', text: ptsLabel(d.points) + ' de estudo. ' + (L.next ? 'Faltam ' + ptsLabel(L.next.missing) + ' para o nível ' + L.next.number + ', ' + L.next.name + '.' : 'Você chegou ao nível mais alto da NeXo.') }),
      L.next ? el('div', { class: 'evo-next' }, progressBar(L.progress, false, 'Progresso para o nível ' + L.next.number), el('span', { text: L.progress + '%' })) : null);
    const badges = el('ul', { class: 'evo-badges' }, d.achievements.map(a => el('li', { class: 'evo-badge', 'data-state': a.unlocked ? 'unlocked' : 'locked' },
      el('span', { class: 'evo-medal', 'aria-hidden': 'true' }, icon(a.unlocked ? a.icon : 'lock')),
      el('div', { class: 'evo-badge-body' }, el('h3', { text: a.title }), el('p', { class: 'evo-rule', text: a.rule }),
        a.unlocked ? el('p', { class: 'evo-when' }, icon('check', 'icon sm'), 'Conquistada em ' + dayBR(a.unlockedAt) + (a.evidence ? ' · ' + a.evidence : ''))
          : a.progress ? el('div', { class: 'evo-prog' }, progressBar(Math.floor(a.progress.current * 100 / a.progress.target), false, 'Andamento de ' + a.title),
            el('span', { text: a.progress.current + ' de ' + a.progress.target }))
          : el('p', { class: 'evo-when locked', text: 'Ainda não conquistada' })))));
    const r = d.rules;
    const rules = el('ul', { class: 'evo-rules' }, [['play', 'Aula concluída', r.lesson], ['checklist', 'Atividade prática concluída', r.activity],
      ['target', 'Exercícios do módulo enviados, uma vez por módulo', r.quiz], ['calendar', 'Dia de estudo', r.day]].map(([ico, label, value]) =>
      el('li', {}, el('span', { class: 'evo-rule-ico', 'aria-hidden': 'true' }, icon(ico, 'icon sm')), el('span', { text: label }), el('strong', { text: '+' + value }))));
    const done = d.achievements.filter(a => a.unlocked).sort((a, b) => b.unlockedAt - a.unlockedAt);
    const history = el('div', { class: 'evo-history' },
      el('section', { 'aria-labelledby': 'evoConq' }, el('h2', { id: 'evoConq', text: 'Histórico de conquistas' }),
        done.length ? el('ol', { class: 'evo-timeline' }, done.map(a => el('li', {}, el('time', { text: dayBR(a.unlockedAt) }), el('strong', { text: a.title }), el('span', { text: a.rule }))))
          : el('p', { class: 'muted', text: 'Conclua a primeira aula para ganhar a conquista Primeiro passo.' })),
      el('section', { 'aria-labelledby': 'evoPts' }, el('h2', { id: 'evoPts', text: 'Pontos recentes' }),
        d.history.length ? ledger(d.history) : el('p', { class: 'muted', text: 'Nenhum ponto ainda. Os pontos aparecem aqui assim que você estudar.' })));
    box.replaceChildren(hero, ladder,
      el('div', { class: 'section-head' }, el('h2', { text: 'Conquistas' }), el('small', { class: 'muted', text: done.length + ' de ' + d.achievements.length })), badges,
      el('div', { class: 'evo-grid' },
        el('section', { class: 'card evo-how', 'aria-labelledby': 'evoHow' }, el('h2', { id: 'evoHow', text: 'Como ganhar pontos' }), rules,
          el('p', { class: 'cert-foot' }, icon('info', 'icon sm'), el('span', { text: 'Notas não dão pontos e os pontos não mudam certificados. Rever uma aula ou refazer exercícios não soma de novo. Dia de estudo: concluir algo ou estudar pelo menos ' + Math.ceil(r.dayMinSeconds / 60) + (Math.ceil(r.dayMinSeconds / 60) === 1 ? ' minuto' : ' minutos') + ' no dia.' }))),
        history));
    const fresh = d.achievements.filter(a => a.fresh);
    if (fresh.length) toast((fresh.length === 1 ? 'Nova conquista: ' : 'Novas conquistas: ') + fresh.map(a => a.title).join(', ') + '.');
  }
  // Conquista nova ao concluir aula, atividade ou exercícios: aviso discreto, sem sair da sala de aula.
  addEventListener('nexo:progresso', () => {
    if (!S.on) return;
    api('evolucao').then(d => {
      S.evolution = d;
      const fresh = d.achievements.filter(a => a.fresh);
      if (fresh.length) toast((fresh.length === 1 ? 'Nova conquista: ' : 'Novas conquistas: ') + fresh.map(a => a.title).join(', ') + '. Veja em Evolução.');
    }).catch(() => {});
  });

  // ---------- Busca do topo ----------
  let searchTimer, searchSeq = 0;
  function closeResults() {
    const pop = $('searchResults');
    if (!pop || pop.hidden) return;
    pop.hidden = true;
    $('searchStatus').textContent = '';
  }
  function showResults(items, q) {
    const pop = $('searchResults');
    const only = S.route.view === 'exercicios' && S.route.slug ? items.filter(x => x.slug === S.route.slug) : items;
    pop.replaceChildren(...(only.length ? only.map(x => {
      const a = el('a', { href: x.kind === 'course' ? '#curso/' + x.slug + '/apresentacao' : lessonHref(x.slug, x.itemId) },
        el('span', { text: x.title }), el('small', { text: x.kind === 'course' ? 'Curso' : shortTitle(x.courseTitle) + ' · ' + x.module }));
      a.addEventListener('click', () => { closeResults(); $('topSearchInput').value = ''; });
      return a;
    }) : [el('p', { text: 'Nenhuma aula encontrada para “' + q + '”.' })]));
    pop.hidden = false;
    $('searchStatus').textContent = only.length ? only.length + (only.length === 1 ? ' resultado. Use a seta para baixo para escolher.' : ' resultados. Use a seta para baixo para escolher.') : 'Nenhum resultado.';
  }
  $('topSearchInput').addEventListener('input', () => {
    const input = $('topSearchInput');
    if ($('topSearch').dataset.mode === 'library') { S.lib.q = input.value; applyLibrary(); return; }
    clearTimeout(searchTimer);
    const q = input.value.trim();
    if (q.length < 2 || !S.on) { closeResults(); return; }
    searchTimer = setTimeout(async () => {
      const seq = ++searchSeq;
      try { const { items } = await api('workspace/search?q=' + encodeURIComponent(q)); if (seq === searchSeq) showResults(items, q); }
      catch { if (seq === searchSeq) showResults([], q); }
    }, 220);
  });
  $('topSearchInput').addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' && !$('searchResults').hidden) { event.preventDefault(); $('searchResults').querySelector('a')?.focus(); }
  });
  $('searchResults').addEventListener('keydown', event => {
    const links = [...$('searchResults').querySelectorAll('a')], i = links.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') { event.preventDefault(); links[Math.min(links.length - 1, i + 1)]?.focus(); }
    if (event.key === 'ArrowUp') { event.preventDefault(); if (i <= 0) $('topSearchInput').focus(); else links[i - 1].focus(); }
  });
  $('topSearch').addEventListener('submit', event => {
    event.preventDefault();
    const first = $('searchResults').hidden ? null : $('searchResults').querySelector('a');
    if (first) first.click();
  });
  $('searchToggle')?.addEventListener('click', () => {
    const open = !body.classList.contains('search-open');
    body.classList.toggle('search-open', open);
    $('searchToggle').setAttribute('aria-expanded', String(open));
    if (open) $('topSearchInput').focus();
  });

  // ---------- Mensagens não lidas (sino do topo) ----------
  // Soma as mensagens da central e os avisos da equipe. Com algo não lido, o sino fica vermelho e pisca por alguns
  // segundos quando a contagem aumenta (pedido de 19/12/2026); com movimento reduzido no sistema, só fica vermelho.
  const unread = { mail: 0, notices: 0, shown: 0 };
  function bell() {
    const n = unread.mail + unread.notices, link = $('bellLink');
    $('bellDot').hidden = n <= 0;
    link.classList.toggle('alert', n > 0);
    link.setAttribute('aria-label', n > 0 ? 'Mensagens: ' + n + (n === 1 ? ' não lida' : ' não lidas') : 'Mensagens');
    if (n > unread.shown) { link.classList.remove('blink'); void link.offsetWidth; link.classList.add('blink'); }
    unread.shown = n;
  }
  $('bellLink').addEventListener('animationend', () => $('bellLink').classList.remove('blink'));
  addEventListener('nexo:nao-lidas', event => { unread.mail = Number(event.detail) || 0; bell(); });
  addEventListener('nexo:avisos', event => { unread.notices = Number(event.detail) || 0; bell(); });

  // ---------- Tempo de estudo ----------
  // Conta o tempo com a página visível na sala de aula, nos exercícios ou nas anotações, com interação recente
  // (ou vídeo em reprodução). Envia blocos de até 5 minutos; o servidor nunca soma mais que o tempo decorrido.
  const STUDY_VIEWS = new Set(['player', 'exercicios', 'anotacoes']);
  for (const type of ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart']) addEventListener(type, () => { S.lastActive = Date.now(); }, { passive: true, capture: true });
  function playing(on) { S.playing = !!on; S.lastActive = Date.now(); }
  async function flushTime(keepalive = false) {
    const seconds = Math.min(300, Math.floor(S.pending));
    if (seconds < 1 || !S.on) return;
    S.pending -= seconds;
    try {
      const r = await api('workspace/time', { seconds }, { keepalive });
      if (S.ws) { const d = S.ws.week.find(x => x.day === r.day); if (d) d.seconds = r.seconds; }
    } catch { S.pending += seconds; }
  }
  setInterval(() => {
    const now = Date.now(), elapsed = (now - S.lastTick) / 1000;
    S.lastTick = now;
    if (!S.on || document.visibilityState !== 'visible' || !STUDY_VIEWS.has(S.route.view)) return;
    if (!S.playing && now - S.lastActive > 5 * 60 * 1000) return;
    S.pending += Math.min(elapsed, 20);
    if (S.pending >= 60) void flushTime();
  }, 15000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void flushTime(true); S.lastTick = Date.now(); });

  // ---------- Ciclo da sessão ----------
  async function start(me) {
    const epoch = ++S.epoch;
    S.on = true; S.me = me;
    if (S.route.view === 'inicio') renderHome();
    try {
      const [fav, ws] = await Promise.all([api('favorites').catch(() => ({ items: [] })), api('workspace')]);
      if (epoch !== S.epoch) return;
      setFavs(fav.items || []);
      S.ws = ws;
    } catch { if (epoch !== S.epoch) return; }
    renderView();
    if (S.route.anchor) $(S.route.anchor)?.scrollIntoView({ block: 'start' });
    loadPaths().then(() => { if (epoch === S.epoch && S.route.view === 'inicio') renderNext(); }).catch(() => {});
  }
  function clear() {
    S.epoch++;
    S.on = false; S.me = null; S.ws = null; S.paths = null; S.evolution = null; S.library = null; S.libraryLoading = null; S.plan = null; S.planDraft = null; S.agenda = { day: null, data: null }; S.pending = 0;
    S.study.clear(); S.fav.clear();
    for (const id of ['nextLesson', 'goalRing', 'goalDays', 'homeCourses', 'homeAgenda', 'pathsView', 'weekCard', 'dayDetail', 'notesView', 'exercisesView',
      'certStats', 'certProgress', 'savedLessons', 'favLessonList', 'libFilters']) $(id)?.replaceChildren();
    $('miniPlayer').hidden = true;
    $('goalNote').textContent = '';
    topExtra(null);
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
  }
  addEventListener('nexo:cursos', () => {
    applyLibrary();
    if (S.route.view === 'inicio') { renderHomeCourses(); renderNext(); }
    if (S.route.view === 'cursos') renderMini();
    if (S.route.view === 'certificados') renderCertificates();
    if (S.route.view === 'exercicios' && !S.route.module) void renderExercises();
  });
  addEventListener('nexo:certificados-lista', renderCertificates);
  addEventListener('nexo:progresso', () => { S.study.clear(); if (S.on) refreshWs(); });

  globalThis.nexoAva = {
    start, clear, toggleFavorite, toggleMark, hasMark, crumbs, topExtra, playing, refresh: refreshWs,
    ui: { el, icon, api, clock, pad, fold, toast, media, saveFile, noteBody, noteEditor, notesList, lessonMedia, transcriptPanel, materialsPanel, tabs, lessonFrom, shortTitle, popMenu, lessonHref, progressBar, loadLibrary }
  };
  route();
})();
