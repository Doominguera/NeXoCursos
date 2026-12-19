// NeXo Cursos — Administração (referência "NeXo Administrativo — 10 telas"): acesso, menu lateral com as dez telas,
// seções de cada tela, busca do painel, pendências, ajuda e os painéis básicos do formato anterior (contas, matrículas,
// financeiro e planos). A permissão de cada operação é conferida no servidor; a interface só esconde o que o perfil
// da pessoa não inclui.
const $ = id => document.getElementById(id);
async function api(path, body, method = 'POST') {
  const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
    ...(body === undefined ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  if (r.status === 401) { toLogin(); throw Error('Sessão encerrada. Entre novamente.'); }
  if (!r.headers.get('content-type')?.includes('application/json')) throw Error('API indisponível');
  const d = await r.json();
  if (!r.ok) throw Object.assign(Error(d.error || 'Operação indisponível'), { status: r.status, data: d });
  return d;
}
globalThis.nexoAdminApi = api;
const say = (text, kind = '') => { $('status').textContent = text; $('status').dataset.kind = kind; };
function toLogin() {
  location.replace('/entrar?next=' + encodeURIComponent('/gestao' + (location.hash || '')));
}

// ---------- Telas e seções ----------
// [chave da seção, rótulo]. A primeira seção é a própria tela (endereço #tela); as demais, #tela/seção.
// res: recurso conferido no servidor para consultar a tela (null: qualquer pessoa da equipe com perfil).
const SCREENS = {
  'visao-geral': { title: 'Visão geral', kicker: 'today', res: null, art: 'n', tabs: [['', 'Indicadores'], ['crm', 'CRM e relacionamento', 'vendas']] },
  alunos: { title: 'Alunos e matrículas', kicker: 'Gestão de acesso', res: 'alunos', crumb: 'Alunos',
    tabs: [['', 'Alunos e matrículas'], ['contas', 'Contas e sessões'], ['matriculas', 'Matrículas e atividades']] },
  cursos: { title: 'Catálogo de cursos', kicker: 'Gestão de conteúdo', res: 'cursos', crumb: 'Cursos',
    tabs: [['', 'Catálogo'], ['pagina', 'Página e oferta'], ['imagens', 'Imagens'], ['combos', 'Combos'], ['cupons', 'Cupons e preços'], ['opinioes', 'Avaliações dos alunos'], ['previa', 'Prévia de avaliações (IA)']] },
  aulas: { title: 'Editor de aula', kicker: 'Gestão de conteúdo', res: 'aulas', crumb: 'Aulas', tabs: [['', 'Editor de aula'], ['situacao', 'Situação dos cursos'], ['biblioteca', 'Biblioteca de materiais'], ['webbook', 'WebBooks'], ['tutor', 'NeXo Tutor']] },
  trilhas: { title: 'Trilhas de aprendizagem', kicker: 'Editor de trilhas', res: 'cursos', crumb: 'Trilhas', art: 'trilha', tabs: [['', 'Trilhas']] },
  avaliacoes: { title: 'Avaliações e exercícios', kicker: 'Avaliações', res: 'avaliacoes', crumb: 'Avaliações', art: 'exercicio', tabs: [['', 'Exercícios e avaliação final'], ['evolucao', 'Pontos, níveis e conquistas']] },
  vendas: { title: 'Vendas e pedidos', kicker: 'Financeiro', res: 'vendas', crumb: 'Vendas',
    tabs: [['', 'Pedidos'], ['painel', 'Painel comercial'], ['pix', 'Pix e conciliação'], ['modalidades', 'Modalidades'], ['funil', 'Funil'], ['carrinhos', 'Carrinhos e lembretes'], ['financeiro', 'Financeiro'], ['simulador', 'Simulador']] },
  certificados: { title: 'Certificados', kicker: 'Emissão e validação', res: 'certificados', art: 'conquistas', tabs: [['', 'Fila de emissão'], ['emitidos', 'Emitidos e revogados'], ['trilhas', 'Certificados de trilha']] },
  atendimento: { title: 'Central de atendimento', kicker: 'Suporte ao aluno', res: 'atendimento', crumb: 'Atendimento',
    tabs: [['', 'Chamados'], ['fila', 'Fila e prazos'], ['comunicacao', 'Comunicação'], ['avisos', 'Avisos no AVA'], ['emails', 'Modelos de e-mail'], ['assinaturas', 'Assinaturas de e-mail'], ['recados', 'Recados e ofertas'], ['automacoes', 'Automações de e-mail']] },
  // Central de Relatórios: aberta a quem tem perfil; cada relatório confere a permissão no servidor.
  relatorios: { title: 'Relatórios e exportações', kicker: 'Análise de dados', res: null, crumb: 'Relatórios', tabs: [['', 'Central de relatórios']] },
  equipe: { title: 'Equipe e acessos', kicker: 'Administração da plataforma', res: 'equipe',
    tabs: [['', 'Membros'], ['perfis', 'Perfis e permissões'], ['convites', 'Convites'], ['auditoria', 'Auditoria']] },
  configuracoes: { title: 'Configurações', kicker: 'Sistema', res: 'full', tabs: [['', 'Configurações']] }
};
// Endereços da versão anterior continuam levando à seção certa.
const ALIASES = { overview: 'visao-geral', ofertas: 'cursos/pagina', 'cursos-ofertas': 'cursos/pagina', combosAdmin: 'cursos/combos', combos: 'cursos/combos',
  commerce: 'cursos/cupons', cupons: 'cursos/cupons', imagens: 'cursos/imagens', 'conteudo-cursos': 'aulas/situacao', academic: 'aulas/situacao',
  pedidos: 'vendas/pix', funil: 'vendas/funil', financeiro: 'vendas/financeiro', simulador: 'vendas/simulador', matriculas: 'alunos/matriculas',
  commDesk: 'atendimento/comunicacao', comunicacao: 'atendimento/comunicacao', suporte: 'atendimento/fila', outbox: 'configuracoes', exportacoes: 'relatorios' };
const DEFAULT = 'visao-geral';
// #tela[/seção-ou-item][/item][?filtros]
function routeOf() {
  let raw = decodeURIComponent(location.hash.slice(1));
  const qi = raw.indexOf('?');
  const query = new URLSearchParams(qi >= 0 ? raw.slice(qi + 1) : '');
  raw = qi >= 0 ? raw.slice(0, qi) : raw;
  if (ALIASES[raw]) raw = ALIASES[raw];
  const [screen, second = '', ...rest] = raw.split('/');
  if (!SCREENS[screen]) return { screen: DEFAULT, tab: '', item: '', rest: [], query, key: DEFAULT };
  const tabs = SCREENS[screen].tabs.map(t => t[0]);
  const tab = tabs.includes(second) ? second : '';
  const item = tab ? (rest[0] || '') : second;
  return { screen, tab, item, rest: tab ? rest.slice(1) : rest, query, key: tab ? screen + '/' + tab : screen };
}
let active = null, current = null, pendingRoute = null, me = null;
const panels = () => document.querySelectorAll('.admin-panel');
const homeActions = new Map();
const canSee = (res) => !me || res === null || (res === 'full' ? me.full : me.full || !!me.permissions?.[res]?.includes('consultar'));
const tabAllowed = (screen, tab) => { const t = SCREENS[screen].tabs.find(x => x[0] === tab); return canSee(t?.[2] ?? SCREENS[screen].res); };
const todayLabel = () => {
  const t = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
  return t.charAt(0).toUpperCase() + t.slice(1);
};

// Cabeçalho da tela: as telas novas ajustam título, selo, migalhas e ações por aqui.
const shell = {
  title(text, badge) { $('panelTitle').textContent = text; $('panelBadge').replaceChildren(...(badge ? [badge] : [])); },
  kicker(text) { $('panelKicker').textContent = text || ''; $('panelKicker').hidden = !text; },
  lead(text) { $('panelLead').textContent = text || ''; $('panelLead').hidden = !text; },
  art(kind) { $('screenHead').dataset.art = kind || ''; },
  actions(...nodes) { restoreActions(); $('panelActions').replaceChildren(...nodes.filter(Boolean)); },
  crumbs(list) {
    const items = [['Administração', '#visao-geral', true], ...list];
    $('crumbs').replaceChildren(...items.map(([label, href, home], i) => {
      const li = document.createElement('li');
      if (i === items.length - 1) { li.setAttribute('aria-current', 'page'); li.textContent = label; return li; }
      const a = Object.assign(document.createElement('a'), { href, textContent: label });
      if (home) a.prepend(icon('home', 'icon sm'));
      li.append(a);
      return li;
    }));
  },
  clean(key) { dirty.delete(key || active); },
  dirty(key) { dirty.add(key || active); },
  route: () => current, me: () => me, can: (res, action) => !!me && (me.full || !!me.permissions?.[res]?.includes(action)), api
};
globalThis.nexoShell = shell;
function icon(name, cls = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '/assets/icons/app.svg#' + name);
  svg.append(use);
  return svg;
}
function restoreActions() { for (const [node, parent] of homeActions) parent.prepend(node); homeActions.clear(); }

function show(route, focus = true) {
  const cfg = SCREENS[route.screen];
  const allowed = canSee(cfg.res) && tabAllowed(route.screen, route.tab);
  const key = allowed ? route.key : 'negado';
  const target = document.querySelector('.admin-panel[data-panel="' + key + '"]');
  restoreActions();
  for (const p of panels()) p.hidden = p !== target;
  for (const a of document.querySelectorAll('[data-route]')) {
    if (a.dataset.route === route.screen) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const tabLabel = cfg.tabs.find(t => t[0] === route.tab)?.[1];
  shell.title(cfg.title);
  shell.kicker(cfg.kicker === 'today' ? todayLabel() : cfg.kicker);
  shell.lead('');
  shell.art(cfg.art);
  shell.crumbs([[cfg.crumb || cfg.title, '#' + route.screen], ...(route.tab ? [[tabLabel, '#' + route.key]] : [])]);
  document.title = (route.tab ? tabLabel + ' · ' : '') + cfg.title + ' | Administração | NeXo Cursos';
  // Seções da tela (só as que o perfil pode consultar).
  const tabs = cfg.tabs.filter(t => tabAllowed(route.screen, t[0]));
  $('subtabs').hidden = tabs.length < 2;
  $('subtabs').replaceChildren(...tabs.map(([k, label]) => {
    const a = Object.assign(document.createElement('a'), { href: '#' + route.screen + (k ? '/' + k : ''), textContent: label });
    a.dataset.tab = k;
    if (k === route.tab) a.setAttribute('aria-current', 'page');
    return a;
  }));
  $('panelActions').replaceChildren();
  const actions = allowed && target.querySelector('[data-actions]');
  if (actions) { homeActions.set(actions, actions.parentElement); $('panelActions').append(actions); }
  say('');
  const changed = active !== key;
  active = key; current = route;
  closeDrawer(false);
  closePops();
  if (changed) window.scrollTo(0, 0);
  if (focus && changed) $('panelTitle').focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent('nexo:painel', { detail: { route: key, screen: route.screen, tab: route.tab, item: route.item, query: route.query, rest: route.rest } }));
}

// Alterações não salvas: sair da seção pede confirmação, sem perder nada em silêncio.
const dirty = new Set();
document.addEventListener('input', event => {
  const form = event.target.closest('form');
  if (!form || form.matches('[data-filter], #ordersFilter, #financeFilters, #simForm, #admDialogForm') || event.target.closest('[data-filter]')) return;
  const panel = form.closest('.admin-panel');
  if (panel) dirty.add(panel.dataset.panel);
});
document.addEventListener('submit', event => {
  const panel = event.target.closest?.('.admin-panel');
  if (panel && !event.target.matches('[data-keep-dirty]')) dirty.delete(panel.dataset.panel);
}, true);
addEventListener('beforeunload', event => { if (dirty.size) { event.preventDefault(); event.returnValue = ''; } });
let shown = '';
function navigate() {
  const route = routeOf();
  const full = location.hash;
  if (route.key === active && full === shown) return;
  if (active && route.key !== active && dirty.has(active)) {
    pendingRoute = full;
    history.replaceState(null, '', shown || '#' + active);
    $('leaveDialog').showModal();
    return;
  }
  shown = full;
  show(route);
}
$('leaveStay').onclick = () => { pendingRoute = null; $('leaveDialog').close(); };
$('leaveGo').onclick = () => {
  dirty.delete(active);
  $('leaveDialog').close();
  if (pendingRoute !== null) { location.hash = pendingRoute; pendingRoute = null; }
};
addEventListener('hashchange', navigate);

// ---------- Menu lateral: recolher (preferência guardada), gaveta no celular e conta ----------
const PREF = 'nexo-gestao-menu';
function collapse(on) {
  document.body.dataset.sidebar = on ? 'collapsed' : 'open';
  $('sidebarCollapse').setAttribute('aria-expanded', String(!on));
  $('sidebarCollapse').setAttribute('aria-label', on ? 'Expandir menu' : 'Recolher menu');
  try { localStorage.setItem(PREF, on ? 'collapsed' : 'open'); } catch { /* preferência só nesta visita */ }
}
let stored = 'open';
try { stored = localStorage.getItem(PREF) || 'open'; } catch { /* sem armazenamento */ }
collapse(stored === 'collapsed');
$('sidebarCollapse').onclick = () => collapse(document.body.dataset.sidebar !== 'collapsed');
const mobile = () => matchMedia('(max-width: 960px)').matches;
function openDrawer() {
  document.body.dataset.drawer = 'open';
  $('sidebarBackdrop').hidden = false;
  $('menuOpen').setAttribute('aria-expanded', 'true');
  (document.querySelector('.sidebar-nav a[aria-current="page"]') || document.querySelector('.sidebar-nav a'))?.focus();
}
function closeDrawer(returnFocus = true) {
  if (document.body.dataset.drawer !== 'open') return;
  document.body.dataset.drawer = 'closed';
  $('sidebarBackdrop').hidden = true;
  $('menuOpen').setAttribute('aria-expanded', 'false');
  if (returnFocus) $('menuOpen').focus();
}
$('menuOpen').onclick = openDrawer;
$('sidebarClose').onclick = () => closeDrawer();
$('sidebarBackdrop').onclick = () => closeDrawer();
for (const a of document.querySelectorAll('.sidebar [data-route], .sidebar .brand')) a.addEventListener('click', () => { if (mobile()) closeDrawer(false); });

// Menus suspensos (conta e pendências): Esc ou clique fora fecham.
const POPS = [['accountBtn', 'accountMenu'], ['bellBtn', 'bellMenu']];
function closePops(except) {
  for (const [b, m] of POPS) if (b !== except && !$(m).hidden) { $(m).hidden = true; $(b).setAttribute('aria-expanded', 'false'); }
}
function togglePop(b, m, onOpen) {
  const open = $(m).hidden;
  closePops(b);
  $(m).hidden = !open;
  $(b).setAttribute('aria-expanded', String(open));
  if (open) onOpen?.();
}
$('accountBtn').onclick = () => togglePop('accountBtn', 'accountMenu', () => $('accountMenu').querySelector('a, button')?.focus());
$('bellBtn').onclick = () => togglePop('bellBtn', 'bellMenu', () => void bell(true));
$('accountSettings').onclick = () => closePops();
document.addEventListener('click', event => {
  for (const [b, m] of POPS) if (!$(m).hidden && !$(m).contains(event.target) && !$(b).contains(event.target)) { $(m).hidden = true; $(b).setAttribute('aria-expanded', 'false'); }
  if (!event.target.closest('#topSearch')) closeSearch();
});
addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    const open = POPS.find(([, m]) => !$(m).hidden);
    if (open) { closePops(); $(open[0]).focus(); return; }
    if (!$('searchResults').hidden || document.body.dataset.search === 'open') { closeSearch(true); return; }
    closeDrawer();
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && document.body.dataset.session === 'on') {
    event.preventDefault();
    openSearch();
  }
});

// ---------- Busca do painel (Ctrl K): telas, alunos e cursos ----------
let searchTimer, searchSeq = 0, searchItems = [], searchIndex = -1;
function openSearch() {
  if (mobile()) { document.body.dataset.search = 'open'; $('searchOpen').setAttribute('aria-expanded', 'true'); }
  $('adminSearch').focus();
  $('adminSearch').select();
}
function closeSearch(focusInput = false) {
  $('searchResults').hidden = true;
  $('adminSearch').setAttribute('aria-expanded', 'false');
  $('adminSearch').removeAttribute('aria-activedescendant');
  if (document.body.dataset.search === 'open' && !focusInput) { document.body.dataset.search = ''; $('searchOpen').setAttribute('aria-expanded', 'false'); }
  if (focusInput && document.body.dataset.search === 'open') { document.body.dataset.search = ''; $('searchOpen').setAttribute('aria-expanded', 'false'); $('searchOpen').focus(); }
}
$('searchOpen').onclick = openSearch;
const fold = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function renderSearch(items, text) {
  searchItems = items; searchIndex = -1;
  const box = $('searchResults');
  box.replaceChildren();
  if (!items.length) {
    box.append(Object.assign(document.createElement('p'), { className: 'muted', textContent: text }));
  }
  for (const [i, item] of items.entries()) {
    const a = Object.assign(document.createElement('a'), { href: item.href, id: 'sr-' + i, className: 'search-item' });
    a.setAttribute('role', 'option');
    a.append(icon(item.icon || 'arrow-up-right'), Object.assign(document.createElement('span'), { textContent: item.title }),
      Object.assign(document.createElement('small'), { textContent: item.detail || '' }));
    a.onclick = () => { closeSearch(); $('adminSearch').value = ''; };
    box.append(a);
  }
  box.hidden = false;
  $('adminSearch').setAttribute('aria-expanded', 'true');
  $('searchStatus').textContent = items.length ? items.length + (items.length === 1 ? ' resultado.' : ' resultados.') : text;
}
$('adminSearch').addEventListener('input', () => {
  clearTimeout(searchTimer);
  const q = $('adminSearch').value.trim();
  if (q.length < 2) { closeSearch(); return; }
  const screens = Object.entries(SCREENS).filter(([k, s]) => canSee(s.res) && fold(s.title + ' ' + (s.crumb || '') + ' ' + s.tabs.map(t => t[1]).join(' ')).includes(fold(q)))
    .map(([k, s]) => ({ title: s.title, detail: 'Tela', href: '#' + k, icon: 'grid' }));
  renderSearch(screens, 'Buscando…');
  const seq = ++searchSeq;
  searchTimer = setTimeout(async () => {
    try {
      const { items } = await api('admin/search?q=' + encodeURIComponent(q));
      if (seq !== searchSeq) return;
      renderSearch([...screens, ...items.map(i => ({ ...i, icon: i.kind === 'aluno' ? 'user' : 'library' }))], 'Nada encontrado para "' + q + '".');
    } catch { if (seq === searchSeq) renderSearch(screens, 'Busca indisponível agora.'); }
  }, 250);
});
$('adminSearch').addEventListener('keydown', event => {
  if (!searchItems.length || $('searchResults').hidden) return;
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    searchIndex = (searchIndex + (event.key === 'ArrowDown' ? 1 : -1) + searchItems.length) % searchItems.length;
    for (const [i, a] of [...$('searchResults').querySelectorAll('.search-item')].entries()) a.setAttribute('aria-selected', String(i === searchIndex));
    $('adminSearch').setAttribute('aria-activedescendant', 'sr-' + searchIndex);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    const item = searchItems[Math.max(0, searchIndex)];
    if (item) { location.hash = item.href.slice(1); closeSearch(); $('adminSearch').value = ''; }
  }
});

// ---------- Pendências (sino) e contador do Atendimento ----------
async function bell(render = false) {
  try {
    const { pending } = await api('admin/dashboard?dias=7');
    const total = pending.reduce((n, p) => n + p.count, 0);
    $('bellDot').hidden = !total;
    $('bellBtn').setAttribute('aria-label', total ? 'Pendências: ' + total : 'Pendências: nenhuma');
    const tickets = pending.find(p => p.key === 'chamados');
    $('navSupportCount').hidden = !tickets?.count;
    $('navSupportCount').textContent = tickets?.count || '';
    if (!render) return;
    const items = pending.filter(p => p.count);
    $('bellList').replaceChildren(...(items.length ? items.map(p => {
      const a = Object.assign(document.createElement('a'), { href: p.href, className: 'pop-item' });
      a.append(icon(p.icon || 'dot'), Object.assign(document.createElement('span'), { textContent: p.label }), Object.assign(document.createElement('strong'), { textContent: String(p.count) }));
      a.onclick = () => closePops();
      return a;
    }) : [Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Nenhuma pendência agora.' })]));
  } catch (e) { if (render) $('bellList').replaceChildren(Object.assign(document.createElement('p'), { className: 'muted', textContent: e.message })); }
}
document.addEventListener('nexo:pendencias', () => void bell());
$('helpBtn').onclick = () => $('helpDialog').showModal();
$('helpClose').onclick = () => $('helpDialog').close();

// ---------- Painéis do formato anterior ----------
function locked() {
  globalThis.nexoOverview?.clear();
  globalThis.nexoMail?.clear();
  globalThis.nexoSupport?.clear();
  globalThis.nexoTelas?.clear();
  resetAcademic();
  $('management').hidden = true;
  for (const id of ['courseList', 'studentList', 'enrollmentList', 'financeTotals']) $(id).replaceChildren();
  $('financeStatus').textContent = '';
}
// Sessão perdida no meio do uso (saída em outra aba, revogação ou prazo): limpa a tela e pede nova entrada.
function lost() { locked(); document.body.dataset.session = 'off'; toLogin(); }
const initials = text => (text || 'NeXo').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const maskEmail = email => { const [u = '', d = ''] = String(email || '').split('@'); return u ? (u.slice(0, 2) + '•••@' + d) : ''; };

function studentRow(item) {
  const li = document.createElement('li');
  const who = document.createElement('span');
  who.className = 'who';
  who.append(Object.assign(document.createElement('strong'), { textContent: item.email }));
  const state = item.name ? (item.verified ? 'E-mail confirmado' : 'Aguardando a primeira confirmação de e-mail') : 'Sem senha criada';
  who.append(Object.assign(document.createElement('small'), { textContent: (item.name ? item.name + ' · ' : '') + state + ' · sessões ativas: ' + item.sessions }));
  const revoke = Object.assign(document.createElement('button'), { type: 'button', className: 'ghost small', textContent: 'Encerrar sessões' });
  revoke.disabled = !item.sessions || !shell.can('alunos', 'editar');
  revoke.onclick = async () => {
    revoke.disabled = true;
    try {
      const d = await api('admin/students/sessions', { userId: item.id });
      $('studentsStatus').textContent = 'Sessões encerradas: ' + d.revoked + '. O aluno precisará entrar de novo.';
      await legacy();
    } catch (err) { $('studentsStatus').textContent = err.message; revoke.disabled = false; }
  };
  li.append(who, revoke);
  return li;
}

// Dados dos painéis anteriores: cada parte só carrega se o perfil a inclui; uma falha não derruba as outras.
async function legacy() {
  resetAcademic();
  const parts = [['courses', 'courseList', 'cursos'], ['students', 'studentList', 'alunos'], ['enrollments', 'enrollmentList', 'alunos']];
  for (const [path, id, res] of parts) {
    if (!shell.can(res, 'consultar')) { $(id).replaceChildren(); continue; }
    try {
      const d = await api('admin/' + path);
      academicOptions(path, d.items);
      $(id).replaceChildren(...d.items.map(item => {
        if (path === 'students') return studentRow(item);
        return Object.assign(document.createElement('li'), {
          textContent: path === 'enrollments' ? item.title + ' — aluno ' + item.user_id + ' — versão ' + item.version : item.title });
      }));
    } catch (e) { $(id).replaceChildren(Object.assign(document.createElement('li'), { textContent: e.message })); }
  }
  $('financeTotals').replaceChildren();
  if (!shell.can('vendas', 'consultar')) return;
  try {
    const params = new URLSearchParams();
    for (const [k, v] of new FormData($('financeFilters'))) if (v) params.set(k, v);
    const query = params.size ? '?' + params.toString() : '';
    $('financeExport').href = '/api/v1/admin/finance.csv' + query;
    const { totals } = await api('admin/finance' + query);
    const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
    for (const [label, value] of [['Pedidos', String(totals.orders)], ['Recebimentos', brl.format(totals.received_cents / 100)],
      ['Estornos', brl.format(totals.refunded_cents / 100)], ['Saldo líquido', brl.format(totals.net_cents / 100)]]) {
      $('financeTotals').append(Object.assign(document.createElement('dt'), { textContent: label }),
        Object.assign(document.createElement('dd'), { textContent: value }));
    }
    $('financeStatus').textContent = 'Conciliação interna, sem extrato bancário';
  } catch { $('financeStatus').textContent = 'Indicadores financeiros indisponíveis'; }
}

async function refresh() {
  const session = await api('me');
  if (session.role !== 'admin') throw Error('Acesso restrito');
  try { me = await api('admin/me'); }
  catch (e) { if (e.status === 403) { me = null; throw Object.assign(Error(e.message), { profile: true }); } throw e; }
  $('profileName').textContent = me.name || session.name || 'Equipe NeXo';
  $('profileRole').textContent = me.role || 'Equipe';
  $('profileEmail').textContent = maskEmail(me.email || session.email);
  $('profileInitials').textContent = initials(me.name || session.name || session.email);
  for (const a of document.querySelectorAll('[data-route]')) {
    const cfg = SCREENS[a.dataset.route];
    a.closest('li')?.toggleAttribute('hidden', !canSee(cfg.res));
    if (!a.closest('li')) a.hidden = !canSee(cfg.res);
  }
  $('accountSettings').hidden = !me.full;
  for (const ul of document.querySelectorAll('.nav-list')) ul.hidden = ![...ul.querySelectorAll('li')].some(li => !li.hidden);
  if (canSee('vendas')) globalThis.nexoOverview?.start(session, lost);
  if (canSee('atendimento')) { globalThis.nexoMail?.start(session, lost); globalThis.nexoSupport?.start(session, lost); }
  globalThis.nexoTelas?.start(me);
  // Dados dos painéis anteriores antes de liberar a tela: a sessão só fica "on" com a carga inicial concluída.
  await Promise.all([legacy(), bell()]);
  document.body.dataset.session = 'on';
  $('gate').hidden = true;
  $('management').hidden = false;
}

for (const [id, key] of [['courses', 'title'], ['students', 'email']]) $(id).onsubmit = async e => {
  e.preventDefault();
  try { await api('admin/' + id, { [key]: e.target.elements[key].value }); e.target.reset(); await legacy(); say('Cadastro salvo.', 'success'); }
  catch (err) { say(err.message, 'error'); }
};
$('financeFilters').onsubmit = e => { e.preventDefault(); void legacy(); };
$('logout').onclick = () => window.NEXO_SESSION.logout({ to: '/' });
$('gateLogout').onclick = () => window.NEXO_SESSION.logout({ to: '/' });
$('logoutAll').onclick = () => window.NEXO_SESSION.logout({ all: true, to: '/' });

// ---------- Planos e atividades no formato anterior ----------
const planForm = $('plan'), creditForm = $('credit');
const versions = planForm.elements.versionId, enrollments = creditForm.elements.enrollmentId;
const activities = creditForm.elements.activityId;
let selectedPlan, cycle, revision = 0;
function resetAcademic() {
  revision++;
  cycle = selectedPlan = undefined;
  planForm.reset();
  creditForm.reset();
  for (const field of [versions, enrollments, activities]) field.replaceChildren(new Option('Selecione', ''));
  $('academicStatus').textContent = $('planSummary').textContent = '';
}
function academicOptions(path, items) {
  if (path === 'courses') for (const v of items) versions.add(new Option(v.title + ' · versão ' + v.version, v.version_id));
  if (path === 'enrollments') for (const e of items) enrollments.add(new Option(e.title + ' · versão ' + e.version + ' · aluno ' + e.user_id, e.id));
}
planForm.elements.document.onchange = async event => {
  selectedPlan = undefined;
  planForm.elements.reviewed.checked = false;
  const [file] = event.target.files;
  const version = revision;
  try {
    if (!file || file.size > 1900000) throw Error();
    const plan = JSON.parse(await file.text());
    if (revision !== version || event.target.files[0] !== file) return;
    const total = plan.activities.reduce((sum, a) => sum + Number(a.minutes), 0);
    $('planSummary').textContent = plan.activities.length + ' atividades · ' + total + ' minutos · ' + plan.exams.length + ' avaliações';
    selectedPlan = plan;
  } catch { $('planSummary').textContent = 'Selecione um plano JSON válido de até 1,9 MB.'; }
};
versions.onchange = () => { planForm.elements.reviewed.checked = false; };
planForm.onsubmit = async event => {
  event.preventDefault();
  const version = revision;
  if (!selectedPlan) { $('academicStatus').textContent = 'Confira o arquivo do plano.'; return; }
  const button = planForm.querySelector('button');
  button.disabled = true;
  try {
    await api('admin/learning/plans', { versionId: versions.value, plan: selectedPlan });
    if (version !== revision) return;
    planForm.reset();
    selectedPlan = undefined;
    $('planSummary').textContent = '';
    $('academicStatus').textContent = 'Plano registrado. A publicação do curso permanece separada.';
  } catch (error) { if (version === revision) $('academicStatus').textContent = error.message; }
  finally { button.disabled = false; }
};
async function loadActivities() {
  const id = enrollments.value, version = revision;
  cycle = undefined;
  creditForm.elements.evidenceId.value = '';
  activities.replaceChildren(new Option('Selecione', ''));
  if (!id) return;
  try {
    const data = await api('admin/learning/enrollments/' + id);
    if (version !== revision || enrollments.value !== id) return;
    cycle = data.cycle;
    for (const a of data.items) activities.add(new Option('Ciclo ' + cycle + ' · ' + a.title + ' · ' + a.minutes + ' min', a.id));
    if (!data.items.length) say('Todas as atividades do ciclo foram validadas.');
  } catch (error) { if (version === revision && enrollments.value === id) say(error.message, 'error'); }
}
enrollments.onchange = () => { say(''); loadActivities(); };
creditForm.onsubmit = async event => {
  event.preventDefault();
  if (!cycle) return;
  const version = revision;
  const button = creditForm.querySelector('button');
  button.disabled = true;
  try {
    await api('admin/learning/credits', { enrollmentId: enrollments.value, activityId: activities.value,
      evidenceId: creditForm.elements.evidenceId.value, cycle });
    if (version !== revision) return;
    say('Atividade validada.', 'success');
    await loadActivities();
  } catch (error) { if (version === revision) say(error.message, 'error'); }
  finally { button.disabled = false; }
};

// ---------- Entrada: sem sessão vai para a entrada; aluno e conta sem perfil não veem nada da Administração ----------
async function start() {
  const state = await window.NEXO_SESSION.get();
  if (state.role === 'admin') {
    try { await refresh(); shown = location.hash; show(routeOf(), false); }
    catch (e) {
      locked();
      $('gateText').textContent = e.profile ? e.message : 'Não foi possível abrir a Administração agora. Recarregue a página.';
      if (e.profile) $('gateActions').hidden = false;
    }
    return;
  }
  if (state.role === 'student') {
    locked();
    $('gateText').textContent = 'Esta área é exclusiva da equipe NeXo. Você entrou com uma conta de aluno.';
    $('gateActions').hidden = false;
    return;
  }
  toLogin();
}
window.NEXO_SESSION.on(state => {
  if (state.role === 'admin' || document.body.dataset.session !== 'on') return;
  if (state.leaving) { locked(); document.body.dataset.session = 'off'; } else lost();
});
start();
