// NeXo Cursos — Área do Aluno: avisos e comunicados da equipe na caixa de entrada (Mensagens). A contagem de não lidos
// vai para o sino do topo, que pisca em vermelho por alguns segundos quando há aviso novo (ava.js).
(() => {
  const $ = id => document.getElementById(id);
  const box = $('avisosBox');
  if (!box) return;
  const fmt = s => new Date(s * 1000).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) n.append(kid);
    return n;
  };
  let on = false, epoch = 0, timer = 0, items = [];
  async function api(path, body) {
    const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) dispatchEvent(new CustomEvent('nexo:sem-sessao'));
    if (!r.ok) throw Error(data.error || 'Avisos indisponíveis no momento.');
    return data;
  }
  const say = text => { $('avisosStatus').textContent = text; };
  function render() {
    const unread = items.filter(a => !a.readAt).length;
    box.hidden = !items.length;
    $('avisosResumo').textContent = !items.length ? '' : unread ? (unread === 1 ? '1 aviso não lido.' : unread + ' avisos não lidos.') : 'Todos os avisos foram lidos.';
    $('avisosAll').hidden = unread < 2;
    $('avisosList').replaceChildren(...items.map(a => el('li', { class: 'notice-item', 'data-unread': String(!a.readAt), 'data-kind': a.kind },
      el('p', { class: 'notice-meta' }, el('span', { class: 'badge ' + (a.kind === 'aviso' ? 'warn' : 'plain'), text: a.kind === 'aviso' ? 'Aviso importante' : 'Comunicado' }),
        el('span', { text: fmt(a.createdAt) }), el('span', { class: 'notice-state', text: a.readAt ? 'Lido' : 'Não lido' })),
      el('h3', { text: a.title }),
      el('p', { class: 'notice-body', text: a.body }),
      a.readAt ? null : el('button', { type: 'button', class: 'btn btn-dark sm', onclick: e => void read(a, e.currentTarget) }, 'Marcar como lido'))));
    dispatchEvent(new CustomEvent('nexo:avisos', { detail: unread }));
  }
  async function load() {
    const mine = epoch;
    try {
      const data = await api('avisos');
      if (mine !== epoch || !on) return;
      items = data.items || [];
      render();
    } catch { /* A caixa segue com a última lista; nova tentativa na próxima consulta. */ }
  }
  async function read(a, button) {
    button.disabled = true;
    try { await api('avisos/' + a.id + '/lido', {}); a.readAt = Math.floor(Date.now() / 1000); say('Leitura registrada.'); render(); }
    catch (e) { say(e.message); button.disabled = false; }
  }
  $('avisosAll').addEventListener('click', async () => {
    $('avisosAll').disabled = true;
    try { await api('avisos/lidos', {}); const now = Math.floor(Date.now() / 1000); for (const a of items) a.readAt ||= now; say('Todos os avisos marcados como lidos.'); render(); }
    catch (e) { say(e.message); } finally { $('avisosAll').disabled = false; }
  });
  // Consulta a cada 2 minutos com a página visível e ao voltar para a aba: um aviso novo aparece sem recarregar.
  const tick = () => { if (on && !document.hidden) void load(); };
  document.addEventListener('visibilitychange', tick);
  globalThis.nexoNotices = {
    start() { if (on) return; on = true; epoch++; void load(); clearInterval(timer); timer = setInterval(tick, 120000); },
    refresh: load,
    clear() { on = false; epoch++; clearInterval(timer); items = []; box.hidden = true; $('avisosList').replaceChildren(); say(''); dispatchEvent(new CustomEvent('nexo:avisos', { detail: 0 })); }
  };
})();
