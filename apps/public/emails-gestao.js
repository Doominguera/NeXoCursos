// Administração › Atendimento › Modelos de e-mail e Recados e ofertas (prioridade 02). Edita os nove modelos com
// variáveis, prévia (HTML no computador e no celular e texto simples, com a assinatura do setor) e teste para
// destinatário autorizado; cria recados e ofertas por aluno, curso, turma ou todos, mostrando a quantidade antes de
// confirmar; acompanha campanhas e o registro de envios (sem conteúdo das mensagens).
(() => {
  const $ = id => document.getElementById(id);
  const tplPanel = document.querySelector('.admin-panel[data-panel="atendimento/emails"]');
  const camPanel = document.querySelector('.admin-panel[data-panel="atendimento/recados"]');
  if (!tplPanel || !camPanel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const when = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const brasilia = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' });
  const PROVIDER = { cloudflare: 'Cloudflare Email Sending', resend: 'Resend', outbox: 'caixa simulada dos testes', none: 'nenhum provedor configurado' };
  // "Aceito" é o aceite do provedor; entregue, devolvido e reclamação chegam pelo retorno do provedor, quando configurado.
  const STATUS = { pendente: 'Na fila', enviando: 'Enviando', aceito: 'Aceito pelo provedor', entregue: 'Entregue', devolvido: 'Devolvido',
    reclamacao: 'Reclamação', falhou: 'Falhou', ignorado: 'Não enviado', indisponivel: 'Sem provedor' };
  const GROUP = { conta: 'Aviso da conta', campanha: 'Campanha', estudo: 'Lembrete de estudo' };
  const CAMPAIGN = { rascunho: 'Rascunho', enviando: 'Enviando', concluida: 'Concluída', cancelada: 'Cancelada' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/mail/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status, data: out });
    return out;
  }
  const fillSelect = (sel, items, empty) => sel.replaceChildren(...(empty ? [Object.assign(el('option', empty), { value: '' })] : []),
    ...items.map(([value, label]) => Object.assign(el('option', label), { value })));
  // Quem assina: o perfil do setor e, se ele ainda aguarda confirmação, o perfil que vale hoje nos envios.
  const signerText = (p, live) => 'Assinatura: ' + p.name + ' · ' + p.email + ' (' + p.sector + ').' +
    (live && live.key !== p.key ? ' Setor aguardando confirmação: hoje os envios saem com ' + live.name + ' · ' + live.email + '.' : '');
  // Prévia do e-mail: HTML num quadro isolado (sem scripts), nas larguras de computador e celular, e o texto simples.
  function showPreview(prefix, p) {
    $(prefix + 'PrevSubject').textContent = p.subject;
    $(prefix + 'PrevSigner').textContent = signerText(p.sender, p.live);
    $(prefix + 'PrevText').textContent = p.text;
    const frame = $(prefix + 'PrevHtml');
    frame.onload = () => { try { frame.style.height = (frame.contentDocument.body.scrollHeight + 4) + 'px'; } catch { /* sem acesso ao quadro */ } };
    frame.srcdoc = p.html.replace('<head>', '<head><base target="_blank">');
    $(prefix + 'PreviewBox').hidden = false;
  }
  for (const box of document.querySelectorAll('.mt-preview')) {
    for (const b of box.querySelectorAll('.mt-views [data-view]')) b.onclick = () => {
      for (const x of box.querySelectorAll('.mt-views [data-view]')) x.setAttribute('aria-pressed', String(x === b));
      const mail = box.querySelector('.mt-mail'), text = box.querySelector('pre');
      mail.hidden = b.dataset.view === 'texto'; text.hidden = b.dataset.view !== 'texto';
      mail.dataset.view = b.dataset.view;
      const frame = mail.querySelector('iframe');
      if (!mail.hidden) requestAnimationFrame(() => frame.onload && frame.onload());
    };
  }

  // ---------- Modelos ----------
  let tpl = null, current = null;
  async function loadTemplates(keep) {
    try { tpl = await api('templates'); } catch (e) { say('mtStatus', e.message, 'error'); return; }
    const q = tpl.quota, n = v => Number(v || 0).toLocaleString('pt-BR');
    const usage = !q ? '' : q.daily ? ' Hoje: ' + n(q.used.day) + ' de ' + n(q.daily) + ' (' + q.dayPercent + '%)' + (q.monthly ? '; no mês: ' + n(q.used.month) + ' de ' + n(q.monthly) + ' (' + q.monthPercent + '%)' : '') +
      '. A cota diária renova às ' + new Date(q.resetsAt * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.' +
      (q.campaignsPaused ? ' Recados, ofertas e lembretes aguardam a renovação: a cota restante fica para os avisos da conta.' : '')
      : ' Aceitos hoje: ' + n(q.used.day) + '; no mês: ' + n(q.used.month) + ' (sem limite configurado).';
    say('mtProvider', 'Envio por: ' + (PROVIDER[tpl.provider] || tpl.provider) + '.' + usage + ' Destinatários de teste autorizados: ' + (tpl.testTo.join(', ') || 'nenhum') + '.',
      q && (q.alert || q.campaignsPaused) ? 'error' : '');
    $('mtList').replaceChildren(...tpl.templates.map(t => {
      const b = el('button', null, 'mt-item'); b.type = 'button'; b.dataset.key = t.key;
      b.append(el('strong', t.name), el('span', GROUP[t.group] || 'Campanha', 'tag'), el('span', t.subject, 'muted small'));
      b.setAttribute('aria-pressed', String(current === t.key));
      b.onclick = () => open(t.key);
      const li = el('li'); li.append(b); return li;
    }));
    const opts = await api('opcoes').catch(() => null);
    const to = (opts?.testTo || []).map(e => [e, e]);
    fillSelect($('mtTo'), to); fillSelect($('mcTo'), to);
    if (opts) {
      fillSelect($('mcCourse'), opts.courses.map(c => [c.slug, c.title]));
      fillSelect($('mcTurma'), opts.turmas.map(t => [t.slug + '|' + t.month, t.title + ' · ' + t.month.split('-').reverse().join('/') + ' (' + t.n + ')']), opts.turmas.length ? null : 'Nenhuma turma com compra confirmada');
    }
    if (keep && current) open(current);
  }
  function open(key) {
    current = key;
    const t = tpl.templates.find(x => x.key === key);
    for (const b of $('mtList').querySelectorAll('.mt-item')) b.setAttribute('aria-pressed', String(b.dataset.key === key));
    $('mtEditor').hidden = false;
    $('mtName').textContent = t.name;
    $('mtGroup').textContent = (t.group === 'conta' ? 'Aviso necessário à conta: chega mesmo sem aceite de ofertas.' : 'Campanha: respeita as preferências e leva o link de descadastro.') +
      (t.required.length ? ' Obrigatório no texto: ' + t.required.map(v => '{{' + v + '}}').join(', ') + '.' : '') + ' Versão ' + t.version + '.';
    $('mtSubject').value = t.subject; $('mtBody').value = t.body;
    $('mtFooter').textContent = t.note.trim() || 'Nenhum: depois do texto vem a assinatura.';
    $('mtLegal').textContent = t.legal.trim();
    $('mtLegalBox').hidden = !t.legal.trim();
    $('mtSigner').textContent = 'Assinado pelo setor ' + t.sender.sector + ': ' + t.sender.name + ' · ' + t.sender.email +
      (t.sender.confirmed ? '.' : '. Aguardando confirmação em Atendimento › Assinaturas de e-mail; até lá, os envios saem com a assinatura de Atendimento ao aluno.');
    $('mtVars').replaceChildren(...t.vars.map(v => {
      const b = el('button', '{{' + v + '}}', 'chip'); b.type = 'button';
      b.onclick = () => { const a = $('mtBody'), s = a.selectionStart ?? a.value.length; a.setRangeText('{{' + v + '}}', s, a.selectionEnd ?? s, 'end'); a.focus(); };
      return b;
    }));
    $('mtHistory').replaceChildren(...t.history.map(h => {
      const li = el('li', 'Versão ' + h.version + ' · ' + when(h.changedAt) + ' ');
      if (h.version !== t.version) {
        const b = el('button', 'Restaurar', 'link-btn'); b.type = 'button';
        b.onclick = async () => { try { await api('templates/' + key + '/restaurar', { from: h.version }); await loadTemplates(true); say('mtStatus', 'Versão ' + h.version + ' restaurada como nova versão.', 'ok'); } catch (e) { say('mtStatus', e.message, 'error'); } };
        li.append(b);
      }
      return li;
    }));
    $('mtPreviewBox').hidden = true; say('mtStatus', '');
  }
  const draft = () => ({ key: current, subject: $('mtSubject').value, body: $('mtBody').value });
  $('mtPreview').onclick = async () => {
    try { showPreview('mt', await api('previa', draft())); say('mtStatus', ''); }
    catch (e) { say('mtStatus', e.message, 'error'); }
  };
  $('mtTest').onclick = async () => {
    if (!$('mtTo').value) { say('mtStatus', 'Nenhum destinatário de teste autorizado.', 'error'); return; }
    try { const r = await api('teste', { ...draft(), to: $('mtTo').value }); say('mtStatus', 'Teste aceito pelo provedor para ' + r.destination + '. Confira a caixa de entrada.', 'ok'); }
    catch (e) { say('mtStatus', e.data?.restricted ? 'O provedor recusou: este destinatário não está na lista verificada do plano atual.' : e.message, 'error'); }
  };
  $('mtEditor').onsubmit = async ev => {
    ev.preventDefault();
    const t = tpl.templates.find(x => x.key === current);
    try { const r = await api('templates/' + current, { ...draft(), version: t.version }); await loadTemplates(true); say('mtStatus', 'Modelo salvo (versão ' + r.version + ').', 'ok'); }
    catch (e) { say('mtStatus', e.message, 'error'); }
  };
  $('mtRefresh').onclick = () => loadTemplates(true);

  // ---------- Recados e ofertas ----------
  const kind = () => camPanel.querySelector('input[name="mcKind"]:checked').value;
  const target = () => ({ curso: $('mcCourse').value, turma: $('mcTurma').value, aluno: $('mcEmail').value.trim(), todos: null })[$('mcAudience').value];
  function audienceUi() {
    const a = $('mcAudience').value;
    $('mcTargetCourse').hidden = a !== 'curso'; $('mcTargetTurma').hidden = a !== 'turma'; $('mcTargetAluno').hidden = a !== 'aluno';
  }
  $('mcAudience').onchange = audienceUi;
  function prefill() {
    const t = tpl?.templates.find(x => x.key === kind());
    if (t && !$('mcSubject').dataset.touched) $('mcSubject').value = t.subject;
    if (t && !$('mcBody').dataset.touched) $('mcBody').value = t.body;
  }
  for (const r of camPanel.querySelectorAll('input[name="mcKind"]')) r.onchange = prefill;
  $('mcSubject').oninput = () => { $('mcSubject').dataset.touched = '1'; };
  $('mcBody').oninput = () => { $('mcBody').dataset.touched = '1'; };
  const reasons = ex => Object.entries(ex || {}).map(([k, n]) => n + ' ' + k).join(', ');
  async function count() {
    const q = new URLSearchParams({ tipo: kind(), publico: $('mcAudience').value, ...(target() ? { alvo: target() } : {}) });
    const r = await api('publico?' + q);
    return r;
  }
  $('mcCount').onclick = async () => {
    try { const r = await count(); say('mcStatus', r.total + ' destinatário(s).' + (reasons(r.excluded) ? ' Fora do envio: ' + reasons(r.excluded) + '.' : ''), 'ok'); }
    catch (e) { say('mcStatus', e.message, 'error'); }
  };
  const campaignDraft = () => ({ key: kind(), subject: $('mcSubject').value, body: $('mcBody').value, curso: $('mcAudience').value === 'curso' ? $('mcCourse').value : ($('mcTurma').value || '').split('|')[0] });
  $('mcPreview').onclick = async () => {
    try { showPreview('mc', await api('previa', campaignDraft())); }
    catch (e) { say('mcStatus', e.message, 'error'); }
  };
  $('mcTest').onclick = async () => {
    try { const r = await api('teste', { ...campaignDraft(), to: $('mcTo').value }); say('mcStatus', 'Teste aceito pelo provedor para ' + r.destination + '.', 'ok'); }
    catch (e) { say('mcStatus', e.message, 'error'); }
  };
  let pending = null;
  $('mcForm').onsubmit = async ev => {
    ev.preventDefault();
    try {
      const c = await api('campanhas', { kind: kind(), subject: $('mcSubject').value, body: $('mcBody').value, audience: $('mcAudience').value, target: target() });
      pending = c;
      $('mcConfirmText').textContent = (kind() === 'oferta' ? 'Oferta' : 'Recado') + ' para ' + c.total + ' pessoa(s).' +
        (reasons(c.excluded) ? ' Ficam de fora: ' + reasons(c.excluded) + '.' : '') + ' O envio não pode ser desfeito depois de aceito pelo provedor.';
      $('mcConfirmOk').disabled = c.total === 0;
      $('mcWhen').value = ''; $('mcConfirmOk').textContent = 'Enviar agora';
      $('mcConfirm').showModal();
    } catch (e) { say('mcStatus', e.message, 'error'); }
  };
  $('mcConfirm').addEventListener('close', async () => {
    if ($('mcConfirm').returnValue !== 'ok' || !pending) { if (pending) say('mcStatus', 'Rascunho guardado, nada foi enviado.'); pending = null; await loadCampaigns(); return; }
    const c = pending; pending = null;
    try { await run(c.id, 'enviar', { confirm: c.total, ...($('mcWhen').value ? { agendar: $('mcWhen').value } : {}) }); }
    catch (e) { say('mcStatus', e.message, 'error'); }
    await loadCampaigns();
  });
  async function run(id, what, body = {}) {
    let r = await api('campanhas/' + id + '/' + what, body);
    say('mcStatus', r.status === 'agendada' ? 'Campanha agendada para ' + brasilia(r.scheduledAt) + ' (horário de Brasília), com ' + r.pending + ' mensagem(ns) na fila. Cancelar descarta todas.'
      : r.status === 'concluida' ? 'Campanha concluída.' : 'Enviando: ' + r.pending + ' pendente(s). Use "Continuar envio" para seguir.', 'ok');
    return r;
  }
  async function loadCampaigns() {
    const filters = { situacao: $('mlStatus').value, modelo: $('mlTemplate').value, desde: $('mlFrom').value, ate: $('mlTo').value };
    const query = new URLSearchParams(Object.entries(filters).filter(([, v]) => v));
    const [c, l] = await Promise.all([api('campanhas').catch(() => ({ campaigns: [] })), api('registro?' + query).catch(() => ({ messages: [] }))]);
    $('mcRows').replaceChildren(...c.campaigns.map(x => {
      const tr = el('tr');
      const td = (t, cls) => { const d = el('td', t, cls); tr.append(d); return d; };
      td((x.kind === 'oferta' ? 'Oferta: ' : 'Recado: ') + x.subject);
      td({ aluno: 'Um aluno', curso: 'Curso ' + (x.target || ''), turma: 'Turma ' + (x.target || '').replace('|', ' · '), todos: 'Todos' }[x.audience]);
      td(x.status === 'enviando' && x.scheduledAt > Date.now() / 1000 ? 'Agendada para ' + brasilia(x.scheduledAt) : CAMPAIGN[x.status] || x.status); td(String(x.aceito ?? 0), 'num'); td(String(x.pendente ?? 0), 'num'); td(String(x.ignorado ?? 0), 'num'); td(String(x.falhou ?? 0), 'num');
      const act = td('');
      if (x.status === 'enviando') { const b = el('button', 'Continuar envio', 'btn small'); b.type = 'button'; b.onclick = async () => { try { await run(x.id, 'continuar'); } catch (e) { say('mcStatus', e.message, 'error'); } loadCampaigns(); }; act.append(b); }
      if (x.status === 'rascunho' || x.status === 'enviando') { const b = el('button', 'Cancelar', 'link-btn'); b.type = 'button'; b.onclick = async () => { try { await api('campanhas/' + x.id + '/cancelar', {}); } catch (e) { say('mcStatus', e.message, 'error'); } loadCampaigns(); }; act.append(b); }
      return tr;
    }));
    if (!c.campaigns.length) { const tr = el('tr'), td = el('td', 'Nenhuma campanha ainda.'); td.colSpan = 8; tr.append(td); $('mcRows').replaceChildren(tr); }
    $('mlRows').replaceChildren(...l.messages.map(m => {
      const tr = el('tr');
      for (const t of [when(m.createdAt), (tpl?.templates.find(x => x.key === m.template)?.name || m.template) + (m.test ? ' (teste)' : ''), m.destination || '—', (STATUS[m.status] || m.status) + (m.reason ? ' · ' + m.reason : ''), String(m.attempts)]) tr.append(el('td', t));
      const act = el('td');
      if (['falhou', 'indisponivel'].includes(m.status) && !m.test && !['cadastro', 'codigo', 'senha'].includes(m.template)) {
        const b = el('button', 'Reenviar', 'link-btn'); b.type = 'button';
        b.onclick = async () => { try { await api('registro/' + m.id + '/reenviar', {}); } catch (e) { say('mcStatus', e.message, 'error'); } loadCampaigns(); };
        act.append(b);
      }
      tr.append(act); return tr;
    }));
    if (!l.messages.length) { const tr = el('tr'); const td = el('td', 'Nenhum envio registrado com estes filtros.'); td.colSpan = 6; tr.append(td); $('mlRows').replaceChildren(tr); }
  }
  $('mlStatus').onchange = loadCampaigns; $('mlTemplate').onchange = loadCampaigns; $('mlFrom').onchange = loadCampaigns; $('mlTo').onchange = loadCampaigns;
  $('mcRefresh').onclick = loadCampaigns;
  $('mcWhen').oninput = () => { $('mcConfirmOk').textContent = $('mcWhen').value ? 'Agendar envio' : 'Enviar agora'; };
  let readyTpl = false, readyCam = false;
  async function showTemplates() { if (readyTpl) return; readyTpl = true; await loadTemplates(); if (tpl) open(tpl.templates[0].key); }
  async function showCampaigns() {
    if (readyCam) return; readyCam = true;
    if (!tpl) await loadTemplates();
    fillSelect($('mlTemplate'), (tpl?.templates || []).map(t => [t.key, t.name]), 'Todos');
    audienceUi(); prefill(); await loadCampaigns();
  }
  new MutationObserver(() => { if (!tplPanel.hidden) showTemplates(); }).observe(tplPanel, { attributes: true, attributeFilter: ['hidden'] });
  new MutationObserver(() => { if (!camPanel.hidden) showCampaigns(); }).observe(camPanel, { attributes: true, attributeFilter: ['hidden'] });
  if (!tplPanel.hidden) showTemplates();
  if (!camPanel.hidden) showCampaigns();
})();
