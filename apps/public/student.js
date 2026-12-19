// NeXo Cursos — Área do Aluno: sessão, matrículas (pôsteres da biblioteca), certificados, compras, Meus dados,
// avaliação dos cursos e pagamento de teste da homologação. O menu, as telas e o espaço de estudo ficam em ava.js;
// a sala de aula, em estudo.js. Os dados vêm sempre da conta autenticada.
const $ = id => document.getElementById(id);
const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
let session = 0, orderId, expiryTimer;
const element = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });
const svgIcon = (name, cls = 'icon') => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', '/assets/icons/app.svg#' + name);
  svg.append(use);
  return svg;
};

async function api(path, body) {
  const response = await fetch('/api/v1/' + path, {
    credentials: 'same-origin', cache: 'no-store',
    ...(body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
  });
  if (!response.ok) {
    if (response.status === 401) { lock(); toLogin(); }
    if (path.startsWith('learning/') && response.status === 404) throw Error('Conteúdo ainda em revisão.');
    if (path.startsWith('learning/') && response.status === 409) throw Error('Tentativa indisponível. Reabra o curso.');
    throw Error(response.status === 409 ? 'A oferta mudou. Atualize a página.' : 'Acesso ou operação indisponível');
  }
  return response.json();
}

function clearCode() {
  clearTimeout(expiryTimer);
  $('qr').removeAttribute('src');
  $('copyPaste').value = '';
  $('paymentCode').hidden = true;
}
function clearCheckout() {
  clearCode();
  orderId = undefined;
  $('charge').hidden = $('qaCheckout').hidden = $('qaLink').hidden = true;
  $('offers').replaceChildren();
  for (const id of ['qaPixStatus', 'qaResult', 'amount', 'chargeTitle']) $(id).textContent = '';
}
function lock() {
  globalThis.nexoStudy?.clear();
  globalThis.nexoAva?.clear();
  $('profileForm').reset();
  $('profileStatus').textContent = '';
  globalThis.nexoMail?.clear();
  globalThis.nexoSupport?.clear();
  $('supportLogin').hidden = false;
  session++;
  clearCheckout();
  $('myCertificates').replaceChildren();
  globalThis.nexoShop?.clear();
  globalThis.nexoNotices?.clear();
  $('certificateStatus').textContent = 'Entre para consultar os seus certificados.';
  $('myEnrollments').replaceChildren();
  $('lesson').replaceChildren();
  $('lesson').hidden = true;
  $('myEnrollments').hidden = true;
  $('sessionStatus').textContent = '';
  document.body.dataset.session = 'off';
  $('greeting').textContent = 'Olá!';
  $('navCoursesCount').hidden = true;
  globalThis.nexoCourses = null;
  globalThis.nexoCertificates = null;
}

// Catálogo publicado: área de cada curso (etiqueta do pôster) e imagens trocadas pela gestão.
let catalogReady;
const catalog = new Map();
const imagesReady = () => catalogReady ??= fetch('/api/v1/catalog', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
  .then(d => { window.NEXO_MEDIA?.use(d?.items); for (const c of d?.items ?? []) catalog.set(c.slug, c); }).catch(() => null);
globalThis.nexoCatalog = catalog;

// Título do pôster em duas linhas (Bebas Neue), a segunda na cor da área do curso.
const ACCENT = { 'Inteligência artificial': '#2fd3df', Carreira: '#ffae4a', Excel: '#5ddaa3' };
function posterTitle(name, category, id) {
  const short = name.split(' — ')[0].replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const words = short.split(/\s+/);
  const cut = words.length <= 2 ? 1 : Math.ceil(words.length / 2);
  const h3 = element('h3', ''); h3.className = 'poster-title'; h3.id = id;
  h3.append(words.slice(0, cut).join(' '));
  if (words.length > 1) { h3.append(' '); h3.append(element('em', words.slice(cut).join(' '))); }
  h3.style.setProperty('--poster-accent', ACCENT[category] || '#2fd3df');
  h3.setAttribute('aria-label', name);
  return h3;
}
function posterArt(slug, name) {
  if (slug && window.NEXO_MEDIA?.has(slug, 'poster')) return window.NEXO_MEDIA.image(slug, 'poster', { decorative: true, sizes: '(max-width: 720px) 46vw, 240px' });
  const art = element('span', ''); art.className = 'legacy-art'; art.setAttribute('aria-hidden', 'true');
  return art;
}
// Coração do pôster: o mesmo favorito do catálogo, salvo na conta.
function heartButton(slug, name) {
  const fav = globalThis.nexoFavorites?.has(slug) ?? false;
  const b = element('button', ''); b.type = 'button'; b.className = 'heart';
  b.setAttribute('aria-pressed', String(fav)); b.setAttribute('aria-label', 'Favoritar: ' + name);
  b.append(svgIcon('heart'));
  b.onclick = () => globalThis.nexoAva?.toggleFavorite(slug, b);
  return b;
}
function menuButton(name, entries) {
  const wrap = element('div', ''); wrap.className = 'kebab-wrap';
  const b = element('button', ''); b.type = 'button'; b.className = 'kebab';
  b.setAttribute('aria-label', 'Mais ações: ' + name); b.setAttribute('aria-expanded', 'false');
  b.append(svgIcon('more'));
  const pop = element('div', ''); pop.className = 'menu-pop'; pop.hidden = true;
  for (const e of entries) pop.append(e);
  b.onclick = event => {
    event.stopPropagation();
    const open = pop.hidden;
    for (const other of document.querySelectorAll('.course-card .menu-pop')) other.hidden = true;
    for (const other of document.querySelectorAll('.course-card .kebab')) other.setAttribute('aria-expanded', 'false');
    pop.hidden = !open; b.setAttribute('aria-expanded', String(open));
    if (open) pop.querySelector('a, button')?.focus();
  };
  pop.addEventListener('keydown', event => { if (event.key === 'Escape') { pop.hidden = true; b.setAttribute('aria-expanded', 'false'); b.focus(); } });
  wrap.append(b, pop);
  return wrap;
}
addEventListener('click', event => {
  if (event.target.closest('.course-card .menu-pop')) return;
  for (const pop of document.querySelectorAll('.course-card .menu-pop')) pop.hidden = true;
});

function courseState(x) {
  if (!x.totalMinutes) return { key: 'preparing', status: 'Conteúdo em preparação', action: 'Abrir curso' };
  if (x.cycleStatus === 'completed') return { key: 'done', status: 'Concluído', action: 'Abrir curso' };
  if (!x.minutes) return { key: 'new', status: 'Não iniciado', action: 'Iniciar curso' };
  if (x.minutes >= x.totalMinutes) return { key: 'exam', status: 'Avaliação final disponível', action: 'Continuar' };
  return { key: 'progress', status: 'Em andamento', action: 'Continuar' };
}
// Cursos com conteúdo publicado na plataforma: progresso por aulas, avaliação final e certificado.
function studyState(x) {
  if (x.certificate) return { key: 'done', status: 'Certificado emitido', action: 'Ver certificado' };
  if (x.exam === 'approved') return { key: 'done', status: 'Concluído', action: 'Ver o curso' };
  if (x.exam === 'open' || x.exam === 'wait') return { key: 'progress', status: 'Avaliação final disponível', action: 'Continuar' };
  if (!x.started) return { key: 'new', status: 'Não iniciado', action: 'Iniciar curso' };
  return { key: 'progress', status: 'Em andamento', action: 'Continuar' };
}
function goButton(label, headingId, onclick) {
  const b = element('button', ''); b.type = 'button'; b.className = 'go'; b.setAttribute('aria-describedby', headingId);
  const ring = element('span', ''); ring.className = 'ring-ico'; ring.append(svgIcon(label === 'Ver certificado' ? 'award' : 'play'));
  b.append(ring, label);
  b.onclick = onclick;
  return b;
}
function studyCard(x, study) {
  const slug = study.slug, name = x.catalogTitle || study.title, state = studyState(study), headingId = 'curso-' + x.id;
  const category = catalog.get(slug)?.category || '';
  const li = element('li', ''); li.className = 'course-card poster';
  Object.assign(li.dataset, { state: state.key, slug, title: name, progress: String(study.percent), category });
  const status = element('p', state.status); status.className = 'course-status';
  const meta = element('div', ''); meta.className = 'meta';
  const left = element('span', state.key === 'done' ? 'Concluído' : study.lessonsDone + ' de ' + study.lessonsTotal + ' aulas');
  if (state.key === 'done') left.className = 'done';
  meta.append(left, element('span', study.percent + '%'));
  const bar = element('div', ''); bar.className = 'progress' + (state.key === 'done' ? ' done' : '');
  bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(study.percent)); bar.setAttribute('aria-label', 'Progresso em ' + name);
  const fill = element('span', ''); fill.style.width = study.percent + '%'; bar.append(fill);
  const open = () => globalThis.nexoStudy.open(slug, state.action === 'Ver certificado' ? 'certificado' : undefined);
  const entries = [];
  if (!slug.startsWith('verificacao')) {
    const rate = element('button', 'Avaliar curso'); rate.type = 'button';
    rate.onclick = () => openReview(slug, name, rate);
    const page = Object.assign(element('a', 'Página do curso'), { href: '/cursos/' + slug });
    entries.push(rate, page);
  }
  entries.push(Object.assign(element('a', 'Anotações do curso'), { href: '#anotacoes/' + slug }), Object.assign(element('a', 'Exercícios do curso'), { href: '#exercicios/' + slug }));
  const actions = element('div', ''); actions.className = 'actions';
  actions.append(goButton(state.action, headingId, open), menuButton(name, entries));
  if (category) li.append(Object.assign(element('span', category), { className: 'tag' }));
  // Coração só para cursos do catálogo (os favoritos da conta são cursos à venda); o de verificação não entra.
  li.append(posterArt(slug, name), catalog.has(slug) ? heartButton(slug, name) : '', status, posterTitle(name, category, headingId), meta, bar, actions);
  return li;
}
function courseCard(x) {
  const name = x.catalogTitle || x.title, state = courseState(x), headingId = 'curso-' + x.id;
  const category = x.slug ? catalog.get(x.slug)?.category || '' : '';
  const li = element('li', ''); li.className = 'course-card poster legacy';
  const pct = x.totalMinutes ? Math.min(100, Math.floor(x.minutes * 100 / x.totalMinutes)) : 0;
  Object.assign(li.dataset, { state: state.key, slug: x.slug || '', title: name, progress: String(pct), category, legacy: '1' });
  const status = element('p', state.status); status.className = 'course-status';
  const meta = element('div', ''); meta.className = 'meta';
  const hours = n => (n / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  meta.append(element('span', x.totalMinutes ? hours(x.minutes) + ' de ' + hours(x.totalMinutes) + ' horas' : state.status), element('span', x.totalMinutes ? pct + '%' : ''));
  const bar = element('div', ''); bar.className = 'progress';
  const fill = element('span', ''); fill.style.width = pct + '%'; bar.append(fill);
  const entries = [];
  if (x.slug) {
    const rate = element('button', 'Avaliar curso'); rate.type = 'button';
    rate.onclick = () => openReview(x.slug, name, rate);
    entries.push(rate);
  }
  const open = () => { openCourse({ ...x, title: name }); $('lesson').scrollIntoView({ block: 'start' }); };
  const actions = element('div', ''); actions.className = 'actions';
  actions.append(goButton(state.action, headingId, open), entries.length ? menuButton(name, entries) : element('span', ''));
  if (category) li.append(Object.assign(element('span', category), { className: 'tag' }));
  li.append(posterArt(x.slug, name));
  if (x.slug) li.append(heartButton(x.slug, name));
  li.append(status, posterTitle(name, category, headingId), meta, bar, actions);
  return li;
}
// Matrícula suspensa pela equipe: o curso continua listado, sem acesso ao estudo, com o caminho para o suporte.
function suspendedCard(x) {
  const name = x.catalogTitle || x.title, headingId = 'curso-' + x.id, category = x.slug ? catalog.get(x.slug)?.category || '' : '';
  const li = element('li', ''); li.className = 'course-card poster suspended';
  Object.assign(li.dataset, { state: 'suspended', slug: x.slug || '', title: name, progress: '0', category });
  const status = element('p', 'Acesso suspenso'); status.className = 'course-status';
  const meta = element('div', ''); meta.className = 'meta'; meta.append(element('span', 'Acesso suspenso'));
  const go = Object.assign(element('a', ''), { href: '#suporte', className: 'go' });
  go.append(Object.assign(element('span', ''), { className: 'ring-ico' }), 'Falar com o suporte');
  go.firstChild.append(svgIcon('help'));
  const actions = element('div', ''); actions.className = 'actions'; actions.append(go);
  if (category) li.append(Object.assign(element('span', category), { className: 'tag' }));
  li.append(posterArt(x.slug, name), status, posterTitle(name, category, headingId), meta, actions);
  return li;
}
async function enrollments(epoch) {
  const [{ items }, study] = await Promise.all([api('enrollments'), api('study').catch(() => ({ items: [] })), imagesReady()]);
  if (epoch !== session) return;
  const bySlug = Object.fromEntries((study.items || []).map(c => [c.slug, c]));
  // O curso de verificação (só homologação) não está no catálogo: entra pela trilha registrada.
  const known = new Set(items.map(x => x.slug).filter(Boolean));
  const extra = (study.items || []).filter(c => !known.has(c.slug)).map(c => ({ id: 'trilha-' + c.slug, slug: c.slug, catalogTitle: c.title, title: c.title, cover: '' }));
  const all = [...items, ...extra];
  const seen = new Set();
  const list = all.filter(x => !x.slug || !bySlug[x.slug] || !seen.has(x.slug) && seen.add(x.slug));
  const cards = list.map(x => x.suspended ? suspendedCard(x) : x.slug && bySlug[x.slug] ? studyCard(x, bySlug[x.slug]) : courseCard(x));
  if (!cards.length) {
    const empty = element('li', ''); empty.className = 'empty lib-empty';
    empty.append(element('strong', 'Nenhuma matrícula disponível'));
    empty.firstChild.after(Object.assign(element('a', 'Conheça os cursos'), { href: '/cursos', className: 'btn btn-primary' }));
    cards.push(empty);
  }
  $('myEnrollments').replaceChildren(...cards);
  $('myEnrollments').hidden = false;
  $('navCoursesCount').textContent = String(list.length);
  $('navCoursesCount').hidden = !list.length;
  if (study.passPercent) {
    $('ruleNote').textContent = 'Cada curso termina com uma avaliação final de dez questões. A aprovação exige ' + study.passPercent + '% ou mais, com até ' + study.perWindow + ' tentativas a cada 24 horas.';
  }
  globalThis.nexoCourses = { enrollments: list, study: study.items || [], passPercent: study.passPercent ?? 70, perWindow: study.perWindow ?? 3 };
  globalThis.dispatchEvent(new CustomEvent('nexo:cursos'));
  reviewFromLink();
}
// Link do e-mail "Pedido de avaliação" (#avaliar/<curso>): abre o formulário de avaliação do curso matriculado.
function reviewFromLink() {
  const m = location.hash.match(/^#avaliar\/([a-z0-9-]{3,80})$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search + '#cursos');
  const card = [...document.querySelectorAll('#myEnrollments li[data-slug]')].find(li => li.dataset.slug === m[1]);
  const button = card && [...card.querySelectorAll('button')].find(b => b.textContent === 'Avaliar curso');
  if (card && button) openReview(m[1], card.dataset.title, button);
}
// Meus dados: nome completo e CPF para o certificado. O CPF salvo aparece só mascarado.
function cpfInput(value) {
  const d = value.replace(/\D/g, '').slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
}
let profileState = null;
function showProfile(p) {
  profileState = p;
  window.NexoFoto?.set(p.photo);
  $('profileName').value = p.name || '';
  $('profileCpf').value = '';
  $('profileCpf').placeholder = p.cpfMasked || '000.000.000-00';
  $('profileCpf').disabled = !!p.cpfLocked;
  $('cpfHint').textContent = p.cpfLocked ? 'CPF registrado (' + p.cpfMasked + '). Ele já consta em certificado emitido; para corrigir, fale com o suporte.'
    : p.cpfMasked ? 'CPF registrado: ' + p.cpfMasked + '. Para trocar, digite o novo número.' : 'Usado somente no certificado.';
}
async function profile(epoch) {
  try { const p = await api('profile'); if (epoch === session) showProfile(p); } catch { /* Meus dados continua disponível para nova tentativa. */ }
}
$('profileCpf').addEventListener('input', event => { event.target.value = cpfInput(event.target.value); });
$('profileForm').onsubmit = async event => {
  event.preventDefault();
  const say = text => { $('profileStatus').textContent = text; };
  const body = { name: $('profileName').value.trim() };
  if ($('profileCpf').value.trim()) body.cpf = $('profileCpf').value.trim();
  else if (!profileState?.cpfMasked) return say('Informe o CPF para que ele conste no certificado.');
  $('profileSave').disabled = true;
  try {
    const r = await fetch('/api/v1/profile', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { lock(); toLogin(); return; }
    if (!r.ok) { say(data.error || 'Não foi possível salvar agora.'); (data.field === 'cpf' ? $('profileCpf') : $('profileName')).focus(); return; }
    showProfile(data);
    say(data.issued?.length ? 'Dados salvos. ' + (data.issued.length === 1 ? 'O seu certificado foi emitido.' : data.issued.length + ' certificados foram emitidos.') : 'Dados salvos.');
    greet(data.name);
    if (data.issued?.length) { void certificates(session); void enrollments(session); }
  } catch { say('Sem conexão no momento. Tente de novo.'); }
  finally { $('profileSave').disabled = false; }
};
function greet(name) {
  const first = typeof name === 'string' && name.trim() ? name.trim().split(' ')[0] : '';
  $('greeting').textContent = first ? 'Olá, ' + first + '!' : 'Olá!';
  const initials = typeof name === 'string' && name.trim() ? name.trim().split(/\s+/).filter(Boolean) : [];
  const letters = initials.length ? (initials[0][0] + (initials.length > 1 ? initials[initials.length - 1][0] : '')).toUpperCase() : 'NX';
  // Avatar da conta: a foto do perfil quando houver (perfil-foto.js), senão as iniciais.
  if (window.NexoFoto) window.NexoFoto.avatar(letters); else $('accountAvatar').textContent = letters;
  $('accountName').textContent = first || 'Minha conta';
}

// Cursos sem conteúdo publicado na plataforma (modelo anterior): carga horária validada por ciclos e avaliações.
let selected = 0;
async function openCourse(item, feedback = '') {
  const epoch = session, view = ++selected;
  const panel = $('lesson');
  panel.hidden = false;
  panel.replaceChildren(element('h3', item.title));
  const path = 'learning/' + item.id;
  const active = () => session === epoch && view === selected;
  try {
    const result = await api(path);
    if (!active()) return;
    if (feedback) panel.append(element('p', feedback));
    const progress = Object.assign(document.createElement('progress'), {
      max: result.totalMinutes, value: result.minutes
    });
    progress.setAttribute('aria-label', 'Carga horária cumprida');
    const pct = result.totalMinutes ? Math.floor(result.minutes * 100 / result.totalMinutes) : 0;
    const pctText = element('p', pct + '% da carga horária');
    pctText.className = 'pct';
    panel.append(pctText, element('p', 'Ciclo ' + result.cycle + ' · ' + result.minutes + ' de ' +
      result.totalMinutes + ' minutos validados'), progress);
    for (const a of result.activities) {
      const detail = document.createElement('details');
      detail.dataset.complete = String(!!a.complete);
      detail.append(element('summary', a.title + ' · ' + a.minutes + ' min' + (a.complete ? ' · Concluída' : '')),
        element('p', a.body));
      panel.append(detail);
    }
    if (result.history.length) {
      const history = element('ol', '');
      for (const a of result.history) history.append(element('li', 'Ciclo ' + a.cycle + ' · Tentativa ' +
        a.ordinal + ' · Nota ' + a.score.toLocaleString('pt-BR', { maximumFractionDigits: 2 })));
      panel.append(element('h4', 'Histórico de avaliações'), history);
    }
    if (result.status === 'completed') panel.append(element('p', 'Ciclo concluído com aprovação.'));
    if (!result.exam) return;
    const { cycleId, ordinal, kind, questions } = result.exam;
    const form = document.createElement('form');
    form.className = 'study-quiz';
    form.append(element('h4', kind === 'recovery' ? 'Recuperação ' + (ordinal - 3) : 'Avaliação ' + ordinal));
    questions.forEach((q, i) => {
      const group = document.createElement('fieldset');
      group.append(element('legend', q.prompt));
      q.options.forEach((option, j) => {
        const label = document.createElement('label');
        label.className = 'option';
        label.append(Object.assign(document.createElement('input'), {
          type: 'radio', name: 'q' + i, value: j, required: true
        }), ' ' + option);
        group.append(label);
      });
      form.append(group);
    });
    const submit = element('button', 'Enviar respostas');
    submit.className = 'btn btn-primary';
    const message = element('p', '');
    message.setAttribute('role', 'status');
    form.append(submit, message);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      const data = new FormData(form);
      const answers = questions.map((_, i) => Number(data.get('q' + i)));
      try {
        const attempt = await api(path, { cycleId, ordinal, answers });
        if (active()) await openCourse(item, attempt.outcome === 'restart'
          ? 'Duas recuperações sem aprovação. Novo ciclo iniciado com o histórico preservado.'
          : 'Respostas registradas.');
      } catch (error) { message.textContent = error.message; submit.disabled = false; }
    };
    panel.append(form);
  } catch (error) {
    if (active()) panel.append(element('p', error.message));
  }
}
function busy(disabled) {
  for (const button of $('qaCheckout').querySelectorAll('button')) button.disabled = disabled;
}
async function displayOrder(title, path, body, source) {
  const epoch = session;
  busy(true);
  clearCode();
  $('qaResult').textContent = 'Consultando o provedor…';
  try {
    const data = await api(path, body);
    if (epoch !== session) return;
    orderId = data.orderId;
    if (source) {
      source.dataset.order = data.orderId;
      source.textContent = 'Retomar pedido — ' + title;
      source.onclick = () => displayOrder(title, 'pix/orders/' + data.orderId + '/sync', {}, source);
    }
    for (const offer of $('offers').children) offer.hidden = offer.dataset.order === orderId;
    if (data.status !== 'pending') {
      for (const offer of [...$('offers').children]) if (offer.dataset.order === orderId) offer.remove();
    }
    $('chargeTitle').textContent = title;
    $('charge').hidden = false;
    $('check').hidden = data.status !== 'pending';
    $('amount').textContent = data.amountCents ? money(data.amountCents) : '';
    if (data.status === 'confirmed') {
      $('qaResult').textContent = 'Pagamento de teste confirmado.';
      await enrollments(epoch);
      if (epoch === session) void globalThis.nexoMail?.update();
    } else if (data.status === 'pending' && data.expiresMs > Date.now()) {
      $('qr').src = data.qrImage;
      $('copyPaste').value = data.copyPaste;
      $('paymentCode').hidden = false;
      $('qaResult').textContent = 'Aguardando confirmação. Válido até ' + new Date(data.expiresMs).toLocaleString('pt-BR');
      expiryTimer = setTimeout(() => {
        clearCode();
        $('qaResult').textContent = 'Código vencido. Consulte o pagamento para atualizar.';
      }, data.expiresMs - Date.now());
    } else {
      $('qaResult').textContent = (data.status === 'cancelled' ? 'Pedido cancelado.' : 'Código vencido.') + ' Atualize a página.';
    }
  } catch (error) {
    if (epoch === session) $('qaResult').textContent = error.message;
  } finally { busy(false); }
}
// Ações de um certificado de conclusão: ver, baixar, imprimir e compartilhar o link de verificação pública.
function certificateActions(item) {
  const box = element('div', ''); box.className = 'cert-actions';
  const link = (label, href, extra = {}) => Object.assign(element('a', label), { href, className: 'cert-action', ...extra });
  const pdf = '/api/v1/certificates/' + item.id + '/pdf';
  const verify = location.origin + '/certificado?id=' + item.id;
  const print = element('button', 'Imprimir'); print.type = 'button';
  print.onclick = () => {
    const frame = Object.assign(document.createElement('iframe'), { src: pdf + '?ver=1', title: 'Impressão do certificado', className: 'print-frame' });
    frame.onload = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { open(pdf + '?ver=1', '_blank', 'noopener'); } setTimeout(() => frame.remove(), 60000); };
    document.body.append(frame);
  };
  const share = element('button', 'Copiar link de verificação'); share.type = 'button';
  const note = element('span', ''); note.className = 'copy-note'; note.setAttribute('role', 'status');
  share.onclick = async () => {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Certificado NeXo Cursos', text: 'Verifique o meu certificado ' + item.code, url: verify }); return; }
      await navigator.clipboard.writeText(verify);
      note.textContent = 'Link copiado';
    } catch { note.textContent = verify; }
    setTimeout(() => { note.textContent = ''; }, 4000);
  };
  const view = link('Visualizar', pdf + '?ver=1', { target: '_blank', rel: 'noopener' });
  const download = link('Baixar PDF', pdf, { download: 'certificado-nexo-' + item.code + '.pdf' });
  download.classList.add('primary');
  view.prepend(svgIcon('eye', 'icon sm')); download.prepend(svgIcon('download', 'icon sm'));
  box.append(view, download, print, share, link('Página de verificação', '/certificado?id=' + item.id, { target: '_blank', rel: 'noopener' }), note);
  return box;
}
globalThis.nexoCertificateActions = certificateActions;
// Prévia do certificado emitido (dados reais), no mesmo desenho do documento oficial.
function certificatePreview(item) {
  const box = element('div', ''); box.className = 'cert-preview'; box.setAttribute('aria-hidden', 'true');
  const brand = element('p', ''); brand.className = 'cp-brand';
  brand.innerHTML = '<svg viewBox="0 0 34 34"><rect x=".5" y=".5" width="33" height="33" rx="8" fill="#0e3354" stroke="#2fd3df" stroke-opacity=".55"/><path d="M10 24V10l14 14V10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="3" fill="#2fd3df"/><circle cx="24" cy="24" r="3" fill="#2fd3df"/></svg>';
  brand.append('NeXo Cursos');
  const seal = Object.assign(document.createElement('img'), { src: '/assets/icons/certificado.svg', alt: '', width: 74, height: 74, className: 'cp-seal' });
  box.append(brand, Object.assign(element('p', item.kind === 'trilha' ? 'Certificado de trilha' : 'Certificado de conclusão'), { className: 'cp-kind' }), Object.assign(element('p', item.title), { className: 'cp-title' }),
    Object.assign(element('p', (item.hours ? item.hours + ' horas · ' : '') + 'NeXo Cursos'), { className: 'cp-meta' }), seal);
  return box;
}
async function certificates(epoch) {
  try {
    const { items } = await api('certificates');
    if (epoch !== session) return;
    $('certificateStatus').textContent = items.length ? 'Veja, baixe ou imprima o PDF e compartilhe o link de verificação pública de cada certificado.' :
      'Nenhum certificado emitido ainda. Conclua um curso e seja aprovado na avaliação final para receber o seu.';
    globalThis.nexoCertificates = items;
    $('myCertificates').replaceChildren(...items.map(item => {
      if (item.kind === 'conclusao' || item.kind === 'trilha') {
        const trail = item.kind === 'trilha';
        const li = element('li', ''); li.className = 'cert-item' + (trail ? ' trail' : '') + (item.revokedAt ? ' revoked' : '');
        const info = element('div', ''); info.className = 'cert-info';
        const text = element('div', '');
        const when = new Date(item.issuedAt * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
        text.append(element('strong', (trail ? 'Trilha ' : '') + item.title), element('small', trail
          ? 'Trilha concluída em ' + when + ' · Código ' + item.code + ' · ' + item.hours + ' horas somadas dos cursos'
          : 'Concluído em ' + when + ' · Código ' + item.code + ' · ' + item.hours + ' horas · nota ' + (item.gradeTenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1 })));
        info.append(text);
        if (item.revokedAt) { info.append(Object.assign(element('span', 'Revogado'), { className: 'badge danger' })); li.append(certificatePreview(item), info); return li; }
        li.append(certificatePreview(item), info, certificateActions(item));
        return li;
      }
      // Certificados do modelo anterior (assinatura digital e manifesto).
      const li = element('li', ''); li.className = 'cert-item legacy';
      const info = element('div', ''); info.className = 'cert-info';
      info.append(element('strong', item.title));
      li.append(info);
      if (item.revoked_at !== null) { info.append(Object.assign(element('span', 'Revogado'), { className: 'badge danger' })); return li; }
      const box = element('div', ''); box.className = 'cert-actions';
      for (const [label, path] of [['Baixar PDF', 'pdf'], ['Manifesto', 'manifest'], ['Verificar', 'verify']]) {
        const a = element('a', label); a.className = 'cert-action';
        a.href = path === 'verify' ? '/certificado?id=' + item.id : '/api/v1/certificates/' + item.id + '/' + path;
        box.append(a);
      }
      li.append(box);
      return li;
    }));
    globalThis.dispatchEvent(new CustomEvent('nexo:certificados-lista'));
  } catch {
    if (epoch === session) $('certificateStatus').textContent = 'Consulta de certificados indisponível.';
  }
}

async function refresh() {
  const epoch = ++session;
  const me = await api('me');
  if (me.role !== 'student') throw Error('Acesso restrito ao aluno');
  await enrollments(epoch);
  if (session !== epoch) return;
  document.body.dataset.session = 'on';
  $('sessionStatus').textContent = 'Sessão ativa';
  greet(me.name);
  globalThis.nexoMail?.start(me, lock);
  globalThis.nexoSupport?.start(me, lock);
  $('supportLogin').hidden = !!globalThis.nexoSupport;
  void certificates(epoch);
  // Minhas compras e Comprar cursos ficam em loja.js.
  void globalThis.nexoShop?.start();
  globalThis.nexoNotices?.start();
  void profile(epoch);
  globalThis.nexoAva?.start(me);
  globalThis.nexoStudy?.start();
  clearCheckout();
  // Pagamento de teste: ferramenta interna da homologação, só com ?qa=1 (a API também só responde fora da produção).
  if (new URLSearchParams(location.search).get('qa') !== '1') return;
  try {
    const { mode, items } = await api('qa/checkout');
    if (session !== epoch || !items.length) return;
    $('qaPixStatus').textContent = (mode === 'simulation' ? 'Simulação local.' : 'Sandbox externo.') + ' Não realize pagamentos reais.';
    for (const item of items) {
      const button = document.createElement('button');
      button.className = 'btn btn-dark';
      const requestId = crypto.randomUUID();
      button.textContent = item.orderId ? 'Retomar pedido — ' + item.title :
        'Gerar Pix de teste — ' + item.title + ' · ' + money(item.amountCents) +
        (item.discountCents ? ' (desconto de ' + money(item.discountCents) + ')' : '');
      button.onclick = () => item.orderId ? displayOrder(item.title, 'pix/orders/' + item.orderId + '/sync', {}, button) :
        displayOrder(item.title, 'pix/orders', { versionId: item.versionId, quote: item.quote, requestId }, button);
      $('offers').append(button);
    }
    $('qaCheckout').hidden = $('qaLink').hidden = false;
  } catch { /* Checkout opcional. As matrículas continuam disponíveis. */ }
}
$('check').onclick = () => displayOrder($('chargeTitle').textContent, 'pix/orders/' + orderId + '/sync', {});
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('copyPaste').value);
    $('qaResult').textContent = 'Código de teste copiado. Nenhum pagamento foi realizado.';
  } catch { $('copyPaste').select(); }
};
$('studentLogout').onclick = () => window.NEXO_SESSION.logout({ to: '/' });
// Envio de avaliação: nota, comentário opcional, nome de exibição, idade, cidade, estado, foto do perfil (se o aluno
// autorizar) e autorização. Vai para a aprovação da equipe antes de aparecer no site.
let reviewing = null;
function openReview(slug, name, button) {
  reviewing = { slug, button };
  const form = $('reviewForm');
  form.reset();
  $('reviewStatus').textContent = '';
  $('reviewSend').hidden = false;
  $('reviewCourse').textContent = name;
  const first = ($('greeting').textContent.match(/^Olá, ([^!]+)!/) || [])[1] || '';
  $('reviewName').value = first;
  reviewPhoto(window.NexoFoto?.get());
  $('reviewDialog').showModal();
}
// Foto da avaliação: a do perfil. Sem foto, o aluno pode adicionar uma aqui mesmo (vale também para a conta).
function reviewPhoto(photo) {
  const box = $('reviewWithPhoto');
  window.NexoFoto?.paint($('reviewPhotoPreview'), photo ? 'Sua foto do perfil' : '');
  box.disabled = !photo;
  if (!photo) box.checked = false;
  $('reviewPhotoPick').textContent = photo ? 'Trocar foto' : 'Adicionar foto';
  $('reviewPhotoHint').textContent = photo ? 'A foto passa pela aprovação da equipe junto com a avaliação. Sem marcar, a avaliação aparece com as suas iniciais.'
    : 'Sem foto, a avaliação aparece com as suas iniciais. Para publicar com foto, adicione uma ao seu perfil.';
}
window.NexoFoto?.onChange(photo => { if ($('reviewDialog').open) { reviewPhoto(photo); if (photo) $('reviewWithPhoto').checked = true; } });
$('reviewPhotoPick').onclick = () => {
  window.NexoFoto?.choose().catch(error => { $('reviewStatus').textContent = error.message; });
};
$('reviewCancel').onclick = () => $('reviewDialog').close();
$('reviewForm').onsubmit = async event => {
  event.preventDefault();
  const f = event.target.elements, say = text => { $('reviewStatus').textContent = text; };
  const nota = Number(f.nota.value);
  if (!nota) return say('Escolha uma nota de 1 a 5 estrelas.');
  const idade = Number(f.idade.value);
  if (f.nome.value.trim().length < 2) { f.nome.focus(); return say('Informe como seu nome deve aparecer.'); }
  if (!Number.isInteger(idade) || idade < 18 || idade > 100) { f.idade.focus(); return say('Informe a sua idade. A publicação é para quem tem 18 anos ou mais.'); }
  if (f.cidade.value.trim().length < 2) { f.cidade.focus(); return say('Informe a sua cidade.'); }
  if (!f.uf.value) { f.uf.focus(); return say('Escolha o seu estado.'); }
  if (!f.autorizo.checked) return say('Para enviar, autorize a publicação da avaliação.');
  const body = { curso: reviewing.slug, nota, nome: f.nome.value.trim(), idade, cidade: f.cidade.value.trim(), uf: f.uf.value, comFoto: f.comFoto.checked, autorizo: true };
  if (f.comentario.value.trim()) body.comentario = f.comentario.value.trim();
  $('reviewSend').disabled = true;
  try {
    const r = await fetch('/api/v1/reviews', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { $('reviewDialog').close(); lock(); return; }
    if (!r.ok) { if (data.field && f[data.field]) f[data.field].focus?.(); return say(data.error || 'Não foi possível enviar agora. Tente de novo.'); }
    say('Avaliação enviada. Ela aparece no site depois da aprovação da equipe' + (body.comFoto ? ', junto com a sua foto' : '') + '. Obrigado!');
    $('reviewSend').hidden = true;
    reviewing.button.textContent = 'Avaliação enviada';
    reviewing.button.disabled = true;
  } catch { say('Sem conexão no momento. Tente de novo.'); }
  finally { $('reviewSend').disabled = false; }
};
// Entrada: sem sessão, vai para a página de entrada e volta para cá depois do código de confirmação.
function toLogin() { location.replace('/entrar?next=' + encodeURIComponent('/aluno' + location.search + location.hash)); }
async function start() {
  const state = await window.NEXO_SESSION.get();
  if (state.role === 'student') { refresh().catch(() => { lock(); $('lockedText').textContent = 'Não foi possível abrir a sua área agora. Recarregue a página.'; }); return; }
  lock();
  if (state.role === 'admin') {
    $('lockedText').textContent = 'Você entrou com a conta da equipe. A Área do Aluno é exclusiva para alunos.';
    $('lockedActions').replaceChildren(Object.assign(document.createElement('a'), { className: 'btn btn-primary', href: '/gestao', textContent: 'Ir para a Administração' }));
    $('lockedActions').hidden = false;
    return;
  }
  toLogin();
}
window.NEXO_SESSION.on(state => { if (state.role !== 'student' && document.body.dataset.session === 'on') { lock(); if (!state.leaving) toLogin(); } });
start();

// Compra confirmada (na Área do Aluno, ou no site em outra aba): a biblioteca recarrega com as matrículas novas.
addEventListener('nexo:compra', () => { if (document.body.dataset.session === 'on') { void enrollments(session); void globalThis.nexoMail?.update(); } });
// Sessão encerrada durante uma consulta da loja: volta para a entrada, como nas outras telas.
addEventListener('nexo:sem-sessao', () => { if (document.body.dataset.session === 'on') { lock(); toLogin(); } });
// O ambiente de estudo avisa quando o progresso ou os certificados mudam.
addEventListener('nexo:progresso', () => { if (document.body.dataset.session === 'on') void enrollments(session); });
addEventListener('nexo:certificados', () => { if (document.body.dataset.session === 'on') { void certificates(session); void profile(session); } });
