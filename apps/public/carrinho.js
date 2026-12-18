// NeXo Cursos — carrinho de inscrição: até 3 cursos, preço do combo calculado na hora, contador no
// cabeçalho e confirmação discreta a cada inclusão. Incluir um curso nunca muda de página, não abre o
// carrinho nem a finalização e não gera pedido: a compra só começa quando o visitante escolhe "Finalizar compra".
// Os valores exibidos aqui são uma prévia; o servidor recalcula e confere tudo no checkout.
(() => {
  const KEY = 'nexo-carrinho';
  const MAX = 3;
  const DEFAULT_TIERS = [{ size: 2, priceCents: 3490, label: 'Combo Duplo', enabled: true }, { size: 3, priceCents: 4490, label: 'Combo Triplo', enabled: true }];
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pct = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  const byId = id => document.getElementById(id);
  // Endereço amigável da página de cada curso (/cursos/<slug>), usado em todo o site.
  const courseUrl = slug => '/cursos/' + encodeURIComponent(slug);
  window.NEXO_COURSE_URL = courseUrl;
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'text') node.textContent = v; else if (v !== false && v !== undefined && v !== null) node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter(c => c !== null && c !== undefined && c !== false));
    return node;
  };
  const read = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && Array.isArray(v.items)) return v; } catch { /* indisponível */ }
    return { items: [] };
  };
  let state = read();
  // Devolve se a gravação deu certo: quem inclui um curso precisa saber se o carrinho ficou guardado.
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } };
  // Sem armazenamento no navegador (bloqueado ou indisponível), o carrinho funciona só nesta página.
  const persistent = save();
  const listeners = new Set();
  let catalog = null, session = { role: null, owned: [], pending: [] };

  const tiers = () => (state.tiers && state.tiers.length ? state.tiers : DEFAULT_TIERS);
  const tier = n => tiers().find(t => t.size === n && t.enabled);
  // Preço do carrinho com a mesma regra do servidor: a faixa vale se for menor que a soma dos avulsos.
  function price(items = state.items) {
    const n = items.length, sum = items.reduce((s, i) => s + i.priceCents, 0);
    const t = n >= 2 ? tier(n) : null;
    const total = t ? Math.min(sum, t.priceCents) : sum;
    return { n, sum, total, save: sum - total, percent: sum ? Math.round((sum - total) * 10000 / sum) / 100 : 0,
      hours: items.reduce((s, i) => s + (i.hours || 80), 0), perCourse: n ? total / n : 0,
      label: n === 1 ? 'Individual' : t?.label || (n ? 'Cursos avulsos' : '') };
  }
  // Sugestão de ampliar a compra, sempre opcional.
  function upsell(items = state.items) {
    const p = price(items), typical = Math.min(...(catalogList().map(c => c.priceCents).filter(Boolean)), 1990);
    if (p.n === 1 && tier(2)) {
      const t2 = tier(2), extra = t2.priceCents - p.total, gain = p.sum + typical - t2.priceCents;
      if (extra > 0 && gain > 0) return { title: 'Que tal aprender ainda mais?', text: 'Adicione um segundo curso por apenas mais ' + brl(extra) + ' e economize ' + brl(gain) + '.' };
    }
    if (p.n === 2 && tier(3)) {
      const t3 = tier(3), extra = t3.priceCents - p.total, gain = p.sum + typical - t3.priceCents;
      if (extra > 0 && gain > 0) return { title: 'Complete seu combo por apenas mais ' + brl(extra) + '!',
        text: 'Escolha um terceiro curso e leve os três por ' + brl(t3.priceCents) + ', economizando ' + brl(gain) + '.' };
    }
    if (p.n === 3 && p.save > 0) return { title: 'Você escolheu nosso melhor custo-benefício!',
      text: 'São três cursos por aproximadamente ' + brl(Math.round(p.perCourse)) + ' cada.' };
    return null;
  }
  const catalogList = () => catalog ? [...catalog.values()] : (window.NEXO_CATALOG || []).map(c => ({ ...c, priceCents: 1990, hours: 80 }));
  const statusOf = slug => {
    const c = catalog?.get(slug);
    if (!c?.versionId) return c && !c.open ? 'closed' : null;
    if (session.owned.includes(c.versionId)) return 'owned';
    if (session.pending.includes(c.versionId)) return 'pending';
    return null;
  };
  const has = slug => state.items.some(i => i.slug === slug);
  // Preço de referência e economia do curso vêm prontos da API (em centavos); o carrinho não recalcula descontos.
  const snapshot = c => ({ slug: c.slug, title: c.title, priceCents: c.finalCents ?? c.priceCents ?? 1990, hours: c.hours || 80, cover: c.cover || c.slug,
    category: c.category, wasCents: c.savingsCents > 0 ? c.priceCents : c.referenceCents > (c.finalCents ?? 0) ? c.referenceCents : null,
    courseSaveCents: c.savingsCents > 0 ? c.savingsCents : c.referenceSavingsCents || 0 });
  const track = (event, slug) => window.NEXO_TRACK ? window.NEXO_TRACK(event, slug) : null;
  function change(kind, slug) {
    // Combo recomendado só continua marcado enquanto o carrinho for exatamente ele.
    if (state.preset && (!state.presetItems || state.presetItems.length !== state.items.length ||
        state.presetItems.some(s => !has(s)))) { state.preset = null; state.presetItems = null; }
    const stored = save();
    render();
    for (const fn of listeners) fn(kind, slug);
    return stored;
  }
  // Inclui um curso sem sair da página. Nunca troca nem retira outro curso: no limite, devolve "full" e quem chamou
  // explica como revisar a seleção. Se algo falhar, o carrinho volta a ser exatamente o de antes.
  function add(course) {
    const before = { items: [...state.items], preset: state.preset, presetItems: state.presetItems };
    try {
      const c = typeof course === 'string' ? catalog?.get(course) || catalogList().find(x => x.slug === course) : course;
      if (!c) return { ok: false, reason: 'error' };
      if (has(c.slug)) return { ok: true, reason: 'exists' };
      if (state.items.length >= MAX) return { ok: false, reason: 'full' };
      const s = statusOf(c.slug);
      if (s === 'owned' || s === 'pending' || s === 'closed') return { ok: false, reason: s };
      state.items = [...state.items, snapshot(c)];
      if (!change('add', c.slug) && persistent) throw new Error('storage');
      track('cart_add', c.slug);
      return { ok: true, reason: 'added' };
    } catch {
      Object.assign(state, before);
      save(); render();
      for (const fn of listeners) fn('restore');
      return { ok: false, reason: 'error' };
    }
  }
  function remove(slug) {
    if (!has(slug)) return;
    state.items = state.items.filter(i => i.slug !== slug);
    track('cart_remove', slug);
    change('remove', slug);
    hideNote();
  }
  function set(slugs, preset) {
    const list = slugs.map(s => catalog?.get(s) || catalogList().find(x => x.slug === s)).filter(Boolean)
      .filter(c => !['owned', 'pending', 'closed'].includes(statusOf(c.slug))).slice(0, MAX);
    state.items = list.map(snapshot);
    state.preset = preset && list.length === slugs.length ? preset : null;
    state.presetItems = state.preset ? list.map(c => c.slug) : null;
    change('set');
    return list.length;
  }
  function clear() { state.items = []; state.preset = null; state.presetItems = null; change('clear'); hideNote(); }
  // Modalidade escolhida no "Monte seu combo" (1, 2 ou 3 cursos). Trocar a modalidade nunca inclui nem retira
  // cursos sozinha: quem decide o que fica é o visitante.
  const mode = () => (state.mode >= 1 && state.mode <= MAX ? state.mode : null);
  function setMode(n) {
    state.mode = n >= 1 && n <= MAX ? n : null;
    save(); render();
    for (const fn of listeners) fn('mode');
  }
  const checkoutUrl = () => '/checkout?itens=' + state.items.map(i => i.slug).join(',') + (state.preset ? '&combo=' + state.preset : '');
  const count = n => n === 1 ? '1 curso' : n + ' cursos';

  // Ofertas por quantidade (página inicial e "Monte seu combo"): valores sempre das faixas publicadas.
  function modalities() {
    const list = catalogList(), open = list.filter(c => c.open);
    const prices = (open.length ? open : list).map(c => c.finalCents ?? c.priceCents).filter(n => n > 0);
    const single = prices.length ? Math.min(...prices) : 1990;
    for (const box of document.querySelectorAll('[data-mod]')) {
      const size = Number(box.dataset.mod), t = size === 1 ? { priceCents: single } : tier(size);
      box.hidden = !t;
      if (!t) continue;
      const put = (sel, text) => { const n = box.querySelector(sel); if (n) { n.textContent = text; n.hidden = !text; } };
      put('[data-price]', brl(t.priceCents));
      if (size > 1) {
        const gain = single * size - t.priceCents;
        put('[data-per]', (size === 3 ? 'Aproximadamente ' : '') + brl(Math.round(t.priceCents / size)) + ' por curso');
        put('[data-save]', gain > 0 ? 'Economia de ' + brl(gain) : '');
      }
    }
    for (const n of document.querySelectorAll('[data-from]')) n.textContent = brl(single);
    // Preço de referência ("De R$ X por R$ Y"): só aparece quando o catálogo publicado o informa para o menor preço.
    const cheapest = (open.length ? open : list).find(c => (c.finalCents ?? c.priceCents) === single && c.referenceCents);
    for (const n of document.querySelectorAll('[data-ref]')) n.textContent = cheapest ? brl(cheapest.referenceCents) : '';
    for (const n of document.querySelectorAll('[data-ref-wrap]')) n.hidden = !cheapest;
  }

  // Cabeçalho, barra inferior e aviso discreto.
  function render() {
    modalities();
    const p = price();
    document.body.classList.toggle('has-cart', p.n > 0);
    // Carrinho do cabeçalho: sempre visível, com o contador atualizado (sem número quando está vazio).
    const link = byId('cart-link'), badge = byId('cart-count');
    if (link && badge) {
      badge.textContent = String(p.n);
      badge.hidden = !p.n;
      link.setAttribute('aria-label', p.n ? 'Carrinho: ' + count(p.n) + ', ' + brl(p.total) : 'Carrinho vazio');
    }
    // Barra inferior (celular): acompanha só o "Monte seu combo", enquanto a lista de cursos do montador está na
    // tela. Fora dali, o acesso ao carrinho é o do cabeçalho; incluir um curso nunca abre painel algum.
    const bar = byId('cart-bar');
    if (bar) {
      const m = mode(), builder = document.querySelector('[data-builder]');
      const show = Boolean(p.n && builder && builderSeen);
      bar.hidden = !show;
      document.body.classList.toggle('bar-on', show);
      const pending = Boolean(builder && m && p.n !== m);
      const go = byId('cart-bar-go');
      byId('cart-bar-text').textContent = (pending ? p.n + ' de ' + count(m) : count(p.n)) + ' · ' + brl(p.total);
      byId('cart-bar-save').textContent = pending ? (p.n < m ? 'Falta ' + count(m - p.n) : 'Desmarque ' + count(p.n - m)) + ' para continuar'
        : p.save ? 'Economia de ' + brl(p.save) : p.hours + ' horas';
      go.textContent = pending ? 'Ver resumo' : 'Finalizar compra';
      go.href = pending ? '#' + (builder.closest('section[id]')?.id || '') : checkoutUrl();
      go.dataset.pending = pending ? '1' : '';
    }
  }
  let builderSeen = false;
  if ('IntersectionObserver' in window) {
    const lists = document.querySelectorAll('[data-builder-list]');
    if (lists.length) {
      const seen = new Set();
      const io = new IntersectionObserver(entries => {
        for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
        if (builderSeen !== seen.size > 0) { builderSeen = seen.size > 0; render(); }
      });
      for (const l of lists) io.observe(l);
    }
  }

  // Confirmação discreta: uma linha de texto e a ação opcional "Ver carrinho". Não muda de página, não tira o foco
  // de onde o visitante está e não bloqueia a tela. O texto também vai para uma região de status só de leitura,
  // sempre presente na página, para ser anunciado pelos leitores de tela.
  const NOTES = {
    added: () => 'Curso adicionado ao carrinho.',
    exists: () => 'Este curso já está no carrinho.',
    full: () => 'O carrinho já tem ' + count(MAX) + ', o limite por pedido. Para incluir este, abra o carrinho e remova um curso.',
    owned: () => 'Você já tem este curso. Ele está na Área do Aluno.',
    pending: () => 'Este curso está em um Pix pendente. Conclua ou aguarde o vencimento do pedido.',
    closed: () => 'As inscrições deste curso ainda não estão abertas.',
    error: () => 'Não foi possível adicionar o curso. O carrinho continua como estava; tente de novo.'
  };
  let noteTimer, liveTimer;
  function hideNote() { const n = byId('cart-note'); if (n) n.hidden = true; clearTimeout(noteTimer); }
  function notify(kind) {
    const text = (NOTES[kind] || NOTES.error)();
    const p = price();
    const live = byId('cart-live');
    if (live) {
      // Esvaziar e escrever de novo faz o mesmo aviso ser anunciado em inclusões seguidas.
      live.textContent = '';
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => { live.textContent = text + (kind === 'added' ? ' ' + count(p.n) + ' no carrinho.' : ''); }, 60);
    }
    const box = byId('cart-note');
    if (!box) return;
    const good = kind === 'added' || kind === 'exists';
    const mark = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    mark.setAttribute('viewBox', '0 0 24 24'); mark.setAttribute('aria-hidden', 'true'); mark.setAttribute('focusable', 'false');
    mark.setAttribute('class', 'cart-note-mark');
    mark.innerHTML = good ? '<path d="m5 12 5 5 9-10"/>' : '<path d="M12 7v6M12 17h.01"/><circle cx="12" cy="12" r="9"/>';
    const close = el('button', { type: 'button', class: 'cart-note-close', 'aria-label': 'Fechar aviso' });
    close.textContent = '×';
    close.addEventListener('click', hideNote);
    box.dataset.kind = good ? 'ok' : 'warn';
    box.replaceChildren(mark,
      el('div', { class: 'cart-note-body' }, el('p', { class: 'cart-note-text', text }),
        p.n ? el('p', { class: 'cart-note-meta', text: count(p.n) + ' · ' + brl(p.total) }) : null),
      location.pathname === '/carrinho' ? null : el('a', { class: 'cart-note-go', href: '/carrinho', text: 'Ver carrinho' }),
      close);
    box.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { if (!box.matches(':hover, :focus-within')) hideNote(); else noteTimer = setTimeout(hideNote, 4000); }, kind === 'added' ? 6000 : 9000);
  }

  // Resumo completo (página do carrinho e lateral do "Monte seu combo").
  function cover(slug) {
    if (window.NEXO_MEDIA) return window.NEXO_MEDIA.image(slug, 'cover', { decorative: true, sizes: '128px' });
    const t = document.createElement('template');
    t.innerHTML = (window.NEXO_COVERS || {})[slug] || window.NEXO_COVER_FALLBACK || '';
    return t.content.firstElementChild || el('span', { class: 'thumb-empty' });
  }
  function summary(root, { heading = 'Resumo da inscrição' } = {}) {
    if (!root) return;
    const p = price(), u = upsell();
    if (!p.n) {
      root.replaceChildren(el('h2', { text: heading }),
        el('p', { class: 'muted', text: 'Seu carrinho está vazio. Escolha de 1 a ' + MAX + ' cursos; a partir de 2, o combo baixa o valor de cada um.' }),
        el('div', { class: 'cart-actions' }, el('a', { class: 'btn btn-solid', href: '/cursos', text: 'Explorar os cursos' }),
          el('a', { class: 'btn btn-line', href: '/combos', text: 'Montar meu combo' })));
      return;
    }
    // Duas economias diferentes, sem somar uma na outra: o desconto de cada curso já está no valor individual,
    // e o desconto do combo é calculado sobre a soma desses valores individuais.
    const lines = [[(p.n === 1 ? 'Valor do curso' : 'Soma dos valores individuais (' + count(p.n) + ')'), brl(p.sum)]];
    if (p.save) lines.push(['Desconto do ' + p.label, '− ' + brl(p.save)]);
    root.replaceChildren(...[
      el('h2', { text: heading }),
      el('ul', { class: 'cart-items' }, ...state.items.map(i => {
        const status = statusOf(i.slug);
        return el('li', {}, el('span', { class: 'thumb', 'aria-hidden': 'true' }, cover(i.cover || i.slug)),
          el('span', { class: 'cart-item-text' }, el('a', { href: courseUrl(i.slug), text: i.title }),
            el('span', { class: 'muted' }, i.hours + ' horas · ', i.wasCents ? el('s', { text: brl(i.wasCents) }) : null, i.wasCents ? ' ' : null,
              el('strong', { text: brl(i.priceCents) })),
            i.courseSaveCents ? el('span', { class: 'save-badge small', text: 'Economize ' + brl(i.courseSaveCents) }) : null,
            status === 'owned' ? el('span', { class: 'warn', text: 'Você já tem este curso' }) : null),
          el('button', { type: 'button', class: 'linklike', 'data-remove': i.slug, 'aria-label': 'Remover ' + i.title, text: 'Remover' }));
      })),
      el('p', { class: 'cart-hours', text: 'Carga horária total: ' + p.hours + ' horas' }),
      el('dl', { class: 'cart-lines' }, ...lines.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])),
      el('p', { class: 'cart-total' }, el('span', { text: 'Total à vista no Pix' }), el('strong', { text: brl(p.total) })),
      p.save ? el('p', { class: 'cart-save', text: 'Economia do combo: ' + brl(p.save) + ' em relação à compra avulsa · ' + brl(Math.round(p.perCourse)) + ' por curso' }) : null,
      u ? el('div', { class: 'cart-upsell', role: 'status' }, el('strong', { text: u.title }), el('span', { text: ' ' + u.text })) : null,
      p.n >= MAX ? el('p', { class: 'cart-limit', text: 'Este pedido está no limite de ' + count(MAX) + '. Para trocar um curso, remova um item da lista e escolha outro.' }) : null,
      el('div', { class: 'cart-actions' }, el('a', { class: 'btn btn-solid', href: checkoutUrl(), 'data-checkout': true, text: 'Finalizar compra' }),
        el('a', { class: 'btn btn-line', href: '/cursos', text: 'Continuar explorando' })),
      p.n > 1 && !state.couponStack ? el('p', { class: 'hint', text: 'O desconto do combo já está aplicado; cupons valem para compras de um curso.' }) : null,
      el('p', { class: 'hint', text: 'Pagamento único via Pix. Certificado digital incluído em cada curso.' })].filter(Boolean));
    for (const b of root.querySelectorAll('[data-remove]')) b.addEventListener('click', () => {
      const next = b.closest('li')?.nextElementSibling?.querySelector('[data-remove]') || b.closest('li')?.previousElementSibling?.querySelector('[data-remove]');
      remove(b.dataset.remove);
      (next ? root.querySelector('[data-remove="' + next.dataset.remove + '"]') : root.querySelector('a, button'))?.focus();
    });
  }

  // Dados do servidor: preços publicados, faixas de combo e cursos já adquiridos.
  const getJson = path => fetch('/api/v1/' + path, { cache: 'no-store', credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null);
  const ready = Promise.all([getJson('catalog'), getJson('combos'), getJson('session')]).then(([cat, combos, sess]) => {
    if (cat?.items) { catalog = new Map(cat.items.map(c => [c.slug, c])); window.NEXO_MEDIA?.use(cat.items); }
    if (combos?.tiers) { state.tiers = combos.tiers; state.couponStack = combos.couponStack; state.presets = combos.presets; }
    if (sess?.role === 'student') session = { role: 'student', owned: sess.owned || [], pending: sess.pending || [] };
    const before = state.items.length;
    if (catalog) state.items = state.items.filter(i => catalog.has(i.slug) && !['owned', 'closed'].includes(statusOf(i.slug))).map(i => snapshot(catalog.get(i.slug)));
    const dropped = before - state.items.length;
    save(); render();
    for (const fn of listeners) fn('ready', dropped);
    return { catalog, presets: combos?.presets || [], session };
  });

  window.NEXO_CART = { MAX, get: () => state, add, remove, set, clear, has, price, upsell, statusOf, checkoutUrl, summary, ready, brl, pct, notify,
    tiers, mode, setMode, on: fn => listeners.add(fn), catalog: () => catalog };
  render();
  // "Ver resumo" na barra inferior: leva ao resumo do montador desta página (a compra continua por lá).
  byId('cart-bar-go')?.addEventListener('click', event => {
    const sum = event.currentTarget.dataset.pending && document.querySelector('[data-builder] [data-builder-sum]');
    if (!sum || sum.closest('[hidden]')) return;
    event.preventDefault();
    sum.tabIndex = -1;
    sum.scrollIntoView({ block: 'start' });
    sum.focus({ preventScroll: true });
  });
})();
