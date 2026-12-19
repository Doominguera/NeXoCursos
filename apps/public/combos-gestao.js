// Gestão de combos: faixas de preço, regra de cupom, combos recomendados e histórico; simulador
// comercial local (não grava nada) e indicadores de vendas por modalidade, com CSV.
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('combosAdmin') || !management) return;
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pct = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%';
  const cents = text => {
    const t = String(text ?? '').trim().replace(/^R\$\s*/, '');
    if (!t) return null;
    const n = Number(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''));
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
  };
  const money = c => c === null || c === undefined ? '' : (c / 100).toFixed(2).replace('.', ',');
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const pair = (k, v) => { const d = el('div'); d.append(el('dt', k), el('dd', String(v))); return d; };
  const say = (text, kind) => { $('comboStatus').textContent = text; $('comboStatus').dataset.kind = kind || ''; };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { field: data.field });
    return data;
  }
  let state = null, courses = [], editing = null;
  const title = slug => courses.find(c => c.slug === slug)?.title || slug;
  const TARGET = { 'tier:2': 'Combo Duplo', 'tier:3': 'Combo Triplo', settings: 'Regra de cupom' };

  function render() {
    const f = $('comboTiers').elements;
    for (const size of [2, 3]) {
      const t = state.tiers.find(x => x.size === size);
      f['price' + size].value = money(t?.priceCents);
      f['enabled' + size].checked = !!t?.enabled;
    }
    tierCheck();
    $('couponStack').checked = state.couponStack;
    $('presetRows').replaceChildren(...state.presets.map(p => {
      const tr = el('tr');
      const tier = state.tiers.find(t => t.size === p.courses.length && t.enabled);
      for (const [t, c] of [[String(p.order), 'num'], [p.title, 'title'], [p.courses.map(title).map(x => x.split(' — ')[0]).join(' + '), 'wrap'],
        [tier ? brl(tier.priceCents) : 'Soma dos avulsos', 'num'], [p.featured ? 'Sim' : '—']]) tr.append(el('td', t, c));
      const st = el('td'); st.append(el('span', p.active ? 'Ativo' : 'Inativo', 'badge ' + (p.active ? 'ok' : 'off'))); tr.append(st);
      const act = el('td'); const b = el('button', 'Editar', 'ghost small'); b.type = 'button'; b.setAttribute('aria-label', 'Editar ' + p.title);
      b.onclick = () => editPreset(p); act.append(b); tr.append(act);
      return tr;
    }));
    $('comboHistory').replaceChildren(...(state.history.length ? state.history.map(h => {
      const li = el('li');
      const name = TARGET[h.target] || (h.target.startsWith('preset:') ? 'Combo ' + (state.presets.find(p => 'preset:' + p.slug === h.target)?.title || h.target.slice(7)) : h.target);
      const what = h.snapshot.priceCents !== undefined ? brl(h.snapshot.priceCents) + (h.snapshot.enabled ? '' : ' (desativado)')
        : h.snapshot.couponStack !== undefined ? (h.snapshot.couponStack ? 'cupom acumula com combo' : 'cupom não acumula com combo')
        : (h.snapshot.active ? 'ativo' : 'inativo') + ', ' + (h.snapshot.courses || []).length + ' cursos';
      li.append(el('strong', name), el('span', ' · ' + what + ' · ' + stamp(h.at) + ' · ' + (h.actor || 'sistema')));
      return li;
    }) : [el('li', 'Sem alterações registradas. Valores iniciais aprovados em 16/12/2026.')]));
  }
  function tierCheck() {
    const f = $('comboTiers').elements, single = Math.min(...courses.filter(c => c.comboEligible).map(c => c.priceCents ?? 1990), 1990);
    const p2 = cents(f.price2.value), p3 = cents(f.price3.value);
    const parts = [];
    if (p2) parts.push('Duplo: ' + brl(Math.round(p2 / 2)) + ' por curso, economia de ' + brl(single * 2 - p2) + ' (' + pct(Math.round((single * 2 - p2) * 10000 / (single * 2)) / 100) + ')');
    if (p3) parts.push('Triplo: ' + brl(Math.round(p3 / 3)) + ' por curso, economia de ' + brl(single * 3 - p3) + ' (' + pct(Math.round((single * 3 - p3) * 10000 / (single * 3)) / 100) + ')');
    $('tierCheck').textContent = parts.join(' · ');
  }
  function editPreset(p) {
    editing = p;
    const f = $('presetForm').elements;
    $('presetTitle').textContent = 'Editar: ' + p.title;
    f.title.value = p.title; f.summary.value = p.summary; f.order.value = p.order; f.featured.checked = p.featured; f.active.checked = p.active;
    const options = () => [new Option('Nenhum', ''), ...courses.filter(c => c.comboEligible).map(c => new Option(c.title, c.slug))];
    for (const [i, name] of ['c1', 'c2', 'c3'].entries()) { f[name].replaceChildren(...options()); f[name].value = p.courses[i] || ''; }
    $('presetForm').hidden = false;
    f.title.focus();
  }
  async function load() {
    if (management.hidden) return;
    try {
      const [combos, catalog] = await Promise.all([api('combos'), api('catalog')]);
      state = combos; courses = catalog.items;
      render();
    } catch (e) { say('Gestão de combos indisponível: ' + e.message, 'error'); }
    sales();
  }

  $('comboTiers').addEventListener('input', tierCheck);
  $('comboTiers').addEventListener('submit', async event => {
    event.preventDefault();
    const f = event.target.elements, button = event.target.querySelector('button[type=submit]');
    const changes = [2, 3].map(size => ({ size, priceCents: cents(f['price' + size].value), enabled: f['enabled' + size].checked }))
      .filter(t => { const old = state.tiers.find(x => x.size === t.size); return old.priceCents !== t.priceCents || old.enabled !== t.enabled; });
    if (!changes.length) { say('Nada mudou nas faixas.'); return; }
    if (changes.some(t => !Number.isSafeInteger(t.priceCents))) { say('Use valores como 34,90.', 'error'); return; }
    if (!confirm('Salvar ' + changes.map(t => (t.size === 2 ? 'Combo Duplo' : 'Combo Triplo') + ' por ' + brl(t.priceCents) + (t.enabled ? '' : ' (desativado)')).join(' e ') +
      '? O novo valor vale para a vitrine e para os próximos pedidos.')) return;
    button.disabled = true;
    try {
      // O triplo primeiro quando o duplo sobe, para não violar a ordem entre as faixas.
      const duoUp = (changes.find(c => c.size === 2)?.priceCents ?? 0) > state.tiers.find(t => t.size === 2).priceCents;
      const order = changes.sort((a, b) => duoUp ? b.size - a.size : a.size - b.size);
      for (const t of order) await api('combos/tiers', t);
      say('Faixas salvas.', 'success'); await load();
    } catch (e) { say(e.message, 'error'); }
    finally { button.disabled = false; }
  });
  $('couponStack').addEventListener('change', async event => {
    const on = event.target.checked;
    if (on && !confirm('Permitir que cupons se somem ao desconto do combo? Mantenha desligado até a aprovação específica.')) { event.target.checked = false; return; }
    try { await api('combos/settings', { couponStack: on }); say(on ? 'Cupons passam a acumular com combos.' : 'Cupons não acumulam com combos.', 'success'); await load(); }
    catch (e) { say(e.message, 'error'); event.target.checked = !on; }
  });
  $('presetForm').addEventListener('submit', async event => {
    event.preventDefault();
    const f = event.target.elements;
    const list = [f.c1.value, f.c2.value, f.c3.value].filter(Boolean);
    try {
      await api('combos/presets/' + editing.slug, { title: f.title.value.trim(), summary: f.summary.value.trim(), courses: list,
        order: Number(f.order.value), featured: f.featured.checked, active: f.active.checked });
      say('Combo ' + f.title.value.trim() + ' salvo.', 'success'); $('presetForm').hidden = true; await load();
    } catch (e) { say(e.message, 'error'); }
  });
  $('presetClose').addEventListener('click', () => { $('presetForm').hidden = true; $('presetRows').querySelector('button')?.focus(); });

  // Simulador: mistura de vendas por modalidade, campanha e cupom. Nada sai do navegador.
  const sim = $('simForm');
  function simulate() {
    const f = sim.elements;
    const regular = cents(f.single.value) || 0, promo = cents(f.promo.value);
    const single = promo && promo < regular ? promo : regular;
    const duo = cents(f.duo.value) || 0, trio = cents(f.trio.value) || 0;
    const raw = Number(String(f.coupon.value || '0').replace(',', '.'));
    const coupon = base => f.couponKind.value === 'percent' ? Math.min(Math.floor(base * Math.min(Math.max(raw, 0), 90) / 100), base - 100)
      : f.couponKind.value === 'fixed' ? Math.min(cents(f.coupon.value) || 0, base - 100) : 0;
    const q = [1, 2, 3].map(n => Math.max(0, Math.floor(Number(f['q' + n].value) || 0)));
    const price = [single - coupon(single), duo - (f.stack.checked ? coupon(duo) : 0), trio - (f.stack.checked ? coupon(trio) : 0)];
    const list = [regular, regular * 2, regular * 3];
    const orders = q[0] + q[1] + q[2], courses = q[0] + q[1] * 2 + q[2] * 3;
    const revenue = q.reduce((s, n, i) => s + n * price[i], 0);
    const discounts = q.reduce((s, n, i) => s + n * (list[i] - price[i]), 0);
    const rows = [
      ['Individual', brl(price[0]) + (single < regular ? ' (campanha)' : '')],
      ['Combo Duplo', brl(price[1]) + ' · ' + brl(Math.round(price[1] / 2)) + ' por curso · economia ' + brl(list[1] - price[1]) + ' (' + pct(list[1] ? Math.round((list[1] - price[1]) * 10000 / list[1]) / 100 : 0) + ')'],
      ['Combo Triplo', brl(price[2]) + ' · ' + brl(Math.round(price[2] / 3)) + ' por curso · economia ' + brl(list[2] - price[2]) + ' (' + pct(list[2] ? Math.round((list[2] - price[2]) * 10000 / list[2]) / 100 : 0) + ')'],
      ['Pedidos simulados', orders], ['Cursos vendidos', courses], ['Receita bruta estimada', brl(revenue)],
      ['Ticket médio', orders ? brl(Math.round(revenue / orders)) : '—'], ['Preço médio por curso', courses ? brl(Math.round(revenue / courses)) : '—'],
      ['Descontos concedidos', brl(discounts)], ['Participação de combos', orders ? pct(Math.round((q[1] + q[2]) * 10000 / orders) / 100) : '—']];
    $('simOut').replaceChildren(...rows.map(([k, v]) => pair(k, v)));
    $('simTable').replaceChildren(...[10, 50, 100, 250, 500].map(total => {
      const k = orders ? total / orders : 0;
      const tr = el('tr');
      for (const [t, c] of [[String(total), 'num'], [String(Math.round(courses * k)), 'num'], [brl(Math.round(revenue * k)), 'num'],
        [orders ? brl(Math.round(revenue / orders)) : '—', 'num'], [brl(Math.round(discounts * k)), 'num']]) tr.append(el('td', t, c));
      return tr;
    }));
  }
  sim.addEventListener('input', simulate);
  sim.addEventListener('submit', e => e.preventDefault());
  simulate();

  // Indicadores de vendas.
  async function sales() {
    if (management.hidden) return;
    const days = $('salesDays').value;
    $('salesCsv').href = '/api/v1/admin/sales.csv?dias=' + days;
    try {
      const r = await api('sales?dias=' + days);
      const t = r.totals;
      $('salesTotals').replaceChildren(...[['Pedidos pagos', t.orders], ['Receita', brl(t.revenueCents)], ['Ticket médio', brl(t.ticketCents)],
        ['Cursos por pedido', String(t.coursesPerOrder).replace('.', ',')], ['Participação de combos', t.comboShare === null ? '—' : pct(t.comboShare)],
        ['Descontos concedidos', brl(t.discountsCents)], ['Abandonados', t.abandoned + (t.abandonRate === null ? '' : ' (' + pct(t.abandonRate) + ')')],
        ['Pix pendentes', t.pending]].map(([k, v]) => pair(k, v)));
      $('salesModality').replaceChildren(...r.modality.map(m => {
        const tr = el('tr');
        for (const [x, c] of [[m.label, 'title'], [m.orders, 'num'], [brl(m.revenueCents), 'num'], [brl(m.ticketCents), 'num']]) tr.append(el('td', String(x), c));
        return tr;
      }));
      const empty = (n, text) => { const tr = el('tr'); const td = el('td', text, 'empty-cell'); td.colSpan = n; tr.append(td); return tr; };
      $('salesCourses').replaceChildren(...(r.courses.length ? r.courses.map(c => {
        const tr = el('tr');
        for (const [x, k] of [[c.title, 'title'], [c.sold, 'num'], [c.inCombos, 'num'], [brl(c.revenueCents), 'num']]) tr.append(el('td', String(x), k));
        return tr;
      }) : [empty(4, 'Nenhuma venda confirmada no período.')]));
      $('salesCombos').replaceChildren(...(r.combos.length ? r.combos.map(c => {
        const tr = el('tr');
        for (const [x, k] of [[c.combo.split(' + ').map(title).map(s => s.split(' — ')[0]).join(' + '), 'wrap'], [c.orders, 'num'], [brl(c.revenueCents), 'num']]) tr.append(el('td', String(x), k));
        return tr;
      }) : [empty(3, 'Nenhum combo vendido no período.')]));
    } catch (e) { $('salesTotals').replaceChildren(pair('Vendas', 'indisponível: ' + e.message)); }
  }
  $('salesDays').addEventListener('change', sales);
  new MutationObserver(() => { if (!management.hidden) load(); }).observe(management, { attributes: true, attributeFilter: ['hidden'] });
})();
