const $ = id => document.getElementById(id);
const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
let session = 0, orderId, expiryTimer;
const element = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });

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
  globalThis.nexoMail?.clear();
  globalThis.nexoSupport?.clear();
  $('supportLogin').hidden = false;
  session++;
  clearCheckout();
  $('myCertificates').replaceChildren();
  $('purchaseList').replaceChildren();
  $('purchaseStatus').textContent = 'Nenhuma compra registrada.';
  $('certificateStatus').textContent = 'Entre para consultar os seus certificados.';
  $('myEnrollments').replaceChildren();
  $('lesson').replaceChildren();
  $('lesson').hidden = true;
  $('myEnrollments').hidden = $('studentLogout').hidden = true;
  $('sessionStatus').textContent = '';
  document.body.dataset.session = 'off';
  $('greeting').hidden = true;
  $('dashCourses').textContent = $('dashCertificates').textContent = '0';
  $('resume').hidden = true;
}
// Cartões dos cursos adquiridos: capa do catálogo (ou a trocada pela gestão), progresso e situação reais,
// e o próximo passo. A capa e o botão abrem o ambiente do curso; nada é estimado.
let catalogImages;
const imagesReady = () => catalogImages ??= fetch('/api/v1/catalog', { cache: 'no-store' }).then(r => r.ok ? r.json() : null)
  .then(d => { window.NEXO_MEDIA?.use(d?.items); }).catch(() => null);
function courseState(x) {
  if (!x.totalMinutes) return { key: 'preparing', status: 'Conteúdo em preparação', action: 'Abrir curso' };
  if (x.cycleStatus === 'completed') return { key: 'done', status: 'Concluído', action: 'Abrir curso' };
  if (!x.minutes) return { key: 'new', status: 'Não iniciado', action: 'Iniciar curso' };
  if (x.minutes >= x.totalMinutes) return { key: 'exam', status: 'Avaliação final disponível', action: 'Continuar estudando' };
  return { key: 'progress', status: 'Em andamento', action: 'Continuar estudando' };
}
function courseCard(x) {
  const name = x.catalogTitle || x.title, state = courseState(x), headingId = 'curso-' + x.id;
  const li = element('li', ''); li.className = 'course-card'; li.dataset.status = state.key;
  const art = window.NEXO_MEDIA ? window.NEXO_MEDIA.image(x.cover || x.slug || '', 'cover', { title: name, sizes: '(max-width: 640px) 92vw, 320px' }) : element('span', '');
  const cover = element('button', ''); cover.type = 'button'; cover.className = 'course-cover';
  if (art.tagName !== 'IMG') cover.setAttribute('aria-label', 'Abrir o curso ' + name);
  cover.append(art);
  const body = element('div', ''); body.className = 'course-body';
  const status = element('p', state.status); status.className = 'course-status';
  const title = element('h3', name); title.id = headingId;
  body.append(status, title);
  if (x.totalMinutes) {
    const pct = Math.min(100, Math.floor(x.minutes * 100 / x.totalMinutes));
    const bar = Object.assign(document.createElement('progress'), { max: x.totalMinutes, value: x.minutes });
    bar.setAttribute('aria-label', 'Carga horária cumprida em ' + name);
    const hours = n => (n / 60).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const text = element('p', pct + '% concluído · ' + hours(x.minutes) + ' de ' + hours(x.totalMinutes) + ' horas validadas'); text.className = 'course-pct';
    body.append(bar, text);
  } else body.append(Object.assign(element('p', 'O progresso aparece quando o conteúdo do curso for liberado.'), { className: 'course-pct' }));
  const cert = element('p', x.certified ? 'Certificado emitido: veja em Meus certificados.'
    : state.key === 'done' ? 'Curso concluído; o certificado ainda não foi emitido.'
    : 'Certificado ao cumprir toda a carga horária e tirar nota 7 ou mais na avaliação final.');
  cert.className = 'course-cert';
  const open = element('button', state.action); open.type = 'button'; open.setAttribute('aria-describedby', headingId);
  body.append(cert, open);
  // Avaliação do curso: só para cursos do catálogo; a API confere a matrícula e impede avaliações repetidas.
  if (x.slug) {
    const rate = element('button', 'Avaliar curso'); rate.type = 'button'; rate.className = 'ghost';
    rate.setAttribute('aria-describedby', headingId);
    rate.onclick = () => openReview(x.slug, name, rate);
    body.append(rate);
  }
  cover.onclick = open.onclick = () => { openCourse({ ...x, title: name }); $('lesson').scrollIntoView({ block: 'start' }); };
  li.append(cover, body);
  return li;
}
async function enrollments(epoch) {
  const [{ items }] = await Promise.all([api('enrollments'), imagesReady()]);
  if (epoch !== session) return;
  $('myEnrollments').replaceChildren(...(items.length ? items.map(courseCard) : [element('li', 'Nenhuma matrícula disponível')]));
  $('myEnrollments').hidden = false;
  $('dashCourses').textContent = String(items.length);
  $('resume').hidden = !items.length;
  if (items.length) {
    const next = items.find(x => x.cycleStatus !== 'completed') || items[0];
    $('resumeTitle').textContent = next.catalogTitle || next.title;
    $('continueStudy').onclick = () => { openCourse({ ...next, title: next.catalogTitle || next.title }); $('cursos').scrollIntoView({ block: 'start' }); };
  }
}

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
    form.append(element('h4', kind === 'recovery' ? 'Recuperação ' + (ordinal - 3) : 'Avaliação ' + ordinal));
    questions.forEach((q, i) => {
      const group = document.createElement('fieldset');
      group.append(element('legend', q.prompt));
      q.options.forEach((option, j) => {
        const label = document.createElement('label');
        label.append(Object.assign(document.createElement('input'), {
          type: 'radio', name: 'q' + i, value: j, required: true
        }), ' ' + option);
        group.append(label);
      });
      form.append(group);
    });
    const submit = element('button', 'Enviar respostas');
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
async function certificates(epoch) {
  try {
    const { items } = await api('certificates');
    if (epoch !== session) return;
    $('dashCertificates').textContent = String(items.filter(item => item.revoked_at === null).length);
    $('certificateStatus').textContent = items.length ? 'Baixe o PDF ou compartilhe o link de verificação pública de cada certificado.' :
      'Nenhum certificado emitido.';
    $('myCertificates').replaceChildren(...items.map(item => {
      const li = element('li', item.title + ' · ');
      if (item.revoked_at !== null) { li.append('Revogado'); return li; }
      for (const [label, path] of [['Baixar PDF', 'pdf'], ['Manifesto', 'manifest'], ['Verificar', 'verify']]) {
        const a = element('a', label);
        a.href = path === 'verify' ? '/certificado?id=' + item.id : '/api/v1/certificates/' + item.id + '/' + path;
        li.append(a, ' ');
      }
      return li;
    }));
  } catch {
    if (epoch === session) $('certificateStatus').textContent = 'Consulta de certificados indisponível.';
  }
}

async function purchases(epoch) {
  try {
    const { items } = await api('pix/orders');
    if (epoch !== session) return;
    const label = { confirmed: 'Pago', pending: 'Aguardando pagamento', cancelled: 'Cancelado ou vencido' };
    $('purchaseStatus').textContent = items.length ? '' : 'Nenhuma compra registrada.';
    $('purchaseList').replaceChildren(...items.map(o => {
      const li = element('li', o.title + ' · ' + money(o.amountCents) + (o.coupon ? ' · cupom ' + o.coupon : '') + ' · ' + label[o.status] +
        ' · ' + new Date(o.createdAt * 1000).toLocaleDateString('pt-BR') + ' ');
      if (o.status === 'pending') li.append(Object.assign(element('a', 'Retomar pagamento'), { href: '/checkout?versao=' + encodeURIComponent(o.versionId) }));
      return li;
    }));
  } catch { if (epoch === session) $('purchaseStatus').textContent = 'Histórico de compras indisponível no momento.'; }
}

async function refresh() {
  const epoch = ++session;
  const me = await api('me');
  if (me.role !== 'student') throw Error('Acesso restrito ao aluno');
  await enrollments(epoch);
  if (session !== epoch) return;
  document.body.dataset.session = 'on';
  $('studentLogout').hidden = false;
  $('sessionStatus').textContent = 'Sessão ativa';
  const first = typeof me.name === 'string' ? me.name.split(' ')[0] : '';
  $('greeting').textContent = first ? 'Olá, ' + first + '. Bom ver você de volta.' : '';
  $('greeting').hidden = !first;
  globalThis.nexoMail?.start(me, lock);
  globalThis.nexoSupport?.start(me, lock);
  $('supportLogin').hidden = !!globalThis.nexoSupport;
  void certificates(epoch);
  void purchases(epoch);
  clearCheckout();
  // Pagamento de teste: ferramenta interna da homologação, só com ?qa=1 (a API também só responde fora da produção).
  if (new URLSearchParams(location.search).get('qa') !== '1') return;
  try {
    const { mode, items } = await api('qa/checkout');
    if (session !== epoch || !items.length) return;
    $('qaPixStatus').textContent = (mode === 'simulation' ? 'Simulação local.' : 'Sandbox externo.') + ' Não realize pagamentos reais.';
    for (const item of items) {
      const button = document.createElement('button');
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
// Envio de avaliação: nota, comentário opcional, nome de exibição e autorização. Vai para a moderação.
let reviewing = null;
function openReview(slug, name, button) {
  reviewing = { slug, button };
  const form = $('reviewForm');
  form.reset();
  $('reviewStatus').textContent = '';
  $('reviewSend').hidden = false;
  $('reviewCourse').textContent = name;
  const first = ($('greeting').textContent.match(/^Olá, ([^.]+)\./) || [])[1] || '';
  $('reviewName').value = first;
  $('reviewDialog').showModal();
}
$('reviewCancel').onclick = () => $('reviewDialog').close();
$('reviewForm').onsubmit = async event => {
  event.preventDefault();
  const f = event.target.elements, say = text => { $('reviewStatus').textContent = text; };
  const nota = Number(f.nota.value);
  if (!nota) return say('Escolha uma nota de 1 a 5 estrelas.');
  if (!f.autorizo.checked) return say('Para enviar, autorize a publicação da avaliação.');
  const body = { curso: reviewing.slug, nota, nome: f.nome.value.trim(), autorizo: true };
  if (f.comentario.value.trim()) body.comentario = f.comentario.value.trim();
  $('reviewSend').disabled = true;
  try {
    const r = await fetch('/api/v1/reviews', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) { $('reviewDialog').close(); lock(); return; }
    if (!r.ok) return say(data.error || 'Não foi possível enviar agora. Tente de novo.');
    say('Avaliação enviada. Ela aparece no site depois da moderação. Obrigado!');
    $('reviewSend').hidden = true;
    reviewing.button.textContent = 'Avaliação enviada';
    reviewing.button.disabled = true;
  } catch { say('Sem conexão no momento. Tente de novo.'); }
  finally { $('reviewSend').disabled = false; }
};
// Entrada: sem sessão, vai para a página de entrada e volta para cá depois do código de confirmação.
function toLogin() { location.replace('/entrar?next=' + encodeURIComponent('/student' + location.search + location.hash)); }
async function start() {
  const state = await window.NEXO_SESSION.get();
  if (state.role === 'student') { refresh().catch(() => { lock(); $('lockedText').textContent = 'Não foi possível abrir a sua área agora. Recarregue a página.'; }); return; }
  lock();
  if (state.role === 'admin') {
    $('lockedText').textContent = 'Você entrou com a conta da equipe. A Área do Aluno é exclusiva para alunos.';
    $('lockedActions').replaceChildren(Object.assign(document.createElement('a'), { className: 'primary', href: '/gestao', textContent: 'Ir para a Administração' }));
    $('lockedActions').hidden = false;
    return;
  }
  toLogin();
}
window.NEXO_SESSION.on(state => { if (state.role !== 'student' && document.body.dataset.session === 'on') { lock(); toLogin(); } });
start();
