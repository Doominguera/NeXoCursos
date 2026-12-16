// NeXo Cursos — checkout: resumo, cupom, Pix individual, acompanhamento e confirmação.
// Todos os valores vêm do servidor; o navegador só exibe e envia o código do cupom.
(() => {
  const $ = id => document.getElementById(id);
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const versionId = new URLSearchParams(location.search).get('versao') || '';
  const status = (text, kind = '') => { $('co-status').textContent = text; $('co-status').dataset.kind = kind; };
  const show = (...ids) => { for (const id of ['co-loading', 'co-empty', 'co-signin', 'co-enrolled', 'co-coupon', 'co-pay', 'co-pix', 'co-done', 'co-expired']) $(id).hidden = !ids.includes(id); };
  const step = name => { for (const id of ['step-summary', 'step-pay', 'step-done']) { if (id === name) $(id).setAttribute('aria-current', 'step'); else $(id).removeAttribute('aria-current'); } };
  let offer, quote = null, orderId, requestId = crypto.randomUUID(), timer, simulation = false;

  async function api(path, body) {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    let data = {};
    try { data = await response.json(); } catch { /* sem corpo */ }
    return { status: response.status, data };
  }
  function summary(q) {
    $('sum-course').textContent = offer.title;
    const lines = [['Preço', brl(offer.priceCents)]];
    const promo = q ? q.offerDiscountCents : offer.discountCents;
    if (promo) lines.push(['Promoção' + (offer.discountUntil ? ' até ' + new Date(offer.discountUntil * 1000).toLocaleDateString('pt-BR') : ''), '− ' + brl(promo)]);
    if (q?.coupon) lines.push(['Cupom ' + q.coupon.code, '− ' + brl(q.coupon.discountCents)]);
    $('sum-lines').replaceChildren(...lines.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
    $('sum-total').textContent = brl(q ? q.amountCents : offer.priceCents - offer.discountCents);
  }
  function countdown(expiresMs) {
    clearInterval(timer);
    const tick = () => {
      const left = expiresMs - Date.now();
      if (left <= 0) { clearInterval(timer); expired(); return; }
      const min = Math.ceil(left / 60000);
      $('co-expiry').textContent = 'Válido até ' + new Date(expiresMs).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
        ' (' + (min === 1 ? 'menos de 1 minuto' : min + ' minutos') + ')';
    };
    tick();
    timer = setInterval(tick, 15000);
  }
  function expired() {
    clearInterval(timer);
    $('co-qr').removeAttribute('src'); $('co-code').value = '';
    orderId = undefined; requestId = crypto.randomUUID();
    show('co-expired'); step('step-pay'); status('');
  }
  function render(data) {
    orderId = data.orderId;
    if (data.status === 'confirmed') {
      clearInterval(timer); show('co-done'); step('step-done'); status('');
      return;
    }
    if (data.status === 'pending' && data.expiresMs > Date.now() && data.copyPaste) {
      show('co-pix'); step('step-pay');
      $('co-qr').src = data.qrImage; $('co-code').value = data.copyPaste;
      $('co-amount-pix').textContent = brl(data.amountCents);
      $('co-simulate').hidden = !simulation;
      countdown(data.expiresMs);
      return;
    }
    expired();
  }
  async function busy(button, task) {
    const label = button.textContent; button.disabled = true; button.textContent = 'Aguarde…';
    try { await task(); } catch { status('Sem conexão com o servidor. Tente de novo.', 'error'); }
    finally { button.disabled = false; button.textContent = label; }
  }

  $('co-coupon').addEventListener('submit', event => {
    event.preventDefault();
    const code = $('coupon').value.trim();
    busy(event.submitter || $('co-coupon').querySelector('button'), async () => {
      const r = await api('pix/quote', { versionId, ...(code ? { coupon: code } : {}) });
      if (r.status === 200) {
        quote = r.data; summary(quote);
        $('coupon-msg').textContent = quote.coupon ? 'Cupom aplicado: ' + brl(quote.coupon.discountCents) + ' de desconto.' : 'Cupom removido.';
        $('coupon-msg').dataset.kind = 'success'; $('coupon').removeAttribute('aria-invalid');
      } else {
        $('coupon-msg').textContent = r.data.error || 'Não foi possível aplicar o cupom.';
        $('coupon-msg').dataset.kind = 'error'; $('coupon').setAttribute('aria-invalid', 'true');
      }
    });
  });
  $('co-pay').addEventListener('click', () => busy($('co-pay'), async () => {
    if (!quote) { const q = await api('pix/quote', { versionId }); if (q.status !== 200) { status(q.data.error || 'Oferta indisponível.', 'error'); return; } quote = q.data; summary(quote); }
    const body = { versionId, requestId, quote: quote.quote, ...(quote.coupon ? { coupon: quote.coupon.code } : {}) };
    const r = await api('pix/orders', body);
    if (r.status === 200) { status(''); render(r.data); }
    else status(r.status === 409 ? 'O preço ou o cupom mudou. Confira o resumo atualizado.' : (r.data.error || 'Não foi possível gerar o Pix.'), 'error');
    if (r.status === 409) { quote = null; requestId = crypto.randomUUID(); const q = await api('pix/quote', { versionId }); if (q.status === 200) { quote = q.data; summary(quote); } }
  }));
  $('co-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('co-code').value); $('co-copy').textContent = 'Copiado'; status('Código copiado. Cole no app do seu banco.', 'success'); }
    catch { $('co-code').select(); status('Selecione e copie o código manualmente.'); }
    setTimeout(() => { $('co-copy').textContent = 'Copiar'; }, 2500);
  });
  $('co-check').addEventListener('click', () => busy($('co-check'), async () => {
    const r = await api('pix/orders/' + orderId + '/sync', {});
    if (r.status === 200) { render(r.data); if (r.data.status === 'pending') status('Ainda não recebemos a confirmação do banco. Tente de novo em instantes.'); }
    else status(r.data.error || 'Consulta indisponível.', 'error');
  }));
  $('co-simulate').addEventListener('click', () => busy($('co-simulate'), async () => {
    const r = await api('pix/orders/' + orderId + '/simulate', {});
    if (r.status === 200) render(r.data); else status(r.data.error || 'Simulação indisponível.', 'error');
  }));
  $('co-retry').addEventListener('click', () => { show('co-coupon', 'co-pay'); step('step-summary'); quote = null; summary(null); });

  (async () => {
    try {
      const shop = await api('offers');
      simulation = shop.data.mode === 'simulation';
      $('sim-banner').hidden = !['simulation', 'test', 'sandbox'].includes(shop.data.mode);
      offer = (shop.data.items || []).find(item => item.versionId === versionId);
      if (!offer) { show('co-empty'); $('sum-title').closest('aside').hidden = true; return; }
      document.title = 'Matrícula: ' + offer.title + ' | NeXo Cursos';
      summary(null);
      const me = await api('me');
      if (me.status !== 200 || me.data.role !== 'student') {
        const next = encodeURIComponent(location.pathname + location.search);
        $('co-login').href = '/entrar?next=' + next; $('co-register').href = '/cadastro?next=' + next;
        show('co-signin'); return;
      }
      const history = await api('pix/orders');
      const mine = (history.data.items || []).filter(o => o.versionId === versionId);
      if (mine.some(o => o.status === 'confirmed')) { show('co-enrolled'); step('step-done'); return; }
      const pending = mine.find(o => o.status === 'pending');
      if (pending) {
        status('Você já tem um Pix gerado para este curso. Retomamos o mesmo pedido.');
        const r = await api('pix/orders/' + pending.orderId + '/sync', {});
        if (r.status === 200) { render(r.data); return; }
      }
      const q = await api('pix/quote', { versionId });
      if (q.status === 409) { show('co-enrolled'); return; }
      if (q.status === 200) { quote = q.data; summary(quote); }
      show('co-coupon', 'co-pay');
    } catch { show(); status('Não foi possível carregar a matrícula. Recarregue a página.', 'error'); }
  })();
})();
