// Administração › Vendas › Painel comercial (prioridade 20). Dez indicadores com período, curso e canal; comparação
// com o período anterior de mesma duração; "Sem dados" separado de zero; definição de cada indicador (fonte, fórmula
// e critérios) e exportação em CSV com os mesmos filtros.
(() => {
  const $ = id => document.getElementById(id);
  const panel = document.querySelector('.admin-panel[data-panel="vendas/painel"]');
  if (!panel) return;
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text !== undefined && text !== null) n.textContent = text; if (cls) n.className = cls; return n; };
  const say = (text, kind) => { $('cmStatus').textContent = text; $('cmStatus').dataset.kind = kind || ''; };
  // Para estes indicadores, subir é ruim.
  const LOWER_IS_BETTER = new Set(['abandono', 'abandono_aula']);
  const today = () => new Date(Date.now() - 3 * 3600e3).toISOString().slice(0, 10);
  const minus = (day, n) => new Date(Date.parse(day + 'T00:00:00Z') - n * 864e5).toISOString().slice(0, 10);
  const query = () => new URLSearchParams(Object.entries({ de: $('cmFrom').value, ate: $('cmTo').value, curso: $('cmCourse').value, canal: $('cmChannel').value })
    .filter(([, v]) => v)).toString();
  function card(i) {
    const c = el('article', undefined, 'cm-card');
    c.dataset.state = i.status;
    c.dataset.key = i.key;
    const h = el('h3', i.title);
    h.id = 'cm-' + i.key;
    c.setAttribute('aria-labelledby', h.id);
    c.append(h, el('p', i.display, 'cm-value'));
    if (i.lead) c.append(el('p', i.lead, 'cm-lead'));
    if (i.status !== 'nao_aplicavel') {
      const cmp = el('p', 'Período anterior: ' + i.previousDisplay + ' · Variação: ', 'cm-compare');
      const b = el('b', i.changeDisplay);
      if (i.change) b.dataset.tone = (i.change > 0) !== LOWER_IS_BETTER.has(i.key) ? 'good' : 'bad';
      cmp.append(b);
      c.append(cmp);
    }
    const more = el('details');
    more.append(el('summary', 'Como é calculado'));
    const rows = [...(i.details || []), ...(i.list || [])];
    if (rows.length) {
      const dl = el('dl');
      for (const [k, v] of rows) dl.append(el('dt', k), el('dd', String(v)));
      more.append(dl);
    }
    for (const [label, text] of [['Fonte', i.source], ['Fórmula', i.formula], ['Critérios', i.criteria]]) {
      const p = el('p', undefined, 'cm-def');
      p.append(el('strong', label + ': '), text);
      more.append(p);
    }
    c.append(more);
    return c;
  }
  let filled = false;
  async function load() {
    say('Calculando…');
    const qs = query();
    $('cmCsv').href = '/api/v1/admin/comercial.csv' + (qs ? '?' + qs : '');
    let d;
    try {
      const r = await fetch('/api/v1/admin/comercial' + (qs ? '?' + qs : ''), { credentials: 'same-origin', cache: 'no-store' });
      d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.error || 'Painel indisponível');
    } catch (e) { say(e.message, 'error'); return; }
    if (!filled) {
      filled = true;
      for (const c of d.courses) { const o = el('option', c.title); o.value = c.slug; $('cmCourse').append(o); }
      for (const c of d.channels) { const o = el('option', c.label); o.value = c.key; $('cmChannel').append(o); }
    }
    $('cmMeta').textContent = 'Período: ' + d.period.label + ' · comparação com ' + d.period.previous + ' · ' +
      (d.filters.courseTitle || 'todos os cursos') + ' · ' + (d.filters.channelLabel || 'todos os canais') + ' · atualizado em ' +
      new Date(d.updatedAt * 1000).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    $('cmGrid').replaceChildren(...d.indicators.map(card));
    $('cmExcluded').textContent = 'Fora dos indicadores: ' + d.excluded;
    say('');
  }
  $('cmFilters').addEventListener('submit', event => { event.preventDefault(); load(); });
  const show = () => {
    if (!$('cmTo').value) { $('cmTo').value = today(); $('cmFrom').value = minus(today(), 29); }
    if (!filled) load();
  };
  new MutationObserver(() => { if (!panel.hidden) show(); }).observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  if (!panel.hidden) show();
})();
