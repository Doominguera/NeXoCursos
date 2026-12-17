// Gestão das avaliações: fila de moderação (aprovar ou recusar, uma única vez, com registro na auditoria),
// denúncias recebidas e amostras sintéticas para testar a aparência (só homologação; a API responde 404 em produção).
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('avaliacoes') || !management) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const SITUATION = { pending: 'Aguardando moderação', approved: 'Publicada', rejected: 'Recusada' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { status: r.status });
    return data;
  }
  async function moderate(item, decisao, button) {
    const note = button.closest('tr').querySelector('input')?.value.trim();
    for (const b of button.closest('td').querySelectorAll('button')) b.disabled = true;
    try {
      await api('reviews/' + item.id + '/moderar', note ? { decisao, nota: note } : { decisao });
      say('reviewsStatus', (decisao === 'approved' ? 'Avaliação publicada: ' : 'Avaliação recusada: ') + item.course + '. Decisão registrada na auditoria.', 'success');
      await load();
    } catch (e) {
      say('reviewsStatus', e.message, 'error');
      for (const b of button.closest('td').querySelectorAll('button')) b.disabled = false;
    }
  }
  async function load() {
    if (management.hidden) return;
    const situation = $('reviewsFilter').value;
    try {
      const { items } = await api('reviews?situacao=' + situation);
      $('reviewsRows').replaceChildren(...(items.length ? items.map(item => {
        const tr = el('tr');
        const comment = el('td', item.comment || 'Sem comentário');
        const who = el('td'); who.append(el('strong', item.name), el('br'), el('span', item.email + ' · ' + stamp(item.createdAt), 'muted'));
        const action = el('td');
        if (item.status === 'pending') {
          const note = el('input'); note.maxLength = 500; note.placeholder = 'Motivo (opcional)'; note.setAttribute('aria-label', 'Motivo da decisão: ' + item.name);
          const ok = el('button', 'Publicar'); ok.type = 'button';
          const no = el('button', 'Recusar', 'ghost'); no.type = 'button';
          ok.addEventListener('click', () => moderate(item, 'approved', ok));
          no.addEventListener('click', () => moderate(item, 'rejected', no));
          action.append(note, ok, no);
        } else action.append(el('span', 'Decisão registrada', 'muted'));
        tr.append(el('td', item.course), who, el('td', item.rating + ' de 5', 'num'), comment, el('td', String(item.reports), 'num'), el('td', SITUATION[item.status]), action);
        return tr;
      }) : [el('tr')]));
      if (!items.length) { const td = el('td', 'Nenhuma avaliação nesta situação.'); td.colSpan = 7; $('reviewsRows').firstElementChild.append(td); }
      say('reviewsStatus', items.length + (items.length === 1 ? ' avaliação' : ' avaliações') + ' · ' + SITUATION[situation].toLowerCase() + '.');
    } catch (e) { say('reviewsStatus', e.message, 'error'); }
    samples();
  }
  // Amostras sintéticas: contagem e geração; em produção a rota não existe e o bloco some.
  async function samples() {
    try {
      const data = await api('reviews/amostras');
      $('samplesBox').hidden = false;
      $('samplesCreate').disabled = data.count > 0;
      say('samplesStatus', data.count ? data.count + ' avaliações sintéticas (' + data.written + ' com comentário), média ' + data.average.toLocaleString('pt-BR') + '. Ficam fora da vitrine pública.'
        : 'Nenhuma amostra gerada.');
    } catch (e) { $('samplesBox').hidden = e.status === 404; if (e.status !== 404) say('samplesStatus', e.message, 'error'); }
  }
  $('samplesCreate').addEventListener('click', async () => {
    $('samplesCreate').disabled = true;
    try { const r = await api('reviews/amostras', {}); say('samplesStatus', r.created ? r.created + ' amostras geradas.' : 'As amostras já existiam.', 'success'); samples(); }
    catch (e) { say('samplesStatus', e.message, 'error'); $('samplesCreate').disabled = false; }
  });
  $('reviewsFilter').addEventListener('change', load);
  $('reviewsRefresh').addEventListener('click', load);
  new MutationObserver(() => { if (management.hidden) $('reviewsRows').replaceChildren(); else load(); })
    .observe(management, { attributes: true, attributeFilter: ['hidden'] });
  if (!management.hidden) load();
})();
