const $ = id => document.getElementById(id);
const money = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
let session = 0, orderId, expiryTimer;

async function api(path, body) {
  const response = await fetch('/api/v1/' + path, {
    credentials: 'same-origin', cache: 'no-store',
    ...(body === undefined ? {} : {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    })
  });
  if (!response.ok) {
    if (response.status === 401 && path !== 'login') lock();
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
  $('charge').hidden = $('qaCheckout').hidden = true;
  $('offers').replaceChildren();
  for (const id of ['qaPixStatus', 'qaResult', 'amount', 'chargeTitle']) $(id).textContent = '';
}
function lock() {
  session++;
  clearCheckout();
  $('myEnrollments').replaceChildren();
  $('myEnrollments').hidden = $('studentLogout').hidden = true;
  $('studentLogin').hidden = false;
  $('sessionStatus').textContent = '';
}
async function enrollments(epoch) {
  const { items } = await api('enrollments');
  if (epoch !== session) return;
  const labels = items.length ? items.map(x => x.title + ' — versão ' + x.version) : ['Nenhuma matrícula disponível'];
  $('myEnrollments').replaceChildren(...labels.map(textContent => Object.assign(document.createElement('li'), { textContent })));
  $('myEnrollments').hidden = false;
}
function busy(disabled) {
  for (const button of $('qaCheckout').querySelectorAll('button')) button.disabled = disabled;
}
async function displayOrder(title, path, body) {
  const epoch = session;
  busy(true);
  clearCode();
  $('qaResult').textContent = 'Consultando o provedor…';
  try {
    const data = await api(path, body);
    if (epoch !== session) return;
    orderId = data.orderId;
    $('chargeTitle').textContent = title;
    $('charge').hidden = false;
    $('check').hidden = data.status !== 'pending';
    $('amount').textContent = data.amountCents ? money(data.amountCents) : '';
    if (data.status === 'confirmed') {
      $('qaResult').textContent = 'Pagamento de teste confirmado.';
      await enrollments(epoch);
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
async function refresh() {
  const epoch = ++session;
  const me = await api('me');
  if (me.role !== 'student') throw Error('Acesso restrito ao aluno');
  await enrollments(epoch);
  if (session !== epoch) return;
  $('studentLogin').hidden = true;
  $('studentLogout').hidden = false;
  $('sessionStatus').textContent = 'Sessão ativa';
  clearCheckout();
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
      button.onclick = () => item.orderId ? displayOrder(item.title, 'pix/orders/' + item.orderId + '/sync', {}) :
        displayOrder(item.title, 'pix/orders', { versionId: item.versionId, quote: item.quote, requestId });
      $('offers').append(button);
    }
    $('qaCheckout').hidden = false;
  } catch { /* Checkout opcional. As matrículas continuam disponíveis. */ }
}
$('check').onclick = () => displayOrder($('chargeTitle').textContent, 'pix/orders/' + orderId + '/sync', {});
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('copyPaste').value);
    $('qaResult').textContent = 'Código de teste copiado. Nenhum pagamento foi realizado.';
  } catch { $('copyPaste').select(); }
};
$('studentLogin').onsubmit = async event => {
  event.preventDefault();
  try { await api('login', { code: event.target.elements.code.value }); await refresh(); }
  catch (error) { lock(); $('sessionStatus').textContent = error.message; }
  finally { event.target.reset(); }
};
$('studentLogout').onclick = async () => {
  try { await api('logout', {}); lock(); $('sessionStatus').textContent = 'Sessão encerrada'; }
  catch (error) { $('sessionStatus').textContent = error.message; }
};
refresh().catch(() => lock());
