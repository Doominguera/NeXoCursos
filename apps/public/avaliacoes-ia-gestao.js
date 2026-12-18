// Gestão da prévia de avaliações criadas por IA (Catálogo › Prévia de avaliações): situação da prévia (ligar ou
// desligar, com registro na auditoria), quantidade e média por curso, filtros por curso e nota e as fotografias.
// As avaliações reais continuam na aba "Avaliações dos alunos". Em produção a API responde 404 e o painel informa.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="cursos/previa"]');
  if (!panel || !$('previaIa')) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const two = n => n === null || n === undefined ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const stamp = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  let data = null, loaded = false;
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return out;
  }
  const starsText = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  function card(r) {
    const art = el('article', null, 'ia-card');
    const img = el('img'); img.src = r.photo; img.alt = 'Foto de ' + r.name; img.width = 72; img.height = 72; img.loading = 'lazy';
    const who = el('div');
    who.append(el('strong', r.name), el('span', r.age + ' anos · ' + r.city + ' / ' + r.uf, 'muted'));
    const stars = el('span', starsText(r.rating), 'ia-stars'); stars.setAttribute('role', 'img'); stars.setAttribute('aria-label', r.rating + ' de 5 estrelas');
    const head = el('header'); head.append(img, who, stars);
    const where = el('p', r.course + ' · posição ' + r.position + ' · ', 'muted small');
    where.append(el('span', r.source, 'ia-id'));
    art.append(head, el('p', r.comment), where);
    return art;
  }
  function paint() {
    const on = data.active;
    $('iaToggle').hidden = false;
    $('iaToggle').textContent = on ? 'Desligar a prévia' : 'Ligar a prévia';
    $('iaToggle').className = on ? 'ghost' : '';
    $('iaToggle').disabled = !data.total;
    say('iaState', (on ? 'Prévia ligada: as páginas dos cursos mostram a seção.' : 'Prévia desligada: as páginas dos cursos não mostram a seção.') +
      ' ' + data.total + ' avaliações importadas' + (data.changedAt ? ' · última alteração em ' + stamp(data.changedAt) : '') +
      '. Avaliações reais publicadas: ' + data.realApproved + ' (contadas à parte).', on ? 'success' : '');
    $('iaCourses').replaceChildren(...data.courses.map(c => {
      const tr = el('tr');
      tr.append(el('td', c.title), el('td', String(c.count), 'num'), el('td', two(c.average), 'num'));
      return tr;
    }));
    const select = $('iaCurso');
    if (select.options.length === 1) for (const c of data.courses) { const o = el('option', c.title); o.value = c.slug; select.append(o); }
    $('iaGrid').replaceChildren(...data.items.map(card));
    say('iaStatus', data.items.length ? data.items.length + (data.items.length === 1 ? ' avaliação' : ' avaliações') + ' no filtro · média ' + two(data.filtered.average) + '.'
      : 'Nenhuma avaliação neste filtro.');
  }
  async function load() {
    if (panel.hidden) return;
    const q = new URLSearchParams();
    if ($('iaCurso').value) q.set('curso', $('iaCurso').value);
    if ($('iaNota').value) q.set('nota', $('iaNota').value);
    try { data = await api('reviews/previa' + (q.size ? '?' + q : '')); loaded = true; paint(); }
    catch (e) {
      $('iaToggle').hidden = true;
      say('iaState', e.status === 404 ? 'A prévia de avaliações não existe neste ambiente.' : e.message, e.status === 404 ? '' : 'error');
    }
  }
  $('iaToggle').addEventListener('click', async () => {
    const want = !data.active;
    $('iaToggle').disabled = true;
    try { await api('reviews/previa/ativar', { ativa: want }); await load(); say('iaStatus', want ? 'Prévia ligada. Registro na auditoria.' : 'Prévia desligada. Registro na auditoria.', 'success'); }
    catch (e) { say('iaStatus', e.message, 'error'); $('iaToggle').disabled = false; }
  });
  $('iaCurso').addEventListener('change', load);
  $('iaNota').addEventListener('change', load);
  $('iaRefresh').addEventListener('click', load);
  new MutationObserver(() => { if (!panel.hidden) load(); else if (loaded) $('iaGrid').replaceChildren(); })
    .observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) load();
})();
