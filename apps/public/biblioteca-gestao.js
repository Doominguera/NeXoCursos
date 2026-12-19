// Administração › Aulas › Biblioteca de materiais (prioridade 13). Lista os materiais por curso e situação, cadastra
// (entra em revisão), publica, devolve para revisão, substitui o arquivo (nova versão com nota do que mudou), mostra o
// histórico de versões com download de cada uma e retira com motivo. As ações seguem o perfil (consultar, criar,
// editar, publicar, excluir) e o servidor confere de novo cada pedido.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="aulas/biblioteca"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('lbStatus').textContent = text; $('lbStatus').dataset.kind = kind || ''; };
  const can = action => globalThis.nexoShell?.can ? globalThis.nexoShell.can('aulas', action) : true;
  const STATUS = { publicado: ['Publicado', 'ok'], revisao: ['Em revisão', 'warn'], retirado: ['Retirado', 'off'] };
  const size = n => n >= 1048576 ? (n / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  const when = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  let data = null;

  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return out;
  }
  // Arquivo em base64, lido no navegador (sem enviar para nenhum outro serviço).
  const readFile = file => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, data: String(reader.result).split(',')[1] || '' });
    reader.onerror = () => reject(Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
  const option = (value, text) => Object.assign(el('option', text), { value });

  function fillCourse() {
    const keep = $('lbCourse').value, keepFilter = $('lbFilterCourse').value;
    $('lbCourse').replaceChildren(...data.courses.map(c => option(c.slug, c.title)));
    if (keep) $('lbCourse').value = keep;
    $('lbFilterCourse').replaceChildren(option('', 'Todos os cursos'), ...data.courses.map(c => option(c.slug, c.title)));
    $('lbFilterCourse').value = keepFilter;
    $('lbKind').replaceChildren(...Object.entries(data.kinds).map(([k, v]) => option(k, v)));
    fillModules();
  }
  function fillModules() {
    const c = data.courses.find(x => x.slug === $('lbCourse').value);
    $('lbModule').replaceChildren(option('', 'Curso inteiro'), ...(c?.modules || []).map(m => option(m.id, m.title)));
    fillLessons();
  }
  function fillLessons() {
    const c = data.courses.find(x => x.slug === $('lbCourse').value), m = c?.modules.find(x => x.id === $('lbModule').value);
    $('lbLesson').replaceChildren(option('', 'Módulo inteiro'), ...(m?.lessons || []).map(l => option(l.id, l.title)));
    $('lbLesson').disabled = !m;
  }

  function actionButton(label, aria, onClick, cls = 'ghost small') {
    const b = Object.assign(el('button', label), { type: 'button', className: cls });
    b.setAttribute('aria-label', aria);
    b.onclick = onClick;
    return b;
  }
  const adm = () => globalThis.nexoAdm;

  function draw() {
    const course = $('lbFilterCourse').value, status = $('lbFilterStatus').value;
    const items = data.items.filter(i => (!course || i.slug === course) && (!status || i.status === status));
    if (!items.length) {
      const tr = el('tr'), td = el('td', data.items.length ? 'Nenhum material com estes filtros.' : 'Nenhum material cadastrado.'); td.colSpan = 6; tr.append(td);
      $('lbRows').replaceChildren(tr);
      return;
    }
    $('lbRows').replaceChildren(...items.map(m => {
      const tr = el('tr');
      const name = el('td', null, 'title');
      name.append(el('strong', m.title), el('small', m.kindLabel + ' · versão ' + m.version, 'cell-note'));
      const where = el('td', m.course + (m.module ? ' · ' + m.module : ''), 'wrap');
      const file = el('td', null, 'wrap');
      file.append(el('span', m.fileName || '—'), el('small', (m.format ? m.format + ' · ' : '') + (m.size ? size(m.size) : ''), 'cell-note'));
      const state = el('td');
      const [label, tone] = STATUS[m.status];
      state.append(Object.assign(el('span', label), { className: 'badge ' + tone }));
      if (m.status === 'retirado' && m.retireReason) state.append(el('small', m.retireReason, 'cell-note'));
      const acts = el('td', null, 'lb-actions');
      const download = Object.assign(el('a', 'Baixar'), { href: '/api/v1/admin/biblioteca/' + m.id + '/arquivo', className: 'btn small ghost' });
      download.setAttribute('aria-label', 'Baixar a versão atual de ' + m.title);
      download.setAttribute('download', '');
      acts.append(download);
      acts.append(actionButton('Histórico', 'Histórico de versões de ' + m.title, () => history(m)));
      if (m.status !== 'publicado' && m.status !== 'retirado' && can('publicar'))
        acts.append(actionButton('Publicar', 'Publicar ' + m.title, () => setStatus(m, 'publicar', 'Material publicado: os alunos matriculados já podem baixar.'), 'small'));
      if (m.status === 'publicado' && can('editar'))
        acts.append(actionButton('Revisar', 'Enviar ' + m.title + ' para revisão', () => setStatus(m, 'revisao', 'Material em revisão: ele saiu da Área do Aluno até ser publicado de novo.')));
      if (m.status === 'retirado' && can('editar'))
        acts.append(actionButton('Recolocar em revisão', 'Recolocar ' + m.title + ' em revisão', () => setStatus(m, 'revisao', 'Material de volta à revisão.')));
      if (m.status !== 'retirado' && can('editar')) acts.append(actionButton('Substituir', 'Substituir o arquivo de ' + m.title, () => replace(m)));
      if (m.status !== 'retirado' && can('excluir')) acts.append(actionButton('Retirar', 'Retirar ' + m.title, () => retire(m), 'small danger'));
      tr.append(name, where, file, state, el('td', String(m.downloads), 'num'), acts);
      return tr;
    }));
  }

  async function load(message, kind) {
    say('Carregando…');
    try { data = await api('biblioteca'); } catch (e) { say(e.message, 'error'); return; }
    fillCourse();
    $('lbNewBox').hidden = !can('criar');
    draw();
    const pub = data.items.filter(i => i.status === 'publicado').length;
    say(message || data.items.length + ' materiais · ' + pub + ' publicados · ' + data.courses.length + ' cursos.', kind || (message ? 'success' : ''));
  }

  async function setStatus(m, verb, message) {
    try { await api('biblioteca/' + m.id + '/' + verb, {}); await load(message, 'success'); }
    catch (e) { say(e.message, 'error'); }
  }
  function retire(m) {
    adm()?.reason({ title: 'Retirar “' + m.title + '”?', label: 'Motivo da retirada', confirm: 'Retirar', min: 3,
      text: 'O material sai da Área do Aluno e o endereço de download deixa de funcionar. O arquivo e o histórico continuam guardados.',
      onConfirm: async reason => { await api('biblioteca/' + m.id + '/retirar', { reason }); await load('Material retirado. O histórico continua guardado.', 'success'); } });
  }

  // Substituir: diálogo próprio com o arquivo novo e a nota do que mudou.
  function dialog(title, build, confirm, onConfirm) {
    const d = el('dialog', null, 'adm-dialog');
    const form = el('form'); form.method = 'dialog';
    const h = el('h2', title); h.id = 'lbDialogTitle'; d.setAttribute('aria-labelledby', h.id);
    const status = el('p', '', 'form-status'); status.setAttribute('role', 'status');
    const ok = Object.assign(el('button', confirm), { type: 'submit' });
    const cancel = Object.assign(el('button', 'Cancelar'), { type: 'button', className: 'ghost' });
    cancel.onclick = () => d.close();
    const actions = el('div', null, 'mt-actions'); actions.append(cancel, ok);
    form.append(h, ...build(), status, actions);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      ok.disabled = true; status.textContent = 'Enviando…';
      try { await onConfirm(); d.close(); }
      catch (e) { status.textContent = e.message; ok.disabled = false; }
    });
    d.append(form);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    return d;
  }
  function replace(m) {
    const file = Object.assign(el('input'), { type: 'file', id: 'lbReplaceFile', accept: '.xlsx,.docx,.pptx,.pdf,.csv,.txt', required: true });
    const note = Object.assign(el('input'), { type: 'text', id: 'lbReplaceNote', maxLength: 256, required: true, placeholder: 'Ex.: corrigida a fórmula da aba Resumo' });
    const lf = el('label', 'Arquivo novo (até 4 MB)'); lf.htmlFor = file.id;
    const ln = el('label', 'O que mudou nesta versão'); ln.htmlFor = note.id;
    dialog('Substituir “' + m.title + '”', () => [el('p', 'A versão ' + m.version + ' continua no histórico. A nova versão vale assim que for enviada.'), lf, file, ln, note], 'Enviar nova versão', async () => {
      if (!file.files[0]) throw Error('Escolha o arquivo novo.');
      const r = await api('biblioteca/' + m.id + '/substituir', { file: await readFile(file.files[0]), note: note.value.trim() });
      await load('Nova versão ' + r.version + ' enviada.', 'success');
    });
  }
  function history(m) {
    const list = el('ul', null, 'lb-history');
    for (const v of m.versions) {
      const li = el('li');
      const a = Object.assign(el('a', 'Baixar a versão ' + v.version), { href: '/api/v1/admin/biblioteca/' + m.id + '/arquivo?versao=' + v.version });
      a.setAttribute('download', '');
      li.append(el('strong', 'Versão ' + v.version + (v.version === m.version ? ' (atual)' : '')),
        el('span', ' · ' + v.fileName + ' · ' + size(v.size) + ' · ' + when(v.at) + ' · ' + v.author + (v.note ? ' · ' + v.note : '')), el('br'), a);
      list.append(li);
    }
    const d = dialog('Histórico de “' + m.title + '”', () => [list], 'Fechar', async () => {});
    d.querySelector('button.ghost')?.remove();
  }

  $('lbCourse').addEventListener('change', fillModules);
  $('lbModule').addEventListener('change', fillLessons);
  $('lbFilterCourse').addEventListener('change', draw);
  $('lbFilterStatus').addEventListener('change', draw);
  $('lbRefresh').onclick = () => load();
  $('lbForm').addEventListener('submit', async event => {
    event.preventDefault();
    const f = $('lbFile').files[0];
    if (!f) { say('Escolha o arquivo do material.', 'error'); return; }
    $('lbSave').disabled = true;
    try {
      const body = { slug: $('lbCourse').value, moduleId: $('lbModule').value || null, lessonId: $('lbLesson').value || null, kind: $('lbKind').value,
        title: $('lbTitle').value, description: $('lbDescription').value, file: await readFile(f) };
      await api('biblioteca', body);
      $('lbForm').reset(); fillModules();
      await load('Material cadastrado em revisão. Confira o arquivo e publique quando estiver pronto.', 'success');
    } catch (e) { say(e.message, 'error'); }
    finally { $('lbSave').disabled = false; }
  });
  let ready = false;
  const show = () => { if (!ready) { ready = true; load(); } };
  new MutationObserver(() => { if (!panel.hidden) show(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) show();
})();
