// NeXo Cursos — carrinho de inscrição: até 3 cursos, preço do combo calculado na hora, sugestões
// discretas para ampliar a compra (nunca adiciona nada sozinho) e barra inferior no celular.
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
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* armazenamento indisponível */ } };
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
    save(); render();
    for (const fn of listeners) fn(kind, slug);
  }
  function add(course) {
    const c = typeof course === 'string' ? catalog?.get(course) || catalogList().find(x => x.slug === course) : course;
    if (!c || has(c.slug)) return { ok: has(c?.slug), reason: 'exists' };
    if (state.items.length >= MAX) return { ok: false, reason: 'full' };
    const s = statusOf(c.slug);
    if (s === 'owned' || s === 'pending' || s === 'closed') return { ok: false, reason: s };
    state.items.push(snapshot(c));
    track('cart_add', c.slug);
    change('add', c.slug);
    note();
    return { ok: true };
  }
  function remove(slug) {
    if (!has(slug)) return;
    state.items = state.items.filter(i => i.slug !== slug);
    track('cart_remove', slug);
    change('remove', slug);
    if (state.items.length) note(); else hideNote();
  }
  function set(slugs, preset) {
    const list = slugs.map(s => catalog?.get(s) || catalogList().find(x => x.slug === s)).filter(Boolean)
      .filter(c => !['owned', 'pending', 'closed'].includes(statusOf(c.slug))).slice(0, MAX);
    state.items = list.map(snapshot);
    state.preset = preset && list.length === slugs.length ? preset : null;
    state.presetItems = state.preset ? list.map(c => c.slug) : null;
    change('set');
    note();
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
    const link = byId('cart-link');
    if (link) { link.hidden = !p.n; byId('cart-count').textContent = String(p.n); link.setAttribute('aria-label', 'Carrinho: ' + count(p.n) + ', ' + brl(p.total)); }
    const bar = byId('cart-bar');
    if (bar) {
      const here = location.pathname;
      bar.hidden = !p.n || here === '/checkout' || here === '/carrinho';
      // Nas páginas com o "Monte seu combo", a barra segue a mesma regra do montador: com a modalidade escolhida
      // e a seleção incompleta, ela mostra o andamento e leva ao resumo, sem atalho para a compra.
      const m = mode(), builder = document.querySelector('[data-builder]');
      const pending = Boolean(builder && m && p.n !== m);
      const go = byId('cart-bar-go');
      byId('cart-bar-text').textContent = (pending ? p.n + ' de ' + count(m) : count(p.n)) + ' · ' + brl(p.total);
      byId('cart-bar-save').textContent = pending ? (p.n < m ? 'Falta ' + count(m - p.n) : 'Desmarque ' + count(p.n - m)) + ' para continuar'
        : p.save ? 'Economia de ' + brl(p.save) : p.hours + ' horas';
      go.textContent = pending ? 'Ver resumo' : 'Concluir inscrição';
      go.href = pending ? '#' + (builder.closest('section[id]')?.id || '') : checkoutUrl();
      go.dataset.pending = pending ? '1' : '';
    }
  }
  let noteTimer;
  function hideNote() { const n = byId('cart-note'); if (n) n.hidden = true; clearTimeout(noteTimer); }
  function note() {
    const box = byId('cart-note');
    // Nas páginas com o resumo completo (combos e carrinho), a sugestão já aparece no próprio resumo.
    if (!box || ['/checkout', '/combos', '/carrinho'].includes(location.pathname) || document.querySelector('[data-builder]')) return;
    const p = price(), u = upsell();
    const onCombos = location.pathname === '/combos';
    box.replaceChildren(...[
      el('p', { class: 'cart-note-title' }, el('strong', { text: u ? u.title : count(p.n) + ' no carrinho' })),
      el('p', { text: u ? u.text : 'Total de ' + brl(p.total) + '.' }),
      el('div', { class: 'cart-note-actions' },
        p.n < MAX && !onCombos ? el('a', { class: 'btn btn-line', href: '/combos', text: p.n === 1 ? 'Montar meu combo' : 'Escolher o terceiro curso' }) : null,
        el('a', { class: 'btn btn-solid', href: checkoutUrl(), text: 'Concluir inscrição' }),
        el('button', { type: 'button', class: 'linklike', 'data-close': true, text: 'Agora não' }))].filter(Boolean));
    box.hidden = false;
    box.querySelector('[data-close]').addEventListener('click', hideNote);
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { if (!box.matches(':hover, :focus-within')) hideNote(); }, 12000);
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
      root.replaceChildren(...[el('h2', { text: heading }), el('p', { class: 'muted', text: 'Seu carrinho está vazio. Escolha de 1 a 3 cursos; a partir de 2, o combo baixa o valor de cada um.' }),
        location.pathname === '/combos' ? null : el('a', { class: 'btn btn-solid', href: '/combos', text: 'Montar meu combo' })].filter(Boolean));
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
      el('a', { class: 'btn btn-solid wide', href: checkoutUrl(), text: 'Concluir inscrição' }),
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

  window.NEXO_CART = { MAX, get: () => state, add, remove, set, clear, has, price, upsell, statusOf, checkoutUrl, summary, ready, brl, pct,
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
