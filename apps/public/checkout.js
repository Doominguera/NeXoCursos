// NeXo Cursos — checkout em três etapas: identificação, pagamento por Pix e confirmação.
// Todos os valores vêm do servidor; o navegador só exibe e envia o código do cupom. O status do Pix
// é consultado sozinho enquanto o pedido está pendente; não existe confirmação manual pelo comprador.
(() => {
  const $ = id => document.getElementById(id);
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const params = new URLSearchParams(location.search);
  const versionId = params.get('versao') || '';
  const slugParam = /^[a-z0-9-]{3,80}$/.test(params.get('curso') || '') ? params.get('curso') : '';
  const status = (text, kind = '') => { $('co-status').textContent = text; $('co-status').dataset.kind = kind; };
  const PANELS = ['co-loading', 'co-empty', 'co-signin', 'co-enrolled', 'co-who', 'co-method', 'co-coupon', 'co-pay', 'co-pix', 'co-done', 'co-expired'];
  const show = (...ids) => { for (const id of PANELS) $(id).hidden = !ids.includes(id); };
  const STEPS = ['step-id', 'step-pay', 'step-done'];
  const step = name => STEPS.forEach((id, i) => {
    if (id === name) $(id).setAttribute('aria-current', 'step'); else $(id).removeAttribute('aria-current');
    $(id).classList.toggle('done', i < STEPS.indexOf(name));
  });
  // Cupom digitado fica só nesta aba, para sobreviver à ida até "Entrar" e à volta.
  const saved = { key: 'nexo-cupom:' + versionId,
    get() { try { return sessionStorage.getItem(this.key) || ''; } catch { return ''; } },
    set(v) { try { v ? sessionStorage.setItem(this.key, v) : sessionStorage.removeItem(this.key); } catch { /* indisponível */ } } };
  let offer, course, quote = null, orderId, requestId = crypto.randomUUID(), timer, poll, pollStarted = 0, simulation = false;

  async function api(path, body) {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    let data = {};
    try { data = await response.json(); } catch { /* sem corpo */ }
    return { status: response.status, data };
  }
  function courseCard(course) {
    const art = (window.NEXO_COVERS || {})[course?.cover || course?.slug || slugParam] || window.NEXO_COVER_FALLBACK;
    if (art) { const t = document.createElement('template'); t.innerHTML = art; $('sum-cover').replaceChildren(t.content); }
    if (course) $('sum-meta').textContent = course.category + ' · ' + course.hours + ' horas · Online · Certificado de curso livre';
  }
  function summary(q) {
    $('sum-course').textContent = course?.title || offer.title;
    const lines = [['Valor do curso', brl(offer.priceCents)]];
    const promo = q ? q.offerDiscountCents : offer.discountCents;
    if (promo) lines.push(['Promoção' + (offer.discountUntil ? ' até ' + new Date(offer.discountUntil * 1000).toLocaleDateString('pt-BR') : ''), '− ' + brl(promo)]);
    if (q?.coupon) lines.push(['Cupom ' + q.coupon.code, '− ' + brl(q.coupon.discountCents)]);
    $('sum-lines').replaceChildren(...lines.flatMap(([k, v]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })]));
    const total = q ? q.amountCents : offer.priceCents - offer.discountCents;
    $('sum-total').textContent = brl(total);
    const saving = offer.priceCents - total;
    $('sum-save').hidden = saving <= 0;
    $('sum-save').textContent = saving > 0 ? 'Você economiza ' + brl(saving) + ' (' + (Math.round(saving * 10000 / offer.priceCents) / 100).toLocaleString('pt-BR') + '%)' : '';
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
  // Consulta automática: a cada 5 s nos dois primeiros minutos, depois a cada 15 s; pausa com a aba oculta.
  function watch() {
    clearTimeout(poll);
    if (!orderId) return;
    if (!pollStarted) pollStarted = Date.now();
    poll = setTimeout(async () => {
      if (document.hidden) return;
      const r = await api('pix/orders/' + orderId + '/sync', {}).catch(() => null);
      if (r?.status === 200) render(r.data); else watch();
    }, Date.now() - pollStarted < 120000 ? 5000 : 15000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && orderId && !$('co-pix').hidden) { pollStarted = Date.now(); sync(); } });
  async function sync() {
    clearTimeout(poll);
    const r = await api('pix/orders/' + orderId + '/sync', {});
    if (r.status === 200) render(r.data); else { status(r.data.error || 'Consulta indisponível.', 'error'); watch(); }
    return r;
  }
  function stop() { clearInterval(timer); clearTimeout(poll); pollStarted = 0; }
  function expired() {
    stop();
    $('co-qr').removeAttribute('src'); $('co-code').value = '';
    orderId = undefined; requestId = crypto.randomUUID();
    show('co-who', 'co-expired'); step('step-pay'); status('');
  }
  function render(data) {
    orderId = data.orderId;
    if (data.status === 'confirmed') {
      stop(); saved.set(''); show('co-who', 'co-done'); step('step-done'); status('');
      $('co-done').querySelector('h2').focus?.();
      return;
    }
    if (data.status === 'pending' && data.expiresMs > Date.now() && data.copyPaste) {
      show('co-who', 'co-pix'); step('step-pay');
      $('co-qr').src = data.qrImage; $('co-code').value = data.copyPaste;
      $('co-amount-pix').textContent = brl(data.amountCents);
      $('co-sim-note').hidden = !simulation;
      countdown(data.expiresMs);
      watch();
      return;
    }
    expired();
  }
  async function busy(button, task) {
    const label = button.textContent; button.disabled = true; button.textContent = 'Aguarde…';
    try { await task(); } catch { status('Sem conexão com o servidor. Tente de novo.', 'error'); }
    finally { button.disabled = false; button.textContent = label; }
  }
  async function applyCoupon(code) {
    const r = await api('pix/quote', { versionId, ...(code ? { coupon: code } : {}) });
    if (r.status === 200) {
      quote = r.data; summary(quote); saved.set(quote.coupon ? quote.coupon.code : '');
      $('coupon-msg').textContent = quote.coupon ? 'Cupom aplicado: ' + brl(quote.coupon.discountCents) + ' de desconto.' : code ? '' : 'Cupom removido.';
      $('coupon-msg').dataset.kind = 'success'; $('coupon').removeAttribute('aria-invalid');
    } else {
      $('coupon-msg').textContent = r.data.error || 'Não foi possível aplicar o cupom.';
      $('coupon-msg').dataset.kind = 'error'; $('coupon').setAttribute('aria-invalid', 'true');
    }
    return r;
  }

  $('co-coupon').addEventListener('submit', event => {
    event.preventDefault();
    const code = $('coupon').value.trim();
    busy(event.submitter || $('co-coupon').querySelector('button'), () => applyCoupon(code));
  });
  $('coupon').addEventListener('input', () => { if (!$('co-signin').hidden) saved.set($('coupon').value.trim()); });
  $('co-pay').addEventListener('click', () => busy($('co-pay'), async () => {
    if (!quote) { const q = await api('pix/quote', { versionId }); if (q.status !== 200) { status(q.data.error || 'Oferta indisponível.', 'error'); return; } quote = q.data; summary(quote); }
    const body = { versionId, requestId, quote: quote.quote, ...(quote.coupon ? { coupon: quote.coupon.code } : {}) };
    const r = await api('pix/orders', body);
    if (r.status === 200) { status(''); render(r.data); }
    else status(r.status === 409 ? 'O preço ou o cupom mudou. Confira o resumo atualizado.' : (r.data.error || 'Não foi possível gerar o Pix.'), 'error');
    if (r.status === 409) { quote = null; requestId = crypto.randomUUID(); const q = await api('pix/quote', { versionId }); if (q.status === 200) { quote = q.data; summary(quote); } }
  }));
  $('co-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('co-code').value); $('co-copy').textContent = 'Copiado'; status('Código copiado. Cole no app do seu banco, na opção Pix Copia e Cola.', 'success'); }
    catch { $('co-code').select(); status('Selecione e copie o código manualmente.'); }
    setTimeout(() => { $('co-copy').textContent = 'Copiar'; }, 2500);
  });
  $('co-check').addEventListener('click', () => busy($('co-check'), async () => {
    const r = await sync();
    if (r.status === 200 && r.data.status === 'pending') status('Ainda não recebemos a confirmação do banco. Seguimos consultando automaticamente.');
  }));
  $('co-retry').addEventListener('click', () => { show('co-who', 'co-method', 'co-coupon', 'co-pay'); step('step-pay'); quote = null; summary(null); });
  $('co-logout').addEventListener('click', async () => {
    await api('logout', {}).catch(() => null);
    location.reload();
  });

  (async () => {
    try {
      const [shop, catalog] = await Promise.all([api('offers'), api('catalog')]);
      simulation = shop.data.mode === 'simulation';
      $('sim-banner').hidden = !['simulation', 'test', 'sandbox'].includes(shop.data.mode);
      offer = (shop.data.items || []).find(item => item.versionId === versionId);
      course = (catalog.data.items || []).find(c => c.versionId === versionId) ||
        (window.NEXO_CATALOG || []).map(c => ({ ...c, hours: 80, cover: c.slug })).find(c => c.slug === slugParam && !offer);
      courseCard(course);
      if (!offer) {
        show('co-empty');
        if (course) { $('sum-course').textContent = course.title; $('sum-total').textContent = 'Em definição'; } else $('sum-title').closest('aside').hidden = true;
        return;
      }
      document.title = 'Matrícula: ' + offer.title + ' | NeXo Cursos';
      if (course?.slug && window.NEXO_TRACK) window.NEXO_TRACK('checkout_view', course.slug);
      summary(null);
      const pendingCode = saved.get();
      if (pendingCode) $('coupon').value = pendingCode;
      const me = await api('me');
      if (me.status !== 200 || me.data.role !== 'student') {
        const next = encodeURIComponent(location.pathname + location.search);
        $('co-login').href = '/entrar?next=' + next; $('co-register').href = '/cadastro?next=' + next;
        show('co-signin'); step('step-id'); return;
      }
      $('co-who-name').textContent = me.data.name || 'conta de aluno';
      step('step-pay');
      const history = await api('pix/orders');
      const mine = (history.data.items || []).filter(o => o.versionId === versionId);
      if (mine.some(o => o.status === 'confirmed')) { show('co-who', 'co-enrolled'); step('step-done'); return; }
      const pending = mine.find(o => o.status === 'pending');
      if (pending) {
        status('Você já tem um Pix gerado para este curso. Retomamos o mesmo pedido.');
        orderId = pending.orderId;
        const r = await api('pix/orders/' + pending.orderId + '/sync', {});
        if (r.status === 200) { render(r.data); return; }
      }
      const q = pendingCode ? await applyCoupon(pendingCode) : await api('pix/quote', { versionId });
      if (q.status === 409) { show('co-who', 'co-enrolled'); step('step-done'); return; }
      if (q.status === 200 && !pendingCode) { quote = q.data; summary(quote); }
      if (q.status !== 200 && pendingCode) { const plain = await api('pix/quote', { versionId }); if (plain.status === 200) { quote = plain.data; summary(quote); } }
      show('co-who', 'co-method', 'co-coupon', 'co-pay');
    } catch { show(); status('Não foi possível carregar a matrícula. Recarregue a página.', 'error'); }
  })();
})();
