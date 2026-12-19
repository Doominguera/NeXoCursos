// Administração › Atendimento › Avisos no AVA (pedido de 19/12/2026): publica comunicados e avisos na caixa de entrada
// da Área do Aluno (todos os alunos, os de um curso ou um aluno pelo e-mail), mostra o alcance e as leituras e retira
// um aviso com o motivo. Nada sai por e-mail; o texto publicado não muda.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="atendimento/avisos"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('avStatus').textContent = text; $('avStatus').dataset.kind = kind || ''; };
  const when = ts => new Date(ts * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  async function api(path, body) {
    const r = await fetch('/api/v1/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status, field: out.field });
    return out;
  }
  const form = $('avForm');
  const sync = () => { const a = $('avAudience').value; $('avCourseField').hidden = a !== 'curso'; $('avEmailField').hidden = a !== 'aluno'; };
  $('avAudience').addEventListener('change', sync);
  let courses = false;
  async function loadCourses() {
    if (courses) return;
    try {
      const { items } = await api('catalog');
      $('avCourse').append(...items.map(c => Object.assign(el('option', c.title), { value: c.slug })));
      courses = true;
    } catch { /* A lista volta na próxima abertura. */ }
  }
  async function load() {
    let data;
    try { data = await api('admin/avisos'); } catch (e) { say(e.message, 'error'); return; }
    const can = globalThis.nexoShell?.can?.('atendimento', 'editar') ?? true;
    $('avRows').replaceChildren(...(data.items.length ? data.items.map(a => {
      const tr = el('tr');
      const what = el('td'); what.append(el('strong', a.title), el('br'), el('span', (a.kind === 'aviso' ? 'Aviso importante · ' : 'Comunicado · ') + 'por ' + a.author, 'muted small'));
      const who = a.audience === 'todos' ? 'Todos os alunos' : a.audience === 'curso' ? 'Alunos de ' + (a.course || a.slug) : a.target;
      const state = el('td');
      state.append(el('span', a.withdrawnAt ? 'Retirado' : 'Publicado', 'tag'));
      if (a.withdrawnAt) state.append(el('br'), el('span', a.withdrawReason, 'muted small'));
      const act = el('td');
      if (!a.withdrawnAt && can) {
        const b = el('button', 'Retirar', 'ghost small'); b.type = 'button';
        b.setAttribute('aria-label', 'Retirar o aviso ' + a.title);
        b.onclick = () => globalThis.nexoAdm?.reason({ title: 'Retirar o aviso "' + a.title + '"?', label: 'Motivo da retirada', confirm: 'Retirar aviso',
          text: 'O aviso deixa de aparecer na caixa de entrada dos alunos. O registro e o motivo ficam no histórico.',
          onConfirm: async reason => { await api('admin/avisos/' + a.id + '/retirar', { reason }); await load(); say('Aviso retirado.', 'success'); } });
        act.append(b);
      }
      tr.append(el('td', when(a.createdAt)), what, el('td', who), el('td', a.reads + ' de ' + a.reach), state, act);
      return tr;
    }) : [(() => { const tr = el('tr'); const td = el('td', 'Nenhum aviso publicado ainda.'); td.colSpan = 6; tr.append(td); return tr; })()]));
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const f = form.elements, audience = f.audience.value;
    const body = { kind: f.kind.value, title: f.title.value.trim(), body: f.body.value.trim(), audience };
    if (audience === 'curso') body.slug = f.slug.value;
    if (audience === 'aluno') body.email = f.email.value.trim();
    const who = audience === 'todos' ? 'todos os alunos' : audience === 'curso' ? 'os alunos de ' + ($('avCourse').selectedOptions[0]?.textContent || 'um curso') : body.email || 'um aluno';
    const ok = await globalThis.nexoAdm?.dialog({ title: 'Publicar o aviso para ' + who + '?', confirm: 'Publicar aviso',
      body: [el('p', 'O aviso aparece na caixa de entrada da Área do Aluno e acende o sino até ser lido. Depois de publicado, o texto não muda; se precisar, retire e publique outro.', 'muted')] });
    if (ok === null || ok === false) return;
    $('avSend').disabled = true;
    try {
      await api('admin/avisos', body);
      form.reset(); sync();
      say('Aviso publicado na Área do Aluno.', 'success');
      await load();
    } catch (e) {
      say(e.message, 'error');
      const field = { title: 'avTitle', body: 'avBody', slug: 'avCourse', email: 'avEmail', audience: 'avAudience' }[e.field];
      if (field) $(field).focus();
    } finally { $('avSend').disabled = false; }
  });
  $('avRefresh').addEventListener('click', () => void load());
  let ready = false;
  const show = () => { if (!panel.hidden && !ready) { ready = true; void loadCourses(); void load(); } };
  new MutationObserver(show).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  show();
})();
