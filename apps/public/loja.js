// NeXo Cursos — Área do Aluno: Comprar cursos (Pix sem sair da área) e Minhas compras.
// Preços, combos, cupons e o total vêm sempre do servidor (pix/quote); o navegador só mostra e envia a escolha.
// A matrícula sai da confirmação do banco (pix/orders/<id>/sync), nunca de um botão do aluno.
(() => {
  const $ = id => document.getElementById(id);
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const SLUG = /^[a-z0-9-]{3,80}$/;
  const MAX = 3;
  function el(tag, attrs = {}, ...kids) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') node.textContent = v;
      else if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) node.append(kid);
    return node;
  }
  function icon(name, cls = 'icon sm') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '/assets/icons/app.svg#' + name);
    svg.append(use);
    return svg;
  }
  async function api(path, body) {
    const response = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    let data = {};
    try { data = await response.json(); } catch { /* sem corpo */ }
    if (response.status === 401) dispatchEvent(new CustomEvent('nexo:sem-sessao'));
    return { status: response.status, data };
  }
  const cover = (key, kind = 'cover', sizes = '(max-width: 720px) 92vw, 320px') => {
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(key, kind, { decorative: true, sizes });
    return el('span', { class: 'art-fallback', 'aria-hidden': 'true' });
  };
  const shortTitle = title => String(title || '').split(' — ')[0];

  const S = {
    on: false, epoch: 0, catalog: null, combos: null, orders: null, simulation: false, filter: 'todas',
    picked: [], preset: null, quote: null, coupon: '', requestId: crypto.randomUUID(), quoting: 0,
    order: null, poll: 0, pollStarted: 0, countdown: 0
  };
  const owned = () => new Set((globalThis.nexoCourses?.enrollments || []).map(x => x.slug).filter(Boolean));
  // Pedidos com Pix ainda válido: o curso fica marcado e o botão retoma o mesmo pedido.
  function pendingBySlug() {
    const map = new Map();
    for (const o of S.orders || []) {
      if (o.status !== 'pending' || !(o.expiresMs > Date.now())) continue;
      for (const c of o.courses?.length ? o.courses : [{ slug: null }]) if (c.slug) map.set(c.slug, o);
    }
    return map;
  }

  // ---------- Dados ----------
  async function loadOrders() {
    const epoch = S.epoch;
    const r = await api('pix/orders');
    if (epoch !== S.epoch) return null;
    if (r.status !== 200) { S.orders = null; return null; }
    S.orders = r.data.items || [];
    S.simulation = !!r.data.simulation;
    return S.orders;
  }
  async function loadShop() {
    const epoch = S.epoch;
    const [catalog, combos] = await Promise.all([api('catalog'), api('combos')]);
    if (epoch !== S.epoch) return;
    if (catalog.status === 200) { window.NEXO_MEDIA?.use(catalog.data.items); S.catalog = catalog.data.items || []; }
    S.combos = combos.status === 200 ? combos.data : { tiers: [], presets: [], couponStack: false };
  }

  // ---------- Minhas compras ----------
  const STATUS = { confirmed: ['Pago', 'ok'], pending: ['Aguardando pagamento', 'warn'], cancelled: ['Cancelado ou vencido', 'muted'] };
  function orderMedia(o) {
    const list = (o.courses || []).filter(c => c.slug || c.cover);
    if (list.length > 1) {
      return el('div', { class: 'order-covers', 'aria-hidden': 'true', 'data-count': String(list.length) },
        ...list.slice(0, MAX).map(c => el('span', { class: 'order-cover' }, cover(c.cover || c.slug, 'cover', '120px'))));
    }
    const one = list[0];
    return el('div', { class: 'order-cover single', 'aria-hidden': 'true' }, one ? cover(one.cover || one.slug, 'thumbnail', '(max-width: 720px) 92vw, 220px') : el('span', { class: 'art-fallback' }));
  }
  function orderCard(o) {
    const courses = o.courses?.length ? o.courses : [{ slug: null, title: o.title }];
    const combo = courses.length > 1;
    const title = o.comboTitle || (combo ? 'Combo com ' + courses.length + ' cursos' : courses[0].title || o.title);
    const [label, tone] = o.late && o.status !== 'confirmed' ? ['Pagamento após o vencimento', 'warn'] : STATUS[o.status] || [o.status, 'muted'];
    const pendingValid = o.status === 'pending' && o.expiresMs > Date.now();
    const when = new Date(o.createdAt * 1000).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const meta = ['Pedido de ' + when, brl(o.amountCents)];
    if (o.coupon) meta.push('cupom ' + o.coupon);
    const actions = el('div', { class: 'order-actions' });
    const slugs = courses.map(c => c.slug).filter(Boolean);
    if (o.status === 'confirmed') {
      actions.append(el('a', { class: 'btn btn-primary sm', href: slugs.length === 1 ? '#curso/' + slugs[0] : '#cursos/novos/' + slugs.join(',') },
        icon('play'), slugs.length === 1 ? 'Abrir curso' : 'Ver os cursos'));
    } else if (pendingValid) {
      actions.append(el('button', { class: 'btn btn-primary sm', type: 'button', onclick: () => resume(o, title) }, icon('scan'), 'Pagar com Pix'));
    } else if (!o.late) {
      actions.append(el('a', { class: 'btn btn-ghost sm', href: '#loja' }, icon('cart'), 'Comprar de novo'));
    }
    const body = el('div', { class: 'order-body' },
      el('div', { class: 'order-top' }, el('h2', { class: 'order-title', text: title }), el('span', { class: 'badge ' + tone, text: label })),
      combo ? el('ul', { class: 'order-items' }, ...courses.map(c => el('li', { text: shortTitle(c.title) }))) : null,
      el('p', { class: 'order-meta', text: meta.join(' · ') }),
      o.late && o.status !== 'confirmed' ? el('p', { class: 'order-note', text: o.lateResolution
        ? 'O pagamento chegou depois do vencimento e a equipe já registrou a decisão. Fale com o suporte se tiver dúvidas.'
        : 'O pagamento chegou depois do vencimento. A equipe vai analisar (estorno ou liberação da matrícula); não é preciso pagar de novo.' }) : null,
      actions);
    return el('li', { class: 'order' + (combo ? ' combo' : ''), 'data-order': o.orderId, 'data-status': o.status }, orderMedia(o), body);
  }
  function renderPurchases() {
    const status = $('purchaseStatus'), list = $('purchaseList');
    if (!status || !list) return;
    if (S.orders === null) { status.textContent = 'Histórico de compras indisponível no momento.'; list.replaceChildren(); return; }
    status.textContent = S.orders.length ? '' : 'Você ainda não tem compras. Em Comprar cursos, escolha um curso e pague com Pix aqui mesmo.';
    list.replaceChildren(...S.orders.map(orderCard));
  }

  // ---------- Comprar cursos ----------
  const AREAS = ['todas', 'Inteligência artificial', 'Carreira', 'Excel'];
  function filters() {
    const box = $('shopFilters');
    if (!box) return;
    box.replaceChildren(...AREAS.map(a => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(S.filter === a),
      onclick: () => { S.filter = a; renderShop(); } }, a === 'todas' ? 'Todas as áreas' : a)));
  }
  const bySlug = slug => (S.catalog || []).find(c => c.slug === slug);
  function priceBlock(c) {
    if (!c.open || c.finalCents === null) return el('p', { class: 'shop-price closed', text: 'Inscrições fechadas no momento' });
    const save = c.baseCents && c.baseCents > c.finalCents ? c.baseCents - c.finalCents : 0;
    return el('p', { class: 'shop-price' }, el('strong', { text: brl(c.finalCents) }), save ? el('span', { class: 'shop-save', text: 'Economize ' + brl(save) }) : null);
  }
  function courseCard(c, pending) {
    const picked = S.picked.includes(c.slug);
    const order = pending.get(c.slug);
    let action;
    if (order) {
      action = el('button', { class: 'btn btn-dark sm', type: 'button', onclick: () => resume(order, order.comboTitle || shortTitle(c.title)) }, icon('scan'), 'Retomar Pix pendente');
    } else if (!c.open || !c.versionId) {
      action = el('button', { class: 'btn btn-ghost sm', type: 'button', disabled: true }, 'Indisponível');
    } else {
      action = el('button', { class: 'btn sm ' + (picked ? 'btn-dark' : 'btn-primary'), type: 'button', 'aria-pressed': String(picked),
        'aria-label': (picked ? 'Remover da compra: ' : 'Adicionar à compra: ') + c.title,
        onclick: () => toggle(c.slug) }, icon(picked ? 'check' : 'plus'), picked ? 'Na sua compra' : 'Adicionar');
    }
    // A área do curso vai no texto do cartão: a arte da capa já tem o título impresso e nada fica por cima dela.
    const meta = [c.category, c.level, c.hours ? c.hours + ' horas' : null].filter(Boolean).join(' · ');
    return el('li', { class: 'shop-card' + (picked ? ' picked' : ''), 'data-slug': c.slug },
      el('div', { class: 'shop-cover', 'aria-hidden': 'true' }, cover(c.cover || c.slug, 'thumbnail', '(max-width: 720px) 92vw, 300px')),
      el('div', { class: 'shop-card-body' },
        el('h3', { text: c.title }),
        el('p', { class: 'shop-meta', text: meta }),
        c.headline ? el('p', { class: 'shop-headline', text: c.headline }) : null,
        priceBlock(c),
        el('div', { class: 'shop-card-actions' }, action,
          el('a', { class: 'link-more', href: '/cursos/' + encodeURIComponent(c.slug), target: '_blank', rel: 'noopener', 'aria-label': 'Ver o programa de ' + c.title + ' (abre em nova aba)' }, 'Ver programa', icon('arrow-up-right')))));
  }
  function comboCard(p, mine, pending) {
    const items = p.courses.map(bySlug).filter(Boolean);
    const free = items.filter(c => !mine.has(c.slug) && !pending.has(c.slug) && c.open && c.versionId);
    const tier = S.combos?.tiers?.find(t => t.size === free.length && t.enabled);
    const sum = free.reduce((s, c) => s + (c.finalCents ?? 0), 0);
    const total = tier ? Math.min(sum, tier.priceCents) : sum;
    const chosen = S.preset === p.slug;
    const skipped = items.filter(c => !free.includes(c));
    return el('article', { class: 'shop-combo' + (chosen ? ' picked' : ''), 'data-preset': p.slug },
      el('div', { class: 'order-covers', 'aria-hidden': 'true', 'data-count': String(Math.min(items.length, MAX)) },
        ...items.slice(0, MAX).map(c => el('span', { class: 'order-cover' }, cover(c.cover || c.slug, 'cover', '140px')))),
      el('div', { class: 'shop-combo-body' },
        el('h3', { text: p.title }),
        el('p', { class: 'muted', text: p.summary }),
        el('ul', { class: 'order-items' }, ...free.map(c => el('li', { text: shortTitle(c.title) }))),
        skipped.length ? el('p', { class: 'shop-skip', text: 'Fica de fora porque você já tem ou está pagando: ' + skipped.map(c => shortTitle(c.title)).join(', ') + '.' }) : null,
        el('p', { class: 'shop-price' }, el('strong', { text: brl(total) }), sum > total ? el('span', { class: 'shop-save', text: 'Economia do combo de ' + brl(sum - total) }) : el('span', { class: 'muted', text: 'Valor dos cursos somados' })),
        el('button', { class: 'btn sm ' + (chosen ? 'btn-dark' : 'btn-primary'), type: 'button', 'aria-pressed': String(chosen),
          onclick: () => chooseCombo(p.slug, free.map(c => c.slug)) }, icon(chosen ? 'check' : 'layers'), chosen ? 'Combo escolhido' : 'Escolher este combo')));
  }
  function renderShop() {
    if (!$('shopList')) return;
    const art = $('shopArt');
    if (art && !art.childElementCount && window.NEXO_AVA_IMAGES) {
      const fig = window.NEXO_AVA_IMAGES.banner('aprender-hoje', { eager: true, sizes: '(max-width: 900px) 92vw, 420px' });
      if (fig) art.append(fig);
    }
    $('shopSim').hidden = !S.simulation;
    filters();
    if (!S.catalog) { $('shopStatus').textContent = 'Não foi possível carregar os cursos agora. Recarregue a página.'; $('shopList').replaceChildren(); return; }
    const mine = owned(), pending = pendingBySlug();
    const all = S.catalog.filter(c => !mine.has(c.slug));
    const shown = all.filter(c => S.filter === 'todas' || c.category === S.filter);
    // Escolhas que deixaram de valer (curso comprado em outra aba, por exemplo) saem da compra.
    const before = S.picked.length;
    S.picked = S.picked.filter(slug => !mine.has(slug) && !pending.has(slug) && bySlug(slug)?.versionId);
    if (S.picked.length !== before) { S.preset = null; void requote(); }
    $('shopStatus').textContent = !all.length ? 'Você já tem todos os cursos disponíveis. Bons estudos!'
      : !shown.length ? 'Nenhum curso desta área para comprar agora.' : '';
    $('shopList').replaceChildren(...shown.map(c => courseCard(c, pending)));
    const presets = (S.combos?.presets || []).filter(p => p.courses.map(bySlug).filter(c => c && !mine.has(c.slug) && !pending.has(c.slug) && c.open && c.versionId).length >= 2);
    $('shopCombos').hidden = !presets.length;
    const tiers = (S.combos?.tiers || []).filter(t => t.enabled).sort((a, b) => a.size - b.size);
    $('shopCombosNote').textContent = tiers.length ? tiers.map(t => t.size + ' cursos por ' + brl(t.priceCents)).join(' · ') : '';
    $('shopComboList').replaceChildren(...presets.map(p => comboCard(p, mine, pending)));
    renderCart();
  }
  function toggle(slug) {
    const i = S.picked.indexOf(slug);
    if (i >= 0) S.picked.splice(i, 1);
    else {
      if (S.picked.length >= MAX) { say('Escolha no máximo três cursos por compra.'); return; }
      S.picked.push(slug);
    }
    S.preset = null;
    renderShop();
    void requote();
  }
  function chooseCombo(preset, slugs) {
    if (S.preset === preset) { S.preset = null; S.picked = []; }
    else { S.preset = preset; S.picked = slugs.slice(0, MAX); }
    renderShop();
    void requote();
    $('shopCart')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  const say = (text, kind = '') => { const s = $('shopCartStatus'); if (s) { s.textContent = text; s.dataset.kind = kind; } };
  const versionIds = () => S.picked.map(slug => bySlug(slug)?.versionId).filter(Boolean);
  async function requote(code = S.coupon) {
    const ticket = ++S.quoting;
    S.quote = null;
    renderCart();
    if (!S.picked.length) return;
    const body = { items: versionIds(), ...(code ? { coupon: code } : {}), ...(S.preset ? { preset: S.preset } : {}) };
    const r = await api('pix/quote', body);
    if (ticket !== S.quoting) return;
    if (r.status === 200) { S.quote = r.data; S.coupon = code; say(''); renderCart(); return; }
    if (r.data.field === 'coupon') {
      // Cupom recusado: a compra segue sem ele, com o motivo à vista.
      S.coupon = '';
      say(r.data.error || 'Cupom não aplicado.', 'error');
      if (code) { await requote(''); say(r.data.error || 'Cupom não aplicado.', 'error'); }
      return;
    }
    if (r.status === 409 && r.data.reason === 'enrolled') {
      say((r.data.error || 'Você já tem este curso.') + ' Ele saiu da sua compra.', 'error');
      dispatchEvent(new CustomEvent('nexo:compra'));
      return;
    }
    if (r.status === 409 && r.data.reason === 'pending') {
      await loadOrders();
      renderShop();
      say(r.data.error || 'Um dos cursos já está em um Pix pendente.', 'error');
      return;
    }
    say(r.data.error || 'Não foi possível calcular o valor agora. Tente de novo.', 'error');
    renderCart();
  }
  function renderCart() {
    const list = $('shopPicked');
    if (!list) return;
    const q = S.quote;
    list.replaceChildren(...S.picked.map(slug => {
      const c = bySlug(slug);
      return el('li', {}, el('span', { class: 'shop-picked-cover', 'aria-hidden': 'true' }, cover(c?.cover || slug, 'cover', '64px')),
        el('span', { class: 'shop-picked-title', text: c ? shortTitle(c.title) : slug }),
        el('button', { class: 'icon-btn sm', type: 'button', 'aria-label': 'Remover da compra: ' + (c?.title || slug), onclick: () => toggle(slug) }, icon('x')));
    }));
    $('shopEmpty').hidden = S.picked.length > 0;
    const lines = [];
    if (q) {
      lines.push([q.size === 1 ? 'Valor do curso' : 'Valor dos ' + q.size + ' cursos', brl(q.regularCents)]);
      if (q.promoDiscountCents) lines.push(['Promoção vigente', '− ' + brl(q.promoDiscountCents)]);
      if (q.comboDiscountCents) lines.push(['Desconto do combo' + (q.label && q.size > 1 ? ' (' + q.label + ')' : ''), '− ' + brl(q.comboDiscountCents)]);
      if (q.coupon) lines.push(['Cupom ' + q.coupon.code, '− ' + brl(q.coupon.discountCents)]);
    }
    $('shopLines').replaceChildren(...lines.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })]));
    $('shopLines').hidden = !lines.length;
    $('shopTotal').hidden = !q;
    $('shopTotalValue').textContent = q ? brl(q.amountCents) : '';
    // Cupom não se soma ao desconto do combo enquanto a gestão não autorizar o acúmulo.
    const couponOk = !!q && (!q.comboDiscountCents || S.combos?.couponStack);
    $('shopCoupon').hidden = !couponOk;
    if (couponOk && document.activeElement !== $('shopCouponCode')) $('shopCouponCode').value = S.coupon;
    $('shopPay').disabled = !q;
    $('shopPay').lastChild.textContent = q ? 'Gerar Pix de ' + brl(q.amountCents) : 'Gerar Pix';
    // Telas estreitas: o resumo fica depois da lista; a barra fixa leva até ele.
    const n = S.picked.length;
    $('shopBar').hidden = !n;
    $('shopBarText').textContent = n ? (n === 1 ? '1 curso escolhido' : n + ' cursos escolhidos') + (q ? ' · ' + brl(q.amountCents) : '') : '';
  }
  async function pay() {
    if (!S.quote) return;
    const button = $('shopPay');
    button.disabled = true;
    say('Gerando o Pix…');
    const title = S.preset ? (S.combos?.presets || []).find(p => p.slug === S.preset)?.title : null;
    const label = title || S.picked.map(slug => shortTitle(bySlug(slug)?.title || slug)).join(' + ');
    const body = { items: versionIds(), requestId: S.requestId, quote: S.quote.quote, ...(S.coupon ? { coupon: S.coupon } : {}), ...(S.preset ? { preset: S.preset } : {}) };
    try {
      const r = await api('pix/orders', body);
      if (r.status === 200) {
        say('');
        S.requestId = crypto.randomUUID();
        const slugs = [...S.picked];
        openPix(label, slugs, r.data);
        S.picked = []; S.preset = null; S.quote = null; S.coupon = '';
        await loadOrders();
        renderShop(); renderPurchases();
        return;
      }
      say(r.status === 409 ? (r.data.error || 'O valor mudou. Confira o resumo atualizado.') : (r.data.error || 'Não foi possível gerar o Pix agora.'), 'error');
      if (r.status === 409) { S.requestId = crypto.randomUUID(); await requote(); }
    } catch { say('Sem conexão no momento. Tente de novo.', 'error'); }
    finally { button.disabled = !S.quote; }
  }

  // ---------- Pix ----------
  const pixSay = text => { $('pixStatus').textContent = text; };
  function stopPix() { clearTimeout(S.poll); clearInterval(S.countdown); S.poll = 0; S.pollStarted = 0; }
  function openPix(label, slugs, data) {
    S.order = { id: data.orderId, label, slugs };
    $('pixWhat').textContent = label;
    $('pixSim').hidden = !S.simulation;
    $('pixDone').hidden = true;
    $('pixFoot').hidden = false;
    pixSay('');
    const dialog = $('pixDialog');
    if (!dialog.open) dialog.showModal();
    showPix(data);
  }
  function resume(order, label) {
    const slugs = (order.courses || []).map(c => c.slug).filter(Boolean);
    openPix(label, slugs, { orderId: order.orderId, status: 'pending', expiresMs: order.expiresMs, amountCents: order.amountCents });
    void check(true);
  }
  function showPix(data) {
    if (!S.order || data.orderId !== S.order.id) return;
    if (data.status === 'confirmed') { stopPix(); done(); return; }
    if (data.status === 'pending' && data.expiresMs > Date.now()) {
      $('pixAmount').textContent = brl(data.amountCents);
      if (data.copyPaste) {
        $('pixQr').src = data.qrImage;
        $('pixCode').value = data.copyPaste;
        $('pixPay').hidden = false;
        pixSay('Aguardando a confirmação do banco. Esta tela atualiza sozinha.');
      } else if (!$('pixCode').value) { $('pixPay').hidden = true; pixSay('Consultando o Pix…'); }
      timer(data.expiresMs);
      watch();
      return;
    }
    stopPix();
    $('pixPay').hidden = true;
    $('pixQr').removeAttribute('src'); $('pixCode').value = '';
    $('pixFoot').hidden = true;
    pixSay(data.late ? 'Recebemos um pagamento deste Pix depois do vencimento. A equipe vai analisar (estorno ou liberação da matrícula); não é preciso pagar de novo.'
      : 'Este Pix venceu ou foi cancelado. Volte a Comprar cursos para gerar um novo código.');
    void refreshAfter();
  }
  function timer(expiresMs) {
    clearInterval(S.countdown);
    const tick = () => {
      const left = expiresMs - Date.now();
      if (left <= 0) { clearInterval(S.countdown); void check(); return; }
      const min = Math.ceil(left / 60000);
      $('pixExpiry').textContent = 'Válido até ' + new Date(expiresMs).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) +
        ' (' + (min === 1 ? 'menos de 1 minuto' : min + ' minutos') + ').';
    };
    tick();
    S.countdown = setInterval(tick, 15000);
  }
  // Consulta automática: a cada 5 s nos dois primeiros minutos, depois a cada 15 s; pausa com a aba oculta.
  function watch() {
    clearTimeout(S.poll);
    if (!S.order || !$('pixDialog').open) return;
    if (!S.pollStarted) S.pollStarted = Date.now();
    S.poll = setTimeout(() => { if (!document.hidden) void check(); else watch(); }, Date.now() - S.pollStarted < 120000 ? 5000 : 15000);
  }
  async function check(quiet = false) {
    if (!S.order) return;
    const id = S.order.id;
    const r = await api('pix/orders/' + id + '/sync', {}).catch(() => null);
    if (!S.order || S.order.id !== id) return;
    if (r?.status === 200) { showPix(r.data); if (!quiet && r.data.status === 'pending') pixSay('Ainda não recebemos a confirmação do banco. Seguimos consultando automaticamente.'); }
    else { if (!quiet) pixSay(r?.data?.error || 'Consulta indisponível no momento. Tentamos de novo em instantes.'); watch(); }
  }
  async function refreshAfter() {
    await loadOrders();
    renderPurchases();
    if (S.catalog) renderShop();
  }
  function done() {
    const slugs = S.order?.slugs || [];
    $('pixPay').hidden = true;
    $('pixFoot').hidden = true;
    $('pixQr').removeAttribute('src'); $('pixCode').value = '';
    $('pixDone').hidden = false;
    const art = $('pixDoneArt');
    if (art && !art.childElementCount && window.NEXO_AVA_IMAGES) { const fig = window.NEXO_AVA_IMAGES.banner('cada-conquista', { sizes: '(max-width: 720px) 86vw, 480px' }); if (fig) art.append(fig); }
    $('pixDoneText').textContent = slugs.length > 1 ? 'As ' + slugs.length + ' matrículas estão liberadas e os cursos já aparecem na sua biblioteca.'
      : 'A matrícula está liberada e o curso já aparece na sua biblioteca.';
    $('pixStart').href = slugs.length === 1 ? '#curso/' + slugs[0] : slugs.length ? '#cursos/novos/' + slugs.join(',') : '#cursos';
    $('pixStart').textContent = slugs.length === 1 ? 'Começar o curso agora' : 'Ver os cursos agora';
    pixSay('Pagamento confirmado.');
    $('pixDoneTitle').focus({ preventScroll: true });
    // A biblioteca, Minhas compras e a loja se atualizam com a matrícula nova.
    dispatchEvent(new CustomEvent('nexo:compra', { detail: { slugs } }));
    void refreshAfter();
  }
  function closePix() {
    stopPix();
    S.order = null;
    $('pixQr').removeAttribute('src');
    $('pixCode').value = '';
    $('pixPay').hidden = true;
    if ($('pixDialog').open) $('pixDialog').close();
  }

  // ---------- Ligações da tela ----------
  function wire() {
    $('shopPay')?.addEventListener('click', () => void pay());
    $('shopCoupon')?.addEventListener('submit', event => {
      event.preventDefault();
      const code = $('shopCouponCode').value.trim().toUpperCase();
      if (code && !/^[A-Z0-9 ]{3,30}$/.test(code)) { say('Cupom inválido. Use de 3 a 30 letras ou números.', 'error'); return; }
      void requote(code);
    });
    $('pixClose')?.addEventListener('click', closePix);
    $('pixLater')?.addEventListener('click', () => { closePix(); location.hash = '#compras'; });
    $('pixDoneClose')?.addEventListener('click', closePix);
    $('pixStart')?.addEventListener('click', () => { stopPix(); S.order = null; $('pixDialog').close(); });
    $('pixCheck')?.addEventListener('click', () => void check());
    $('pixDialog')?.addEventListener('close', () => { stopPix(); S.order = null; });
    $('pixCopy')?.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText($('pixCode').value); $('pixCopy').textContent = 'Código copiado'; }
      catch { $('pixCode').select(); }
      setTimeout(() => { $('pixCopy').textContent = 'Copiar código'; }, 2500);
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && S.order && $('pixDialog').open) { S.pollStarted = Date.now(); void check(true); } });
    // Matrículas recarregadas (compra no site em outra aba, por exemplo): a loja tira os cursos que já são do aluno.
    addEventListener('nexo:cursos', () => { if (S.on && S.catalog && location.hash.startsWith('#loja')) renderShop(); });
  }
  wire();

  // Volta para a aba: confere compras feitas no site em outra aba (no máximo a cada 30 s).
  let lastFocus = 0;
  addEventListener('focus', () => {
    if (!S.on || Date.now() - lastFocus < 30000) return;
    lastFocus = Date.now();
    void loadOrders().then(list => {
      if (!list) return;
      if (list.some(o => o.status === 'confirmed' && o.confirmedAt && o.confirmedAt * 1000 > Date.now() - 600000)) dispatchEvent(new CustomEvent('nexo:compra'));
      renderPurchases();
      if (S.catalog && location.hash.startsWith('#loja')) renderShop();
    });
  });

  globalThis.nexoShop = {
    async start() {
      S.on = true;
      const epoch = ++S.epoch;
      await loadOrders();
      if (epoch !== S.epoch) return;
      renderPurchases();
    },
    async render(view) {
      if (!S.on) return;
      if (view === 'compras') { await loadOrders(); renderPurchases(); return; }
      if (view !== 'loja') return;
      if (!S.catalog) {
        $('shopStatus').textContent = 'Carregando os cursos…';
        await Promise.all([loadShop(), S.orders ? null : loadOrders()]);
      }
      const want = (location.hash.match(/^#loja\/([a-z0-9-]{3,80})$/) || [])[1];
      if (want && SLUG.test(want) && !S.picked.includes(want) && bySlug(want)?.versionId && !owned().has(want) && S.picked.length < MAX) {
        S.picked.push(want); S.preset = null; void requote();
      }
      renderShop();
    },
    clear() {
      S.on = false; S.epoch++;
      closePix();
      Object.assign(S, { orders: null, picked: [], preset: null, quote: null, coupon: '', simulation: false });
      $('purchaseList')?.replaceChildren();
      if ($('purchaseStatus')) $('purchaseStatus').textContent = 'Nenhuma compra registrada.';
      $('shopList')?.replaceChildren();
      $('shopPicked')?.replaceChildren();
      say('');
    }
  };
})();
