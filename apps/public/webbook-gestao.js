// Administração › Aulas › WebBooks (pedido de 19/12/2026). Situação dos dez livros, prévia de cada um no mesmo leitor
// da Área do Aluno e o parecer da NeXo (validar ou pedir ajustes), preso ao resumo do conteúdo aberto na tela.
(() => {
  const panel = document.querySelector('.admin-panel[data-panel="aulas/webbook"]');
  if (!panel) return;
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (id, text, kind) => { $(id).textContent = text; $(id).dataset.kind = kind || ''; };
  const when = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const STATE = { validado: 'Validado', pendente: 'Aguardando validação', ajustes: 'Ajustes pedidos' };
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/webbook' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status, data: out });
    return out;
  }
  let book = null, chapter = null;
  async function load() {
    let data;
    try { data = await api(''); } catch (e) { $('wbRows').replaceChildren(row([e.message])); return; }
    $('wbRows').replaceChildren(...data.items.map(i => {
      const tr = el('tr');
      const th = el('th', i.title); th.scope = 'row'; tr.append(th);
      tr.append(el('td', i.chapters + ' capítulos · ' + i.sections + ' seções · ' + i.figures + ' figuras'), el('td', 'cerca de ' + i.readingMinutes + ' min'));
      const state = el('td', STATE[i.state], 'wb-tag'); state.dataset.state = i.state; tr.append(state);
      tr.append(el('td', i.review ? (STATE[i.review.status] + ' em ' + when(i.review.reviewedAt) + (i.review.reviewer ? ' por ' + i.review.reviewer : '') +
        (i.review.current ? '' : ' (conteúdo mudou depois)') + (i.review.note ? ': ' + i.review.note : '')) : 'Nenhum'));
      const td = el('td'), b = el('button', 'Abrir', 'btn small'); b.type = 'button';
      b.setAttribute('aria-label', 'Abrir o WebBook de ' + i.title);
      b.onclick = () => open(i.slug);
      td.append(b); tr.append(td);
      return tr;
    }));
  }
  const row = cells => { const tr = el('tr'); for (const c of cells) { const td = el('td', c); td.colSpan = 6; tr.append(td); } return tr; };
  async function open(slug) {
    try { book = await api('/' + slug); } catch (e) { say('wbFormStatus', e.message, 'error'); return; }
    chapter = null;
    $('wbAdmin').hidden = false;
    $('wbFormTitle').textContent = 'Parecer sobre o WebBook de ' + book.title;
    $('wbNote').value = book.review?.current ? book.review.note || '' : '';
    for (const r of panel.querySelectorAll('input[name="wbStatus"]')) r.checked = r.value === (book.review?.current && book.review.status === 'ajustes' ? 'ajustes' : 'validado');
    say('wbFormStatus', book.review ? 'Situação atual: ' + STATE[book.state] + '.' : 'Ainda sem parecer.');
    show();
    $('wbFormTitle').scrollIntoView({ block: 'start' });
  }
  function show() {
    const shown = window.NexoWebbook.render($('wbReader'), book, { chapter, images: window.NEXO_COURSE_IMAGES || {}, read: [], compactToc: false,
      onChapter: id => { chapter = id; show(); document.getElementById('wb-chapter-title')?.focus(); document.getElementById('wb-chapter-title')?.scrollIntoView({ block: 'start' }); } });
    chapter = shown.chapter;
  }
  $('wbForm').onsubmit = async ev => {
    ev.preventDefault();
    if (!book) return;
    const status = panel.querySelector('input[name="wbStatus"]:checked').value;
    try {
      const r = await api('/' + book.slug, { status, note: $('wbNote').value, hash: book.hash });
      say('wbFormStatus', r.state === 'validado' ? 'WebBook validado: o aluno passa a vê-lo também em produção.' : 'Pedido de ajustes registrado.', 'ok');
      await load();
    } catch (e) {
      if (e.data?.field === 'note') $('wbNote').focus();
      say('wbFormStatus', e.status === 403 ? 'Registrar o parecer exige a permissão Aulas › publicar.' : e.message, 'error');
    }
  };
  $('wbRefresh').onclick = load;
  let started = false;
  const start = () => { if (!panel.hidden && !started) { started = true; load(); } };
  new MutationObserver(start).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  start();
})();
