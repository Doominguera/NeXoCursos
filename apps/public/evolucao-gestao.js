// Administração › Avaliações › Pontos, níveis e conquistas (prioridade 14). Mostra e edita as regras de pontuação,
// o tempo mínimo do dia de estudo, a regra da conquista Consistência e os níveis; lista as cinco conquistas com a
// quantidade de alunos que já conquistaram (números agregados, sem dados individuais).
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="avaliacoes/evolucao"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('evStatus').textContent = text; $('evStatus').dataset.kind = kind || ''; };
  const can = () => globalThis.nexoShell?.can ? globalThis.nexoShell.can('avaliacoes', 'editar') : true;
  const FIELDS = [['evLesson', 'lesson'], ['evActivity', 'activity'], ['evQuiz', 'quiz'], ['evDay', 'day'], ['evDayMin', 'dayMinSeconds'], ['evDays', 'consistencyDays']];
  async function api(path, body) {
    const r = await fetch('/api/v1/admin/' + path, { credentials: 'same-origin', cache: 'no-store',
      ...(body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(Error(out.error || 'Operação indisponível'), { status: r.status });
    return out;
  }
  function levelRow(level, index) {
    const tr = el('tr');
    const name = Object.assign(el('input'), { type: 'text', value: level.name, maxLength: 40, minLength: 3, required: true, className: 'ev-level-name' });
    name.setAttribute('aria-label', 'Nome do nível ' + (index + 1));
    const min = Object.assign(el('input'), { type: 'number', value: String(level.min), min: '0', step: '1', inputMode: 'numeric', required: true, className: 'ev-level-min' });
    min.setAttribute('aria-label', 'Pontos mínimos do nível ' + (index + 1));
    const remove = Object.assign(el('button', 'Remover'), { type: 'button', className: 'ghost small' });
    remove.setAttribute('aria-label', 'Remover o nível ' + (index + 1));
    remove.onclick = () => { const rows = levels(); rows.splice(index, 1); drawLevels(rows); };
    const n = el('td', String(index + 1), 'num'), a = el('td'), b = el('td'), c = el('td');
    a.append(name); b.append(min); c.append(remove);
    tr.append(n, a, b, c);
    return tr;
  }
  const levels = () => [...$('evLevels').querySelectorAll('tr')].map(tr => ({ name: tr.querySelector('.ev-level-name').value, min: Number(tr.querySelector('.ev-level-min').value) }));
  function drawLevels(list) {
    $('evLevels').replaceChildren(...list.map(levelRow));
    for (const b of $('evLevels').querySelectorAll('button')) b.disabled = list.length <= 2 || !can();
    $('evAddLevel').disabled = list.length >= 12 || !can();
  }
  async function load(message) {
    say('Carregando…');
    let d;
    try { d = await api('evolution'); } catch (e) { say(e.message, 'error'); return; }
    for (const [id, key] of FIELDS) $(id).value = String(d.settings[key]);
    drawLevels(d.settings.levels);
    $('evAchievements').replaceChildren(...d.achievements.map(a => {
      const tr = el('tr');
      tr.append(el('td', a.title, 'title'), el('td', a.rule, 'wrap'), el('td', String(a.students), 'num'));
      return tr;
    }));
    $('evTotals').textContent = d.students + (d.students === 1 ? ' aluno com pontos' : ' alunos com pontos') + ' · ' + d.points.toLocaleString('pt-BR') + ' pontos registrados no total.'
      + (d.settings.updatedAt ? ' Regras atualizadas em ' + new Date(d.settings.updatedAt * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + '.' : '');
    const editable = can();
    for (const input of $('evForm').querySelectorAll('input')) input.disabled = !editable;
    $('evSave').disabled = !editable;
    say(message || (editable ? '' : 'Seu perfil pode consultar estas regras, sem alterar.'), message ? 'success' : '');
  }
  $('evAddLevel').onclick = () => {
    const list = levels();
    const last = list.at(-1) || { min: 0 };
    list.push({ name: '', min: (Number(last.min) || 0) + 500 });
    drawLevels(list);
    $('evLevels').querySelector('tr:last-child .ev-level-name').focus();
  };
  $('evForm').addEventListener('submit', async event => {
    event.preventDefault();
    const body = Object.fromEntries(FIELDS.map(([id, key]) => [key, Number($(id).value)]));
    body.levels = levels();
    $('evSave').disabled = true;
    try {
      await api('evolution/settings', body);
      await load('Regras salvas. Valem para os próximos eventos; os pontos já registrados não mudam.');
    } catch (e) { say(e.message, 'error'); }
    finally { $('evSave').disabled = !can(); }
  });
  $('evRefresh').onclick = () => load();
  let ready = false;
  const show = () => { if (!ready) { ready = true; load(); } };
  new MutationObserver(() => { if (!panel.hidden) show(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) show();
})();
