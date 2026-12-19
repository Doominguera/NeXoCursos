// Administração › Cursos › Avaliações dos alunos › Avaliações feitas em outra plataforma (pedido de 19/12/2026).
// Registra, uma a uma ou por arquivo CSV, as avaliações que os alunos fizeram na plataforma de ensino anterior, com o
// texto, a nota e a data originais, o curso, a origem e a autorização; lista as registradas e oculta (com motivo) ou
// mostra de novo. O texto registrado não muda e nada é apagado; registrar a mesma avaliação de novo não cria outra.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="cursos/opinioes"]');
  if (!panel || !$('impForm')) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const day = iso => iso ? iso.split('-').reverse().join('/') : '';
  async function api(path, body) {
    const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok && r.status !== 422) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return { ...out, status: r.status };
  }
  // Datas máximas: hoje (no horário de Brasília).
  const today = new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  $('impDate').max = today; $('impConsentOn').max = today; $('impDate').min = '2000-01-01';
  let courses = null;
  async function loadCourses() {
    if (courses) return;
    try {
      const { items } = await api('catalog');
      courses = new Map(items.map(c => [c.slug, c.title]));
      $('impCourse').append(...items.map(c => Object.assign(el('option', c.title), { value: c.slug })));
    } catch { /* A lista volta na próxima abertura. */ }
  }
  const STARS = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  async function load() {
    let data;
    try { data = await api('admin/reviews/importadas?situacao=' + $('impFilter').value); } catch (e) { say('impListStatus', e.message, 'error'); return; }
    const can = globalThis.nexoShell?.can?.('cursos', 'editar') ?? true;
    say('impListStatus', data.total ? data.total + (data.total === 1 ? ' avaliação registrada' : ' avaliações registradas') + ', ' + data.visible + ' visíve' + (data.visible === 1 ? 'l' : 'is') + ' no site.' : 'Nenhuma avaliação de outra plataforma registrada.');
    $('impRows').replaceChildren(...(data.items.length ? data.items.map(r => {
      const tr = el('tr');
      const who = el('td'); who.append(el('strong', r.name), el('br'), el('span', 'Avaliação de ' + day(r.reviewedOn), 'muted small'));
      const rating = el('td', STARS(r.rating), 'num'); rating.setAttribute('aria-label', r.rating + ' de 5 estrelas');
      const origin = el('td');
      origin.append(el('span', r.platform + (r.ref ? ' · ' + r.ref : '')), el('br'), el('span', 'Autorização de ' + day(r.consentOn) + ': ' + r.consent, 'muted small'), el('br'),
        el('span', 'Registrada por ' + r.importedBy + ' em ' + new Date(r.importedAt * 1000).toLocaleDateString('pt-BR'), 'muted small'));
      const state = el('td'); state.append(el('span', r.hidden ? 'Oculta' : 'Visível no site', 'tag'));
      if (r.hidden && r.hiddenReason) state.append(el('br'), el('span', r.hiddenReason, 'muted small'));
      const act = el('td');
      if (can) {
        const b = el('button', r.hidden ? 'Mostrar' : 'Ocultar', 'ghost small'); b.type = 'button';
        b.setAttribute('aria-label', (r.hidden ? 'Mostrar' : 'Ocultar') + ' a avaliação de ' + r.name);
        b.onclick = () => r.hidden
          ? globalThis.nexoAdm?.dialog({ title: 'Mostrar de novo a avaliação de ' + r.name + '?', confirm: 'Mostrar no site',
            body: [el('p', 'A avaliação volta para a página do curso e para a média.', 'muted')] }).then(async ok => {
              if (ok === null || ok === false) return;
              try { await api('admin/reviews/importadas/' + r.id + '/mostrar', {}); say('impListStatus', 'Avaliação visível de novo no site.', 'success'); await load(); }
              catch (e) { say('impListStatus', e.message, 'error'); }
            })
          : globalThis.nexoAdm?.reason({ title: 'Ocultar a avaliação de ' + r.name + '?', label: 'Motivo para ocultar', confirm: 'Ocultar avaliação',
            text: 'A avaliação sai da página do curso e da média. O registro original continua guardado e pode ser mostrado de novo.',
            onConfirm: async motivo => { await api('admin/reviews/importadas/' + r.id + '/ocultar', { motivo }); await load(); say('impListStatus', 'Avaliação ocultada.', 'success'); } });
        act.append(b);
      }
      tr.append(el('td', r.course), who, rating, el('td', r.comment || 'Sem comentário (só a nota)'), origin, state, act);
      return tr;
    }) : [(() => { const tr = el('tr'); const td = el('td', 'Nada nesta lista.'); td.colSpan = 7; tr.append(td); return tr; })()]));
  }
  async function send(itens, statusId) {
    const out = await api('admin/reviews/importadas', { itens, confirmo: true });
    const parts = [];
    if (out.created) parts.push(out.created + (out.created === 1 ? ' avaliação registrada' : ' avaliações registradas'));
    if (out.duplicates) parts.push(out.duplicates + (out.duplicates === 1 ? ' já estava registrada' : ' já estavam registradas'));
    if (out.rejected) parts.push(out.rejected + (out.rejected === 1 ? ' linha com problema' : ' linhas com problema'));
    say(statusId, (parts.join(' · ') || 'Nada registrado') + '.', out.rejected ? 'error' : 'success');
    await load();
    return out;
  }
  $('impForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!$('impAttest').checked) { say('impStatus', 'Marque a confirmação de que a avaliação é real e autorizada.', 'error'); $('impAttest').focus(); return; }
    const item = { curso: $('impCourse').value, nome: $('impName').value.trim(), nota: Number($('impRating').value), data: $('impDate').value,
      comentario: $('impComment').value, origem: $('impSource').value.trim(), referencia: $('impRef').value.trim(), autorizacao: $('impConsent').value.trim(), autorizadoEm: $('impConsentOn').value };
    $('impSave').disabled = true;
    try {
      const out = await send([item], 'impStatus');
      if (out.errors?.length && !out.created) say('impStatus', out.errors[0].error, out.errors[0].duplicate ? '' : 'error');
      if (out.created) { const keep = { origem: item.origem, autorizadoEm: item.autorizadoEm }; $('impForm').reset(); $('impSource').value = keep.origem; $('impConsentOn').value = keep.autorizadoEm; $('impName').focus(); }
    } catch (e) { say('impStatus', e.message, 'error'); }
    finally { $('impSave').disabled = false; }
  });
  // CSV com separador ";" e textos entre aspas (aspas dentro do texto em dobro), como o Excel salva em português.
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"' && cell === '') quoted = true;
      else if (ch === ';') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => c.trim() !== ''));
  }
  const COLUMNS = ['curso', 'nome', 'nota', 'data', 'comentario', 'origem', 'referencia', 'autorizacao', 'autorizado_em'];
  let pending = [];
  $('impFile').addEventListener('change', async () => {
    pending = []; $('impCsvSave').disabled = true; $('impCsvErrors').replaceChildren(); say('impCsvStatus', '');
    const file = $('impFile').files[0];
    if (!file) { say('impPreview', ''); return; }
    if (file.size > 2_000_000) { say('impPreview', 'O arquivo passa de 2 MB. Divida em partes menores.', 'error'); return; }
    const rows = parseCsv((await file.text()).replace(/^\uFEFF/, ''));
    const head = (rows.shift() || []).map(h => h.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''));
    const missing = COLUMNS.filter(c => !head.includes(c));
    if (missing.length) { say('impPreview', 'Faltam colunas na primeira linha: ' + missing.join(', ') + '.', 'error'); return; }
    pending = rows.map(r => {
      const get = c => (r[head.indexOf(c)] ?? '').trim();
      return { curso: get('curso'), nome: get('nome'), nota: Number(get('nota')), data: get('data'), comentario: r[head.indexOf('comentario')] ?? '',
        origem: get('origem'), referencia: get('referencia'), autorizacao: get('autorizacao'), autorizadoEm: get('autorizado_em') };
    });
    const unknown = courses ? [...new Set(pending.map(p => p.curso).filter(s => !courses.has(s)))] : [];
    say('impPreview', pending.length + (pending.length === 1 ? ' avaliação' : ' avaliações') + ' no arquivo' +
      (unknown.length ? '. Cursos que não existem no catálogo: ' + unknown.join(', ') + ' (essas linhas serão recusadas).' : '.'), unknown.length ? 'error' : '');
    $('impCsvSave').disabled = !pending.length;
  });
  $('impCsvForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (!pending.length) return;
    if (!$('impCsvAttest').checked) { say('impCsvStatus', 'Marque a confirmação de que todas as linhas são avaliações reais e autorizadas.', 'error'); $('impCsvAttest').focus(); return; }
    $('impCsvSave').disabled = true;
    const totals = { created: 0, duplicates: 0, rejected: 0 }, errors = [];
    try {
      for (let i = 0; i < pending.length; i += 100) {
        const out = await api('admin/reviews/importadas', { itens: pending.slice(i, i + 100), confirmo: true });
        totals.created += out.created || 0; totals.duplicates += out.duplicates || 0; totals.rejected += out.rejected || 0;
        for (const e of out.errors || []) errors.push({ ...e, line: e.line + i });
      }
      say('impCsvStatus', totals.created + ' registradas · ' + totals.duplicates + ' já existiam · ' + totals.rejected + ' com problema.', totals.rejected ? 'error' : 'success');
      $('impCsvErrors').replaceChildren(...errors.filter(e => !e.duplicate).map(e => el('li', 'Avaliação ' + e.line + ' do arquivo: ' + e.error)));
      await load();
    } catch (e) { say('impCsvStatus', e.message, 'error'); }
    finally { $('impCsvSave').disabled = false; }
  });
  $('impFilter').addEventListener('change', () => void load());
  let ready = false;
  const show = () => { if (!panel.hidden && !ready) { ready = true; void loadCourses(); void load(); } };
  new MutationObserver(show).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  show();
})();
