// Gestão de pedidos e pagamentos: filtros, CSV, inscrições abandonadas e decisões sobre pagamentos
// recebidos depois do vencimento. Na homologação, simula o Pix pago no limite do vencimento.
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('pedidos') || !management) return;
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const stamp = s => s ? new Date(s * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('ordersStatus').textContent = text; $('ordersStatus').dataset.kind = kind || ''; };
  const LABEL = { pending: ['Pix pendente', 'off'], confirmed: ['Pago', 'ok'], cancelled: ['Vencido ou cancelado', 'off'] };
  const RES = { estorno: 'Estorno', matricula: 'Matrícula liberada', outro: 'Outra decisão' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { status: r.status });
    return data;
  }
  let simulation = null;
  const empty = (n, text) => { const tr = el('tr'); const td = el('td', text, 'empty-cell'); td.colSpan = n; tr.append(td); return tr; };
  async function load() {
    if (management.hidden) return;
    const f = $('ordersFilter').elements;
    $('ordersCsv').href = '/api/v1/admin/orders.csv?dias=' + f.dias.value + '&situacao=' + f.situacao.value;
    try {
      if (simulation === null) simulation = await api('pix/simulated').then(() => true, () => false);
      const [orders, late] = await Promise.all([api('orders?dias=' + f.dias.value + '&situacao=' + f.situacao.value), api('pix/late')]);
      const t = orders.totals;
      say(t.all + ' pedidos no período: ' + t.confirmed + ' pagos, ' + t.pending + ' com Pix pendente, ' + t.cancelled + ' vencidos ou cancelados' + (t.late ? ', ' + t.late + ' com pagamento tardio' : '') + '.'
        + (orders.shown < t.all ? ' A lista mostra os ' + orders.shown + ' mais recentes; o CSV e a central de relatórios trazem todos.' : ''));
      $('orderRows').replaceChildren(...(orders.items.length ? orders.items.map(o => {
        const tr = el('tr');
        const [label, cls] = LABEL[o.status];
        for (const [x, c] of [[stamp(o.createdAt)], [o.email], [o.courses.map(i => i.title.split(' — ')[0]).join(' + ') || '—', 'wrap'],
          [brl(o.amountCents) + (o.size > 1 ? ' (' + o.size + ' cursos)' : ''), 'num'], [o.coupon || '—', 'mono']]) tr.append(el('td', x, c));
        const st = el('td'); st.append(el('span', o.late ? 'Pago após o vencimento' : label, 'badge ' + (o.late ? 'warn' : cls))); tr.append(st);
        tr.append(el('td', String(o.enrolled), 'num'));
        const act = el('td');
        if (simulation && o.status === 'cancelled' && !o.late && o.provider === 'pix_test') {
          const b = el('button', 'Simular pagamento no limite', 'ghost small'); b.type = 'button';
          b.onclick = async () => {
            if (!confirm('Simular que este Pix vencido foi pago um segundo antes do vencimento? Serve para testar a conciliação; nenhuma matrícula é liberada.')) return;
            b.disabled = true;
            try { await api('pix/simulated/' + o.orderId + '/late', {}); await load(); say('Pagamento tardio simulado e registrado para conciliação.', 'success'); }
            catch (e) { say(e.message, 'error'); b.disabled = false; }
          };
          act.append(b);
        } else act.textContent = '—';
        tr.append(act);
        return tr;
      }) : [empty(8, 'Nenhum pedido com esse filtro.')]));
      $('lateRows').replaceChildren(...(late.items.length ? late.items.map(l => {
        const tr = el('tr');
        for (const [x, c] of [[stamp(l.detectedAt)], [l.email], [l.courses.map(t => t.split(' — ')[0]).join(' + '), 'wrap'], [brl(l.amountCents), 'num']]) tr.append(el('td', x, c));
        const cell = el('td');
        if (l.resolution) cell.textContent = RES[l.resolution] + ' · ' + l.note + ' · ' + (l.resolvedBy || '') + ' em ' + stamp(l.resolvedAt);
        else {
          const form = el('form', undefined, 'late-form');
          const select = el('select'); select.name = 'resolution'; select.setAttribute('aria-label', 'Decisão');
          for (const [v, t] of Object.entries(RES)) select.append(new Option(t, v));
          const note = el('input'); note.name = 'note'; note.maxLength = 500; note.required = true; note.placeholder = 'Observação'; note.setAttribute('aria-label', 'Observação da decisão');
          const b = el('button', 'Registrar decisão', 'small'); b.type = 'submit';
          form.append(select, note, b);
          form.onsubmit = async event => {
            event.preventDefault();
            if (!confirm('Registrar a decisão "' + RES[select.value] + '"? Ela não pode ser alterada depois.')) return;
            try { await api('pix/late/' + l.orderId + '/resolve', { resolution: select.value, note: note.value.trim() }); await load(); say('Decisão registrada e guardada no histórico.', 'success'); }
            catch (e) { say(e.message, 'error'); }
          };
          cell.append(form);
        }
        tr.append(cell);
        return tr;
      }) : [empty(5, 'Nenhum pagamento recebido depois do vencimento.')]));
    } catch (e) { say('Pedidos indisponíveis: ' + e.message, 'error'); }
  }
  $('ordersFilter').addEventListener('change', load);
  $('ordersFilter').addEventListener('submit', e => e.preventDefault());
  $('ordersRefresh').addEventListener('click', load);
  new MutationObserver(() => { if (!management.hidden) load(); }).observe(management, { attributes: true, attributeFilter: ['hidden'] });
})();
