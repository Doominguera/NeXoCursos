// NeXo Cursos — Administração: acesso, menu lateral com rotas por painel e painéis básicos (alunos, matrículas,
// financeiro e planos no formato anterior). A permissão de cada operação é conferida no servidor; a interface
// só esconde o que a pessoa não pode usar.
const $ = id => document.getElementById(id);
async function api(path, body, method = 'POST') {
  const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
    ...(body === undefined ? {} : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
  if (r.status === 401) { toLogin(); throw Error('Sessão encerrada. Entre novamente.'); }
  if (!r.headers.get('content-type')?.includes('application/json')) throw Error('API indisponível');
  const d = await r.json();
  if (!r.ok) throw Error(d.error || 'Operação indisponível');
  return d;
}
globalThis.nexoAdminApi = api;
const say = (text, kind = '') => { $('status').textContent = text; $('status').dataset.kind = kind; };
function toLogin() {
  location.replace('/entrar?next=' + encodeURIComponent('/gestao' + (location.hash || '')));
}

// ---------- Rotas dos painéis ----------
const ROUTES = {
  'visao-geral': ['Visão geral', 'Indicadores do período, CRM e fila de atendimento.'],
  'cursos-ofertas': ['Cursos e ofertas', 'Página comercial, preço, promoção e abertura das inscrições de cada curso.'],
  'conteudo-cursos': ['Conteúdo e avaliações', 'Situação pedagógica dos cursos e critério de aprovação.'],
  imagens: ['Imagens dos cursos', 'Capas e thumbnails usadas no site, no carrinho e na Área do Aluno.'],
  pedidos: ['Pedidos e pagamentos', 'Pedidos, Pix e matrículas liberadas.'],
  combos: ['Combos', 'Faixas de preço e combos recomendados.'],
  cupons: ['Cupons e preços por versão', 'Ofertas por versão de curso e cupons de desconto.'],
  vendas: ['Vendas por modalidade', 'Individual, Combo Duplo e Combo Triplo.'],
  funil: ['Funil de inscrição', 'Da visita à matrícula, por curso.'],
  financeiro: ['Financeiro', 'Conciliação interna dos pedidos.'],
  simulador: ['Simulador comercial', 'Teste preços e campanhas sem salvar nada.'],
  alunos: ['Alunos', 'Contas, confirmação de e-mail e sessões.'],
  matriculas: ['Matrículas', 'Matrículas liberadas por pagamento confirmado.'],
  certificados: ['Certificados', 'Certificados emitidos e autenticidade.'],
  avaliacoes: ['Avaliações dos alunos', 'Moderação das avaliações publicadas no site.'],
  comunicacao: ['Comunicação', 'Mensagens, preferências e lembretes.'],
  suporte: ['Suporte', 'Chamados abertos pelos alunos.'],
  configuracoes: ['Configurações', 'Envio de e-mails, sessões e ambiente.']
};
// Endereços antigos (âncoras da versão anterior) continuam funcionando.
const ALIASES = { overview: 'visao-geral', ofertas: 'cursos-ofertas', combosAdmin: 'combos', commerce: 'cupons', cursos: 'conteudo-cursos',
  academic: 'conteudo-cursos', commDesk: 'comunicacao', atendimento: 'suporte', outbox: 'configuracoes', alunos: 'alunos' };
const DEFAULT = 'visao-geral';
const routeOf = () => {
  const raw = decodeURIComponent(location.hash.slice(1));
  return ROUTES[raw] ? raw : ALIASES[raw] || DEFAULT;
};
let active = null, pendingRoute = null;
const panels = () => document.querySelectorAll('.admin-panel');
const homeActions = new Map();

function show(route, focus = true) {
  const target = document.querySelector('.admin-panel[data-panel="' + route + '"]');
  if (!target) return show(DEFAULT, focus);
  // Devolve as ações do painel anterior ao próprio painel.
  for (const [node, parent] of homeActions) parent.prepend(node);
  homeActions.clear();
  for (const p of panels()) p.hidden = p !== target;
  for (const a of document.querySelectorAll('.sidebar-nav a')) {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const [title, lead] = ROUTES[route];
  $('panelTitle').textContent = title;
  $('panelLead').textContent = lead;
  document.title = title + ' | Administração | NeXo Cursos';
  const actions = target.querySelector('[data-actions]');
  $('panelActions').replaceChildren();
  if (actions) { homeActions.set(actions, actions.parentElement); $('panelActions').append(actions); }
  active = route;
  closeDrawer(false);
  window.scrollTo(0, 0);
  if (focus) $('panelTitle').focus({ preventScroll: true });
  document.dispatchEvent(new CustomEvent('nexo:painel', { detail: { route } }));
}

// Alterações não salvas: sair do painel pede confirmação, sem perder nada em silêncio.
const dirty = new Set();
document.addEventListener('input', event => {
  const form = event.target.closest('form');
  if (!form || form.matches('[data-filter], #ordersFilter, #financeFilters, #simForm')) return;
  const panel = form.closest('.admin-panel');
  if (panel) dirty.add(panel.dataset.panel);
});
document.addEventListener('submit', event => {
  const panel = event.target.closest?.('.admin-panel');
  if (panel) dirty.delete(panel.dataset.panel);
}, true);
addEventListener('beforeunload', event => { if (dirty.size) { event.preventDefault(); event.returnValue = ''; } });
function navigate() {
  const route = routeOf();
  if (route === active) return;
  if (active && dirty.has(active)) {
    pendingRoute = route;
    history.replaceState(null, '', '#' + active);
    $('leaveDialog').showModal();
    return;
  }
  show(route);
}
$('leaveStay').onclick = () => { pendingRoute = null; $('leaveDialog').close(); };
$('leaveGo').onclick = () => {
  dirty.delete(active);
  $('leaveDialog').close();
  if (pendingRoute) { location.hash = pendingRoute; pendingRoute = null; }
};
addEventListener('hashchange', navigate);

// ---------- Menu lateral: recolher (preferência guardada) e gaveta no celular ----------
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
addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
for (const a of document.querySelectorAll('.sidebar-nav a')) a.addEventListener('click', () => {
  if (a.dataset.route === active) closeDrawer(false);
});

// ---------- Painéis básicos ----------
function locked() {
  for (const id of ['overview']) globalThis.nexoOverview?.clear();
  globalThis.nexoMail?.clear();
  globalThis.nexoSupport?.clear();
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
  revoke.disabled = !item.sessions;
  revoke.onclick = async () => {
    revoke.disabled = true;
    try {
      const d = await api('admin/students/sessions', { userId: item.id });
      $('studentsStatus').textContent = 'Sessões encerradas: ' + d.revoked + '. O aluno precisará entrar de novo.';
      await refresh();
    } catch (err) { $('studentsStatus').textContent = err.message; revoke.disabled = false; }
  };
  li.append(who, revoke);
  return li;
}

async function refresh() {
  const me = await api('me');
  if (me.role !== 'admin') throw Error('Acesso restrito');
  $('profileName').textContent = me.name || 'Equipe NeXo';
  $('profileEmail').textContent = maskEmail(me.email);
  $('profileInitials').textContent = initials(me.name || me.email);
  globalThis.nexoOverview?.start(me, lost);
  globalThis.nexoMail?.start(me, lost);
  globalThis.nexoSupport?.start(me, lost);
  resetAcademic();
  for (const [path, id] of [['courses', 'courseList'], ['students', 'studentList'], ['enrollments', 'enrollmentList']]) {
    const d = await api('admin/' + path);
    academicOptions(path, d.items);
    $(id).replaceChildren(...d.items.map(item => {
      if (path === 'students') return studentRow(item);
      return Object.assign(document.createElement('li'), {
        textContent: path === 'enrollments' ? item.title + ' — aluno ' + item.user_id + ' — versão ' + item.version : item.title });
    }));
  }
  $('financeTotals').replaceChildren();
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
  document.body.dataset.session = 'on';
  $('gate').hidden = true;
  $('management').hidden = false;
}

for (const [id, key] of [['courses', 'title'], ['students', 'email']]) $(id).onsubmit = async e => {
  e.preventDefault();
  try { await api('admin/' + id, { [key]: e.target.elements[key].value }); e.target.reset(); await refresh(); say('Cadastro salvo.', 'success'); }
  catch (err) { say(err.message, 'error'); }
};
$('financeFilters').onsubmit = e => { e.preventDefault(); refresh().catch(() => locked()); };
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

// ---------- Entrada: sem sessão vai para a entrada; aluno não vê nada da Administração ----------
async function start() {
  const state = await window.NEXO_SESSION.get();
  if (state.role === 'admin') {
    try { await refresh(); show(routeOf(), false); }
    catch { locked(); $('gateText').textContent = 'Não foi possível abrir a Administração agora. Recarregue a página.'; }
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
