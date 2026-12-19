// Administração › Vendas › Carrinhos e lembretes (prioridade 09). Regras do lembrete (ligado ou não, prazo de
// inatividade, validade do link e oferta personalizada), números do período e a situação de cada carrinho recente,
// com o e-mail mascarado. "Processar agora" faz a mesma rodada da rotina agendada (a cada 15 minutos).
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="vendas/carrinhos"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const brl = cents => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const date = s => s ? new Date(s * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
  const say = (text, kind) => { $('caStatus').textContent = text; $('caStatus').dataset.kind = kind || ''; };
  const can = () => globalThis.nexoShell?.can ? globalThis.nexoShell.can('vendas', 'editar') : true;
  const MAIL = { pendente: 'na fila', aceito: 'enviado (aceito pelo provedor)', falhou: 'falhou', indisponivel: 'sem provedor de e-mail', ignorado: 'não enviado' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/carrinhos' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return out;
  }
  function totals(t, days) {
    const rows = [['Carrinhos montados', t.montados], ['Abandonados (passaram do prazo)', t.abandonados], ['Com Pix pendente agora', t.pixPendente],
      ['Pix gerados e não pagos', t.pixVencidos], ['Lembretes agendados', t.lembretes], ['Lembretes aceitos pelo provedor', t.aceitos],
      ['Links de recuperação abertos', t.recuperados], ['Compras depois do lembrete', t.compraram], ['Carrinhos esvaziados', t.esvaziados]];
    $('caTotals').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', k), el('dd', String(v ?? 0))]));
    $('caTotals').setAttribute('aria-label', 'Números dos últimos ' + days + ' dias');
  }
  async function load(message) {
    say('Carregando…');
    let d;
    try { d = await api('?dias=' + $('caDays').value); } catch (e) { say(e.message, 'error'); return; }
    $('caReminders').checked = d.settings.reminders;
    $('caHours').value = String(d.settings.inactivityHours);
    $('caLink').value = String(d.settings.linkHours);
    const pick = $('caCoupon');
    pick.replaceChildren(el('option', 'Sem oferta'), ...d.coupons.map(c => {
      const o = el('option', c.code + ' · ' + (c.kind === 'percent' ? c.value + '%' : brl(c.value)) + ' · até ' + date(c.endsAt).split(' ')[0] + (c.restricted ? ' · um curso' : ''));
      o.value = c.code; return o;
    }));
    pick.firstElementChild.value = '';
    if (d.settings.offerCoupon && !d.coupons.some(c => c.code === d.settings.offerCoupon)) {
      const o = el('option', d.settings.offerCoupon + ' (vencido ou desativado: não entra no e-mail)'); o.value = d.settings.offerCoupon; pick.append(o);
    }
    pick.value = d.settings.offerCoupon || '';
    $('caScope').textContent = d.sandboxed ? 'Homologação: com o provedor de e-mail real, os lembretes só alcançam a equipe e a lista de testes; os demais ficam registrados como não enviados.'
      : d.provider === 'none' ? 'Sem provedor de e-mail configurado: os lembretes ficam na fila e não saem.' : '';
    totals(d.totals, d.days);
    $('caRows').replaceChildren(...(d.items.length ? d.items.map(i => {
      const tr = el('tr');
      const lembrete = i.mail ? (MAIL[i.mail] || i.mail) + (i.mailReason && i.mail !== 'aceito' ? ': ' + i.mailReason : '') : i.reason ? 'não enviado: ' + i.reason : '—';
      tr.append(el('td', i.who), el('td', i.courses.join(', '), 'wrap'), el('td', brl(i.totalCents), 'num'), el('td', date(i.lastActivity)),
        el('td', i.situation), el('td', lembrete + (i.linkOpened ? ' · link aberto em ' + date(i.linkOpened) : ''), 'wrap'));
      return tr;
    }) : [(() => { const tr = el('tr'), td = el('td', 'Nenhum carrinho salvo nas contas neste período.'); td.colSpan = 6; tr.append(td); return tr; })()]));
    const editable = can();
    for (const input of $('caForm').querySelectorAll('input, select, button')) input.disabled = !editable;
    say(message || (editable ? '' : 'Seu perfil pode consultar os carrinhos, sem alterar as regras.'), message ? 'success' : '');
  }
  $('caForm').addEventListener('submit', async event => {
    event.preventDefault();
    const body = { reminders: $('caReminders').checked, inactivityHours: Number($('caHours').value), linkHours: Number($('caLink').value), offerCoupon: $('caCoupon').value || null };
    $('caSave').disabled = true;
    try {
      await api('/configuracao', body);
      await load(body.reminders ? 'Regras salvas. Lembrete ligado: vale para carrinhos que passarem do prazo a partir de agora.' : 'Regras salvas. Lembrete desligado.');
    } catch (e) { say(e.message, 'error'); }
    finally { $('caSave').disabled = !can(); }
  });
  $('caRun').addEventListener('click', async () => {
    $('caRun').disabled = true;
    try {
      const r = await api('/processar', {});
      const s = r.scan;
      await load('Rodada concluída: ' + s.verificados + ' carrinho(s) conferido(s), ' + s.agendados + ' lembrete(s) na fila, ' + s.naoEnviados + ' sem lembrete, ' +
        s.comprados + ' comprado(s) e ' + s.pixPendente + ' com Pix pendente.' + (r.sent ? ' Envio: ' + (r.sent.aceito || 0) + ' aceito(s), ' + (r.sent.ignorado || 0) + ' não enviado(s).' : ''));
    } catch (e) { say(e.message, 'error'); }
    finally { $('caRun').disabled = !can(); }
  });
  $('caRefresh').onclick = () => load();
  $('caDays').onchange = () => load();
  let ready = false;
  const show = () => { if (!ready) { ready = true; load(); } };
  new MutationObserver(() => { if (!panel.hidden) show(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) show();
})();
