// NeXo Cursos — Administração: telas 01 Visão geral, 02 Alunos e matrículas, 07 Vendas e pedidos, 08 Certificados e
// 09 Central de atendimento. Dados reais da API; ações conferidas no servidor pelo perfil de quem usa.
(() => {
  const A = globalThis.nexoAdm;
  if (!A) return;
  const { h, ic, btn, req, brl, num, when, badge } = A;
  const S = () => A.shell();
  const go = hash => { location.hash = hash; };
  const ACTION_TEXT = {
    'enrollment.grant': 'Liberou o acesso de um pedido pago', 'enrollment.manual': 'Criou uma matrícula manual', 'enrollment.hold': 'Suspendeu uma matrícula',
    'enrollment.release': 'Liberou uma matrícula suspensa', 'access.resend': 'Reenviou as instruções de acesso', 'access.resend_failed': 'Tentou reenviar o acesso; o envio falhou',
    'student.rename': 'Alterou o nome do aluno', 'student.create': 'Cadastrou o e-mail do aluno', 'student.sessions': 'Encerrou as sessões do aluno',
    'refund.request': 'Solicitou estorno', 'refund.cancel': 'Cancelou a solicitação de estorno', 'receipt.resend': 'Reenviou o comprovante',
    'certificate.issue_staff': 'Emitiu certificado pela fila', 'certificate.reissue_revoke': 'Revogou certificado para reemissão', 'certificate.reissue': 'Reemitiu certificado',
    'certificate.revoke': 'Revogou certificado', 'support.note': 'Registrou nota interna', 'support.resolve': 'Marcou o chamado como resolvido',
    'support.reopen': 'Reabriu o chamado', 'support.update': 'Atualizou o chamado',
    'student.update': 'Alterou o cadastro do aluno', 'student.block': 'Bloqueou a conta', 'student.unblock': 'Desbloqueou a conta', 'student.delete': 'Excluiu a conta a pedido do titular',
    'enrollment.remove': 'Removeu um curso da conta', 'certificate.issue_waiver': 'Emitiu certificado com justificativa', 'certificate.download_staff': 'Baixou o PDF de um certificado'
  };
  A.actionText = (action, detail) => ACTION_TEXT[action] || globalThis.nexoAdmTeamText?.(action, detail) || action;

  // ======================= 01 Visão geral =======================
  const dash = { days: 30, metric: 'paid', seq: 0 };
  A.screen('visao-geral', { el: 'telaVisao', open: (route, root) => dashboard(root) });
  async function dashboard(root) {
    const period = h('select', { 'aria-label': 'Período dos indicadores', class: 'period-select' },
      [7, 30, 90].map(d => h('option', { value: d, selected: d === dash.days }, 'Últimos ' + d + ' dias')));
    period.onchange = () => { dash.days = Number(period.value); dashboard(root); };
    S().actions(h('span', { class: 'menu-wrap', 'data-filter': '' }, period),
      // "Exportar" abre a Central de Relatórios com o período da tela; o CSV anterior continua disponível, com as mesmas colunas.
      globalThis.nexoRelatorios?.shortcut('Exportar', () => ({ tables: ['visao'], date: { preset: dash.days + 'd' }, origin: 'Visão geral' }), 'btn'),
      h('a', { class: 'btn', href: '/api/v1/admin/dashboard.csv?dias=' + dash.days, download: 'nexo-visao-geral-' + dash.days + 'd.csv', title: 'Arquivo CSV no formato anterior' }, ic('download', 'icon sm'), 'CSV rápido'));
    S().lead('Acompanhe vendas, novos alunos e certificados no período. Abra uma pendência para chegar à área responsável.');
    A.fill(root, A.loading(6));
    const seq = ++dash.seq;
    let d;
    try { d = await req('admin/dashboard?dias=' + dash.days); } catch (e) { if (seq === dash.seq) A.fill(root, A.failure(e, () => dashboard(root))); return; }
    if (seq !== dash.seq) return;
    const k = d.kpis;
    const delta = (now, prev) => {
      const p = A.pctDelta(now, prev);
      return h('span', { class: 'delta ' + (p === null ? '' : p >= 0 ? 'up' : 'down') },
        p === null ? (now ? 'sem base no período anterior' : 'sem registros no período anterior') : (p > 0 ? '+' : '') + p + '% vs. ' + d.days + ' dias anteriores');
    };
    const kpi = (icon, tone, value, label, k2) => h('div', { class: 'kpi' }, h('span', { class: 'kpi-icon', dataset: { tone } }, ic(icon)),
      h('div', {}, h('strong', {}, value), h('small', {}, label), k2 ? delta(k2.value, k2.previous) : null));
    const kpis = h('section', { class: 'kpis', 'aria-label': 'Indicadores do período' },
      k.gross ? kpi('wallet', 'accent', brl(k.gross.value), 'Vendas brutas', k.gross) : null,
      k.paid ? kpi('bag', 'ok', num(k.paid.value), 'Pedidos pagos', k.paid) : null,
      kpi('users', 'info', num(k.students.value), 'Novos alunos', k.students),
      kpi('award', 'warn', num(k.certificates.value), 'Certificados emitidos', k.certificates));
    const parts = [kpis];
    if (k.gross) parts.push(h('p', { class: 'muted conf-note' }, ic('check-circle', 'icon sm'), ' ', num(k.paid.value) + (k.paid.value === 1 ? ' pedido pago soma ' : ' pedidos pagos somam ') + brl(k.gross.value) +
      ' em vendas brutas. O mesmo total aparece em ', h('a', { href: '#vendas?dias=' + d.days }, 'Vendas e pedidos'), ' com o filtro dos últimos ' + d.days + ' dias.'));
    const pendTotal = d.pending.reduce((n, p) => n + p.count, 0);
    const pend = h('section', { class: 'card' }, h('div', { class: 'card-head' }, h('h2', {}, 'Pendências'), badge(pendTotal + (pendTotal === 1 ? ' item' : ' itens'), pendTotal ? 'accent' : 'off', false)),
      d.pending.length ? h('ul', { class: 'pend-list' }, d.pending.map(p => h('li', {}, h('a', { href: p.href },
        h('span', { class: 'kpi-icon', dataset: { tone: { chamados: 'accent', acessos: 'info', certificados: 'warn', estornos: 'danger', rascunhos: 'info' }[p.key] || 'accent' } },
          ic({ message: 'messages', key: 'key', award: 'award', 'rotate-ccw': 'rotate-ccw', clapper: 'clapper' }[p.icon] || 'dot', 'icon sm')),
        h('span', {}, h('strong', {}, p.label), h('small', {}, p.detail)), h('b', {}, num(p.count)), ic('chevron-right', 'icon sm go'))))) :
        A.stateBox('empty', 'O seu perfil não inclui filas com pendências.'));
    if (d.series) {
      parts.push(h('div', { class: 'dash-grid' }, salesChart(d), pend));
      const max = Math.max(1, ...d.top.map(t => t.sales));
      parts.push(h('section', { class: 'tela', 'aria-labelledby': 'topTitle' },
        h('div', { class: 'section-head' }, h('h2', { id: 'topTitle' }, 'Cursos mais vendidos'), h('a', { class: 'more-link', href: '#vendas?dias=' + d.days }, 'Ver vendas', ic('arrow-up-right', 'icon sm'))),
        d.top.length ? h('div', { class: 'top-courses' }, d.top.map(t => h('a', { class: 'top-course', href: '#vendas?dias=' + d.days + '&q=' }, A.thumb(t.slug),
          h('span', {}, h('strong', {}, t.title), h('small', {}, A.plural(t.sales, 'venda', 'vendas')), h('span', { class: 'progress', 'aria-hidden': 'true' }, h('span', { style: 'width:' + Math.round(t.sales * 100 / max) + '%' }))),
          ic('chevron-right', 'icon sm')))) : A.stateBox('empty', 'Nenhum curso vendido nos últimos ' + d.days + ' dias.')));
    } else parts.push(pend);
    A.fill(root, ...parts);
  }
  // Gráfico de vendas por dia: período atual (laranja) e anterior (tracejado). Teclado: ← e → percorrem os dias.
  function salesChart(d) {
    const metricSel = h('select', { 'aria-label': 'Indicador do gráfico' }, h('option', { value: 'paid', selected: dash.metric === 'paid' }, 'Pedidos pagos'),
      h('option', { value: 'gross', selected: dash.metric === 'gross' }, 'Vendas (R$)'));
    const wrap = h('section', { class: 'card', 'aria-labelledby': 'chartTitle' });
    const box = h('div', { class: 'chart', tabindex: '0', role: 'img' });
    const tip = h('div', { class: 'tip', hidden: true });
    const live = h('p', { class: 'sr-only', role: 'status' });
    function draw() {
      const key = dash.metric, prevKey = key === 'paid' ? 'previousPaid' : 'previousGross';
      const s = d.series, n = s.length, W = 640, H = 220, L = key === 'gross' ? 58 : 30, R = 8, T = 10, B = 24;
      const vals = s.map(x => x[key]), prev = s.map(x => x[prevKey]);
      const top = niceMax(Math.max(1, ...vals, ...prev));
      const x = i => L + (n === 1 ? 0 : i * (W - L - R) / (n - 1)), y = v => T + (H - T - B) * (1 - v / top);
      const fmt = v => key === 'gross' ? 'R$ ' + num(Math.round(v / 100)) : num(v);
      const NS = 'http://www.w3.org/2000/svg', el = (t, a) => { const e = document.createElementNS(NS, t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); return e; };
      const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
      const defs = el('defs', {}), grad = el('linearGradient', { id: 'gArea', x1: 0, y1: 0, x2: 0, y2: 1 });
      grad.append(el('stop', { offset: '0', 'stop-color': '#2fd3df', 'stop-opacity': '.45' }), el('stop', { offset: '1', 'stop-color': '#2fd3df', 'stop-opacity': '0' }));
      defs.append(grad); svg.append(defs);
      const grid = el('g', { class: 'grid' });
      for (let i = 0; i <= 4; i++) {
        const v = top * i / 4;
        grid.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v) }));
        const t = el('text', { x: L - 6, y: y(v) + 3, 'text-anchor': 'end' }); t.textContent = fmt(v); grid.append(t);
      }
      const step = Math.max(1, Math.round(n / 6));
      for (let i = 0; i < n; i += step) {
        const t = el('text', { x: x(i), y: H - 6, 'text-anchor': i === 0 ? 'start' : 'middle' });
        t.textContent = label(s[i].day); grid.append(t);
      }
      svg.append(grid);
      const line = pts => pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
      const pc = vals.map((v, i) => [x(i), y(v)]), pp = prev.map((v, i) => [x(i), y(v)]);
      svg.append(el('path', { d: line(pp), fill: 'none', stroke: '#8b8b94', 'stroke-width': 1.5, 'stroke-dasharray': '4 4', 'vector-effect': 'non-scaling-stroke' }));
      svg.append(el('path', { d: line(pc) + ` L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)} Z`, fill: 'url(#gArea)', stroke: 'none' }));
      svg.append(el('path', { d: line(pc), fill: 'none', stroke: '#2fd3df', 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
      const cursor = el('line', { x1: 0, x2: 0, y1: T, y2: H - B, stroke: '#2fd3df', 'stroke-dasharray': '3 3', 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
      const dot = el('circle', { r: 4.5, fill: '#fff', stroke: '#2fd3df', 'stroke-width': 2, visibility: 'hidden' });
      svg.append(cursor, dot);
      let focus = -1;
      const show = i => {
        focus = i;
        cursor.setAttribute('x1', x(i)); cursor.setAttribute('x2', x(i)); cursor.setAttribute('visibility', 'visible');
        dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(vals[i])); dot.setAttribute('visibility', 'visible');
        tip.hidden = false;
        A.fill(tip, label(s[i].day), h('b', {}, key === 'gross' ? brl(vals[i]) : A.plural(vals[i], 'venda', 'vendas')));
        tip.style.left = (x(i) / W * 100) + '%'; tip.style.top = (y(vals[i]) / H * 100) + '%';
        live.textContent = label(s[i].day) + ': ' + (key === 'gross' ? brl(vals[i]) : A.plural(vals[i], 'pedido pago', 'pedidos pagos')) +
          '; dia equivalente do período anterior: ' + (key === 'gross' ? brl(prev[i]) : num(prev[i])) + '.';
      };
      const hide = () => { cursor.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true; };
      svg.addEventListener('pointermove', e => {
        const r = svg.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width * W;
        show(Math.max(0, Math.min(n - 1, Math.round((px - L) / ((W - L - R) / Math.max(1, n - 1))))));
      });
      svg.addEventListener('pointerleave', hide);
      box.onkeydown = e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(Math.max(0, Math.min(n - 1, (focus < 0 ? n - 1 : focus) + (e.key === 'ArrowRight' ? 1 : -1)))); }
        if (e.key === 'Escape') hide();
      };
      box.onblur = hide;
      const total = vals.reduce((a, b) => a + b, 0), totalPrev = prev.reduce((a, b) => a + b, 0);
      box.setAttribute('aria-label', 'Gráfico de ' + (key === 'gross' ? 'vendas em reais' : 'pedidos pagos') + ' por dia nos últimos ' + n + ' dias: total ' +
        (key === 'gross' ? brl(total) : num(total)) + ', período anterior ' + (key === 'gross' ? brl(totalPrev) : num(totalPrev)) + '. Use as setas para percorrer os dias.');
      A.fill(box, svg, tip);
      wrap.querySelector('.chart-empty')?.remove();
      if (!total) box.after(h('p', { class: 'muted chart-empty' }, 'Nenhum pedido pago nos últimos ' + n + ' dias.'));
    }
    metricSel.onchange = () => { dash.metric = metricSel.value; draw(); };
    const first = d.series[0], last = d.series.at(-1);
    wrap.append(h('div', { class: 'card-head' }, h('h2', { id: 'chartTitle' }, 'Vendas por dia'), h('span', { 'data-filter': '' }, metricSel)),
      h('p', { class: 'chart-legend' }, h('span', {}, h('i'), label(first.day) + ' – ' + label(last.day)), h('span', {}, h('i', { class: 'prev' }), label(first.previousDay) + ' – ' + label(last.previousDay))),
      box, live);
    draw();
    return wrap;
  }
  const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function label(day) { const [, m, dd] = day.split('-'); return Number(dd) + ' ' + MONTHS[Number(m) - 1]; }
  function niceMax(v) { const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }

  // ======================= 02 Alunos e matrículas =======================
  const people = { q: '', situacao: 'todos', page: 1, ordem: 'acesso', data: null, key: '', selected: '', seq: 0, dseq: 0 };
  let catalogCache = null;
  async function catalog() { if (!catalogCache) catalogCache = (await req('admin/catalog')).items; return catalogCache; }
  A.screen('alunos', { el: 'telaAlunos', open: (route, root) => peopleScreen(route, root), clear() { people.data = null; people.key = ''; catalogCache = null; } });
  const STATUS = { ativo: ['Ativo', 'ok'], pendente: ['Pendente', 'warn'], suspenso: ['Suspenso', 'danger'], bloqueado: ['Bloqueado', 'danger'], excluido: ['Conta excluída', 'off'] };
  function peopleScreen(route, root) {
    const q = route.query;
    if (q.get('situacao')) people.situacao = q.get('situacao');
    S().lead('Busque um aluno, confira o histórico e gerencie o acesso de cada matrícula sem alterar as demais.');
    const csv = () => 'admin/people.csv?' + new URLSearchParams({ q: people.q, situacao: people.situacao, ordem: people.ordem });
    const exp = h('a', { class: 'btn', href: '/api/v1/' + csv(), download: 'nexo-alunos.csv', title: 'Arquivo CSV no formato anterior' }, ic('download', 'icon sm'), 'CSV rápido');
    // "Exportar" abre a Central de Relatórios com a busca, a situação e a ordem em uso nesta tela (passadas em memória, sem ir para o endereço).
    const central = globalThis.nexoRelatorios?.shortcut('Exportar', () => ({ tables: ['alunos'], date: { preset: 'tudo' }, search: (people.searchInput?.value ?? people.q).trim(), origin: 'Alunos',
      filters: { ativo: { situacao: ['Ativo'] }, pendente: { situacao: ['Pendente'] }, suspenso: { situacao: ['Suspenso'] } }[people.situacao] || {},
      order: people.ordem === 'acesso' ? { by: 'ultimo_acesso', dir: 'desc' } : null }), 'btn');
    S().actions(central, exp, A.can('alunos', 'criar') ? btn('Novo aluno', { icon: 'user', on: () => newStudent() }) : null,
      A.can('alunos', 'criar') ? btn('Nova matrícula', { icon: 'plus', cls: 'btn-primary', on: () => newEnrollment(route.item) }) : null);
    people.exportLink = exp; people.csv = csv;
    if (!root.querySelector('.people-layout') || !people.data) buildPeople(root);
    const key = JSON.stringify([people.q, people.situacao, people.page, people.ordem]);
    people.selected = /^[0-9a-f-]{36}$/.test(route.item) ? route.item : '';
    if (key !== people.key || !people.data) void loadPeople(root); else { markSelected(root); void personDetail(root); }
  }
  function buildPeople(root) {
    const search = h('input', { type: 'search', placeholder: 'Nome, e-mail ou matrícula', 'aria-label': 'Buscar aluno por nome, e-mail ou matrícula', value: people.q });
    search.addEventListener('input', A.debounce(() => { people.q = search.value.trim(); people.page = 1; void loadPeople(root); }, 350));
    people.searchInput = search;
    const order = h('select', { 'aria-label': 'Ordenar alunos' }, [['acesso', 'Último acesso'], ['nome', 'Nome'], ['cadastro', 'Cadastro mais recente']].map(([v, t]) => h('option', { value: v, selected: people.ordem === v }, 'Ordenar: ' + t)));
    order.onchange = () => { people.ordem = order.value; people.page = 1; void loadPeople(root); };
    A.fill(root, h('div', { class: 'toolbar', 'data-filter': '' }, h('div', { class: 'people-chips' }),
      h('div', { class: 'tools' }, h('label', { class: 'search-field' }, ic('search', 'icon sm'), search), order)),
      h('div', { class: 'split people-layout' }, h('section', { class: 'card flush people-table', 'aria-label': 'Alunos' }, A.loading(6)),
        h('aside', { class: 'card detail person-detail', 'aria-label': 'Cadastro do aluno' }, A.stateBox('empty', 'Selecione um aluno para ver o cadastro, as matrículas e o histórico.'))));
  }
  async function loadPeople(root) {
    const seq = ++people.seq;
    const tableBox = root.querySelector('.people-table');
    people.exportLink.href = '/api/v1/' + people.csv();
    const params = new URLSearchParams({ q: people.q, situacao: people.situacao, pagina: people.page, ordem: people.ordem });
    try {
      const d = await req('admin/people?' + params);
      if (seq !== people.seq) return;
      people.data = d; people.key = JSON.stringify([people.q, people.situacao, people.page, people.ordem]);
      A.fill(root.querySelector('.people-chips'), A.chips([{ key: 'todos', label: 'Todos', count: d.counts.todos }, { key: 'ativos', label: 'Ativos', count: d.counts.ativos },
        { key: 'pendentes', label: 'Pendentes', count: d.counts.pendentes }, { key: 'suspensos', label: 'Suspensos', count: d.counts.suspensos },
        { key: 'bloqueados', label: 'Bloqueados', count: d.counts.bloqueados ?? 0 }], people.situacao,
        k => { people.situacao = k; people.page = 1; void loadPeople(root); }, 'Situação do cadastro'));
      const rows = d.items.map(p => {
        const [label, kind] = STATUS[p.status];
        const tr = h('tr', { tabindex: '0', dataset: { id: p.id }, 'aria-selected': String(p.id === people.selected) },
          h('td', {}, h('div', { class: 'who' }, A.avatar(p.name), h('span', {}, h('strong', {}, p.name), h('small', {}, p.email)))),
          h('td', { class: 'num opt' }, num(p.enrollments)), h('td', { class: 'opt' }, p.lastAccess ? when(p.lastAccess) : 'Aguardando'),
          h('td', {}, badge(label, kind)), h('td', { class: 'row-go' }, ic('chevron-right', 'icon sm')));
        const pick = () => go('alunos/' + p.id + (people.situacao !== 'todos' ? '?situacao=' + people.situacao : ''));
        tr.onclick = pick;
        tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
        return tr;
      });
      const first = (d.page - 1) * 8 + 1;
      A.fill(tableBox, h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Alunos. Selecione uma linha para abrir o cadastro.'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Aluno'), h('th', { scope: 'col', class: 'num opt' }, 'Matrículas'), h('th', { scope: 'col', class: 'opt' }, 'Último acesso'),
          h('th', { scope: 'col' }, 'Cadastro'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Abrir')))),
        h('tbody', {}, rows))),
        d.items.length ? null : A.stateBox('empty', people.q ? 'Nenhum aluno encontrado para "' + people.q + '".' : 'Nenhum aluno nesta situação.'),
        h('div', { class: 'table-foot' }, h('span', {}, d.total ? first + '–' + (first + d.items.length - 1) + ' de ' + A.plural(d.total, 'aluno', 'alunos') : '0 alunos'),
          d.pages > 1 ? A.pager(d.page, d.pages, p => { people.page = p; void loadPeople(root); }) : null));
      if (!people.selected && d.items[0] && matchMedia('(min-width: 1101px)').matches) people.selected = d.items[0].id;
      markSelected(root);
      void personDetail(root);
    } catch (e) { if (seq === people.seq) A.fill(tableBox, A.failure(e, () => loadPeople(root))); }
  }
  function markSelected(root) { for (const tr of root.querySelectorAll('.people-table tbody tr')) tr.setAttribute('aria-selected', String(tr.dataset.id === people.selected)); }
  async function personDetail(root, focusAfter) {
    const box = root.querySelector('.person-detail');
    if (!people.selected) { A.fill(box, A.stateBox('empty', 'Selecione um aluno para ver o cadastro, as matrículas e o histórico.')); return; }
    const seq = ++people.dseq, id = people.selected;
    if (box.dataset.id !== id) A.fill(box, A.loading(8));
    box.dataset.id = id;
    let d;
    try { d = await req('admin/people/' + id); } catch (e) { if (seq === people.dseq) A.fill(box, A.failure(e, () => personDetail(root))); return; }
    if (seq !== people.dseq) return;
    const p = d.person, deleted = p.block?.kind === 'exclusao', blocked = !!p.block && !deleted;
    const edit = A.can('alunos', 'editar') && !deleted, create = A.can('alunos', 'criar') && !deleted, remove = A.can('alunos', 'excluir') && !deleted;
    const refresh = async msg => { if (msg) A.toast(msg); await personDetail(root); void loadPeople(root); };
    const head = h('div', { class: 'card-head' }, h('p', { class: 'detail-label' }, 'Cadastro do aluno'), A.menu([
      { label: 'Encerrar sessões em todos os aparelhos', icon: 'logout', hidden: !edit, onClick: async () => {
        if (!await A.dialog({ title: 'Encerrar sessões de ' + p.name + '?', body: [h('p', { class: 'muted', text: 'O aluno precisará entrar de novo com senha e código em todos os aparelhos.' })], confirm: 'Encerrar sessões', danger: true })) return;
        try { const r = await req('admin/students/sessions', { userId: p.id }); A.toast('Sessões encerradas: ' + r.revoked + '.'); } catch (e) { A.toast(e.message, 'error'); }
      } },
      { label: blocked ? 'Desbloquear conta' : 'Bloquear conta', icon: blocked ? 'unlock' : 'ban', hidden: !edit, onClick: () => blocked
        ? A.reason({ title: 'Desbloquear a conta de ' + p.name + '?', danger: false, confirm: 'Desbloquear conta', label: 'Motivo do desbloqueio',
          text: 'O aluno volta a entrar com a senha e o código, com os cursos e o progresso como estavam.',
          onConfirm: async r => { await req('admin/people/' + p.id + '/desbloquear', { reason: r }); await refresh('Conta desbloqueada.'); } })
        : A.reason({ title: 'Bloquear a conta de ' + p.name + '?', confirm: 'Bloquear conta', label: 'Motivo do bloqueio',
          text: 'O aluno não consegue entrar (nem com a senha certa) e as sessões abertas são encerradas. Cursos, progresso, pedidos e certificados ficam guardados.',
          onConfirm: async r => { await req('admin/people/' + p.id + '/bloquear', { reason: r }); await refresh('Conta bloqueada. As sessões abertas foram encerradas.'); } }) },
      { label: 'Excluir conta', icon: 'trash', hidden: !remove, onClick: () => removeAccount(p, refresh) },
      { label: 'Ver pedidos do aluno', icon: 'receipt', href: '#vendas?q=' + encodeURIComponent(p.email), hidden: !A.can('vendas', 'consultar') || deleted }
    ], { label: 'Mais ações do cadastro' }));
    const buttons = h('div', { class: 'btn-row' },
      edit ? btn('Editar cadastro', { icon: 'pencil', on: () => editPerson(p, refresh) }) : null,
      edit && !blocked ? btn('Reenviar acesso', { icon: 'send', on: async ev => {
        const b = ev.currentTarget; b.disabled = true;
        try { await req('admin/people/' + p.id + '/resend', {}); A.toast('Instruções de acesso enviadas para ' + p.email + '.'); }
        catch (e) { A.toast(e.message, 'error'); } finally { b.disabled = false; }
      } }) : null);
    const facts = h('dl', { class: 'facts' }, [['ID do aluno', p.code], ['Cadastro', p.createdAt ? A.date(p.createdAt) : 'Sem senha criada'], ['E-mail', p.verified ? 'Confirmado' : 'Aguardando confirmação'],
      ['CPF', p.cpf || 'Não informado'], ['Último acesso', p.lastAccess ? when(p.lastAccess) : 'Nenhum'],
      ...(p.block ? [['Situação da conta', (deleted ? 'Excluída em ' : 'Bloqueada em ') + A.date(p.block.at) + ' · ' + p.block.reason]] : [])].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))));
    const notice = p.block ? h('p', { class: 'enroll-line', role: 'status' }, ic(deleted ? 'trash' : 'ban', 'icon sm'),
      deleted ? 'Conta excluída a pedido do titular: dados de contato e identificação apagados. Pedidos e certificados seguem registrados.'
        : 'Conta bloqueada: o aluno não consegue entrar até o desbloqueio.') : null;
    const enrollList = h('div', { class: 'list-plain' });
    for (const e of d.enrollments) {
      const held = !!e.hold;
      enrollList.append(h('div', { class: 'enroll' + (held ? ' held' : '') },
        h('div', { class: 'mini-course' }, A.thumb(e.slug), h('div', {}, h('strong', {}, e.title),
          h('small', {}, held ? 'Acesso suspenso: ' + e.hold.reason : e.total ? e.lessonsDone + ' de ' + e.total + ' aulas · ' + e.percent + '%' : 'Sem aulas publicadas'),
          h('span', { class: 'progress', 'aria-hidden': 'true' }, h('span', { style: 'width:' + e.percent + '%' })))),
        e.certificate ? h('p', { class: 'enroll-line' }, ic('award', 'icon sm'), 'Certificado ' + e.certificate) : null,
        edit ? h('div', { class: 'btn-row' }, held ? btn('Liberar acesso', { icon: 'unlock', cls: 'small', on: async () => {
          try { await req('admin/enrollments/' + e.id + '/release', {}); await refresh('Acesso a ' + e.title + ' liberado. As demais matrículas não mudaram.'); } catch (x) { A.toast(x.message, 'error'); }
        } }) : btn('Suspender acesso', { icon: 'lock', cls: 'small ghost', on: () => A.reason({ title: 'Suspender ' + e.title + '?', min: 3,
          text: 'Só esta matrícula fica suspensa; o aluno continua com acesso aos outros cursos. O progresso é preservado.', confirm: 'Suspender acesso',
          onConfirm: async r => { await req('admin/enrollments/' + e.id + '/hold', { reason: r }); await refresh('Matrícula suspensa. As demais continuam liberadas.'); } }) }),
          remove ? btn('Remover curso', { icon: 'trash', cls: 'small ghost danger', on: () => A.reason({ title: 'Remover ' + e.title + ' da conta de ' + p.name + '?', confirm: 'Remover curso', label: 'Motivo da remoção',
            text: 'O curso sai da Área do Aluno. O progresso fica guardado e volta se o curso for liberado de novo. O pedido e o pagamento continuam registrados; para devolver o valor, use o estorno em Vendas.',
            onConfirm: async r => { await req('admin/enrollments/' + e.id + '/remove', { reason: r }); await refresh(e.title + ' removido da conta. As demais matrículas não mudaram.'); } }) }) : null) : null));
    }
    for (const pnd of d.pending) {
      enrollList.append(h('div', { class: 'enroll pending' }, h('div', { class: 'mini-course' }, A.thumb(pnd.slug), h('div', {}, h('strong', {}, pnd.title || 'Curso do pedido'),
        h('small', { class: 'ref' }, 'Acesso pendente'))),
        h('p', { class: 'enroll-line' }, ic('check-circle', 'icon sm'), 'Pedido ', A.can('vendas', 'consultar') ? h('a', { href: '#vendas/' + pnd.orderId }, '#' + pnd.reference) : '#' + pnd.reference,
          ' pago via ' + (/pix/i.test(pnd.provider) ? 'Pix' : pnd.provider) + ' em ' + when(pnd.paidAt)),
        edit ? btn('Liberar acesso', { icon: 'unlock', cls: 'btn-primary', on: async ev => {
          ev.currentTarget.disabled = true;
          try { const r = await req('admin/people/' + p.id + '/grant', { orderId: pnd.orderId, versionId: pnd.versionId });
            await refresh(r.created ? 'Acesso liberado. O curso aparece uma única vez na Área do Aluno.' : 'O aluno já tinha esta matrícula; nada foi duplicado.'); }
          catch (x) { A.toast(x.message, 'error'); ev.currentTarget.disabled = false; }
        } }) : null));
    }
    if (!d.enrollments.length && !d.pending.length) enrollList.append(A.stateBox('empty', 'Nenhuma matrícula ainda.'));
    const certBox = studentCertificates(p, d, refresh);
    const hist = h('ul', { class: 'history-list', hidden: true }, d.history.length ? d.history.map(x => h('li', {}, h('span', {}, A.actionText(x.action), h('small', {}, ' · ' + (x.actor || 'Sistema'))),
      h('small', {}, when(x.at)))) : h('li', {}, h('span', { class: 'muted' }, 'Nenhum registro de acesso alterado pela equipe.')));
    const histBtn = h('button', { type: 'button', class: 'link-btn', 'aria-expanded': 'false' }, ic('history', 'icon sm'), 'Ver histórico de acessos', ic('chevron-right', 'icon sm'));
    histBtn.onclick = () => { hist.hidden = !hist.hidden; histBtn.setAttribute('aria-expanded', String(!hist.hidden)); };
    A.fill(box, head, h('div', { class: 'detail-person' }, A.avatar(p.name, 'lg'), h('div', {}, h('h3', { tabindex: '-1', class: 'person-name' }, p.name), h('small', {}, p.email))),
      notice, buttons, facts, h('div', { class: 'card-head' }, h('h3', {}, 'Matrículas'), create ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Nova matrícula para ' + p.name, on: { click: () => newEnrollment(p.id, p) } }, ic('plus')) : null),
      enrollList, certBox, h('div', {}, histBtn, hist));
    if (focusAfter) box.querySelector('.person-name')?.focus();
  }
  // Cadastro completo: nome do certificado, e-mail de entrada e CPF, com o motivo (por exemplo, o pedido do aluno no chamado).
  function editPerson(p, refresh) {
    const name = h('input', { name: 'name', value: p.hasPassword ? p.name : '', maxLength: 80, autocomplete: 'off', disabled: !p.hasPassword, placeholder: p.hasPassword ? '' : 'Definido pelo aluno ao criar a conta' });
    const email = h('input', { name: 'email', type: 'email', value: p.email, maxLength: 254, required: true, autocomplete: 'off', spellcheck: false });
    const cpf = h('input', { name: 'cpf', inputmode: 'numeric', maxLength: 14, autocomplete: 'off', placeholder: p.cpf || '000.000.000-00' });
    cpf.addEventListener('input', () => { const d = cpf.value.replace(/\D/g, '').slice(0, 11); cpf.value = d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2'); });
    const why = h('textarea', { name: 'reason', rows: 2, maxLength: 300, required: true, placeholder: 'Ex.: pedido do aluno no chamado #123' });
    return A.dialog({ title: 'Editar cadastro de ' + p.name, confirm: 'Salvar alterações', body: [
      A.field('Nome completo (usado no certificado)', name), A.field('E-mail de entrada', email, 'Ao trocar o e-mail, as sessões abertas são encerradas e o próximo código de entrada vai para o endereço novo.'),
      A.field('CPF', cpf, p.cpf ? 'CPF atual: ' + p.cpf + '. Deixe em branco para manter.' : 'Usado no certificado.'), A.field('Motivo da alteração', why),
      h('p', { class: 'muted', text: 'Certificados já emitidos guardam os dados da emissão. Para um documento com os dados novos, use Reemitir em Certificados.' })],
      onConfirm: async () => {
        const body = { reason: why.value.trim(), email: email.value.trim() };
        if (p.hasPassword) body.name = name.value;
        if (cpf.value.trim()) body.cpf = cpf.value.trim();
        const r = await req('admin/people/' + p.id, body);
        const said = { name: 'nome', email: 'e-mail', cpf: 'CPF' };
        await refresh(!r.changed ? 'Nada mudou.' : 'Cadastro atualizado (' + r.fields.map(f => said[f]).join(', ') + ').' + (r.sessionsEnded ? ' As sessões abertas foram encerradas.' : '') +
          (r.issued ? ' ' + A.plural(r.issued, 'certificado emitido', 'certificados emitidos') + ' com os dados completos.' : ''));
      } });
  }
  // Exclusão da conta (pedido do titular): confirmação com o e-mail atual; não pode ser desfeita.
  function removeAccount(p, refresh) {
    const why = h('textarea', { name: 'reason', rows: 2, maxLength: 300, required: true, placeholder: 'Ex.: pedido do titular no chamado #123 (LGPD)' });
    const confirm = h('input', { name: 'confirm', type: 'email', autocomplete: 'off', spellcheck: false, placeholder: p.email });
    return A.dialog({ title: 'Excluir a conta de ' + p.name + '?', confirm: 'Excluir conta definitivamente', danger: true, body: [
      h('p', { class: 'muted', text: 'Apaga o e-mail, o nome, o CPF e a senha do cadastro e bloqueia a conta para sempre. Pedidos pagos e certificados emitidos continuam registrados (obrigação fiscal e verificação pública). As avaliações publicadas saem do site. Não é possível desfazer.' }),
      A.field('Motivo da exclusão', why), A.field('Para confirmar, digite o e-mail atual do aluno', confirm)],
      onConfirm: async () => {
        await req('admin/people/' + p.id + '/excluir', { reason: why.value.trim(), confirm: confirm.value.trim() });
        await refresh('Conta excluída. Os dados de contato e de identificação foram apagados.');
      } });
  }
  // Novo aluno: o cadastro nasce com o e-mail (o aluno cria a senha em "Criar conta", com o mesmo e-mail), o CPF e um curso opcionais.
  async function newStudent() {
    let courses = [];
    try { courses = (await catalog()).filter(c => c.versionLink); } catch { courses = []; }
    const email = h('input', { name: 'email', type: 'email', required: true, maxLength: 254, autocomplete: 'off', spellcheck: false });
    const cpf = h('input', { name: 'cpf', inputmode: 'numeric', maxLength: 14, autocomplete: 'off', placeholder: '000.000.000-00' });
    const course = h('select', { name: 'course' }, h('option', { value: '' }, 'Sem curso por enquanto'), courses.map(c => h('option', { value: c.versionLink }, c.title)));
    const why = h('textarea', { name: 'reason', rows: 2, maxLength: 300, required: true, placeholder: 'Ex.: matrícula combinada com a empresa (contrato 12)' });
    await A.dialog({ title: 'Novo aluno', confirm: 'Criar cadastro', body: [A.field('E-mail do aluno', email, 'O aluno cria a senha em "Criar conta", com este e-mail, e já encontra o curso liberado.'),
      A.field('CPF (opcional)', cpf), A.field('Curso (opcional)', course), A.field('Motivo', why)],
      onConfirm: async () => {
        const body = { email: email.value.trim(), reason: why.value.trim() };
        if (cpf.value.trim()) body.cpf = cpf.value.trim();
        if (course.value) body.versionId = course.value;
        const r = await req('admin/people', body);
        A.toast('Cadastro criado' + (r.enrollment ? ' com o curso liberado' : '') + '. Use "Reenviar acesso" para mandar as instruções por e-mail.');
        people.selected = r.id; people.q = body.email; if (people.searchInput) people.searchInput.value = body.email;
        go('alunos/' + r.id);
        void loadPeople(document.getElementById('telaAlunos'));
      } });
  }
  // Certificados no cadastro do aluno: baixar o PDF (pedido por chamado) e emitir o que ainda falta.
  function studentCertificates(p, d, refresh) {
    const issueRight = A.can('certificados', 'criar') && p.block?.kind !== 'exclusao' && !p.block;
    const list = h('div', { class: 'list-plain' });
    const files = id => [h('a', { class: 'btn small ghost', href: '/api/v1/admin/certificates/' + id + '/pdf?ver=1', target: '_blank', rel: 'noopener' }, ic('eye', 'icon sm'), 'Visualizar'),
      h('a', { class: 'btn small', href: '/api/v1/admin/certificates/' + id + '/pdf', download: '' }, ic('download', 'icon sm'), 'Baixar PDF')];
    for (const c of [...(d.certificates || []).map(c => ({ ...c, trail: false })), ...(d.trailCertificates || []).map(c => ({ ...c, trail: true }))]) {
      list.append(h('div', { class: 'enroll' + (c.revokedAt ? ' held' : '') }, h('div', {}, h('strong', {}, (c.trail ? 'Trilha ' : '') + c.title),
        h('small', {}, 'Código ' + c.code + ' · emitido em ' + A.date(c.issuedAt) + (c.revokedAt ? ' · revogado' : ''))), h('div', { class: 'btn-row' }, files(c.id))));
    }
    for (const a of d.approvals || []) {
      list.append(h('div', { class: 'enroll pending' }, h('div', {}, h('strong', {}, a.title), h('small', {}, 'Aprovado na avaliação final (' + a.percent + '%) · certificado ainda não emitido')),
        issueRight ? btn('Emitir certificado', { icon: 'award', cls: 'small btn-primary', on: () => issueFor(a, p, refresh) }) : null));
    }
    if (!list.childElementCount) list.append(A.stateBox('empty', 'Nenhum certificado nem aprovação aguardando emissão.'));
    return h('div', {}, h('div', { class: 'card-head' }, h('h3', {}, 'Certificados')), list);
  }
  async function issueFor(a, p, refresh) {
    try {
      const r = await req('admin/certificates/issue', { attempts: [a.attemptId] });
      const one = r.results[0];
      if (one.issued) { await refresh('Certificado ' + one.code + ' emitido. O aluno recebe o aviso por e-mail.'); return; }
      if (one.pending === 'progress' && A.can('certificados', 'editar')) {
        A.reason({ title: 'Emitir o certificado de ' + a.title + ' com justificativa?', danger: false, min: 10, confirm: 'Emitir com justificativa', label: 'Justificativa da emissão',
          text: p.name + ' foi aprovado na avaliação final, mas ainda não concluiu todas as etapas do curso (aulas, atividades ou questionários). Emita só com a comprovação do estudo (por exemplo, aulas feitas na plataforma anterior); a justificativa fica no histórico.',
          onConfirm: async reason => {
            const w = await req('admin/certificates/issue', { attempts: [a.attemptId], waive: 'progress', reason });
            if (!w.results[0].issued) throw Error(w.results[0].reason);
            await refresh('Certificado ' + w.results[0].code + ' emitido com justificativa.');
          } });
        return;
      }
      A.toast('Não emitido: ' + one.reason + (one.pending === 'profile' ? '. Complete o nome e o CPF em Editar cadastro.' : '.'), 'error');
    } catch (e) { A.toast(e.message, 'error'); }
  }
  async function newEnrollment(personId, person) {
    let courses;
    try { courses = (await catalog()).filter(c => c.versionLink); } catch (e) { A.toast(e.message, 'error'); return; }
    const who = h('input', { type: 'email', name: 'email', placeholder: 'E-mail do aluno', autocomplete: 'off', value: person?.email || '' });
    const course = h('select', { name: 'course' }, h('option', { value: '' }, 'Escolha o curso'), courses.map(c => h('option', { value: c.versionLink }, c.title)));
    const why = h('textarea', { name: 'reason', rows: 2, maxLength: 300, placeholder: 'Ex.: cortesia aprovada pela coordenação' });
    await A.dialog({ title: 'Nova matrícula', confirm: 'Criar matrícula', body: [person ? h('p', {}, 'Aluno: ', h('strong', {}, person.name), ' · ' + person.email) : A.field('Aluno (e-mail cadastrado)', who),
      A.field('Curso', course), A.field('Motivo da matrícula manual', why, 'Para liberar um pedido pago, use "Liberar acesso" no cadastro do aluno.')],
      onConfirm: async () => {
        let id = personId;
        if (!person) {
          const email = who.value.trim().toLowerCase();
          if (!email) throw Error('Informe o e-mail do aluno.');
          const found = (await req('admin/people?q=' + encodeURIComponent(email))).items.find(i => i.email === email);
          if (!found) throw Error('Nenhum aluno com este e-mail.');
          id = found.id;
        }
        if (!course.value) throw Error('Escolha o curso.');
        const r = await req('admin/people/' + id + '/enrollments', { versionId: course.value, reason: why.value });
        A.toast(r.created ? 'Matrícula criada e registrada no histórico.' : 'O aluno já tinha este curso; nada foi duplicado.');
        people.selected = id; go('alunos/' + id);
        const root = document.getElementById('telaAlunos');
        void loadPeople(root);
      } });
  }

  // ======================= 07 Vendas e pedidos =======================
  const sales = { q: '', status: '', days: 30, metodo: '', page: 1, selected: '', seq: 0, dseq: 0, key: '' };
  const ORDER_STATE = { pago: ['Pago', 'ok'], pendente: ['Pendente', 'warn'], 'estorno solicitado': ['Estorno solicitado', 'info'], estornado: ['Estornado', 'danger'],
    'estorno parcial': ['Estorno parcial', 'danger'], cancelado: ['Cancelado', 'off'] };
  A.screen('vendas', { el: 'telaVendas', open: (route, root) => salesScreen(route, root), clear() { sales.key = ''; } });
  function salesScreen(route, root) {
    const q = route.query;
    if (q.has('status')) sales.status = q.get('status');
    if (q.has('dias') && [7, 30, 90, 365].includes(Number(q.get('dias')))) sales.days = Number(q.get('dias'));
    if (q.has('q')) sales.q = q.get('q');
    S().lead('Localize o pagamento, confira o desconto e abra a matrícula vinculada.');
    const period = h('select', { 'aria-label': 'Período dos pedidos' }, [[7, 'Últimos 7 dias'], [30, 'Últimos 30 dias'], [90, 'Últimos 90 dias'], [365, 'Últimos 12 meses']].map(([v, t]) => h('option', { value: v, selected: v === sales.days }, t)));
    period.onchange = () => { sales.days = Number(period.value); sales.page = 1; void loadSales(root); };
    const exp = h('a', { class: 'btn', download: 'nexo-vendas-pedidos.csv', title: 'Arquivo CSV no formato anterior' }, ic('download', 'icon sm'), 'CSV rápido');
    sales.exportLink = exp;
    // "Exportar" abre a Central de Relatórios com o período, a situação, o método e a busca desta tela.
    const SALES_FILTER = { pago: { situacao: ['Pago'], devolucao: ['Nenhuma'] }, pendente: { situacao: ['Pendente'] }, cancelado: { situacao: ['Cancelado', 'Expirado'] },
      estorno: { devolucao: ['Parcial', 'Em análise'] }, estornado: { devolucao: ['Integral'] } };
    const central = globalThis.nexoRelatorios?.shortcut('Exportar', () => ({ tables: ['pedidos'], date: { ref: 'criacao', preset: sales.days + 'd' }, search: (sales.searchInput?.value ?? sales.q).trim(), origin: 'Vendas',
      filters: { ...(SALES_FILTER[sales.status] || {}), ...(sales.metodo === 'pix' ? { metodo: ['Pix'] } : {}) } }));
    S().actions(h('span', { 'data-filter': '' }, period), central, exp);
    sales.selected = /^[0-9a-f-]{36}$/.test(route.item) ? route.item : '';
    const key = JSON.stringify([sales.q, sales.status, sales.days, sales.metodo, sales.page]);
    if (!root.querySelector('.sales-layout')) buildSales(root);
    if (key !== sales.key) void loadSales(root); else { markOrder(root); void orderDetail(root); }
  }
  function buildSales(root) {
    const search = h('input', { type: 'search', placeholder: 'Pedido ou aluno', 'aria-label': 'Buscar pedido por número, nome ou e-mail', value: sales.q });
    search.addEventListener('input', A.debounce(() => { sales.q = search.value.trim(); sales.page = 1; void loadSales(root); }, 350));
    sales.searchInput = search;
    const status = h('select', { 'aria-label': 'Situação do pedido' }, [['', 'Status: todos'], ['pago', 'Pago'], ['pendente', 'Pendente'], ['estorno', 'Estorno (solicitado ou feito)'], ['estornado', 'Estornado'], ['cancelado', 'Cancelado']]
      .map(([v, t]) => h('option', { value: v, selected: sales.status === v }, t)));
    status.onchange = () => { sales.status = status.value; sales.page = 1; void loadSales(root); };
    const method = h('select', { 'aria-label': 'Método de pagamento' }, [['', 'Método: todos'], ['pix', 'Pix']].map(([v, t]) => h('option', { value: v, selected: sales.metodo === v }, t)));
    method.onchange = () => { sales.metodo = method.value; sales.page = 1; void loadSales(root); };
    A.fill(root, h('section', { class: 'kpis sales-kpis', 'aria-label': 'Totais do período' }, A.loading(2)),
      h('div', { class: 'split sales-layout' }, h('section', { class: 'card flush', 'aria-labelledby': 'ordersTitle' },
        h('div', { class: 'card-head', 'data-filter': '' }, h('h2', { id: 'ordersTitle' }, 'Pedidos'), h('div', { class: 'tools' }, h('label', { class: 'search-field' }, ic('search', 'icon sm'), search), status, method)),
        h('div', { class: 'orders-table' }, A.loading(6))),
        h('aside', { class: 'card detail order-detail', 'aria-label': 'Detalhe do pedido' }, A.stateBox('empty', 'Selecione um pedido para ver valores, matrícula e ações.'))));
  }
  async function loadSales(root) {
    const seq = ++sales.seq;
    const params = new URLSearchParams({ q: sales.q, status: sales.status, dias: sales.days, metodo: sales.metodo, pagina: sales.page });
    sales.exportLink.href = '/api/v1/admin/orders/list.csv?' + params;
    const box = root.querySelector('.orders-table');
    try {
      const d = await req('admin/orders/list?' + params);
      if (seq !== sales.seq) return;
      sales.key = JSON.stringify([sales.q, sales.status, sales.days, sales.metodo, sales.page]);
      const t = d.totals;
      const kpi = (icon, tone, value, label) => h('div', { class: 'kpi' }, h('span', { class: 'kpi-icon', dataset: { tone } }, ic(icon)), h('div', {}, h('strong', {}, value), h('small', {}, label)));
      A.fill(root.querySelector('.sales-kpis'), kpi('wallet', 'accent', brl(t.gross), 'Vendas brutas'), kpi('check-circle', 'ok', num(t.paid), 'Pedidos pagos'),
        kpi('clock', 'warn', num(t.waiting), 'Aguardando pagamento'), kpi('rotate-ccw', 'danger', num(t.refunds), 'Estornos solicitados'));
      const rows = d.items.map(o => {
        const [label, kind] = ORDER_STATE[o.state] || [o.state, 'off'];
        const tr = h('tr', { tabindex: '0', dataset: { id: o.id }, 'aria-selected': String(o.id === sales.selected) },
          h('td', {}, h('span', { class: 'ref' }, '#' + o.reference)), h('td', {}, o.name || o.email), h('td', { class: 'opt' }, when(o.paidAt || o.createdAt)),
          h('td', { class: 'opt' }, o.method), h('td', { class: 'num' }, h('strong', {}, brl(o.amountCents))), h('td', {}, badge(label, kind)), h('td', { class: 'row-go' }, ic('chevron-right', 'icon sm')));
        const pick = () => go('vendas/' + o.id);
        tr.onclick = pick;
        tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } };
        return tr;
      });
      const first = (d.page - 1) * 10 + 1;
      A.fill(box, h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Pedidos do período. Selecione uma linha para abrir o pedido.'),
        h('thead', {}, h('tr', {}, ['Pedido', 'Aluno', ['Data', 'opt'], ['Método', 'opt'], ['Valor', 'num'], 'Status'].map(c => h('th', { scope: 'col', class: Array.isArray(c) ? c[1] : '' }, Array.isArray(c) ? c[0] : c)),
          h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Abrir')))), h('tbody', {}, rows))),
        d.items.length ? null : A.stateBox('empty', 'Nenhum pedido com estes filtros nos últimos ' + d.days + ' dias.'),
        h('div', { class: 'table-foot' }, h('span', {}, d.total ? first + '–' + (first + d.items.length - 1) + ' de ' + A.plural(d.total, 'pedido', 'pedidos') : '0 pedidos'),
          d.pages > 1 ? A.pager(d.page, d.pages, p => { sales.page = p; void loadSales(root); }) : null));
      if (!sales.selected && d.items[0] && matchMedia('(min-width: 1101px)').matches) sales.selected = d.items[0].id;
      markOrder(root);
      void orderDetail(root);
    } catch (e) { if (seq === sales.seq) A.fill(box, A.failure(e, () => loadSales(root))); }
  }
  function markOrder(root) { for (const tr of root.querySelectorAll('.orders-table tbody tr')) tr.setAttribute('aria-selected', String(tr.dataset.id === sales.selected)); }
  async function orderDetail(root) {
    const box = root.querySelector('.order-detail');
    if (!sales.selected) { A.fill(box, A.stateBox('empty', 'Selecione um pedido para ver valores, matrícula e ações.')); return; }
    const seq = ++sales.dseq, id = sales.selected;
    if (box.dataset.id !== id) A.fill(box, A.loading(8));
    box.dataset.id = id;
    let d;
    try { d = await req('admin/orders/' + id); } catch (e) { if (seq === sales.dseq) A.fill(box, A.failure(e, () => orderDetail(root))); return; }
    if (seq !== sales.dseq) return;
    const o = d.order, [label, kind] = ORDER_STATE[o.state] || [o.state, 'off'];
    const paid = o.status === 'confirmed', openReq = d.refunds.find(r => r.status === 'requested');
    const reload = async msg => { if (msg) A.toast(msg); await orderDetail(root); void loadSales(root); };
    const items = d.items.map(i => h('div', { class: 'mini-course' }, A.thumb(i.slug), h('div', {}, h('strong', {}, i.title),
      h('small', { class: i.enrollmentId ? '' : 'ref' }, i.enrollmentId ? (i.held ? 'Acesso suspenso' : 'Acesso liberado') : paid ? 'Acesso pendente' : 'Sem matrícula (pedido não pago)'))));
    const facts = h('dl', { class: 'facts' }, [['Pagamento', o.method], ['Preço do curso', brl(o.priceCents)], ['Desconto', o.discountCents ? '− ' + brl(o.discountCents) : brl(0)]]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))), h('div', { class: 'total' }, h('dt', {}, paid ? 'Total pago' : 'Total do pedido'), h('dd', {}, brl(o.amountCents))),
      o.refundedCents ? h('div', {}, h('dt', {}, 'Estornado pelo provedor'), h('dd', {}, '− ' + brl(o.refundedCents))) : null);
    const actions = h('div', { class: 'btn-stack' },
      A.can('alunos', 'consultar') ? h('a', { class: 'btn btn-primary', href: '#alunos/' + o.userId }, ic('users', 'icon sm'), 'Gerenciar matrícula') : null,
      paid && A.can('vendas', 'editar') ? btn('Reenviar comprovante', { icon: 'mail', on: async ev => {
        const b = ev.currentTarget; b.disabled = true;
        try { await req('admin/orders/' + o.id + '/receipt', {}); A.toast('Comprovante reenviado para ' + o.email + '.'); } catch (e) { A.toast(e.message, 'error'); } finally { b.disabled = false; }
      } }) : null,
      paid && !openReq && !o.refundedCents && A.can('vendas', 'criar') ? btn('Solicitar estorno', { icon: 'rotate-ccw', cls: 'btn-danger', on: () => A.reason({
        title: 'Solicitar estorno do pedido #' + o.reference, confirm: 'Registrar solicitação', label: 'Motivo do estorno',
        text: 'A solicitação fica registrada com você como responsável. O pedido continua "Pago" e só muda para "Estornado" depois da confirmação do provedor de pagamento.',
        check: 'Confirmo que conferi o pedido e o motivo do estorno.',
        onConfirm: async r => { const x = await req('admin/orders/' + o.id + '/refund', { reason: r, confirm: true }); await reload(x.message); } }) }) : null);
    const requests = d.refunds.length ? h('div', {}, h('h3', {}, 'Solicitações de estorno'), h('ul', { class: 'history-list' }, d.refunds.map(r => h('li', {},
      h('span', {}, r.reason, h('small', {}, ' · ' + r.by + ' · ' + (r.status === 'requested' ? 'aguardando o provedor' : 'cancelada'))),
      r.status === 'requested' && A.can('vendas', 'editar') ? btn('Cancelar', { cls: 'small ghost', on: async () => {
        try { await req('admin/refunds/' + r.id + '/cancel', {}); await reload('Solicitação cancelada.'); } catch (e) { A.toast(e.message, 'error'); }
      } }) : h('small', {}, when(r.at)))))) : null;
    A.fill(box, h('div', { class: 'card-head' }, h('h2', {}, 'Pedido #' + o.reference), badge(label, kind)),
      h('p', { class: 'muted' }, when(o.paidAt || o.createdAt)),
      h('div', { class: 'who' }, A.avatar(o.name || o.email), h('span', {}, h('strong', {}, o.name || o.email), h('small', {}, 'ID do aluno · ' + o.code)),
        A.can('alunos', 'consultar') ? h('a', { class: 'icon-btn btn', href: '#alunos/' + o.userId, 'aria-label': 'Abrir cadastro do aluno' }, ic('arrow-up-right', 'icon sm')) : null),
      h('div', { class: 'list-plain' }, items), facts, actions, requests,
      openReq ? h('div', { class: 'note-box' }, ic('info', 'icon sm'), h('p', {}, 'Estorno solicitado em ' + when(openReq.at) + '. O pedido segue pago até a confirmação do provedor.')) : null);
  }

  // ======================= 08 Certificados =======================
  const certs = { data: null, selected: new Set(), q: '', course: '', seq: 0 };
  A.screen('certificados', { el: 'telaCertificados', open: (route, root) => certScreen(root), clear() { certs.data = null; certs.selected.clear(); } });
  function certScreen(root) {
    S().lead('Confira os requisitos antes de emitir cada documento.');
    S().actions(btn('Validar código', { icon: 'scan', cls: 'btn-light', on: lookup }), btn('Gerenciar modelos', { icon: 'template', on: models }));
    void loadCerts(root);
  }
  async function loadCerts(root) {
    const seq = ++certs.seq;
    if (!certs.data) A.fill(root, A.loading(6));
    let d;
    try { d = await req('admin/certificates/queue'); } catch (e) { if (seq === certs.seq) A.fill(root, A.failure(e, () => loadCerts(root))); return; }
    if (seq !== certs.seq) return;
    certs.data = d;
    for (const id of [...certs.selected]) if (!d.items.some(i => i.attemptId === id && i.eligible)) certs.selected.delete(id);
    renderCerts(root);
  }
  function renderCerts(root) {
    const d = certs.data, issue = A.can('certificados', 'criar');
    const kpi = (icon, tone, value, label) => h('div', { class: 'kpi' }, h('span', { class: 'kpi-icon', dataset: { tone } }, ic(icon)), h('div', {}, h('strong', {}, num(value)), h('small', {}, label)));
    const courses = [...new Set(d.items.map(i => i.course))].sort();
    const search = h('input', { type: 'search', placeholder: 'Aluno ou curso', 'aria-label': 'Filtrar a fila por aluno ou curso', value: certs.q });
    const courseSel = h('select', { 'aria-label': 'Filtrar por curso' }, h('option', { value: '' }, 'Todos os cursos'), courses.map(c => h('option', { value: c, selected: c === certs.course }, c)));
    const list = () => d.items.filter(i => (!certs.course || i.course === certs.course) && (!certs.q || (i.name + ' ' + i.email + ' ' + i.course).toLowerCase().includes(certs.q.toLowerCase())));
    const tableBox = h('div');
    const count = h('small', { class: 'muted', role: 'status' });
    const issueBtn = h('button', { type: 'button', class: 'btn-primary', hidden: !issue }, ic('award', 'icon sm'), h('span'));
    const model = h('aside', { class: 'card detail', 'aria-labelledby': 'modelTitle' });
    const grade = i => (i.grade ?? Math.round(i.percent / 10)).toFixed(1).replace('.', ',');
    function paint() {
      const items = list();
      const n = certs.selected.size;
      count.textContent = n + (n === 1 ? ' selecionado' : ' selecionados');
      issueBtn.querySelector('span').textContent = n ? 'Emitir ' + A.plural(n, 'certificado', 'certificados') : 'Selecione os elegíveis';
      issueBtn.disabled = !n;
      const allEligible = items.filter(i => i.eligible);
      const all = h('input', { type: 'checkbox', 'aria-label': 'Selecionar todos os elegíveis', checked: allEligible.length && allEligible.every(i => certs.selected.has(i.attemptId)), disabled: !issue || !allEligible.length });
      all.onchange = () => { for (const i of allEligible) all.checked ? certs.selected.add(i.attemptId) : certs.selected.delete(i.attemptId); paint(); };
      A.fill(tableBox, items.length ? h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl' }, h('caption', { class: 'sr-only' }, 'Fila de emissão de certificados'),
        h('thead', {}, h('tr', {}, h('th', { class: 'check', scope: 'col' }, all), h('th', { scope: 'col' }, 'Aluno e curso'), h('th', { scope: 'col' }, 'Carga horária'), h('th', { scope: 'col', class: 'num' }, 'Nota'),
          h('th', { scope: 'col' }, 'Situação'), h('th', { scope: 'col' }, h('span', { class: 'sr-only' }, 'Detalhes')))),
        h('tbody', {}, items.map(i => {
          const box = h('input', { type: 'checkbox', 'aria-label': 'Selecionar ' + i.name + ', ' + i.course, checked: certs.selected.has(i.attemptId), disabled: !issue || !i.eligible });
          box.onclick = e => e.stopPropagation();
          box.onchange = () => { box.checked ? certs.selected.add(i.attemptId) : certs.selected.delete(i.attemptId); paint(); };
          const tr = h('tr', { tabindex: '0' }, h('td', { class: 'check' }, box), h('td', {}, h('div', { class: 'who' }, h('span', {}, h('strong', {}, i.name), h('small', {}, i.course)))),
            h('td', {}, i.doneHours + ' / ' + i.hours + ' h'), h('td', { class: 'num' }, grade(i)),
            h('td', {}, i.eligible ? badge('Elegível', 'ok') : i.reasons.map(r => badge(r, r === 'Rever nota' ? 'warn' : r === 'Dados do aluno' ? 'info' : 'warn')),
              i.waivable && A.can('certificados', 'editar') ? h('small', { class: 'cell-note' }, 'Abra para emitir com justificativa') : null), h('td', { class: 'row-go' }, ic('chevron-right', 'icon sm')));
          tr.onclick = () => explain(i, () => loadCerts(root));
          tr.onkeydown = e => { if (e.key === 'Enter') explain(i, () => loadCerts(root)); };
          return tr;
        })))) : A.stateBox('empty', d.items.length ? 'Nenhum aluno na fila com estes filtros.' : 'Nenhum aprovado aguardando emissão. Os certificados elegíveis são emitidos automaticamente quando o aluno conclui o curso.'));
      const first = d.items.find(i => certs.selected.has(i.attemptId)) || items[0] || d.items[0];
      A.fill(model, h('div', { class: 'card-head' }, h('h2', { id: 'modelTitle' }, 'Modelo selecionado')),
        h('div', { class: 'cert-model', 'aria-hidden': 'true' }, h('div', {}, h('small', {}, 'NeXo Cursos · Certificado de conclusão'), h('strong', {}, first ? first.course : 'Curso'),
          h('span', {}, (first ? first.hours : 80) + ' horas · NeXo Cursos')), h('span', { class: 'cert-seal' }, ic('award'))),
        h('dl', { class: 'facts' }, [['Curso', first ? first.course : '—'], ['Carga horária', first ? first.hours + ' horas' : '—'], ['Modelo', 'Conclusão NeXo (vigente)']].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
        h('p', { class: 'enroll-line' }, ic('check-circle', 'icon sm'), h('strong', {}, 'Verificação por código')), h('p', { class: 'muted', style: 'margin:0;font-size:.8rem' }, 'Cada certificado tem um código individual de autenticidade, conferido na página pública de verificação com o CPF mascarado.'),
        btn('Pré-visualizar documento', { icon: 'eye', on: () => preview(first), disabled: !first }));
    }
    search.addEventListener('input', A.debounce(() => { certs.q = search.value.trim(); paint(); }, 200));
    courseSel.onchange = () => { certs.course = courseSel.value; paint(); };
    issueBtn.onclick = async () => {
      const ids = [...certs.selected];
      const ok = await A.dialog({ title: 'Emitir ' + A.plural(ids.length, 'certificado', 'certificados') + '?', confirm: 'Emitir agora',
        body: [h('p', { class: 'muted', text: 'O servidor confere de novo carga horária, nota, conteúdo e dados do aluno de cada um antes de emitir. Quem não atender aos critérios continua na fila.' })] });
      if (!ok) return;
      issueBtn.disabled = true;
      try {
        const r = await req('admin/certificates/issue', { attempts: ids });
        certs.selected.clear();
        const refused = r.results.filter(x => !x.issued);
        A.toast(A.plural(r.issued, 'certificado emitido', 'certificados emitidos') + (refused.length ? '. Não emitidos: ' + refused.map(x => x.reason).join('; ') + '.' : '.'), refused.length ? 'error' : 'success');
        await loadCerts(root);
      } catch (e) { A.toast(e.message, 'error'); paint(); }
    };
    A.fill(root, h('section', { class: 'kpis', 'aria-label': 'Indicadores de certificados' }, kpi('award', 'warn', d.stats.issued30, 'Emitidos em 30 dias'), kpi('clock', 'accent', d.stats.analysis, 'Em análise'),
      kpi('check-circle', 'ok', d.stats.ready, 'Prontos para emissão'), kpi('ban', 'danger', d.stats.revoked30, 'Revogados em 30 dias')),
      h('div', { class: 'toolbar', 'data-filter': '' }, h('div', { class: 'chips', role: 'group', 'aria-label': 'Situação' }, h('button', { type: 'button', class: 'chip', 'aria-pressed': 'true' }, 'Em análise · ' + num(d.items.length)),
        h('a', { class: 'chip btn', href: '#certificados/emitidos' }, 'Emitidos e revogados')), h('div', { class: 'tools' }, h('label', { class: 'search-field' }, ic('search', 'icon sm'), search), courseSel)),
      h('div', { class: 'split' }, h('section', { class: 'card flush', 'aria-labelledby': 'queueTitle' }, h('div', { class: 'card-head' }, h('h2', { id: 'queueTitle' }, 'Fila de emissão'), count), tableBox,
        h('div', { class: 'table-foot' }, h('span', { class: 'team-note' }, ic('info', 'icon sm'), 'Carga horária completa, dados do aluno conferidos e nota mínima de ' + d.passPercent + '% (' + (d.passPercent / 10).toFixed(1).replace('.', ',') + ').'), issueBtn)),
        model));
    paint();
  }
  // Detalhe da fila: o que falta, módulo a módulo (o mesmo critério da emissão). Quando só a carga horária falta, quem pode
  // editar certificados emite com justificativa (por exemplo, o aluno que pediu o certificado por chamado e comprovou o estudo).
  function explain(i, reload) {
    const parts = m => [m.lessons ? A.plural(m.lessons, 'aula', 'aulas') : null, m.activity ? 'atividade' : null, m.quiz ? 'questionário' : null].filter(Boolean).join(', ');
    const lines = { 'Conteúdo incompleto': 'O curso ainda tem módulos em preparação: o certificado só é emitido com todo o conteúdo publicado.',
      'Carga incompleta': 'Faltam etapas do curso (' + i.doneHours + ' de ' + i.hours + ' horas em aulas concluídas).', 'Rever nota': 'A nota da tentativa aprovada está abaixo do aproveitamento mínimo vigente.',
      'Dados do aluno': 'Faltam o nome completo ou o CPF. Complete em Editar cadastro, no cadastro do aluno, ou peça ao aluno em Meus dados.' };
    const missing = (i.missing || []).length ? h('ul', { class: 'gap-list' }, i.missing.map(m => h('li', {}, h('strong', {}, m.module + ': '), 'falta ' + parts(m)))) : null;
    const waiver = i.waivable && A.can('certificados', 'editar');
    const why = waiver ? h('textarea', { name: 'reason', rows: 3, minLength: 10, maxLength: 300, placeholder: 'Ex.: chamado #123 — aulas concluídas na plataforma anterior, comprovante anexado' }) : null;
    A.dialog({ title: i.name + ' · ' + i.course, confirm: waiver ? 'Emitir com justificativa' : 'Fechar', cancel: 'Voltar', body: [h('dl', { class: 'facts' }, [['E-mail', i.email], ['Carga horária', i.doneHours + ' / ' + i.hours + ' h'], ['Acertos na avaliação final', i.grade + ' de 10 (' + i.percent + '%)']]
      .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))), i.eligible ? h('p', { class: 'enroll-line' }, ic('check-circle', 'icon sm'), 'Atende a todos os critérios de emissão.')
      : h('ul', {}, i.reasons.map(r => h('li', {}, h('strong', {}, r + ': '), lines[r] || ''))), missing,
      waiver ? h('label', { class: 'field' }, h('span', { text: 'Justificativa para emitir sem a carga completa' }), why,
        h('small', { class: 'muted', text: 'Use só com a comprovação do estudo. O conteúdo publicado, a aprovação e o nome completo com CPF continuam obrigatórios; a justificativa fica no histórico.' })) : null,
      A.can('alunos', 'consultar') ? h('p', {}, h('a', { href: '#alunos/' + i.userId }, 'Abrir cadastro do aluno')) : null],
      onConfirm: waiver ? async () => {
        const reason = why.value.trim();
        if (reason.length < 10) throw Error('Escreva a justificativa com pelo menos 10 caracteres.');
        const r = await req('admin/certificates/issue', { attempts: [i.attemptId], waive: 'progress', reason });
        if (!r.results[0].issued) throw Error(r.results[0].reason);
        A.toast('Certificado ' + r.results[0].code + ' emitido com justificativa.');
        reload?.();
      } : undefined });
  }
  function preview(i) {
    if (!i) return;
    A.dialog({ title: 'Prévia do certificado', confirm: 'Fechar', cancel: 'Voltar', wide: true, body: [h('div', { class: 'cert-doc' },
      h('small', {}, 'NeXo Cursos · Certificado de conclusão'), h('h3', {}, i.course), h('p', {}, 'Certificamos que ', h('strong', {}, i.name), ' concluiu o curso ', h('strong', {}, i.course),
        ', com carga horária de ' + i.hours + ' horas e aproveitamento de ' + i.percent + '% na avaliação final.'),
      h('small', {}, 'Código de autenticidade gerado na emissão · CPF mascarado na verificação pública')),
      h('p', { class: 'muted', text: 'Prévia para conferência dos dados. O documento oficial é gerado em PDF no momento da emissão, com o código individual.' })] });
  }
  function lookup() {
    const code = h('input', { name: 'code', placeholder: 'NX-XXXX-XXXX', autocomplete: 'off', spellcheck: false, maxLength: 20 });
    const out = h('div', { role: 'status' });
    A.dialog({ title: 'Validar código do certificado', confirm: 'Consultar', cancel: 'Fechar', body: [A.field('Código', code), out], onConfirm: async () => {
      A.fill(out, );
      try {
        const { item } = await req('admin/certificates/lookup?codigo=' + encodeURIComponent(code.value));
        out.append(h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', {}, item.code), item.revokedAt ? badge('Revogado', 'danger') : badge('Válido', 'ok')),
          h('dl', { class: 'facts' }, [['Aluno', item.name], ['CPF', item.cpf], ['Curso', item.course], ['Carga horária', item.hours + ' horas'], ['Nota', (item.gradeTenths / 10).toFixed(1).replace('.', ',')],
            ['Emitido em', A.date(item.issuedAt)], ...(item.revokedAt ? [['Revogado em', A.date(item.revokedAt)], ['Justificativa', item.revokeReason]] : [])].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v))))));
      } catch (e) { out.append(h('p', { class: 'form-status', 'data-kind': 'error' }, e.message)); }
      throw Object.assign(Error(''), { keep: true });
    } }).catch(() => {});
  }
  function models() {
    A.dialog({ title: 'Modelos de certificado', confirm: 'Fechar', cancel: 'Voltar', body: [h('div', { class: 'cert-model', 'aria-hidden': 'true' }, h('div', {}, h('small', {}, 'NeXo Cursos · Certificado de conclusão'),
      h('strong', {}, 'Nome do curso'), h('span', {}, 'Carga horária · NeXo Cursos')), h('span', { class: 'cert-seal' }, ic('award'))),
      h('p', {}, 'Em uso: ', h('strong', {}, 'Conclusão NeXo (vigente)'), ', com nome do aluno, curso, carga horária, nota, data, código de autenticidade e CPF mascarado na verificação.'),
      h('p', { class: 'muted' }, 'Um novo layout depende de aprovação do desenho e de uma nova versão do gerador de PDF; por isso não há outro modelo para escolher nesta versão.')] });
  }

  // ======================= 09 Central de atendimento =======================
  const desk = { fila: 'abertos', q: '', selected: '', list: null, seq: 0, dseq: 0, mode: 'reply', draft: '' };
  const CATEGORY = { general: 'Outros', access: 'Acesso', enrollment: 'Matrícula', payment: 'Financeiro', academic: 'Acadêmico', certificate: 'Certificado' };
  const PRIORITY = { alta: ['Alta prioridade', 'danger'], normal: ['Prioridade normal', 'warn'], baixa: ['Baixa prioridade', 'off'] };
  const TEMPLATES = [
    ['Pagamento em verificação', 'Olá, {nome}! Localizei o seu pagamento e estou verificando a liberação do curso. Retorno por aqui assim que o acesso estiver disponível.'],
    ['Acesso liberado', 'Olá, {nome}! O acesso ao curso foi liberado e ele já aparece em Cursos, na Área do Aluno. Se não aparecer, saia da conta e entre de novo.'],
    ['Certificado', 'Olá, {nome}! O certificado é emitido depois da aprovação na avaliação final e da conferência do nome completo e do CPF em Meus dados. Assim que estiver tudo certo, ele aparece em Certificados.']
  ];
  A.screen('atendimento', { el: 'telaAtendimento', open: (route, root) => deskScreen(route, root), clear() { desk.list = null; } });
  function deskScreen(route, root) {
    S().lead('Atribua prioridade e responsável. Consulte o pedido e a matrícula sem perder o histórico da conversa.');
    S().actions(btn('Respostas salvas', { icon: 'messages', on: () => templates() }));
    desk.selected = /^[0-9a-f-]{36}$/.test(route.item) ? route.item : desk.selected;
    if (!root.querySelector('.desk')) {
      A.fill(root, h('div', { class: 'desk' }, h('section', { class: 'card flush ticket-col', 'aria-labelledby': 'ticketsTitle' }), h('section', { class: 'card thread-col', 'aria-label': 'Conversa' }),
        h('div', { class: 'desk-side' })));
      void loadTickets(root);
    } else if (route.item) void ticketDetail(root);
    // Chamados novos aparecem sem recarregar a página: a lista é conferida a cada 30 segundos enquanto a tela está
    // aberta e ao voltar para a aba (a conversa aberta e o rascunho não são redesenhados).
    if (!desk.timer) {
      const tick = () => { const r = document.getElementById('telaAtendimento'); if (r?.querySelector('.desk') && !r.closest('[hidden]') && document.visibilityState === 'visible') void loadTickets(r, { quiet: true }); };
      desk.timer = setInterval(tick, 30000);
      addEventListener('focus', tick);
    }
  }
  async function loadTickets(root, { quiet = false } = {}) {
    const seq = ++desk.seq, col = root.querySelector('.ticket-col');
    const search = h('input', { type: 'search', placeholder: 'Buscar chamado', 'aria-label': 'Buscar chamado por assunto, aluno ou e-mail', value: desk.q });
    search.addEventListener('input', A.debounce(() => { desk.q = search.value.trim(); void loadTickets(root); }, 350));
    const filter = h('select', { 'aria-label': 'Fila de chamados' }, [['abertos', 'Abertos'], ['resolvidos', 'Resolvidos e encerrados']].map(([v, t]) => h('option', { value: v, selected: desk.fila === v }, t)));
    filter.onchange = () => { desk.fila = filter.value; desk.selected = ''; void loadTickets(root); };
    if (!col.querySelector('.ticket-list')) A.fill(col, h('div', { class: 'card-head', 'data-filter': '' }, h('h2', { id: 'ticketsTitle' }, 'Chamados'), h('span', { class: 'open-count' }), filter),
      h('div', { style: 'padding:0 14px 12px', 'data-filter': '' }, h('label', { class: 'search-field' }, ic('search', 'icon sm'), search)), h('ul', { class: 'ticket-list' }, h('li', {}, A.loading(4))));
    try {
      const d = await req('admin/support/tickets?' + new URLSearchParams({ fila: desk.fila, q: desk.q }));
      if (seq !== desk.seq) return;
      desk.list = d.items;
      A.fill(col.querySelector('.open-count'), badge(num(d.open) + ' abertos', d.open ? 'accent' : 'off', false));
      const list = col.querySelector('.ticket-list');
      A.fill(list, ...(d.items.length ? d.items.map(t => h('li', {}, h('button', { type: 'button', 'aria-current': String(t.id === desk.selected), on: { click: () => go('atendimento/' + t.id) } },
        A.avatar(t.name || t.email), h('strong', {}, t.name || t.email), h('time', {}, when(t.updated)), h('span', { class: 'subj' }, h('span', { class: 'prio ' + t.priority, 'aria-label': PRIORITY[t.priority][0] }), t.subject))))
        : [h('li', {}, A.stateBox('empty', desk.fila === 'abertos' ? 'Nenhum chamado aberto.' : 'Nenhum chamado resolvido.'))]));
      if (quiet && desk.selected) { list.querySelectorAll('li button').forEach((b, i) => b.setAttribute('aria-current', String(d.items[i]?.id === desk.selected))); return; }
      if (!desk.selected && d.items[0]) desk.selected = d.items[0].id;
      void ticketDetail(root);
    } catch (e) { if (seq === desk.seq) A.fill(col.querySelector('.ticket-list'), h('li', {}, A.failure(e, () => loadTickets(root)))); }
  }
  async function ticketDetail(root) {
    const main = root.querySelector('.thread-col'), side = root.querySelector('.desk-side');
    for (const b of root.querySelectorAll('.ticket-list button')) b.setAttribute('aria-current', 'false');
    if (!desk.selected) { A.fill(main, A.stateBox('empty', 'Selecione um chamado para ver a conversa.')); A.fill(side, ); return; }
    const seq = ++desk.dseq, id = desk.selected;
    if (main.dataset.id !== id) { A.fill(main, A.loading(6)); A.fill(side, ); }
    main.dataset.id = id;
    let d;
    try { d = await req('admin/support/tickets/' + id); } catch (e) { if (seq === desk.dseq) A.fill(main, A.failure(e, () => ticketDetail(root))); return; }
    if (seq !== desk.dseq) return;
    const t = d.ticket, edit = A.can('atendimento', 'editar');
    for (const b of root.querySelectorAll('.ticket-list button')) if (b.onclick === null) b.setAttribute('aria-current', 'false');
    root.querySelector('.ticket-list')?.querySelectorAll('li button').forEach((b, i) => b.setAttribute('aria-current', String(desk.list?.[i]?.id === id)));
    const reload = async msg => { if (msg) A.toast(msg); await ticketDetail(root); void loadTickets(root); document.dispatchEvent(new CustomEvent('nexo:pendencias')); };
    const update = async (body, msg) => { try { await req('admin/support/tickets/' + id, body); await reload(msg); } catch (e) { A.toast(e.message, 'error'); } };
    const state = t.status === 'closed' ? ['Encerrado', 'off'] : t.resolved ? ['Resolvido', 'ok'] : t.status === 'answered' ? ['Respondido', 'warn'] : ['Aberto', 'info'];
    const assign = h('select', { 'aria-label': 'Responsável pelo chamado', disabled: !edit }, h('option', { value: '' }, 'Sem responsável'), d.staff.map(s => h('option', { value: s.id, selected: s.id === t.assigneeId }, s.name)));
    assign.onchange = () => update({ assigneeId: assign.value || null }, 'Responsável atualizado.');
    const thread = h('div', { class: 'thread' }, d.timeline.map(m => m.kind === 'note'
      ? h('article', { class: 'msg note' }, h('header', {}, h('strong', {}, ic('lock', 'icon sm'), 'Nota interna'), h('span', {}, ' · ' + m.by + ' · '), h('time', {}, when(m.at))), h('p', {}, m.text))
      : m.kind === 'close' ? h('p', { class: 'msg close' }, 'Chamado encerrado por ' + m.by + ' · ' + when(m.at))
      : h('article', { class: 'msg ' + m.kind }, A.avatar(m.kind === 'student' ? (t.name || t.email) : m.by), h('div', { class: 'msg-body' },
        h('header', {}, h('strong', {}, m.kind === 'student' ? (t.name || t.email) : m.by + ' (equipe)'), h('time', {}, when(m.at))), h('p', {}, m.text)))));
    const text = h('textarea', { 'aria-label': 'Mensagem', rows: 4, maxLength: 2000, value: desk.draft });
    text.addEventListener('input', () => { desk.draft = text.value; });
    const tabs = h('div', { class: 'tabs-bar', role: 'tablist', 'aria-label': 'Tipo de mensagem' });
    const composer = h('div', { class: 'composer' + (desk.mode === 'note' ? ' note-mode' : '') });
    const send = h('button', { type: 'button', class: 'btn-primary' });
    function mode(m) {
      desk.mode = m;
      for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.mode === m));
      composer.classList.toggle('note-mode', m === 'note');
      text.placeholder = m === 'note' ? 'Visível só para a equipe' : 'Resposta para ' + (t.name || 'o aluno');
      A.fill(send, ic(m === 'note' ? 'lock' : 'send', 'icon sm'), m === 'note' ? 'Salvar nota interna' : 'Enviar resposta');
    }
    for (const [m, label] of [['reply', 'Responder'], ['note', 'Nota interna']]) tabs.append(h('button', { type: 'button', role: 'tab', dataset: { mode: m }, on: { click: () => mode(m) } }, label));
    let requestId = crypto.randomUUID(), last = '';
    send.onclick = async () => {
      const body = text.value.trim();
      if (!body) { A.toast('Escreva a mensagem antes de enviar.', 'error'); text.focus(); return; }
      send.disabled = true;
      try {
        if (desk.mode === 'note') await req('admin/support/tickets/' + id + '/notes', { body });
        else {
          if (last !== body) { requestId = crypto.randomUUID(); last = body; }
          await req('support/' + id, { message: body, action: 'reply', revision: t.revision, requestId });
        }
        desk.draft = '';
        await reload(desk.mode === 'note' ? 'Nota interna salva. O aluno não vê esta nota.' : 'Resposta registrada na conversa do aluno.');
      } catch (e) { A.toast(e.status === 409 ? 'O chamado mudou enquanto você escrevia. A conversa foi atualizada; confira e envie de novo.' : e.message, 'error'); if (e.status === 409) await ticketDetail(root); }
      finally { send.disabled = false; }
    };
    composer.append(text, h('div', { class: 'bar' }, h('span', { class: 'muted', style: 'font-size:.76rem' }, 'Sem anexos nesta versão'), send));
    mode(desk.mode);
    A.fill(main, h('div', { class: 'card-head' }, h('div', { class: 'chips' }, h('span', { class: 'ref' }, '#' + (t.protocol || id.slice(0, 6))), badge(state[0], state[1]), badge(PRIORITY[t.priority][0], PRIORITY[t.priority][1])),
      A.menu([
        { label: t.resolved ? 'Reabrir chamado' : 'Marcar como resolvido', icon: t.resolved ? 'undo' : 'check', hidden: !edit || t.status === 'closed', onClick: () => update({ resolved: !t.resolved }, t.resolved ? 'Chamado reaberto.' : 'Chamado marcado como resolvido.') },
        { label: 'Encerrar conversa (sem novas respostas)', icon: 'ban', danger: true, hidden: !edit || t.status === 'closed', onClick: async () => {
          if (!await A.dialog({ title: 'Encerrar a conversa?', confirm: 'Encerrar', danger: true, body: [h('p', { class: 'muted', text: 'O histórico continua disponível para consulta, mas o aluno não poderá responder neste chamado.' })] })) return;
          try { await req('support/' + id, { action: 'close', requestId: crypto.randomUUID(), revision: t.revision }); await reload('Conversa encerrada.'); } catch (e) { A.toast(e.message, 'error'); }
        } }
      ], { label: 'Ações do chamado' })),
      h('h2', { class: 'thread-title' }, t.subject),
      h('div', { class: 'toolbar' }, h('span', { class: 'muted', style: 'font-size:.8rem' }, ic('messages', 'icon sm'), ' Recebido pela Área do Aluno · ' + (CATEGORY[t.category] || 'Outros')), h('span', { 'data-filter': '' }, assign)),
      thread, t.status === 'closed' ? h('div', { class: 'note-box' }, ic('info', 'icon sm'), h('p', {}, 'Conversa encerrada. O histórico fica disponível para consulta.')) : edit ? h('div', {}, tabs, composer) : null);
    const order = d.orders.find(o => o.id === t.orderId);
    const orderSel = h('select', { 'aria-label': 'Pedido vinculado', disabled: !edit }, h('option', { value: '' }, 'Nenhum pedido vinculado'), d.orders.map(o => h('option', { value: o.id, selected: o.id === t.orderId }, '#' + o.reference + ' · ' + brl(o.amountCents))));
    orderSel.onchange = () => update({ orderId: orderSel.value || null }, 'Pedido vinculado ao chamado.');
    const enrollSel = h('select', { 'aria-label': 'Matrícula vinculada', disabled: !edit }, h('option', { value: '' }, 'Nenhuma matrícula vinculada'), d.enrollments.map(e => h('option', { value: e.id, selected: e.id === t.enrollmentId }, e.title + (e.held ? ' (suspensa)' : ''))));
    enrollSel.onchange = () => update({ enrollmentId: enrollSel.value || null }, 'Matrícula vinculada ao chamado.');
    const prio = h('select', { 'aria-label': 'Prioridade', disabled: !edit }, [['alta', 'Alta'], ['normal', 'Normal'], ['baixa', 'Baixa']].map(([v, l]) => h('option', { value: v, selected: v === t.priority }, l)));
    prio.onchange = () => update({ priority: prio.value }, 'Prioridade atualizada.');
    const pendingForOrder = order && d.pendingAccess.some(p => p.orderId === order.id);
    A.fill(side, 
      h('section', { class: 'card' }, h('h3', {}, 'Dados do aluno'), h('div', { class: 'who' }, A.avatar(t.name || t.email), h('span', {}, h('strong', {}, t.name || t.email), h('small', {}, t.code))),
        h('p', { class: 'muted', style: 'font-size:.8rem;margin:8px 0' }, t.email), A.can('alunos', 'consultar') ? h('a', { class: 'btn small', href: '#alunos/' + t.userId }, ic('user', 'icon sm'), 'Ver cadastro') : null),
      h('section', { class: 'card', 'data-filter': '' }, h('h3', {}, 'Pedido vinculado'), orderSel,
        order ? h('dl', { class: 'facts' }, h('div', {}, h('dt', {}, 'Pagamento'), h('dd', {}, order.status === 'confirmed' ? 'Confirmado' : order.status === 'pending' ? 'Pendente' : 'Cancelado')),
          h('div', {}, h('dt', {}, 'Acesso'), h('dd', {}, pendingForOrder ? 'Pendente' : order.status === 'confirmed' ? 'Liberado' : '—'))) : null,
        order && A.can('alunos', 'consultar') ? h('a', { class: 'btn small', href: '#alunos/' + t.userId }, ic('cap', 'icon sm'), 'Gerenciar matrícula') : null,
        d.pendingAccess.length && !order ? h('p', { class: 'note-box warn' }, ic('alert', 'icon sm'), h('span', {}, 'Este aluno tem ' + A.plural(d.pendingAccess.length, 'pedido pago', 'pedidos pagos') + ' sem acesso liberado.')) : null),
      h('section', { class: 'card', 'data-filter': '' }, h('h3', {}, 'Gestão do chamado'), A.field('Prioridade', prio), A.field('Matrícula vinculada', enrollSel),
        edit && t.status !== 'closed' ? btn(t.resolved ? 'Reabrir chamado' : 'Marcar como resolvido', { icon: t.resolved ? 'undo' : 'check', on: () => update({ resolved: !t.resolved }, t.resolved ? 'Chamado reaberto.' : 'Chamado marcado como resolvido.') }) : null));
  }
  function templates() {
    const list = h('div', { class: 'list-plain' }, TEMPLATES.map(([title, body]) => h('div', { class: 'enroll' }, h('strong', {}, title), h('p', { class: 'muted', style: 'margin:0;font-size:.84rem' }, body),
      btn('Usar no chamado aberto', { cls: 'small', on: () => {
        const t = (desk.list || []).find(x => x.id === desk.selected);
        desk.draft = body.replace('{nome}', (t?.name || '').split(' ')[0] || 'tudo bem');
        desk.mode = 'reply';
        document.getElementById('admDialog').close();
        void ticketDetail(document.getElementById('telaAtendimento'));
      } }))));
    A.dialog({ title: 'Respostas salvas', confirm: 'Fechar', cancel: 'Voltar', body: [h('p', { class: 'muted', text: 'Modelos para começar a resposta. Revise antes de enviar: nada é enviado automaticamente.' }), list] });
  }
})();
