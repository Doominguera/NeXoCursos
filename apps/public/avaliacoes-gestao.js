// Gestão das avaliações: fila de moderação (aprovar ou recusar, uma única vez, com registro na auditoria), com a idade,
// a cidade, o estado e a foto do perfil enviados pelo aluno (publicar com a foto ou sem ela), fotos novas aguardando
// aprovação depois que o aluno troca a foto do perfil, denúncias recebidas e amostras sintéticas para testar a aparência
// (só homologação; a API responde 404 em produção).
(() => {
  const $ = id => document.getElementById(id);
  const management = $('management');
  if (!$('avaliacoes') || !management) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined) n.textContent = text; if (cls) n.className = cls; return n; };
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const SITUATION = { pending: 'Aguardando moderação', approved: 'Publicada', rejected: 'Recusada', fotos: 'Foto nova aguardando aprovação' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(data.error || 'Operação indisponível'), { status: r.status });
    return data;
  }
  async function moderate(item, decisao, button, foto) {
    const note = button.closest('tr').querySelector('input')?.value.trim();
    for (const b of button.closest('td').querySelectorAll('button')) b.disabled = true;
    try {
      await api('reviews/' + item.id + '/moderar', { decisao, ...(note ? { nota: note } : {}), ...(foto === false ? { foto: false } : {}) });
      say('reviewsStatus', (decisao === 'approved' ? (foto === false ? 'Avaliação publicada sem a foto: ' : 'Avaliação publicada: ') : 'Avaliação recusada: ') + item.course + '. Decisão registrada na auditoria.', 'success');
      await load();
    } catch (e) {
      say('reviewsStatus', e.message, 'error');
      for (const b of button.closest('td').querySelectorAll('button')) b.disabled = false;
    }
  }
  // Foto nova de avaliação já publicada (o aluno trocou a foto do perfil): aprovar ou recusar só a foto.
  async function decidePhoto(item, aprovar, button) {
    for (const b of button.closest('td').querySelectorAll('button')) b.disabled = true;
    try {
      await api('reviews/' + item.id + '/foto', { aprovar });
      say('reviewsStatus', (aprovar ? 'Foto publicada na avaliação de ' : 'Foto recusada; a avaliação continua com as iniciais: ') + item.name + '.', 'success');
      await load();
    } catch (e) {
      say('reviewsStatus', e.message, 'error');
      for (const b of button.closest('td').querySelectorAll('button')) b.disabled = false;
    }
  }
  const PHOTO = { pending: 'Foto aguardando aprovação', approved: 'Foto publicada', rejected: 'Foto deixada de fora', withdrawn: 'Foto removida pelo aluno', none: 'Sem foto' };
  function whoCell(item) {
    const who = el('td');
    const head = el('div', undefined, 'rv-mod-who');
    if (item.photo) {
      const img = el('img'); img.src = item.photo; img.alt = 'Foto enviada por ' + item.name; img.width = 56; img.height = 56; img.loading = 'lazy';
      head.append(img);
    }
    const text = el('div');
    text.append(el('strong', item.name));
    if (item.age) text.append(el('br'), el('span', item.age + ' anos · ' + item.city + '/' + item.uf));
    text.append(el('br'), el('span', item.email + ' · ' + stamp(item.createdAt), 'muted'), el('br'), el('span', PHOTO[item.photoStatus] || 'Sem foto', 'muted'));
    head.append(text);
    who.append(head);
    return who;
  }
  async function load() {
    if (management.hidden) return;
    const situation = $('reviewsFilter').value;
    try {
      const { items } = await api('reviews?situacao=' + situation);
      $('reviewsRows').replaceChildren(...(items.length ? items.map(item => {
        const tr = el('tr');
        const comment = el('td', item.comment || 'Sem comentário');
        const who = whoCell(item);
        const action = el('td');
        if (situation === 'fotos') {
          const ok = el('button', 'Aprovar foto'); ok.type = 'button';
          const no = el('button', 'Recusar foto', 'ghost'); no.type = 'button';
          ok.addEventListener('click', () => decidePhoto(item, true, ok));
          no.addEventListener('click', () => decidePhoto(item, false, no));
          action.append(ok, no);
        } else if (item.status === 'pending') {
          const note = el('input'); note.maxLength = 500; note.placeholder = 'Motivo (opcional)'; note.setAttribute('aria-label', 'Motivo da decisão: ' + item.name);
          const ok = el('button', 'Publicar'); ok.type = 'button';
          const no = el('button', 'Recusar', 'ghost'); no.type = 'button';
          ok.addEventListener('click', () => moderate(item, 'approved', ok));
          no.addEventListener('click', () => moderate(item, 'rejected', no));
          action.append(note, ok);
          if (item.photoStatus === 'pending') {
            const bare = el('button', 'Publicar sem a foto', 'ghost'); bare.type = 'button';
            bare.addEventListener('click', () => moderate(item, 'approved', bare, false));
            action.append(bare);
          }
          action.append(no);
        } else action.append(el('span', 'Decisão registrada', 'muted'));
        tr.append(el('td', item.course), who, el('td', item.rating + ' de 5', 'num'), comment, el('td', String(item.reports), 'num'), el('td', situation === 'fotos' ? SITUATION.fotos : SITUATION[item.status]), action);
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
