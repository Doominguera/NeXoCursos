// Gestão comercial: ofertas (preço e promoção) e cupons. Os valores são validados de novo no servidor.
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('commerce') || !management) return;
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const toCents = text => Math.round(Number(String(text).replace(/\./g, '').replace(',', '.')) * 100);
  const date = s => new Date(s * 1000).toLocaleDateString('pt-BR');
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { field: data.field });
    return data;
  }
  let versions = [];
  async function load() {
    if (management.hidden) return;
    try {
      const [{ items: offers }, { items: coupons }] = await Promise.all([api('offers'), api('coupons')]);
      versions = offers;
      const select = $('offerVersion'), couponVersion = $('couponVersion');
      const keep = select.value;
      select.replaceChildren(new Option('Selecione', ''), ...offers.map(o => new Option(o.title + ' · v' + o.version + (o.status === 'published' ? '' : ' · ' + (o.status === 'draft' ? 'rascunho' : 'arquivada')), o.versionId)));
      select.value = keep;
      couponVersion.replaceChildren(new Option('Todos os cursos', ''), ...offers.map(o => new Option(o.title + ' · v' + o.version, o.versionId)));
      $('offerRows').replaceChildren(...offers.map(o => {
        const tr = el('tr');
        const state = o.enabled ? 'Vendendo' : o.priceCents ? 'Desativada' : 'Sem oferta';
        for (const [text, cls] of [[o.title + ' · v' + o.version], [o.status === 'published' ? 'Publicada' : o.status === 'draft' ? 'Rascunho' : 'Arquivada'],
          [o.priceCents ? brl(o.priceCents) : '—', 'num'], [o.discountCents ? '− ' + brl(o.discountCents) + ' até ' + date(o.discountUntil) : '—'],
          [String(o.sales), 'num'], [brl(o.revenueCents), 'num']]) tr.append(el('td', text, cls));
        const badge = el('td'); badge.append(el('span', state, 'badge ' + (o.enabled ? 'ok' : 'off'))); tr.append(badge);
        return tr;
      }));
      $('couponRows').replaceChildren(...(coupons.length ? coupons.map(c => {
        const tr = el('tr');
        for (const [text, cls] of [[c.code, 'mono'], [c.kind === 'percent' ? c.value + '%' : brl(c.value)], [c.title || 'Todos'],
          [date(c.startsAt) + ' a ' + date(c.endsAt)], [c.used + ' confirmados · ' + c.reserved + ' pendentes' + (c.maxUses ? ' / ' + c.maxUses : ''), 'num'],
          [brl(c.discountGivenCents), 'num']]) tr.append(el('td', text, cls));
        const cell = el('td'); const b = el('button', c.enabled ? 'Desativar' : 'Ativar', 'ghost small');
        b.type = 'button';
        b.onclick = async () => {
          if (c.enabled && !confirm('Desativar o cupom ' + c.code + '? Pedidos já gerados continuam valendo.')) return;
          b.disabled = true;
          try { await api('coupons/' + c.code + '/' + (c.enabled ? 'disable' : 'enable'), {}); say('commerceStatus', 'Cupom ' + c.code + (c.enabled ? ' desativado.' : ' ativado.'), 'success'); await load(); }
          catch (e) { say('commerceStatus', e.message, 'error'); b.disabled = false; }
        };
        const ed = el('button', 'Editar', 'ghost small'); ed.type = 'button';
        ed.onclick = async () => {
          const until = prompt('Nova data final do cupom ' + c.code + ' (AAAA-MM-DD):', new Date(c.endsAt * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }));
          if (until === null) return;
          const total = prompt('Limite total de usos (deixe vazio para sem limite):', c.maxUses ?? '');
          if (total === null) return;
          const per = prompt('Limite por aluno (1 a 100):', String(c.maxPerUser ?? 1));
          if (per === null) return;
          const ends = Math.floor(new Date(until + 'T23:59:59-03:00').getTime() / 1000);
          try { await api('coupons/' + c.code + '/edit', { endsAt: ends, maxUses: total.trim() ? Number(total) : null, maxPerUser: Number(per) }); say('commerceStatus', 'Cupom ' + c.code + ' atualizado.', 'success'); await load(); }
          catch (e) { say('commerceStatus', e.message, 'error'); }
        };
        cell.append(b, ' ', ed); tr.append(cell); return tr;
      }) : [(() => { const tr = el('tr'); const td = el('td', 'Nenhum cupom criado.', 'empty-cell'); td.colSpan = 7; tr.append(td); return tr; })()]));
    } catch (e) { say('commerceStatus', 'Gestão comercial indisponível: ' + e.message, 'error'); }
  }
  $('offerVersion').addEventListener('change', () => {
    const o = versions.find(v => v.versionId === $('offerVersion').value);
    const form = $('offerForm');
    form.elements.price.value = o?.priceCents ? (o.priceCents / 100).toFixed(2).replace('.', ',') : '';
    form.elements.discount.value = o?.discountCents ? (o.discountCents / 100).toFixed(2).replace('.', ',') : '';
    form.elements.until.value = o?.discountUntil ? new Date(o.discountUntil * 1000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) : '';
    form.elements.enabled.checked = !!o?.enabled;
  });
  $('offerForm').addEventListener('submit', async event => {
    event.preventDefault();
    const f = event.target, button = f.querySelector('button[type=submit]');
    const discountCents = f.elements.discount.value ? toCents(f.elements.discount.value) : 0;
    const until = f.elements.until.value ? Math.floor(new Date(f.elements.until.value + 'T23:59:59-03:00').getTime() / 1000) : null;
    button.disabled = true;
    try {
      await api('offers', { versionId: f.elements.versionId.value, priceCents: toCents(f.elements.price.value), discountCents, discountUntil: until, enabled: f.elements.enabled.checked });
      say('commerceStatus', 'Oferta salva.', 'success'); await load();
    } catch (e) { say('commerceStatus', e.message, 'error'); }
    finally { button.disabled = false; }
  });
  $('couponForm').addEventListener('submit', async event => {
    event.preventDefault();
    const f = event.target, button = f.querySelector('button[type=submit]');
    const kind = f.elements.kind.value;
    const day = (v, end) => Math.floor(new Date(v + (end ? 'T23:59:59-03:00' : 'T00:00:00-03:00')).getTime() / 1000);
    button.disabled = true;
    try {
      const body = { code: f.elements.code.value, kind, value: kind === 'percent' ? Number(f.elements.value.value) : toCents(f.elements.value.value),
        versionId: f.elements.versionId.value || null, startsAt: day(f.elements.starts.value), endsAt: day(f.elements.ends.value, true),
        maxUses: f.elements.maxUses.value ? Number(f.elements.maxUses.value) : null, maxPerUser: Number(f.elements.maxPerUser.value || 1) };
      const { code } = await api('coupons', body);
      f.reset(); say('commerceStatus', 'Cupom ' + code + ' criado.', 'success'); await load();
    } catch (e) { say('commerceStatus', e.message, 'error'); }
    finally { button.disabled = false; }
  });
  // Data de hoje no horário de Brasília (a data UTC já vira o dia seguinte às 21 h).
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  $('couponForm').elements.starts.value = today;
  new MutationObserver(() => management.hidden ? ($('offerRows').replaceChildren(), $('couponRows').replaceChildren()) : load())
    .observe(management, { attributes: true, attributeFilter: ['hidden'] });
})();
