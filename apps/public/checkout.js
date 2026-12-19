// NeXo Cursos — checkout em três etapas: identificação, pagamento por Pix e confirmação.
// Aceita um curso (?versao=) ou o carrinho com até 3 cursos (?itens=slug,slug,slug&combo=preset).
// Todos os valores vêm do servidor; o navegador só exibe e envia o código do cupom. O status do Pix
// é consultado sozinho enquanto o pedido está pendente; não existe confirmação manual pelo comprador.
(() => {
  const $ = id => document.getElementById(id);
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const params = new URLSearchParams(location.search);
  const versionId = params.get('versao') || '';
  const slugParam = /^[a-z0-9-]{3,80}$/.test(params.get('curso') || '') ? params.get('curso') : '';
  const itemSlugs = /^[a-z0-9-]{3,80}(,[a-z0-9-]{3,80}){0,2}$/.test(params.get('itens') || '') ? [...new Set(params.get('itens').split(','))] : null;
  const preset = /^[a-z0-9-]{3,80}$/.test(params.get('combo') || '') ? params.get('combo') : undefined;
  const cartMode = !!itemSlugs;
  const status = (text, kind = '') => { $('co-status').textContent = text; $('co-status').dataset.kind = kind; };
  const PANELS = ['co-loading', 'co-empty', 'co-signin', 'co-enrolled', 'co-who', 'co-method', 'co-combo-note', 'co-coupon', 'co-pay', 'co-pix', 'co-done', 'co-expired', 'co-conflict'];
  const show = (...ids) => { for (const id of PANELS) if ($(id)) $(id).hidden = !ids.includes(id); };
  const payPanels = () => ['co-who', 'co-method', ...(couponAllowed() ? ['co-coupon'] : ['co-combo-note']), 'co-pay'];
  const STEPS = ['step-id', 'step-pay', 'step-done'];
  const LATE_MSG = 'Recebemos um pagamento deste Pix depois do vencimento. Ele ficou registrado e a equipe vai analisar (estorno ou liberação da matrícula). Não é preciso pagar de novo; fale com o suporte se tiver dúvidas.';
  const RESOLVED = { estorno: 'a equipe registrou o estorno', matricula: 'a equipe liberou a matrícula', outro: 'a equipe registrou uma decisão' };
  const step = name => STEPS.forEach((id, i) => {
    if (id === name) $(id).setAttribute('aria-current', 'step'); else $(id).removeAttribute('aria-current');
    $(id).classList.toggle('done', i < STEPS.indexOf(name));
  });
  // Cupom digitado fica só nesta aba, para sobreviver à ida até "Entrar" e à volta.
  const saved = { key: 'nexo-cupom:' + (versionId || (itemSlugs || []).join(',')),
    get() { try { return sessionStorage.getItem(this.key) || ''; } catch { return ''; } },
    set(v) { try { v ? sessionStorage.setItem(this.key, v) : sessionStorage.removeItem(this.key); } catch { /* indisponível */ } } };
  let offer, course, courses = [], combos = null, quote = null, orderId, requestId = crypto.randomUUID(), timer, poll, pollStarted = 0, simulation = false;
  const items = () => courses.map(c => c.versionId);
  const couponAllowed = () => !cartMode || courses.length < 2 || combos?.couponStack;
  const quoteBody = code => cartMode ? { items: items(), ...(code ? { coupon: code } : {}), ...(preset ? { preset } : {}) } : { versionId, ...(code ? { coupon: code } : {}) };

  async function api(path, body) {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    let data = {};
    try { data = await response.json(); } catch { /* sem corpo */ }
    return { status: response.status, data };
  }
  const art = (slug, sizes = '(max-width: 900px) 112px, 360px') => {
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(slug, 'cover', { decorative: true, sizes });
    const t = document.createElement('template'); t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || ''; return t.content;
  };
  const node = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  function courseCard(c) {
    $('sum-cover').replaceChildren(art(c?.cover || c?.slug || slugParam));
    if (c) $('sum-meta').textContent = c.category + ' · ' + c.hours + ' horas · Online · Certificado digital';
  }
  function lines(list) {
    $('sum-lines').replaceChildren(...list.flatMap(([k, v]) => [node('dt', k), node('dd', v)]));
  }
  function summary(q) {
    if (cartMode) return cartSummary(q);
    $('sum-course').textContent = course?.title || offer.title;
    const rows = [['Valor do curso', brl(offer.priceCents)]];
    const promo = q ? q.offerDiscountCents : offer.discountCents;
    if (promo) rows.push(['Promoção' + (offer.discountUntil ? ' até ' + new Date(offer.discountUntil * 1000).toLocaleDateString('pt-BR') : ''), '− ' + brl(promo)]);
    if (q?.coupon) rows.push(['Cupom ' + q.coupon.code, '− ' + brl(q.coupon.discountCents)]);
    lines(rows);
    const total = q ? q.amountCents : offer.priceCents - offer.discountCents;
    $('sum-total').textContent = brl(total);
    const saving = offer.priceCents - total;
    $('sum-save').hidden = saving <= 0;
    $('sum-save').textContent = saving > 0 ? 'Você economiza ' + brl(saving) : '';
  }
  // Resumo do carrinho: com cotação do servidor quando há sessão; antes disso, prévia com as faixas publicadas.
  function cartSummary(q) {
    const preview = window.NEXO_CART?.price(courses.map(c => ({ priceCents: c.finalCents, hours: c.hours })));
    const n = courses.length;
    const label = q?.label || preview?.label || '';
    $('sum-cover').replaceChildren(...courses.map(c => { const s = node('span', undefined, 'sum-thumb'); s.append(art(c.cover || c.slug, '120px')); return s; }));
    $('sum-cover').classList.toggle('multi', n > 1);
    $('sum-course').textContent = n === 1 ? courses[0].title : label + ' · ' + n + ' cursos';
    const hours = q?.hours ?? preview?.hours ?? n * 80;
    $('sum-meta').textContent = hours + ' horas no total · Online · Certificado em cada curso';
    $('sum-items').hidden = n < 2;
    $('sum-items').replaceChildren(...courses.map(c => {
      const it = q?.items.find(i => i.versionId === c.versionId);
      const li = node('li');
      // Preço-base riscado e economia do curso (da API, em centavos), separados do desconto do combo.
      const meta = node('span', c.hours + ' h · ', 'sum-item-meta');
      const ref = !c.savingsCents && c.referenceCents > c.finalCents ? c.referenceCents : null;
      if (ref) meta.append(node('s', brl(ref)), ' ');
      meta.append(node('strong', brl(it?.priceCents ?? c.finalCents)));
      li.append(node('span', c.title, 'sum-item-title'), meta);
      if (ref) li.append(node('span', 'Economize ' + brl(c.referenceSavingsCents), 'save-badge small'));
      return li;
    }));
    const regular = q?.regularCents ?? courses.reduce((s, c) => s + (c.priceCents ?? c.finalCents), 0);
    const promoOff = q ? q.promoDiscountCents : regular - (preview?.sum ?? regular);
    const rows = [[n > 1 ? 'Soma dos valores individuais (' + n + ' cursos)' : 'Valor do curso', brl(regular)]];
    if (promoOff) rows.push(['Promoção', '− ' + brl(promoOff)]);
    const comboOff = q ? q.comboDiscountCents : preview?.save;
    if (comboOff) rows.push(['Desconto do ' + label, '− ' + brl(comboOff)]);
    if (q?.coupon) rows.push(['Cupom ' + q.coupon.code, '− ' + brl(q.coupon.discountCents)]);
    lines(rows);
    const total = q?.amountCents ?? preview?.total ?? 0;
    $('sum-total').textContent = brl(total);
    const saving = regular - total;
    $('sum-save').hidden = saving <= 0;
    $('sum-save').textContent = saving > 0 ? 'Você economiza ' + brl(saving) + (comboOff ? ' com o ' + label : '') : '';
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
  // Já matriculado: o botão leva direto ao curso (compra individual) ou a Meus cursos.
  function enrolledLink() {
    const slug = cartMode ? (courses.length === 1 ? courses[0].slug : '') : course?.slug || slugParam;
    $('co-enrolled').querySelector('a.btn').href = slug ? '/aluno#curso/' + slug : '/aluno#cursos';
  }
  function render(data) {
    orderId = data.orderId;
    if (data.status === 'confirmed') {
      stop(); saved.set(''); show('co-who', 'co-done'); step('step-done'); status('');
      // A Área do Aluno fica no mesmo endereço da compra: a sessão usada aqui já vale lá, sem senha nem código de novo.
      // Curso individual: abre o curso comprado. Combo ou carrinho: abre "Meus cursos" com os recém-liberados em destaque.
      const bought = (cartMode ? courses.map(c => c.slug) : [course?.slug || slugParam]).filter(Boolean);
      const dest = bought.length === 1 ? '/aluno#curso/' + bought[0] : bought.length ? '/aluno#cursos/novos/' + bought.join(',') : '/aluno#cursos';
      const go = $('co-done').querySelector('a.btn');
      go.href = dest; go.textContent = bought.length === 1 ? 'Começar o curso agora' : 'Ver meus cursos agora';
      if (cartMode && courses.length > 1) {
        $('co-done-text').textContent = 'As ' + courses.length + ' matrículas estão liberadas. Abrindo Meus cursos com os cursos novos em destaque:';
        $('co-done-list').hidden = false;
        $('co-done-list').replaceChildren(...courses.map(c => node('li', c.title)));
      } else $('co-done-text').textContent = 'Sua matrícula está liberada. Abrindo o curso em instantes.';
      // O que foi comprado sai do carrinho.
      if (cartMode && window.NEXO_CART) for (const c of courses) window.NEXO_CART.remove(c.slug);
      $('co-done').querySelector('h2').focus?.();
      if (bought.length) setTimeout(() => { if (!document.hidden && location.pathname === '/checkout') location.assign(dest); }, 2500);
      else $('co-done-text').textContent = 'Sua matrícula está liberada. O curso já aparece em Meus cursos.';
      return;
    }
    if (data.status === 'cancelled' && data.late) {
      stop(); show('co-who', 'co-expired'); step('step-pay');
      status(LATE_MSG, 'error');
      return;
    }
    if (data.status === 'pending' && data.expiresMs > Date.now() && data.copyPaste) {
      show('co-who', 'co-pix'); step('step-pay');
      $('co-qr').src = data.qrImage; $('co-code').value = data.copyPaste;
      $('co-amount-pix').textContent = brl(data.amountCents);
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
    const r = await api('pix/quote', quoteBody(code));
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
  // Curso já adquirido ou em outro Pix: mostra qual e oferece continuar sem ele.
  function conflict(data) {
    const c = courses.find(x => x.versionId === data.versionId);
    $('co-conflict-text').textContent = data.error;
    const rest = courses.filter(x => x !== c).map(x => x.slug);
    const fix = $('co-conflict-fix');
    fix.hidden = !c || !rest.length;
    fix.href = '/checkout?itens=' + rest.join(',');
    fix.onclick = () => { if (c && window.NEXO_CART) window.NEXO_CART.remove(c.slug); };
    show('co-who', 'co-conflict'); step('step-pay');
  }

  $('co-coupon').addEventListener('submit', event => {
    event.preventDefault();
    const code = $('coupon').value.trim();
    busy(event.submitter || $('co-coupon').querySelector('button'), () => applyCoupon(code));
  });
  $('coupon').addEventListener('input', () => { if (!$('co-signin').hidden) saved.set($('coupon').value.trim()); });
  $('co-pay').addEventListener('click', () => busy($('co-pay'), async () => {
    if (!quote) { const q = await api('pix/quote', quoteBody()); if (q.status !== 200) { status(q.data.error || 'Oferta indisponível.', 'error'); return; } quote = q.data; summary(quote); }
    const body = cartMode
      ? { items: items(), requestId, quote: quote.quote, ...(quote.coupon ? { coupon: quote.coupon.code } : {}), ...(preset ? { preset } : {}) }
      : { versionId, requestId, quote: quote.quote, ...(quote.coupon ? { coupon: quote.coupon.code } : {}) };
    const r = await api('pix/orders', body);
    if (r.status === 200) { status(''); render(r.data); }
    else status(r.status === 409 ? (cartMode && r.data.error ? r.data.error : 'O preço ou o cupom mudou. Confira o resumo atualizado.') : (r.data.error || 'Não foi possível gerar o Pix.'), 'error');
    if (r.status === 409) { quote = null; requestId = crypto.randomUUID(); const q = await api('pix/quote', quoteBody()); if (q.status === 200) { quote = q.data; summary(quote); } }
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
  $('co-retry').addEventListener('click', () => { show(...payPanels()); step('step-pay'); quote = null; summary(null); });
  $('co-logout').addEventListener('click', async () => {
    await api('logout', {}).catch(() => null);
    location.reload();
  });

  async function signedIn() {
    const me = await api('me');
    if (me.status !== 200 || me.data.role !== 'student') {
      const next = encodeURIComponent(location.pathname + location.search);
      $('co-login').href = '/entrar?next=' + next; $('co-register').href = '/cadastro?next=' + next;
      show('co-signin'); step('step-id'); return false;
    }
    $('co-who-name').textContent = me.data.name || 'conta de aluno';
    step('step-pay');
    return true;
  }

  async function startCart(catalogItems) {
    const map = new Map(catalogItems.map(c => [c.slug, c]));
    courses = itemSlugs.map(s => map.get(s)).filter(Boolean);
    const closed = itemSlugs.filter(s => !map.get(s)?.open || !map.get(s)?.versionId);
    if (!courses.length || closed.length) {
      show('co-empty');
      if (closed.length && courses.length) $('co-empty').querySelector('p').textContent = 'Um dos cursos escolhidos não está com inscrições abertas. Volte ao carrinho e ajuste a seleção.';
      $('sum-title').closest('aside').hidden = !courses.length;
      if (courses.length) cartSummary(null);
      return;
    }
    document.title = 'Matrícula: ' + (courses.length > 1 ? courses.length + ' cursos' : courses[0].title) + ' | NeXo Cursos';
    if (window.NEXO_TRACK) for (const c of courses) window.NEXO_TRACK('checkout_view', c.slug);
    cartSummary(null);
    const pendingCode = saved.get();
    if (pendingCode && couponAllowed()) $('coupon').value = pendingCode;
    if (!await signedIn()) return;
    const history = await api('pix/orders');
    const wanted = items().slice().sort().join();
    const mine = history.data.items || [];
    const same = mine.find(o => o.status === 'pending' && (o.courses || []).map(c => c.versionId).sort().join() === wanted);
    // Pagamento recebido depois do vencimento para estes mesmos cursos: o aluno é avisado antes de pagar de novo.
    const lateOne = mine.find(o => o.late && (o.courses || []).map(c => c.versionId).sort().join() === wanted);
    const lateNote = () => { if (lateOne) status(lateOne.lateResolution ? 'Um Pix vencido destes cursos foi pago depois do prazo e ' + RESOLVED[lateOne.lateResolution] + '. Fale com o suporte se tiver dúvidas antes de gerar um novo Pix.' : LATE_MSG, 'error'); };
    if (same) {
      status('Você já tem um Pix gerado para estes cursos. Retomamos o mesmo pedido.');
      orderId = same.orderId;
      const r = await api('pix/orders/' + same.orderId + '/sync', {});
      if (r.status === 200) { render(r.data); return; }
    }
    const q = pendingCode && couponAllowed() ? await applyCoupon(pendingCode) : await api('pix/quote', quoteBody());
    if (q.status === 409) { conflict(q.data); return; }
    if (q.status === 200 && !(pendingCode && couponAllowed())) { quote = q.data; summary(quote); }
    if (q.status !== 200 && pendingCode) { const plain = await api('pix/quote', quoteBody()); if (plain.status === 200) { quote = plain.data; summary(quote); } else if (plain.status === 409) { conflict(plain.data); return; } }
    show(...payPanels());
    lateNote();
  }

  (async () => {
    try {
      const [shop, catalog, comboRules] = await Promise.all([api('offers'), api('catalog'), api('combos')]);
      window.NEXO_MEDIA?.use(catalog.data.items);
      simulation = shop.data.mode === 'simulation';
      combos = comboRules.status === 200 ? comboRules.data : null;
      if (cartMode) { await startCart(catalog.data.items || []); return; }
      offer = (shop.data.items || []).find(item => item.versionId === versionId);
      course = (catalog.data.items || []).find(c => c.versionId === versionId) ||
        (window.NEXO_CATALOG || []).map(c => ({ ...c, hours: (window.NEXO_PROGRAMS?.[c.slug]?.modules || []).reduce((s, m) => s + m[1], 0) || null, cover: c.slug })).find(c => c.slug === slugParam && !offer);
      courseCard(course);
      if (!offer) {
        show('co-empty');
        if (course) { $('sum-course').textContent = course.title; $('sum-total').textContent = 'Em breve'; } else $('sum-title').closest('aside').hidden = true;
        return;
      }
      document.title = 'Matrícula: ' + offer.title + ' | NeXo Cursos';
      if (course?.slug && window.NEXO_TRACK) window.NEXO_TRACK('checkout_view', course.slug);
      summary(null);
      const pendingCode = saved.get();
      if (pendingCode) $('coupon').value = pendingCode;
      if (!await signedIn()) return;
      const history = await api('pix/orders');
      const mine = (history.data.items || []).filter(o => o.versionId === versionId);
      if (mine.some(o => o.status === 'confirmed')) { enrolledLink(); show('co-who', 'co-enrolled'); step('step-done'); return; }
      const pending = mine.find(o => o.status === 'pending');
      if (pending) {
        status('Você já tem um Pix gerado para este curso. Retomamos o mesmo pedido.');
        orderId = pending.orderId;
        const r = await api('pix/orders/' + pending.orderId + '/sync', {});
        if (r.status === 200) { render(r.data); return; }
      }
      const q = pendingCode ? await applyCoupon(pendingCode) : await api('pix/quote', quoteBody());
      if (q.status === 409) { enrolledLink(); show('co-who', 'co-enrolled'); step('step-done'); return; }
      if (q.status === 200 && !pendingCode) { quote = q.data; summary(quote); }
      if (q.status !== 200 && pendingCode) { const plain = await api('pix/quote', quoteBody()); if (plain.status === 200) { quote = plain.data; summary(quote); } }
      show(...payPanels());
    } catch { show(); status('Não foi possível carregar a matrícula. Recarregue a página.', 'error'); }
  })();
})();
