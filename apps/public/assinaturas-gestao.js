// Administração › Atendimento › Assinaturas de e-mail (pedido de 19/12/2026). Um perfil por setor (nome, e-mail,
// cargo opcional e a confirmação de que a caixa recebe respostas), prévia ao vivo da assinatura inteira, cópia com
// formatação para o Outlook, arquivo .htm e o símbolo. A assinatura é montada pelo servidor com os valores
// escapados (o mesmo modelo dos envios automáticos); esta tela só a exibe e copia. A prévia fica num quadro isolado
// (sem scripts), para os estilos da Administração não mudarem nem cortarem a assinatura.
(() => {
  const panel = document.querySelector('.admin-panel[data-panel="atendimento/assinaturas"]');
  if (!panel) return;
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/mail/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status, data: out });
    return out;
  }
  const OTHER = 'outro';
  let data = null, current = null, last = null, timer = 0, seq = 0;
  const drafts = {};
  const profile = key => data?.profiles.find(p => p.key === key);
  const templatesOf = key => (data?.templates || []).filter(t => t.sender === key).map(t => t.name);
  const values = () => ({ name: $('msName').value.trim(), email: $('msEmail').value.trim(), role: $('msRole').value.trim(), confirmed: $('msConfirmed').checked });

  async function load() {
    try { data = await api('remetentes'); } catch (e) { say('msStatus', e.message, 'error'); return; }
    const keep = current && (current === OTHER || profile(current)) ? current : data.fallback;
    $('msSector').replaceChildren(...data.profiles.map(p => Object.assign(el('option', p.sector), { value: p.key })),
      Object.assign(el('option', 'Outro remetente'), { value: OTHER }));
    $('msSector').value = keep;
    rows();
    pick(keep, true);
  }
  function rows() {
    $('msRows').replaceChildren(...data.profiles.map(p => {
      const tr = el('tr'), th = el('th'), b = el('button', p.sector, 'link-btn');
      th.scope = 'row'; b.type = 'button';
      b.onclick = () => { $('msSector').value = p.key; pick(p.key); $('msSector').focus(); };
      th.append(b); tr.append(th);
      const state = el('td', p.confirmed ? 'Em uso' : 'Aguardando confirmação', 'ms-tag');
      state.dataset.kind = p.confirmed ? 'ok' : 'wait';
      tr.append(el('td', p.name + (p.role ? ' · ' + p.role : '')), el('td', p.email), state, el('td', templatesOf(p.key).join(', ') || 'Só Outlook'));
      return tr;
    }));
  }
  // Troca de setor: guarda o que foi digitado no setor anterior (rascunho da tela, não salvo) e preenche o novo.
  function pick(key, fresh) {
    if (!fresh && current) drafts[current] = values();
    current = key;
    const p = profile(key), d = drafts[key] || (p ? { name: p.name, email: p.email, role: p.role, confirmed: p.confirmed } : { name: '', email: '', role: '', confirmed: false });
    $('msName').value = d.name; $('msEmail').value = d.email; $('msRole').value = d.role || ''; $('msConfirmed').checked = !!d.confirmed;
    const other = key === OTHER;
    $('msConfirmLine').hidden = other; $('msSave').hidden = other;
    const used = templatesOf(key);
    $('msPurpose').textContent = other ? 'Para quem não assina por um dos setores. Serve só para copiar no Outlook e não fica salva.'
      : p.purpose + (used.length ? ' Modelos assinados por este setor: ' + used.join(', ') + '.' : ' Nenhum envio automático usa este setor: a assinatura serve para o Outlook.');
    for (const id of ['msName', 'msEmail']) $(id).setCustomValidity('');
    say('msStatus', ''); say('msCopyStatus', '');
    state();
    refresh(true);
  }
  function state() {
    const p = profile(current);
    if (!p) { say('msState', ''); return; }
    const v = values(), moved = v.email.toLowerCase() !== p.email.toLowerCase();
    if (p.confirmed && !moved) say('msState', 'Em uso: os e-mails deste setor saem com esta assinatura e as respostas chegam a ' + p.email + '.', 'ok');
    else if (moved) say('msState', 'E-mail alterado: marque a confirmação depois de conferir a nova caixa para que ela passe a valer nos envios.', 'wait');
    else say('msState', 'Aguardando confirmação: até lá, os e-mails deste setor saem com a assinatura de Atendimento ao aluno.', 'wait');
  }
  // Prévia ao vivo, montada pelo servidor (valores escapados) e exibida no quadro branco.
  function refresh(now) { clearTimeout(timer); timer = setTimeout(render, now ? 0 : 250); }
  async function render() {
    const mine = ++seq;
    try {
      const r = await api('assinatura', { name: $('msName').value, email: $('msEmail').value, role: $('msRole').value, greeting: $('msGreeting').checked });
      if (mine !== seq) return r;
      last = r;
      $('msFrame').srcdoc = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><base target="_blank">' +
        '<style>html,body{margin:0;background:#fff}body{padding:24px 20px}@media (max-width:420px){body{padding:18px 10px}}' +
        // Quadro estreito: a assinatura ocupa a largura disponível em vez de passar dela (alguns navegadores ignoram o
        // limite de largura das tabelas).
        '@media (max-width:360px){table{width:100%!important}}</style></head><body>' + r.html + '</body></html>';
      return r;
    } catch (e) { if (mine === seq) say('msCopyStatus', e.message, 'error'); return null; }
  }
  for (const id of ['msName', 'msRole']) $(id).addEventListener('input', () => refresh());
  $('msEmail').addEventListener('input', () => {
    const p = profile(current);
    // A confirmação vale para o endereço conferido: mudar o e-mail exige marcar de novo.
    if (p && $('msEmail').value.trim().toLowerCase() !== p.email.toLowerCase()) $('msConfirmed').checked = false;
    state(); refresh();
  });
  $('msConfirmed').addEventListener('change', state);
  $('msGreeting').addEventListener('change', () => refresh(true));
  $('msSector').addEventListener('change', () => pick($('msSector').value));
  // Nome e e-mail válidos antes de copiar ou baixar; o próprio campo mostra o que falta.
  async function ready() {
    clearTimeout(timer);
    const r = await render();
    if (!r) return null;
    const msg = { name: 'Informe o nome da pessoa ou da equipe que vai assinar.', email: 'Informe um endereço de e-mail válido para este remetente.' };
    for (const [field, id] of [['name', 'msName'], ['email', 'msEmail']]) {
      const bad = r.problems.find(p => p[0] === field);
      $(id).setCustomValidity(bad ? msg[field] : '');
      if (bad) { $(id).reportValidity(); $(id).focus(); return null; }
    }
    return r;
  }
  // Altura do quadro acompanha a assinatura (com ou sem "Atenciosamente,", em qualquer largura).
  const fit = () => { try { $('msFrame').style.height = $('msFrame').contentDocument.body.scrollHeight + 'px'; } catch { /* quadro indisponível */ } };
  $('msFrame').addEventListener('load', fit);
  addEventListener('resize', fit);
  function selectSignature() {
    const d = $('msFrame').contentDocument, sel = d.getSelection(), range = d.createRange();
    range.selectNodeContents(d.body); sel.removeAllRanges(); sel.addRange(range);
    return d;
  }
  $('msCopy').onclick = async () => {
    const r = await ready();
    if (!r) return;
    let done = false;
    try {
      if (navigator.clipboard && window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([r.html], { type: 'text/html' }), 'text/plain': new Blob([r.text], { type: 'text/plain' }) })]);
        done = true;
      }
    } catch { done = false; }
    if (!done) {
      const d = selectSignature();
      const handle = e => { if (e.clipboardData) { e.clipboardData.setData('text/html', r.html); e.clipboardData.setData('text/plain', r.text); e.preventDefault(); } };
      d.addEventListener('copy', handle);
      try { done = d.execCommand('copy'); } catch { done = false; }
      d.removeEventListener('copy', handle);
      if (done) d.getSelection().removeAllRanges(); else selectSignature();
    }
    say('msCopyStatus', done ? 'Assinatura de ' + $('msName').value.trim() + ' copiada. Cole no Outlook com Ctrl + V.' : 'A assinatura está selecionada. Use Ctrl + C e depois Ctrl + V no Outlook.', done ? 'ok' : '');
  };
  const save = (name, href) => { const a = el('a'); a.download = name; a.href = href; document.body.append(a); a.click(); a.remove(); };
  $('msDownload').onclick = async () => {
    const r = await ready();
    if (!r || !r.file) return;
    const url = URL.createObjectURL(new Blob([r.file], { type: 'text/html;charset=utf-8' }));
    save('NeXo-' + current + '.htm', url); setTimeout(() => URL.revokeObjectURL(url), 3000);
    say('msCopyStatus', 'O arquivo .htm contém só a assinatura deste remetente.', 'ok');
  };
  $('msLogo').onclick = () => {
    const src = (last?.html.match(/src="(data:image\/png;base64,[A-Za-z0-9+/=]+)"/) || [])[1];
    if (!src) return;
    save('NeXo.png', src);
    say('msCopyStatus', 'No Outlook, ajuste o símbolo para 34 × 34 pixels, mantendo a proporção.', 'ok');
  };
  $('msForm').onsubmit = async ev => {
    ev.preventDefault();
    const p = profile(current);
    if (!p) return;
    try {
      const r = await api('remetentes/' + current, { ...values(), version: p.version });
      Object.assign(p, r.profile); delete drafts[current];
      rows(); state();
      say('msStatus', r.profile.confirmed ? 'Remetente salvo e confirmado: vale a partir dos próximos envios.' : 'Remetente salvo. Ele passa a valer nos envios depois da confirmação da caixa.', 'ok');
    } catch (e) {
      if (e.data?.field) { const id = { name: 'msName', email: 'msEmail', role: 'msRole' }[e.data.field]; if (id) $(id).focus(); }
      say('msStatus', e.status === 403 ? 'Seu perfil pode copiar a assinatura, mas alterar ou confirmar remetentes exige a permissão Equipe › editar.' : e.message, 'error');
    }
  };
  $('msRefresh').onclick = () => { for (const k of Object.keys(drafts)) delete drafts[k]; load(); };
  let started = false;
  const show = () => { if (!panel.hidden && !started) { started = true; load(); } };
  new MutationObserver(show).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  show();
})();
