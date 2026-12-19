// Administração › Atendimento › Automações de e-mail (roteiro de 19/12/2026). Liga e pausa as cinco automações da
// jornada do aluno (boas-vindas, retomar estudos, incentivo à conclusão, conclusão do curso e pedido de avaliação),
// mostra o que saiu nos últimos 30 dias, a situação do retorno do provedor e os endereços bloqueados por devolução
// definitiva ou reclamação, com a liberação pela equipe. O lembrete de carrinho continua em Vendas › Carrinhos.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="atendimento/automacoes"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const when = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const SECTOR = { contato: 'Contato institucional', suporte: 'Suporte ao aluno', comercial: 'Comercial' };
  const COUNT = { aceito: 'aceitas', entregue: 'entregues', ignorado: 'não enviadas', falhou: 'com falha', pendente: 'na fila', devolvido: 'devolvidas', reclamacao: 'com reclamação' };
  const PROVIDER = { cloudflare: 'Cloudflare Email Sending', resend: 'Resend', outbox: 'caixa simulada dos testes', none: 'nenhum provedor configurado' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/mail/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return out;
  }
  const last30 = c => Object.entries(c || {}).map(([k, n]) => n + ' ' + (COUNT[k] || k)).join(', ') || 'Nenhuma mensagem';

  async function load() {
    let data;
    try { data = await api('automacoes'); } catch (e) { say('maStatus', e.message, 'error'); return; }
    say('maProvider', 'Envio por: ' + (PROVIDER[data.provider] || data.provider) + '.' +
      (data.sandboxed ? ' Nesta homologação, só a equipe e a lista de testes recebem; os demais ficam no registro como não enviados.' : '') +
      ' Retorno do provedor (entregas, devoluções e reclamações): ' + (data.webhook.configured ? 'configurado.' : 'aguardando configuração no Resend, com o endereço ' + data.webhook.url + ' e o segredo RESEND_WEBHOOK_SECRET no Worker.'));
    $('maRows').replaceChildren(...data.automations.map(a => {
      const tr = el('tr');
      const name = el('td'); name.append(el('strong', a.name), el('span', a.group === 'conta' ? ' Aviso da conta' : a.group === 'estudo' ? ' Lembrete de estudo' : ' Campanha', 'muted small'));
      const state = el('td');
      if (a.managedIn) {
        state.append(el('span', a.active ? 'Ligada' : 'Desligada', 'tag'), el('br'), Object.assign(el('a', 'Configurar em ' + a.managedIn), { href: '#vendas/carrinhos' }));
      } else {
        const b = el('button', a.active ? 'Ligada' : 'Pausada', 'btn small' + (a.active ? ' btn-primary' : ''));
        b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', String(a.active));
        b.setAttribute('aria-label', a.name + ': ' + (a.active ? 'ligada' : 'pausada'));
        b.onclick = async () => {
          b.disabled = true;
          try {
            const r = await api('automacoes/' + a.key, { ativa: !a.active });
            say('maStatus', a.name + (r.automation.active ? ': ligada. Vale para o que acontecer a partir de ' + when(r.automation.enabledAt) + '.' : ': pausada. Nada novo entra na fila e o que estava na fila não sai.'), 'ok');
          } catch (e) { say('maStatus', e.message, 'error'); }
          await load();
        };
        state.append(b);
        if (a.active && a.enabledAt) state.append(el('span', ' desde ' + when(a.enabledAt), 'muted small'));
      }
      for (const t of [name, el('td', a.when), el('td', SECTOR[a.sender] || a.sender), el('td', last30(a.last30)), state]) tr.append(t);
      return tr;
    }));
    let blocked = [];
    try { blocked = (await api('bloqueios')).blocked; } catch { blocked = []; }
    $('maBlocked').replaceChildren(...blocked.map(x => {
      const tr = el('tr');
      for (const t of [x.destination, x.reason === 'devolucao' ? 'Devolução definitiva' : 'Marcada como spam', when(x.createdAt)]) tr.append(el('td', t));
      const act = el('td'), b = el('button', 'Liberar endereço', 'link-btn'); b.type = 'button';
      b.onclick = async () => { try { await api('bloqueios/' + x.id + '/liberar', {}); say('maStatus', 'Endereço liberado: ' + x.destination + '.', 'ok'); } catch (e) { say('maStatus', e.message, 'error'); } load(); };
      act.append(b); tr.append(act); return tr;
    }));
    if (!blocked.length) { const tr = el('tr'), td = el('td', 'Nenhum endereço bloqueado.'); td.colSpan = 4; tr.append(td); $('maBlocked').replaceChildren(tr); }
  }
  $('maRefresh').onclick = load;
  let ready = false;
  const show = () => { if (!panel.hidden && !ready) { ready = true; load(); } };
  new MutationObserver(show).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  show();
})();
