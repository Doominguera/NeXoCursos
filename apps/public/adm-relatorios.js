// NeXo Cursos — Administração: Central de Relatórios e Exportações. Três etapas: escolher o relatório, aplicar os
// filtros e conferir a prévia antes de baixar. A prévia, os totais e as linhas vêm do servidor, que confere a
// permissão em toda chamada; a planilha (XLSX nativo ou CSV) é montada neste navegador por planilha.js.
// Gerar um arquivo nunca envia e-mail, cobra, libera matrícula ou dispara campanha.
(() => {
  const A = globalThis.nexoAdm, P = globalThis.NEXO_PLANILHA;
  if (!A || !P) return;
  const { h, ic, btn } = A;
  const S = () => A.shell();
  const plural = (n, noun) => Number(n).toLocaleString('pt-BR') + ' ' + (n === 1 ? noun[0] : noun[1]);
  // Nome e e-mail dos alunos entram por padrão (pedido de 19/12/2026) para quem pode ver dados pessoais; desmarcando, o
  // arquivo leva só os códigos (a matrícula do aluno sai sempre). A escolha fica no registro da exportação.
  const fresh = () => ({ tables: [], main: null, mode: 'detalhado', format: 'xlsx', csvTable: null, dataOnly: false, identify: true, mask: false, scope: 'todos',
    date: { ref: null, preset: '30d', from: '', to: '', nulls: 'excluir' }, filters: {}, search: '', columns: {}, grain: 'dia', order: null,
    preview: {}, selected: {}, page: {}, tab: null, dirty: true, loading: false, error: null, busy: null, origin: null, originState: null, notice: null });
  let cat = null, st = fresh(), root = null, seq = 0;
  // Áreas recolhíveis (mais filtros, listas longas, colunas): o que a pessoa abriu continua aberto ao redesenhar.
  const opened = new Map();
  const keep = (id, initial = false) => ({ open: opened.has(id) ? opened.get(id) : initial, on: { toggle: e => opened.set(id, e.currentTarget.open) } });

  const call = async (path, body) => {
    let r;
    try { r = await fetch('/api/v1/admin/reports' + path, { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { return { ok: false, status: 0, data: { error: 'Falha de rede. Nada foi baixado. Confira a conexão e tente de novo.', network: true } }; }
    if (r.status === 401) { location.replace('/entrar?next=' + encodeURIComponent('/gestao#relatorios')); return { ok: false, status: 401, data: { error: 'Sessão encerrada. Entre novamente.' } }; }
    let data = null;
    try { data = await r.json(); } catch { data = null; }
    return { ok: r.ok, status: r.status, data: data || { error: 'Resposta inesperada do servidor.' } };
  };
  const T = key => cat.tables[key];
  const reportOf = key => cat.reports.find(r => r.tables.includes(key));

  // ---------- Pedido de cada tabela: só os filtros que a tabela aceita; os demais ficam avisados na tela ----------
  const filtersFor = key => Object.fromEntries(Object.entries(st.filters).filter(([k, v]) => T(key).filters.some(f => f.key === k) && !(v === null || v === '' || (Array.isArray(v) && !v.length))));
  const skipped = key => Object.keys(st.filters).filter(k => { const v = st.filters[k]; return !(v === null || v === '' || (Array.isArray(v) && !v.length)) && !T(key).filters.some(f => f.key === k); });
  const refFor = key => T(key).dates.some(d => d.key === st.date.ref) ? st.date.ref : T(key).dateDefault;
  const filterLabel = k => { for (const t of st.tables) { const f = T(t).filters.find(x => x.key === k); if (f) return f.label; } return k; };
  function bodyFor(key, scoped = true) {
    const t = T(key);
    const body = { date: { ref: refFor(key), preset: st.date.preset, ...(st.date.preset === 'intervalo' ? { from: st.date.from, to: st.date.to } : {}), ...(t.nullDate && st.date.nulls !== 'excluir' ? { nulls: st.date.nulls } : {}) },
      filters: filtersFor(key) };
    if (st.search.trim() && t.search) body.search = st.search.trim();
    if (t.grain) body.grain = st.grain;
    if (st.mode === 'personalizado' && st.columns[key]?.length) body.columns = st.columns[key];
    const personal = (body.columns || t.columns.filter(c => c.standard).map(c => c.key)).some(k => t.columns.find(c => c.key === k)?.personal);
    if (personal || st.identify) { body.identify = st.identify; if (st.mask) body.mask = true; }
    if (st.identify && st.mode !== 'personalizado') body.columns = [...t.columns.filter(c => c.standard || c.personal).map(c => c.key)];
    if (st.order && key === st.main && t.columns.some(c => c.key === st.order.by)) body.order = st.order;
    if (scoped && key === st.tab && !t.grouped) {
      if (st.scope === 'selecionados') body.ids = [...(st.selected[key] || [])];
      if (st.scope === 'pagina') body.ids = st.preview[key]?.ids || [];
    }
    return body;
  }
  const touch = () => { st.dirty = true; st.error = null; st.notice = null; draw(); };
  // Filtros da seleção: cada filtro aparece uma vez, com as abas em que vale.
  function filterDefs() {
    const defs = new Map();
    for (const k of st.tables) for (const f of T(k).filters) if (!defs.has(f.key)) defs.set(f.key, { ...f, tables: st.tables.filter(x => T(x).filters.some(y => y.key === f.key)) });
    return defs;
  }
  const blank = v => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && (v.min ?? null) === null && (v.max ?? null) === null);
  // quiet: a pessoa está digitando (número, data, texto). A tela não é redesenhada, para não tirar o cursor do campo
  // nem perder o clique seguinte em "Aplicar filtros"; só as etiquetas e o aviso de prévia desatualizada mudam.
  function setFilter(key, value, quiet = false) { if (blank(value)) delete st.filters[key]; else st.filters[key] = value; if (quiet) soft(); else touch(); }
  const EFFECTIVE_LATER = 'As datas efetivas aparecem depois de aplicar os filtros. Os períodos usam dias de calendário no horário de Brasília (inclui hoje).';
  const staleNote = () => h('p', { class: 'rel-stale', role: 'status' }, ic('info', 'icon sm'), 'Você mudou a seleção. A prévia abaixo é a anterior: aplique os filtros para conferir de novo antes de baixar.', btn('Aplicar filtros', { cls: 'btn-primary', on: refresh }));
  function chips() {
    const defs = filterDefs();
    const text = (k, v) => filterLabel(k) + ': ' + (Array.isArray(v) ? v.map(x => (cat.sources[defs.get(k)?.source] || []).find(o => o[0] === x)?.[1] || x).join(' ou ') : typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : typeof v === 'object' ? (v.min ?? '…') + ' a ' + (v.max ?? '…') : v);
    const active = Object.entries(st.filters).filter(([, v]) => !blank(v));
    if (!active.length && !st.search.trim()) return [h('span', { class: 'muted', text: 'Nenhum filtro além do período.' })];
    return [h('span', { class: 'muted', text: 'Filtros ativos:' }),
      ...active.map(([k, v]) => h('span', { class: 'rel-chip' }, text(k, v), h('button', { type: 'button', 'aria-label': 'Remover o filtro ' + filterLabel(k), on: { click: () => setFilter(k, null) } }, '×'))),
      ...(st.search.trim() ? [h('span', { class: 'rel-chip' }, 'Busca por texto', h('button', { type: 'button', 'aria-label': 'Remover a busca', on: { click: () => { st.search = ''; touch(); } } }, '×'))] : [])];
  }
  function soft() {
    st.dirty = true; st.error = null; st.notice = null;
    const preview = root?.querySelector('.rel-preview');
    if (preview) {
      preview.classList.add('stale');
      const button = preview.querySelector('.rel-go');
      if (button) button.disabled = true;
      if (!preview.querySelector('.rel-stale')) preview.querySelector('h3')?.after(staleNote());
      preview.querySelector('.rel-result')?.remove();
    }
    root?.querySelector('.rel-chips')?.replaceChildren(...chips());
    const effective = root?.querySelector('[data-effective]');
    if (effective) effective.textContent = EFFECTIVE_LATER;
  }

  // ---------- Prévia ----------
  async function refresh() {
    if (!st.tables.length) return;
    const mine = ++seq;
    st.loading = true; st.error = null; draw();
    const out = {};
    let asOf = null;
    for (const key of st.tables) {
      const r = await call('/preview', { ...bodyFor(key, false), table: key, page: st.page[key] || 0, ...(asOf ? { asOf } : {}) });
      if (mine !== seq) return;
      if (!r.ok) { st.loading = false; st.error = { text: r.data.error, status: r.status, table: key }; st.preview = {}; draw(); return; }
      asOf = asOf || r.data.asOf;
      out[key] = r.data;
    }
    st.preview = out; st.loading = false; st.dirty = false;
    if (!st.tab || !st.tables.includes(st.tab)) st.tab = st.main;
    for (const key of Object.keys(st.selected)) if (!st.tables.includes(key)) delete st.selected[key];
    draw();
  }

  // ---------- Exportação ----------
  const save = (bytes, name, type) => {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = h('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  async function exportNow() {
    if (st.busy || st.dirty || st.loading) return; // sem cliques duplicados nem download de prévia desatualizada
    const tables = st.format === 'csv' ? [st.csvTable || st.tab || st.main] : st.tables;
    const total = tables.reduce((s, k) => s + (st.preview[k]?.total || 0), 0);
    if (!total) return;
    const control = new AbortController();
    st.busy = { done: 0, total, control }; st.notice = null; draw();
    const main = tables.includes(st.main) ? st.main : tables[0], subject = tables.length > 1 ? reportOf(main)?.title || T(main).sheet : T(main).sheet;
    const scopeText = { todos: 'Todos os resultados filtrados', selecionados: 'Somente registros selecionados', pagina: 'Somente a página da prévia' }[st.scope];
    const log = (result, info = {}) => call('/log', { tables: (info.tables || tables.map(k => ({ table: k, rows: 0, columns: [] }))), format: st.format, mode: st.mode, result, parts: info.parts || 1, scope: st.scope,
      identify: st.identify, mask: st.mask, search: !!st.search.trim(), period: { ref: refFor(main), preset: st.date.preset, from: st.preview[main]?.period.from, to: st.preview[main]?.period.to }, filters: st.filters });
    try {
      const result = await P.collect({ call, requests: tables.map(k => ({ table: k, body: bodyFor(k) })), partSize: cat.limits.part, signal: control.signal,
        meta: { asOf: st.preview[main]?.asOf, title: 'NeXo Cursos · ' + subject, note: 'Exportação da gestão da NeXo Cursos. ' + scopeText + '.', scope: scopeText,
          personal: st.identify ? (st.mask ? 'Nome e e-mail mascarados' : 'Nome e e-mail incluídos por seleção explícita') : 'Somente códigos', dataOnly: st.dataOnly, summaryOnly: st.mode === 'resumo' && st.format === 'xlsx' },
        onProgress: p => { if (st.busy) { st.busy.done = p.done; st.busy.total = p.total; progress(); } } });
      const period = st.preview[main]?.period, ref = refFor(main);
      for (const pack of result.packs) {
        if (st.format === 'csv') { const t = pack.tables[0]; save(P.buildCsv(t.columns, t.rows), P.fileName({ subject: t.sheet, ref, period, part: pack.part, parts: pack.parts, extension: 'csv' }), 'text/csv;charset=utf-8'); }
        else save(await P.buildXlsx(pack), P.fileName({ subject, ref, period, part: pack.part, parts: pack.parts, extension: 'xlsx' }), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      }
      await log('ok', { parts: result.parts, tables: result.tables.map(t => ({ table: t.table, rows: t.rows, columns: t.columns })) });
      const changed = result.tables.filter(t => st.mode !== 'resumo' && t.rows !== (st.preview[t.table]?.total ?? t.rows) && st.scope === 'todos');
      st.busy = null;
      st.notice = { kind: 'ok', text: (result.parts > 1 ? result.parts + ' arquivos baixados (partes numeradas). ' : 'Arquivo baixado. ') + result.tables.map(t => plural(st.mode === 'resumo' && st.format === 'xlsx' ? t.previewTotal : t.rows, T(t.table).noun)).join(' e ') + '.'
        + (changed.length ? ' A contagem mudou desde a prévia: ' + changed.map(t => T(t.table).sheet + ' passou a ' + t.rows).join('; ') + '. O arquivo traz a contagem atualizada.' : '') };
      A.toast('Exportação concluída.');
      if (changed.length) refresh(); else draw();
      catalog(true);
    } catch (e) {
      const cancelled = e?.data?.cancelled;
      await log(cancelled ? 'cancelada' : 'falha');
      st.busy = null;
      st.notice = cancelled ? { kind: 'info', text: 'Exportação cancelada. Nenhum arquivo foi baixado.' }
        : { kind: 'error', text: (e?.status === 403 ? 'O seu perfil não tem mais acesso a este relatório. ' : e?.data?.expired ? '' : 'A exportação não foi concluída e nenhum arquivo incompleto foi baixado. ') + (e?.message || ''), retry: !cancelled && e?.status !== 403 };
      if (e?.data?.expired) st.dirty = true;
      draw();
    }
  }
  function progress() {
    const bar = root?.querySelector('[data-progress]');
    if (!bar || !st.busy) return;
    bar.value = st.busy.done; bar.max = Math.max(1, st.busy.total);
    root.querySelector('[data-progress-text]').textContent = st.busy.done.toLocaleString('pt-BR') + ' de ' + st.busy.total.toLocaleString('pt-BR') + ' linhas lidas';
  }

  // ---------- Abertura: pela navegação, por um modelo pronto, por um modelo salvo ou pelo atalho "Exportar" de um módulo ----------
  function choose(tables, extra = {}) {
    const allowed = tables.filter(t => T(t));
    if (!allowed.length) { A.toast('O seu perfil não tem acesso a este relatório.', 'error'); return; }
    st = { ...fresh(), ...extra, tables: allowed, main: allowed[0], tab: allowed[0] };
    st.date = { ...fresh().date, ...(extra.date || {}) };
    st.filters = JSON.parse(JSON.stringify(extra.filters || {})); st.search = String(extra.search || '').slice(0, 80); st.order = extra.order || null;
    st.columns = extra.columns || {}; st.preview = {}; st.selected = {}; st.page = {};
    if (!T(st.main).dates.some(d => d.key === st.date.ref)) st.date.ref = T(st.main).dateDefault;
    st.originState = extra.origin ? JSON.parse(JSON.stringify({ date: st.date, filters: st.filters, search: st.search, order: st.order })) : null;
    refresh();
  }
  const home = () => { st = fresh(); seq++; draw(); };
  async function catalog(silent) {
    let next;
    try { next = await A.req('admin/reports'); } catch (e) { if (!silent) A.fill(root, A.failure(e, () => catalog())); return false; }
    // Atualização silenciosa (depois de exportar ou de salvar um modelo): se o perfil perdeu o acesso ao relatório aberto,
    // a tela mantém as definições da prévia e só atualiza modelos e usos recentes. A leitura seguinte é recusada pelo
    // servidor e a pessoa vê o aviso de acesso, em vez de um botão que não responde.
    if (silent && cat && st.tables.some(k => !next.tables[k])) cat = { ...cat, models: next.models, recent: next.recent };
    else cat = next;
    return true;
  }

  // ---------- Etapa 1: escolher ----------
  function stepChoose() {
    const report = reportOf(st.main);
    const tabs = h('div', { class: 'rel-tabs-pick', role: 'group', 'aria-label': 'Abas do arquivo' }, report.tables.map(k => h('label', { class: 'rel-check' },
      h('input', { type: 'checkbox', checked: st.tables.includes(k), disabled: st.tables.includes(k) && st.tables.length === 1, on: { change: e => {
        st.tables = e.target.checked ? [...st.tables, k] : st.tables.filter(x => x !== k);
        if (!st.tables.includes(st.main)) st.main = st.tables[0];
        touch(); } } }), h('span', {}, h('strong', { text: T(k).sheet }), h('small', { text: T(k).unit })))));
    const others = Object.keys(cat.tables).filter(k => !report.tables.includes(k));
    const add = h('select', { 'aria-label': 'Combinar com outra tabela' }, h('option', { value: '', text: 'Combinar com outra tabela…' }),
      cat.reports.filter(r => r.id !== report.id).map(r => h('optgroup', { label: r.id + ' · ' + r.title }, r.tables.map(k => h('option', { value: k, disabled: st.tables.includes(k), text: T(k).sheet })))));
    add.onchange = () => { if (add.value && st.tables.length < 8) { st.tables = [...st.tables, add.value]; touch(); } };
    const extra = st.tables.filter(k => !report.tables.includes(k));
    const radio = (name, value, current, label, hint, on, disabled) => h('label', { class: 'rel-radio' + (disabled ? ' off' : ''), title: hint },
      h('input', { type: 'radio', name, value, checked: current === value, disabled, on: { change: on } }), h('span', {}, h('strong', { text: label })));
    const MODE_HINT = { resumo: 'Resumo: só os indicadores agregados, sem as linhas.', detalhado: 'Detalhado: as linhas autorizadas, com os totais e os critérios.', personalizado: 'Personalizado: você escolhe e ordena as colunas de cada aba.' };
    const p = st.preview[st.tab], sel = st.selected[st.tab]?.size || 0, grouped = T(st.tab || st.main).grouped;
    const personal = st.tables.some(k => T(k).columns.some(c => c.personal));
    return h('section', { class: 'rel-step', 'aria-labelledby': 'rel-s1' },
      h('h3', { id: 'rel-s1' }, h('span', { class: 'rel-n', text: '1' }), 'Escolher o relatório'),
      h('div', { class: 'rel-current' }, h('div', {}, h('p', { class: 'rel-kicker', text: 'Relatório ' + report.id }), h('p', { class: 'rel-title', text: report.title }), h('p', { class: 'muted', text: T(st.main).purpose })),
        btn('Trocar relatório', { cls: 'btn', icon: 'list', on: home })),
      h('fieldset', { class: 'rel-field' }, h('legend', { text: 'Abas deste arquivo' }), tabs,
        extra.length ? h('p', { class: 'rel-extra' }, 'Combinado com: ', extra.map(k => h('span', { class: 'rel-chip' }, T(k).sheet, h('button', { type: 'button', 'aria-label': 'Retirar a aba ' + T(k).sheet, on: { click: () => { st.tables = st.tables.filter(x => x !== k); touch(); } } }, '×')))) : null,
        others.length ? add : null),
      h('fieldset', { class: 'rel-field' }, h('legend', { text: 'Nível de detalhe' }), h('div', { class: 'rel-options row' },
        radio('rel-mode', 'resumo', st.mode, 'Resumo', 'Só os indicadores agregados.', () => { st.mode = 'resumo'; st.format = 'xlsx'; touch(); }),
        radio('rel-mode', 'detalhado', st.mode, 'Detalhado', 'Linhas autorizadas e totais.', () => { st.mode = 'detalhado'; touch(); }),
        radio('rel-mode', 'personalizado', st.mode, 'Personalizado', 'Escolha e ordene as colunas.', () => { st.mode = 'personalizado'; for (const k of st.tables) st.columns[k] ||= T(k).columns.filter(c => c.standard).map(c => c.key); touch(); })),
        h('p', { class: 'rel-hint', text: MODE_HINT[st.mode] })),
      st.mode === 'personalizado' ? columnsPicker() : null,
      h('fieldset', { class: 'rel-field' }, h('legend', { text: 'O que entra no arquivo' }), h('div', { class: 'rel-options' },
        radio('rel-scope', 'todos', st.scope, 'Todos os resultados filtrados' + (p ? ' (' + p.total.toLocaleString('pt-BR') + ')' : ''), 'Padrão: não se limita à página da tela.', () => { st.scope = 'todos'; draw(); }),
        radio('rel-scope', 'selecionados', st.scope, 'Somente registros selecionados (' + sel + ')', grouped ? 'Indisponível em tabelas agrupadas.' : 'Marque as linhas na prévia.', () => { st.scope = 'selecionados'; draw(); }, grouped || !sel),
        radio('rel-scope', 'pagina', st.scope, 'Somente esta página' + (p?.ids ? ' (' + p.ids.length + ')' : ''), 'As linhas da página da prévia.', () => { st.scope = 'pagina'; draw(); }, grouped || !p?.ids?.length)),
        h('p', { class: 'rel-hint', text: grouped ? 'Tabela agrupada: o arquivo traz todas as linhas do resultado.' : st.scope === 'todos' ? 'O arquivo traz todos os resultados dos filtros, não só a página da prévia. Para escolher linhas, marque-as na prévia.'
          : st.scope === 'selecionados' ? 'O arquivo traz só as linhas marcadas na prévia.' : 'O arquivo traz só as linhas da página exibida na prévia.' }),
        st.scope !== 'todos' && st.tables.length > 1 ? h('p', { class: 'rel-hint', text: 'A seleção vale para a aba ' + T(st.tab).sheet + '. As outras abas saem com todos os resultados filtrados.' }) : null),
      h('fieldset', { class: 'rel-field' }, h('legend', { text: 'Formato' }), h('div', { class: 'rel-options row' },
        radio('rel-format', 'xlsx', st.format, 'Excel (.xlsx)', 'Resumo, abas com filtros e Critérios.', () => { st.format = 'xlsx'; draw(); }),
        radio('rel-format', 'csv', st.format, 'CSV para Excel', 'Uma única tabela, com ponto e vírgula.', () => { st.format = 'csv'; st.csvTable ||= st.tab || st.main; draw(); }, st.mode === 'resumo')),
        h('p', { class: 'rel-hint', text: st.format === 'csv' ? 'CSV: uma única tabela, em UTF-8, com ponto e vírgula e vírgula decimal.' : 'Excel: abas Resumo, dados (com filtros e subtotais) e Critérios.' }),
        st.format === 'csv' && st.tables.length > 1 ? A.field('Tabela do CSV', h('select', { on: { change: e => { st.csvTable = e.target.value; draw(); } } }, st.tables.map(k => h('option', { value: k, selected: (st.csvTable || st.tab) === k, text: T(k).sheet }))), 'Um CSV leva uma única tabela.') : null,
        st.format === 'xlsx' && st.mode !== 'resumo' ? h('label', { class: 'rel-check' }, h('input', { type: 'checkbox', checked: st.dataOnly, on: { change: e => { st.dataOnly = e.target.checked; draw(); } } }),
          h('span', {}, h('strong', { text: 'Apenas dados' }), h('small', { text: 'Só as tabelas, com o cabeçalho na primeira linha, para importar em outro sistema.' }))) : null),
      personal ? h('fieldset', { class: 'rel-field' }, h('legend', { text: 'Dados pessoais' }),
        h('label', { class: 'rel-check' }, h('input', { type: 'checkbox', checked: st.identify, on: { change: e => { st.identify = e.target.checked; if (!st.identify) { st.mask = false; for (const k of st.tables) if (st.columns[k]) st.columns[k] = st.columns[k].filter(c => !T(k).columns.find(x => x.key === c)?.personal); } touch(); } } }),
          h('span', {}, h('strong', { text: 'Incluir nome e e-mail dos alunos' }), h('small', { text: 'Marcado por padrão. Desmarcando, o arquivo leva só os códigos; a matrícula do aluno sai sempre.' }))),
        st.identify ? h('label', { class: 'rel-check' }, h('input', { type: 'checkbox', checked: st.mask, on: { change: e => { st.mask = e.target.checked; touch(); } } }),
          h('span', {}, h('strong', { text: 'Mascarar nome e e-mail' }), h('small', { text: 'Ex.: Ana S. e a***@dominio.com.' }))) : null) : null);
  }
  function columnsPicker() {
    return h('div', { class: 'rel-columns' }, st.tables.map(key => {
      const t = T(key), chosen = st.columns[key] ||= t.columns.filter(c => c.standard).map(c => c.key);
      const groups = [...new Set(t.columns.map(c => c.group))];
      const visible = t.columns.filter(c => !c.personal || st.identify);
      const setCols = list => { st.columns[key] = list; touch(); };
      const item = c => {
        const on = chosen.includes(c.key), at = chosen.indexOf(c.key);
        return h('li', { class: on ? 'on' : '' }, h('label', {}, h('input', { type: 'checkbox', checked: on, on: { change: e => setCols(e.target.checked ? [...chosen, c.key] : chosen.filter(k => k !== c.key)) } }), c.label),
          on ? h('span', { class: 'rel-move' },
            h('button', { type: 'button', disabled: at === 0, 'aria-label': 'Mover ' + c.label + ' para a esquerda', on: { click: () => setCols(A.move(chosen, at, at - 1)) } }, '↑'),
            h('button', { type: 'button', disabled: at === chosen.length - 1, 'aria-label': 'Mover ' + c.label + ' para a direita', on: { click: () => setCols(A.move(chosen, at, at + 1)) } }, '↓')) : null);
      };
      return h('details', { class: 'rel-cols', ...keep('cols:' + key, key === st.tab) }, h('summary', {}, h('strong', { text: 'Colunas de ' + t.sheet }), h('span', { class: 'muted', text: chosen.length + ' de ' + visible.length })),
        h('p', { class: 'rel-col-actions' }, btn('Restaurar padrão', { cls: 'link-btn', on: () => setCols(t.columns.filter(c => c.standard).map(c => c.key)) }),
          groups.map(g => { const keys = visible.filter(c => c.group === g).map(c => c.key), all = keys.every(k => chosen.includes(k));
            return keys.length ? btn((all ? 'Retirar ' : 'Incluir ') + g, { cls: 'link-btn', on: () => setCols(all ? chosen.filter(k => !keys.includes(k)) : [...chosen, ...keys.filter(k => !chosen.includes(k))]) }) : null; })),
        h('p', { class: 'rel-hint', text: 'Ordem do arquivo:' }), h('ol', { class: 'rel-col-list' }, chosen.map(k => item(t.columns.find(c => c.key === k)))),
        visible.some(c => !chosen.includes(c.key)) ? h('ul', { class: 'rel-col-list off' }, visible.filter(c => !chosen.includes(c.key)).map(item)) : null,
        !chosen.length ? h('p', { class: 'rel-warn', text: 'Marque pelo menos uma coluna.' }) : null);
    }));
  }

  // ---------- Etapa 2: filtros ----------
  function stepFilters() {
    const main = T(st.main);
    const preset = h('select', { id: 'rel-preset', on: { change: e => { st.date.preset = e.target.value; touch(); } } }, cat.presets.map(([k, label]) => h('option', { value: k, selected: st.date.preset === k, text: label })));
    const refs = h('select', { id: 'rel-ref', on: { change: e => { st.date.ref = e.target.value; touch(); } } }, main.dates.map(d => h('option', { value: d.key, selected: st.date.ref === d.key, text: d.label + (d.key === main.dateDefault ? ' (padrão)' : '') })));
    const typed = (key) => e => { st.date[key] = e.target.value; soft(); };
    const day = (id, key, label) => A.field(label, h('input', { type: 'date', id, value: st.date[key], on: { input: typed(key), change: typed(key) } }));
    const p = st.preview[st.main]?.period;
    const others = st.tables.filter(k => k !== st.main && refFor(k) !== st.date.ref);
    const defs = filterDefs(), set = setFilter;
    const control = f => {
      const v = st.filters[f.key];
      const scope = st.tables.length > 1 && f.tables.length < st.tables.length ? h('small', { class: 'rel-scope', text: 'Vale para: ' + f.tables.map(k => T(k).sheet).join(', ') }) : null;
      let input;
      if (f.kind === 'bool') input = h('select', { 'aria-label': f.label, on: { change: e => set(f.key, e.target.value === '' ? null : e.target.value === '1') } },
        [['', 'Todos'], ['1', 'Sim'], ['0', 'Não']].map(([val, text]) => h('option', { value: val, selected: (v === undefined ? '' : v ? '1' : '0') === val, text })));
      else if (f.kind === 'min') input = h('input', { type: 'number', min: 0, step: 1, inputMode: 'numeric', 'aria-label': f.label, value: v ?? '', on: { input: e => set(f.key, e.target.value === '' ? null : Math.max(0, Math.round(Number(e.target.value))), true) } });
      else if (f.kind === 'range') {
        const num = (k, label) => h('input', { type: 'number', step: f.unit === 'R$' ? '0.01' : '1', inputMode: 'decimal', placeholder: label, 'aria-label': f.label + ': ' + label, value: v?.[k] ?? '',
          on: { input: e => { const now = st.filters[f.key] || {}; set(f.key, { min: now.min ?? null, max: now.max ?? null, [k]: e.target.value === '' ? null : Number(e.target.value) }, true); } } });
        input = h('span', { class: 'rel-range' }, num('min', 'mínimo'), h('span', { text: 'a' }), num('max', 'máximo'));
      } else {
        const options = f.options ? f.options.map(o => [o, o]) : cat.sources[f.source] || [];
        const chosen = Array.isArray(v) ? v : [];
        const pick = (val, on) => set(f.key, on ? [...chosen, val] : chosen.filter(x => x !== val));
        // Até oito opções ficam à vista; listas longas (cursos, cupons) abrem em uma caixa com rolagem.
        input = !options.length ? h('span', { class: 'muted', text: 'Sem opções registradas.' })
          : options.length <= 8 ? h('span', { class: 'rel-multi', role: 'group', 'aria-label': f.label }, options.map(([val, text]) => h('label', { class: 'rel-opt' + (chosen.includes(val) ? ' on' : '') },
            h('input', { type: 'checkbox', checked: chosen.includes(val), on: { change: e => pick(val, e.target.checked) } }), text)))
          : h('details', { class: 'rel-drop', ...keep('f:' + f.key) }, h('summary', { text: chosen.length ? chosen.length + (chosen.length === 1 ? ' selecionado' : ' selecionados') + ' de ' + options.length : 'Todos (' + options.length + ' opções)' }),
            h('span', { class: 'rel-drop-list', role: 'group', 'aria-label': f.label }, options.map(([val, text]) => h('label', {},
              h('input', { type: 'checkbox', checked: chosen.includes(val), on: { change: e => pick(val, e.target.checked) } }), text))));
      }
      return h('div', { class: 'rel-filter' }, h('span', { class: 'rel-filter-label', text: f.label + (f.unit ? ' (' + f.unit + ')' : '') }), input, f.help ? h('small', { class: 'muted', text: f.help }) : null, scope);
    };
    const all = [...defs.values()], common = all.filter(f => f.common), more = all.filter(f => !f.common);
    const searchable = st.tables.filter(k => T(k).search);
    const warn = st.tables.flatMap(k => skipped(k).map(f => 'O filtro "' + filterLabel(f) + '" não existe na aba ' + T(k).sheet + ': essa aba sai sem ele. Para filtrar só por esse critério, retire a aba ou baixe-a separadamente.'));
    return h('section', { class: 'rel-step', 'aria-labelledby': 'rel-s2', on: { keydown: e => { if (e.key === 'Enter' && e.target.matches('input[type=search], input[type=number], input[type=date]')) { e.preventDefault(); refresh(); } } } },
      h('h3', { id: 'rel-s2' }, h('span', { class: 'rel-n', text: '2' }), 'Aplicar filtros'),
      h('div', { class: 'rel-grid' }, A.field('Período', preset), A.field('Data de referência', refs, 'A data usada para escolher os registros do período.'),
        st.date.preset === 'intervalo' ? day('rel-from', 'from', 'De') : null, st.date.preset === 'intervalo' ? day('rel-to', 'to', 'Até') : null,
        main.grain ? A.field(main.grain.label, h('select', { on: { change: e => { st.grain = e.target.value; touch(); } } }, main.grain.options.map(([k, label]) => h('option', { value: k, selected: st.grain === k, text: label })))) : null,
        st.tables.some(k => T(k).nullDate) ? A.field('Registros sem data', h('select', { on: { change: e => { st.date.nulls = e.target.value; touch(); } } },
          [['excluir', 'Não incluir'], ['incluir', 'Incluir junto'], ['somente', 'Somente os sem data']].map(([k, label]) => h('option', { value: k, selected: st.date.nulls === k, text: label }))), 'Ex.: matrículas liberadas pela gestão, sem data registrada.') : null),
      h('p', { class: 'rel-effective', 'data-effective': '' }, p && !st.dirty ? 'Datas efetivas: ' + P.periodText(p) + ' · horário de Brasília · dias de calendário, com o último dia até o início do dia seguinte.' : EFFECTIVE_LATER),
      others.length ? h('p', { class: 'rel-hint', text: others.map(k => 'Aba ' + T(k).sheet + ': data de referência "' + T(k).dates.find(d => d.key === refFor(k)).label + '".').join(' ') }) : null,
      common.length ? h('div', { class: 'rel-filters' }, common.map(control)) : null,
      more.length ? h('details', { class: 'rel-more', ...keep('mais', more.some(f => st.filters[f.key] !== undefined)) }, h('summary', { text: 'Mais filtros (' + more.length + ')' }), h('div', { class: 'rel-filters' }, more.map(control))) : null,
      searchable.length ? A.field('Buscar por código', h('input', { type: 'search', id: 'rel-search', maxLength: 80, autocomplete: 'off', value: st.search, placeholder: 'Ex.: NX-1A2B3C ou PV-0001',
        on: { input: e => { st.search = e.target.value; soft(); } } }),
        'Código do aluno, pedido, matrícula ou protocolo' + (searchable.some(k => T(k).search.personal) ? '; nome e e-mail, para quem pode ver dados pessoais' : '') + '. Maiúsculas e espaços a mais não fazem diferença.') : null,
      warn.map(text => h('p', { class: 'rel-warn', role: 'note', text })),
      h('div', { class: 'rel-chips', 'aria-label': 'Filtros ativos' }, chips()),
      h('div', { class: 'rel-actions' },
        btn('Aplicar filtros', { cls: 'btn-primary', icon: 'filter', on: refresh, disabled: st.loading }),
        btn('Limpar filtros', { cls: 'btn', on: () => { st.filters = {}; st.search = ''; st.date = { ...fresh().date, ref: T(st.main).dateDefault, preset: 'tudo' }; refresh(); } }),
        st.originState ? btn('Restaurar filtros da tela', { cls: 'btn', on: () => { Object.assign(st, JSON.parse(JSON.stringify(st.originState))); refresh(); } }) : null,
        btn('Salvar como modelo', { cls: 'btn', icon: 'bookmark', on: saveModel })));
  }
  async function saveModel() {
    const name = h('input', { type: 'text', maxLength: 60, required: true, placeholder: 'Ex.: Fechamento semanal' });
    await A.dialog({ title: 'Salvar como modelo', confirm: 'Salvar modelo',
      body: [A.field('Nome do modelo', name), h('p', { class: 'muted', text: 'O modelo guarda os relatórios, as colunas, o período e os filtros. Termos de busca, seleção de registros e dados pessoais não são gravados; os seus acessos são conferidos de novo ao abrir.' })],
      onConfirm: async () => {
        const columns = Object.fromEntries(st.tables.filter(k => st.mode === 'personalizado' && st.columns[k]).map(k => [k, st.columns[k]]));
        const r = await call('/models', { name: name.value, config: { tables: st.tables, mode: st.mode, format: st.format, dataOnly: st.dataOnly, date: st.date, filters: st.filters, columns, grain: st.grain } });
        if (!r.ok) throw Error(r.data.error);
        await catalog(true);
        A.toast('Modelo salvo.');
      } });
  }

  // ---------- Etapa 3: conferir e baixar ----------
  const fmt = (type, v) => v === null || v === undefined || v === '' ? (['m', 'p', 'n', 'h'].includes(type) ? 'n.d.' : '') : type === 'm' ? P.fmtMoney(v) : type === 'p' ? (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
    : type === 'd' ? P.dateTimeText(v) : type === 'D' ? P.dayText(v) : type === 'h' ? Math.floor(v / 3600) + 'h' + String(Math.floor(v % 3600 / 60)).padStart(2, '0') : type === 'b' ? (v ? 'Sim' : 'Não')
      : type === 'n' ? Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : type === 'i' ? Number(v).toLocaleString('pt-BR') : String(v);
  function stepPreview() {
    const head = h('h3', { id: 'rel-s3' }, h('span', { class: 'rel-n', text: '3' }), 'Conferir e baixar');
    if (st.error) return h('section', { class: 'rel-step rel-preview', 'aria-labelledby': 'rel-s3' }, head,
      A.stateBox(st.error.status === 403 ? 'denied' : 'error', st.error.text, st.error.status === 403 ? null : btn('Tentar de novo', { icon: 'refresh', on: refresh })));
    if (st.loading && !Object.keys(st.preview).length) return h('section', { class: 'rel-step rel-preview', 'aria-labelledby': 'rel-s3', 'aria-busy': 'true' }, head, A.loading(6));
    const key = st.tables.includes(st.tab) ? st.tab : st.main, p = st.preview[key], t = T(key);
    if (!p) return h('section', { class: 'rel-step rel-preview', 'aria-labelledby': 'rel-s3' }, head, A.stateBox('empty', 'Aplique os filtros para ver a prévia.', btn('Aplicar filtros', { cls: 'btn-primary', on: refresh })));
    const exportTables = st.format === 'csv' ? [st.csvTable && st.tables.includes(st.csvTable) ? st.csvTable : key] : st.tables;
    const counts = k => st.scope === 'selecionados' && k === key ? st.selected[key]?.size || 0 : st.scope === 'pagina' && k === key ? st.preview[key]?.ids?.length || 0 : st.preview[k]?.total || 0;
    const total = exportTables.reduce((s, k) => s + counts(k), 0);
    const empty = !st.dirty && total === 0;
    const selected = st.selected[key] ||= new Set();
    const tabs = st.tables.length > 1 ? h('div', { class: 'rel-tabs', role: 'tablist', 'aria-label': 'Abas do arquivo' }, st.tables.map(k => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === key),
      on: { click: () => { st.tab = k; draw(); } } }, T(k).sheet, h('span', { class: 'rel-count', text: (st.preview[k]?.total ?? 0).toLocaleString('pt-BR') }))) ) : null;
    const shown = st.kpiAll ? p.indicators : p.indicators.slice(0, 5);
    const pages = Math.max(1, Math.ceil(p.total / p.pageSize));
    const table = p.rows.length ? h('div', { class: 'table-wrap rel-table' }, h('table', { class: 'tbl' },
      h('caption', { class: 'sr-only', text: 'Primeiras linhas de ' + t.sheet }),
      h('thead', {}, h('tr', {}, p.ids ? h('th', { scope: 'col' }, h('span', { class: 'sr-only', text: 'Selecionar' })) : null, p.columns.map(c => h('th', { scope: 'col', class: ['m', 'i', 'p', 'n'].includes(c.type) ? 'num' : '', text: c.label })))),
      h('tbody', {}, p.rows.map((row, i) => h('tr', {}, p.ids ? h('td', {}, h('input', { type: 'checkbox', checked: selected.has(p.ids[i]), 'aria-label': 'Selecionar ' + (row[0] ?? 'linha ' + (i + 1)),
        on: { change: e => { e.target.checked ? selected.add(p.ids[i]) : selected.delete(p.ids[i]); if (selected.size > cat.limits.ids) { selected.delete(p.ids[i]); e.target.checked = false; A.toast('Seleção limitada a ' + cat.limits.ids + ' registros.', 'error'); } draw(); } } })) : null,
        row.map((v, k) => h('td', { class: (['m', 'i', 'p', 'n'].includes(p.columns[k].type) ? 'num' : '') + (p.columns[k].action && v ? ' rel-action' : ''), text: fmt(p.columns[k].type, v) }))))))) : null;
    const label = st.format === 'csv' ? 'CSV' : 'Excel';
    const what = exportTables.map(k => plural(counts(k), T(k).noun)).join(' e ');
    return h('section', { class: 'rel-step rel-preview' + (st.dirty ? ' stale' : ''), 'aria-labelledby': 'rel-s3', 'aria-busy': String(st.loading) }, head,
      st.dirty ? staleNote() : null,
      tabs,
      h('dl', { class: 'rel-facts' },
        h('div', {}, h('dt', { text: 'Total exato' }), h('dd', { 'data-total': '', text: plural(p.total, t.noun) })),
        h('div', {}, h('dt', { text: 'Colunas' }), h('dd', { text: String(p.columns.length) })),
        h('div', {}, h('dt', { text: 'Período' }), h('dd', { text: P.periodText(p.period) })),
        h('div', {}, h('dt', { text: 'Data de referência' }), h('dd', { text: p.period.refLabel })),
        h('div', {}, h('dt', { text: 'Corte da consulta' }), h('dd', { text: P.dateTimeText(p.asOf) }))),
      st.tables.length > 1 ? h('p', { class: 'rel-hint', text: 'Contagem por aba: ' + st.tables.map(k => T(k).sheet + ', ' + plural(st.preview[k]?.total ?? 0, T(k).noun)).join(' · ') + '. As abas contam coisas diferentes e não se somam.' }) : null,
      p.reading ? h('p', { class: 'rel-reading', text: p.reading }) : null,
      shown.length ? h('ul', { class: 'rel-kpis', 'aria-label': 'Indicadores do conjunto completo' }, shown.map(i => h('li', { title: i.note || '' }, h('span', { text: i.label }), h('strong', { text: fmt(i.type, i.value) }),
        i.value === null ? h('small', { text: 'Sem base de cálculo nesta seleção.' }) : null))) : null,
      p.indicators.length > 5 ? btn(st.kpiAll ? 'Mostrar menos indicadores' : 'Ver os ' + p.indicators.length + ' indicadores', { cls: 'link-btn', on: () => { st.kpiAll = !st.kpiAll; draw(); } }) : null,
      p.comparison ? h('p', { class: 'rel-hint', text: 'Comparação com ' + P.dayText(p.comparison.from) + ' a ' + P.dayText(p.comparison.to) + ': ' + p.comparison.indicators.slice(0, 3).map(c => c.label + ' ' + (c.change === null ? 'n.d.' : (c.change >= 0 ? '+' : '') + (c.change * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%')).join(' · ') + '. A planilha traz a comparação completa.' }) : null,
      empty ? A.stateBox('empty', 'Nenhum registro encontrado com estes filtros', h('span', { class: 'rel-actions' }, btn('Limpar filtros', { cls: 'btn', on: () => { st.filters = {}; st.search = ''; st.date.preset = 'tudo'; refresh(); } }), btn('Ajustar filtros', { cls: 'btn', on: () => root.querySelector('#rel-preset')?.focus() })))
        : [h('p', { class: 'rel-hint', text: p.total > p.rows.length ? 'Prévia: ' + p.rows.length + ' de ' + p.total.toLocaleString('pt-BR') + ' linhas (página ' + (p.page + 1) + ' de ' + pages + ').' : 'Prévia com todas as linhas do resultado.' }), table,
          pages > 1 ? h('div', { class: 'rel-pager' }, btn('Anterior', { cls: 'btn', disabled: p.page === 0 || st.loading, on: () => { st.page[key] = p.page - 1; refresh(); } }), h('span', { text: 'Página ' + (p.page + 1) + ' de ' + pages }),
            btn('Próxima', { cls: 'btn', disabled: p.page >= pages - 1 || st.loading, on: () => { st.page[key] = p.page + 1; refresh(); } })) : null],
      p.current ? h('p', { class: 'rel-note', text: 'Visão da situação atual: a base não guarda como estes registros estavam em datas passadas.' }) : null,
      p.missing?.length ? h('details', { class: 'rel-missing' }, h('summary', { text: 'O que este relatório ainda não traz' }), h('ul', {}, p.missing.map(m => h('li', { text: m })))) : null,
      st.notice ? h('p', { class: 'rel-result ' + st.notice.kind, role: st.notice.kind === 'error' ? 'alert' : 'status' }, st.notice.text, st.notice.retry ? btn('Tentar de novo', { cls: 'btn', icon: 'refresh', on: exportNow }) : null) : null,
      st.busy ? h('div', { class: 'rel-busy', role: 'status' }, h('progress', { 'data-progress': '', max: Math.max(1, st.busy.total), value: st.busy.done }), h('span', { 'data-progress-text': '', text: 'Lendo as linhas…' }),
        btn('Cancelar', { cls: 'btn', on: () => st.busy?.control.abort() })) : null,
      h('div', { class: 'rel-download' },
        btn('Baixar ' + label + ' com ' + (st.mode === 'resumo' && st.format === 'xlsx' ? 'o resumo de ' : '') + what, { cls: 'btn-primary rel-go', icon: 'download', on: exportNow, disabled: st.dirty || st.loading || !!st.busy || empty || (st.mode === 'personalizado' && exportTables.some(k => !st.columns[k]?.length)) }),
        h('small', { class: 'muted', text: st.format === 'csv' ? 'CSV em UTF-8, separado por ponto e vírgula, com vírgula decimal.' : st.dataOnly ? 'Planilha só com as tabelas.' : 'Planilha com Resumo, ' + exportTables.map(k => T(k).sheet).join(', ') + ' e Critérios.' })));
  }

  // ---------- Início: modelos por assunto, busca e usos recentes ----------
  function homeView() {
    let q = '';
    const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const list = h('div', { class: 'rel-home' });
    const paint = () => {
      const match = (...texts) => !q || fold(texts.join(' ')).includes(fold(q));
      const reports = cat.reports.filter(r => match(r.title, ...r.tables.map(k => T(k).purpose + ' ' + T(k).sheet)));
      const templates = cat.templates.filter(t => match(t.title, t.text));
      A.fill(list,
        templates.length ? h('section', { 'aria-labelledby': 'rel-h-modelos' }, h('h3', { id: 'rel-h-modelos', text: 'Modelos prontos para a rotina' }), h('ul', { class: 'rel-cards' }, templates.map(t => h('li', {},
          h('button', { type: 'button', class: 'rel-card' + (t.id === 'relatorio-geral' ? ' rel-card-main' : ''), 'data-template': t.id, on: { click: () => choose(t.tables, { date: { ...t.date }, filters: JSON.parse(JSON.stringify(t.filters)), ...(t.identify !== undefined ? { identify: t.identify } : {}) }) } },
            h('strong', { text: t.title }), h('span', { text: t.text }), h('small', { text: t.tables.map(k => T(k).sheet).join(' + ') })))))) : null,
        reports.length ? h('section', { 'aria-labelledby': 'rel-h-rel' }, h('h3', { id: 'rel-h-rel', text: 'Relatórios por assunto' }), h('ul', { class: 'rel-cards' }, reports.map(r => h('li', {},
          h('button', { type: 'button', class: 'rel-card', 'data-report': r.id, on: { click: () => choose([r.tables[0]]) } }, h('em', { text: r.id }), h('strong', { text: r.title }), h('span', { text: T(r.tables[0]).purpose }),
            h('small', { text: 'Cada linha: ' + T(r.tables[0]).unit.replace(/^Uma linha por /, '').replace(/\.$/, '') + (r.tables.length > 1 ? ' · ' + r.tables.length + ' abas' : '') })))))) : null,
        !templates.length && !reports.length ? A.stateBox('empty', 'Nenhum relatório corresponde à busca.') : null,
        !q && cat.models.length ? h('section', { 'aria-labelledby': 'rel-h-salvos' }, h('h3', { id: 'rel-h-salvos', text: 'Meus modelos salvos' }), h('ul', { class: 'rel-list' }, cat.models.map(m => h('li', {},
          m.available ? btn(m.name, { cls: 'link-btn', on: () => choose(m.config.tables, { mode: m.config.mode, format: m.config.format, dataOnly: m.config.dataOnly, date: m.config.date, filters: m.config.filters, columns: m.config.columns || {}, grain: m.config.grain || 'dia' }) })
            : h('span', { class: 'muted', text: m.name + ' (sem acesso aos relatórios deste modelo)' }),
          h('span', { class: 'muted', text: m.config ? m.config.tables.map(k => T(k)?.sheet).filter(Boolean).join(' + ') : '' }),
          btn('Excluir', { cls: 'link-btn', aria: 'Excluir o modelo ' + m.name, on: async () => { const r = await call('/models/' + m.id + '/delete', {}); if (r.ok) { await catalog(true); draw(); A.toast('Modelo excluído.'); } else A.toast(r.data.error, 'error'); } }))))) : null,
        !q && cat.recent.length ? h('section', { 'aria-labelledby': 'rel-h-recentes' }, h('h3', { id: 'rel-h-recentes', text: 'Usados recentemente por você' }), h('ul', { class: 'rel-list' }, cat.recent.map(r => h('li', {},
          btn(r.tables.map(k => T(k).sheet).join(' + '), { cls: 'link-btn', on: () => choose(r.tables) }), h('span', { class: 'muted', text: A.when(r.at) + ' · ' + (r.format === 'csv' ? 'CSV' : 'Excel') + (r.rows !== null ? ' · ' + Number(r.rows).toLocaleString('pt-BR') + ' linhas' : '') }))))) : null);
    };
    const search = h('input', { type: 'search', id: 'rel-find', placeholder: 'Buscar relatório ou modelo (ex.: Pix, certificados, inativos)', autocomplete: 'off', 'aria-label': 'Buscar relatório', on: { input: e => { q = e.target.value.trim(); paint(); } } });
    paint();
    return h('div', { class: 'rel' }, h('div', { class: 'rel-search' }, ic('search', 'icon sm'), search), list);
  }

  function draw() {
    if (!root || !cat) return;
    if (!st.tables.length) {
      S().lead('Escolha o que consultar, defina os filtros, confira a prévia e baixe uma planilha pronta para análise. Gerar um arquivo não envia mensagens nem altera pedidos ou matrículas.');
      S().actions();
      A.fill(root, homeView());
      return;
    }
    S().lead('Três etapas: escolher o relatório, aplicar os filtros e conferir antes de baixar. O arquivo traz somente o que o seu perfil pode consultar.');
    S().actions(btn('Todos os relatórios', { cls: 'btn', icon: 'list', on: home }));
    // O redesenho mantém o foco (pelo id ou pela posição do controle na etapa) e a rolagem da prévia.
    const FOCUSABLE = 'input, select, button, summary, textarea, a[href]';
    const el = root.contains(document.activeElement) ? document.activeElement : null, step = el?.closest('.rel-step');
    const mark = el && { id: el.id, step: step ? [...root.querySelectorAll('.rel-step')].indexOf(step) : -1, at: step ? [...step.querySelectorAll(FOCUSABLE)].indexOf(el) : -1, tag: el.tagName };
    const scroll = root.querySelector('.rel-table')?.scrollLeft || 0;
    A.fill(root, h('div', { class: 'rel rel-work' }, h('div', { class: 'rel-config' }, stepChoose(), stepFilters()), stepPreview()));
    if (mark) {
      const again = (mark.id && root.querySelector('#' + CSS.escape(mark.id))) || root.querySelectorAll('.rel-step')[mark.step]?.querySelectorAll(FOCUSABLE)[mark.at];
      if (again && again.tagName === mark.tag && !again.disabled) again.focus({ preventScroll: true });
    }
    const tbl = root.querySelector('.rel-table'); if (tbl) tbl.scrollLeft = scroll;
    progress();
  }

  A.screen('relatorios', { el: 'telaRelatorios', open: async (route, el) => {
    root = el;
    if (!cat) { A.fill(root, A.loading(6)); if (!await catalog()) return; }
    if (pending) { const p = pending; pending = null; choose(p.tables, p.extra); } else draw();
  }, clear: () => { cat = null; st = fresh(); } });

  // ---------- Atalhos "Exportar" dos módulos: abrem a central com o relatório escolhido e os filtros em uso ----------
  // Os filtros passam em memória (nada de termo de busca no endereço da página).
  let pending = null;
  function open(tables, extra = {}) {
    pending = { tables, extra: { ...extra, origin: extra.origin || 'módulo' } };
    if (location.hash.replace(/^#/, '').split('?')[0] === 'relatorios' && cat && root) { const p = pending; pending = null; choose(p.tables, p.extra); }
    else location.hash = '#relatorios';
  }
  const shortcut = (label, make, cls = 'btn btn-primary') => btn(label, { cls, icon: 'spreadsheet', on: () => { const cfg = make(); open(cfg.tables, cfg); } });
  globalThis.nexoRelatorios = { open, shortcut };

  // Painéis do formato anterior (Pix e conciliação, Modalidades, Financeiro): o link de CSV continua igual e ganha ao lado
  // o atalho da central, com os filtros que estiverem no formulário no momento do clique.
  const beside = (id, label, make) => { const a = document.getElementById(id); if (a && !a.nextElementSibling?.matches?.('[data-central]')) { const b = shortcut(label, make, 'btn small'); b.dataset.central = ''; a.after(' ', b); } };
  const value = (form, name) => document.getElementById(form)?.elements[name]?.value || '';
  const init = () => {
    beside('ordersCsv', 'Abrir na central de relatórios', () => ({ tables: ['pix'], origin: 'Pix e conciliação', date: { ref: 'reserva', preset: (value('ordersFilter', 'dias') || '30') + 'd' },
      filters: { pending: { situacao: ['Pendente'] }, confirmed: { situacao: ['Pago'] }, cancelled: { situacao: ['Expirado', 'Cancelado'] }, late: { tardio: true } }[value('ordersFilter', 'situacao')] || {} }));
    beside('salesCsv', 'Abrir na central de relatórios', () => ({ tables: ['combos_modalidade', 'combos_composicao', 'combos_cupom'], origin: 'Modalidades', date: { ref: 'pagamento', preset: (document.getElementById('salesDays')?.value || '30') + 'd' } }));
    beside('financeExport', 'Abrir na central de relatórios', () => { const provider = value('financeFilters', 'provider').trim();
      return { tables: ['pedidos'], origin: 'Financeiro', date: { preset: 'tudo' }, filters: { ...({ pending: { situacao: ['Pendente'] }, confirmed: { situacao: ['Pago', 'Confirmado sem recibo'] },
        cancelled: { situacao: ['Cancelado', 'Expirado'] } }[value('financeFilters', 'status')] || {}), ...(provider ? { provedor: [provider] } : {}) } }; });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
