// NeXo Cursos — Área do Aluno: telas de questões (pedido de 19/12/2026, referências "NeXo — 10 Avaliações" e "10 Atividades").
// Uma questão por tela, com as alternativas em cartões (A a D), o quadro de questões (atual, respondida, para revisar,
// sem resposta), a revisão antes do envio, o resultado com a correção (todas, acertos e erros) e um apoio visual em cada
// questão: nos cursos de Excel, a planilha com as células citadas, a barra de fórmulas e os tipos de gráfico; nos demais,
// a arte do curso da biblioteca de imagens. O apoio mostra os dados do enunciado, nunca a resposta.
(() => {
  const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  const pad = n => String(n).padStart(2, '0');
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) n.append(kid);
    return n;
  }
  const SVG = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs = {}, ...kids) {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    for (const kid of kids.flat()) if (kid) n.append(kid);
    return n;
  }
  function icon(name, cls = 'icon sm') {
    const s = svg('svg', { class: cls, 'aria-hidden': 'true' });
    s.append(svg('use', { href: '/assets/icons/app.svg#' + name }));
    return s;
  }

  // ---------- Apoio visual ----------
  const colIndex = c => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
  const colName = n => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
  const CELL = /(\$?)([A-Z]{1,2})(\$?)(\d{1,4})/;
  // Referências citadas no enunciado: intervalos (C2:C6), "de C2 até C6", "entre C2 e C6" e células soltas (C7, $C$7).
  function references(text) {
    const out = [];
    const used = [];
    const range = /(\$?[A-Z]{1,2}\$?\d{1,4})\s*(?::|\s+até\s+|\s+a\s+(?=\$?[A-Z]{1,2}\$?\d))\s*(\$?[A-Z]{1,2}\$?\d{1,4})|entre\s+(\$?[A-Z]{1,2}\$?\d{1,4})\s+e\s+(\$?[A-Z]{1,2}\$?\d{1,4})/g;
    for (const m of text.matchAll(range)) {
      const a = (m[1] || m[3]).match(CELL), b = (m[2] || m[4]).match(CELL);
      out.push({ c1: colIndex(a[2]), r1: Number(a[4]), c2: colIndex(b[2]), r2: Number(b[4]), label: (m[1] || m[3]) + ':' + (m[2] || m[4]) });
      used.push([m.index, m.index + m[0].length]);
    }
    for (const m of text.matchAll(/(?<![A-Za-zÀ-ÿ$])(\$?)([A-Z]{1,2})(\$?)(\d{1,4})(?![\d:])/g)) {
      if (used.some(([s, e]) => m.index >= s && m.index < e)) continue;
      out.push({ c1: colIndex(m[2]), r1: Number(m[4]), c2: colIndex(m[2]), r2: Number(m[4]), fixedCol: !!m[1], fixedRow: !!m[3], label: m[0] });
    }
    return out.filter(r => r.c1 >= 1 && r.c2 <= 40 && r.r1 >= 1 && r.r2 <= 9999);
  }
  const FORMULA = /=\s*(?:[A-ZÇÃÕÁÉÍÓÚ][A-ZÇÃÕÁÉÍÓÚ0-9.]+\s*\((?:[^()]|\([^()]*\))*\)|\$?[A-Z]{1,2}\$?\d{1,4}\s*[*/+\-^]\s*\$?[A-Z]{1,2}\$?\d{1,4})/;
  function formulaBar(text) {
    const m = text.match(FORMULA);
    if (!m) return null;
    const code = el('code', { class: 'qv-code' });
    // Cores por tipo de trecho: função, referência, texto entre aspas e o restante.
    for (const part of m[0].replace(/^=\s*/, '=').split(/("[^"]*"|\$?[A-Z]{1,2}\$?\d{1,4}(?::\$?[A-Z]{1,2}\$?\d{1,4})?|[A-ZÇÃÕÁÉÍÓÚ][A-ZÇÃÕÁÉÍÓÚ0-9.]+(?=\s*\())/)) {
      if (!part) continue;
      const kind = /^"/.test(part) ? 'str' : /^\$?[A-Z]{1,2}\$?\d/.test(part) ? 'ref' : /^[A-ZÇÃÕÁÉÍÓÚ]{2,}/.test(part) ? 'fn' : 'op';
      code.append(el('span', { class: 'qv-' + kind, text: part }));
    }
    return el('div', { class: 'qv-formula', role: 'img', 'aria-label': 'Fórmula do enunciado: ' + m[0] }, el('span', { class: 'qv-fx', 'aria-hidden': 'true', text: 'fx' }), code);
  }
  // Valores que o enunciado dá para as células ("A célula A2 contém "Campinas - SP"", "Com B2 igual a 6,5"): aparecem
  // dentro da célula desenhada.
  function cellValues(text) {
    const out = new Map();
    const re = /(\$?[A-Z]{1,2}\$?\d{1,4})\s+(?:contém|tem|vale|é igual a|igual a|mostra)\s+(?:o (?:texto|valor|número)\s+)?("([^"]+)"|-?\d[\d.]*(?:,\d+)?)/g;
    for (const m of text.matchAll(re)) out.set(m[1].replace(/\$/g, ''), m[3] ?? m[2]);
    return out;
  }
  function grid(refs, title, values = new Map()) {
    // Uma coluna e uma linha a mais que a referência mais distante, para a célula não ficar na borda do desenho.
    const cols = Math.min(Math.max(4, ...refs.map(r => Math.max(r.c1, r.c2) + 1)), 8);
    const maxRow = Math.max(...refs.map(r => Math.max(r.r1, r.r2)));
    // Linhas: até a 10 inteiras; acima disso, o começo e as linhas em volta da referência mais distante.
    const rows = maxRow < 10 ? [...Array(Math.max(4, maxRow + 1)).keys()].map(i => i + 1) : [1, 2, null, maxRow - 2, maxRow - 1, maxRow, maxRow + 1];
    const inside = (c, r) => refs.filter(x => c >= Math.min(x.c1, x.c2) && c <= Math.max(x.c1, x.c2) && r >= Math.min(x.r1, x.r2) && r <= Math.max(x.r1, x.r2));
    const table = el('table', { class: 'qv-sheet' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col', 'aria-hidden': 'true' }), [...Array(cols).keys()].map(i => el('th', { scope: 'col', text: colName(i + 1) })))),
      el('tbody', {}, rows.map(r => r === null
        ? el('tr', { class: 'qv-gap' }, el('th', { scope: 'row', text: '⋮' }), [...Array(cols).keys()].map(() => el('td')))
        : el('tr', {}, el('th', { scope: 'row', text: String(r) }), [...Array(cols).keys()].map(i => {
          const hit = inside(i + 1, r);
          const fixed = hit.some(x => x.fixedCol || x.fixedRow);
          const value = values.get(colName(i + 1) + r);
          return el('td', { class: (hit.length ? 'on' + (fixed ? ' fixed' : '') : '') + (value ? ' val' : '') || null, title: hit.map(x => x.label).join(' · ') || null },
            fixed ? icon('lock', 'icon xs') : null, value ? el('span', { class: 'qv-val', text: value }) : null);
        })))));
    const legend = el('ul', { class: 'qv-legend' }, refs.map(x => el('li', {}, el('span', { class: 'qv-chip', text: x.label }),
      x.c1 === x.c2 && x.r1 === x.r2 ? ' coluna ' + colName(x.c1) + ', linha ' + x.r1 + (x.fixedCol || x.fixedRow ? ' (com $: ' + [x.fixedCol ? 'coluna fixa' : null, x.fixedRow ? 'linha fixa' : null].filter(Boolean).join(' e ') + ')' : '')
        : ' de ' + colName(Math.min(x.c1, x.c2)) + Math.min(x.r1, x.r2) + ' até ' + colName(Math.max(x.c1, x.c2)) + Math.max(x.r1, x.r2))));
    return el('figure', { class: 'qv-card' }, el('figcaption', {}, icon('spreadsheet', 'icon sm'), title), el('div', { class: 'qv-sheet-wrap' }, table), legend);
  }
  // Valores do enunciado em uma barra (parte e total), sem calcular a resposta.
  function proportion(text) {
    const m = text.match(/R\$\s?([\d.]+(?:,\d{2})?)[^.?]*?total (?:de|do mês de|de gastos de)?\s*R\$\s?([\d.]+(?:,\d{2})?)/i);
    if (!m) return null;
    const num = s => Number(s.replace(/\./g, '').replace(',', '.'));
    const part = num(m[1]), total = num(m[2]);
    if (!(part > 0 && total > part)) return null;
    const bar = el('div', { class: 'qv-bar', role: 'img', 'aria-label': 'Parte de R$ ' + m[1] + ' dentro do total de R$ ' + m[2] },
      el('span', { class: 'qv-part', style: 'width:' + (part * 100 / total).toFixed(1) + '%' }));
    return el('figure', { class: 'qv-card' }, el('figcaption', {}, icon('chart', 'icon sm'), 'Os valores do enunciado'), bar,
      el('p', { class: 'qv-bar-legend' }, el('span', { class: 'qv-dot part' }), 'Parte: R$ ' + m[1], el('span', { class: 'qv-dot' }), 'Total: R$ ' + m[2]));
  }
  // Valores entre aspas de uma coluna citada ("A coluna Cliente tem "Loja Azul", "loja azul " e "LOJA AZUL""): uma coluna
  // com os valores como estão, e os espaços sobrando marcados com ·.
  function columnValues(text) {
    const m = text.match(/coluna\s+([A-ZÀ-Ú][\wÀ-ú]*)\s+(?:tem|contém|traz|mostra)\s+((?:"[^"]*"(?:\s*,\s*|\s+e\s+)?){2,})/);
    if (!m) return null;
    const values = [...m[2].matchAll(/"([^"]*)"/g)].map(x => x[1]);
    const shown = v => v.replace(/^ +| +$/g, sp => '·'.repeat(sp.length));
    return el('figure', { class: 'qv-card' }, el('figcaption', {}, icon('spreadsheet', 'icon sm'), 'A coluna ' + m[1] + ' como está'),
      el('div', { class: 'qv-sheet-wrap' }, el('table', { class: 'qv-sheet qv-col' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col', 'aria-hidden': 'true' }), el('th', { scope: 'col', text: 'A' }))),
        el('tbody', {}, el('tr', {}, el('th', { scope: 'row', text: '1' }), el('td', { class: 'head', text: m[1] })),
          values.map((v, i) => el('tr', {}, el('th', { scope: 'row', text: String(i + 2) }), el('td', { class: 'on', text: shown(v), 'aria-label': v + (/^ | $/.test(v) ? ' (com espaço sobrando)' : '') })))))),
      values.some(v => /^ | $/.test(v)) ? el('p', { class: 'qv-bar-legend', text: '· marca um espaço sobrando no começo ou no fim do texto.' }) : null);
  }
  // Tipos de gráfico citados nas alternativas: um desenho pequeno ao lado de cada uma.
  const CHART = [[/pizza|setores/i, 'pie'], [/rosca/i, 'donut'], [/linha/i, 'line'], [/dispers/i, 'scatter'], [/barra/i, 'bar'], [/coluna/i, 'column'], [/área/i, 'area']];
  function chartArt(text) {
    const kind = CHART.find(([re]) => re.test(text))?.[1];
    if (!kind) return null;
    const s = svg('svg', { viewBox: '0 0 48 32', class: 'qv-chart', 'aria-hidden': 'true' });
    const add = (tag, a) => s.append(svg(tag, a));
    if (kind === 'pie') { add('circle', { cx: 24, cy: 16, r: 13, class: 'a' }); add('path', { d: 'M24 16V3a13 13 0 0 1 11.3 19.4Z', class: 'b' }); }
    if (kind === 'donut') { add('circle', { cx: 24, cy: 16, r: 11, class: 'ring a' }); add('path', { d: 'M24 5a11 11 0 0 1 10.5 14.2', class: 'ring b' }); }
    if (kind === 'line') add('path', { d: 'M4 26L12 18L19 21L27 11L35 14L44 5', class: 'stroke' });
    if (kind === 'scatter') for (const [x, y] of [[8, 22], [14, 12], [20, 18], [27, 8], [33, 20], [39, 13], [43, 24]]) add('circle', { cx: x, cy: y, r: 2.2, class: 'b' });
    if (kind === 'column') [[6, 18], [16, 10], [26, 14], [36, 5]].forEach(([x, y]) => add('rect', { x, y, width: 7, height: 28 - y, rx: 1.5, class: 'b' }));
    if (kind === 'bar') [[4, 26], [11, 38], [18, 18], [25, 30]].forEach(([y, w]) => add('rect', { x: 4, y, width: w, height: 5, rx: 1.5, class: 'b' }));
    if (kind === 'area') add('path', { d: 'M4 28L12 18L20 21L28 10L36 14L44 6V28Z', class: 'b' });
    return s;
  }
  function courseArt(slug, index) {
    const lib = window.NEXO_AVA_IMAGES;
    const key = lib?.forCourse(slug, index) || (lib?.has('uma-pergunta') ? 'uma-pergunta' : null);
    return key ? lib.banner(key, { cls: 'qv-art', decorative: true, sizes: '(max-width: 720px) 92vw, 420px' }) : null;
  }
  const excelLike = slug => /^excel-|^verificacao-/.test(slug || '');
  // Apoio visual da questão: planilha, fórmula e valores para os cursos de Excel; arte do curso para os demais (art: false
  // deixa só o apoio da planilha, como nos Exercícios, que já mostram a capa do curso ao lado).
  function visual(q, { slug, index = 0, art = true } = {}) {
    const parts = [];
    if (excelLike(slug)) {
      const bar = formulaBar(q.prompt);
      // Células do enunciado e as da fórmula, sem repetir (a fórmula =A1*$B$1 mostra A1 e B1, com B1 fixa).
      const seen = new Set();
      const refs = references(q.prompt).filter(r => { const k = r.label.replace(/\$/g, ''); if (seen.has(k)) return false; seen.add(k); return true; });
      if (bar) parts.push(el('figure', { class: 'qv-card' }, el('figcaption', {}, icon('spreadsheet', 'icon sm'), 'Barra de fórmulas'), bar));
      if (refs.length) parts.push(grid(refs, 'Células citadas no enunciado', cellValues(q.prompt)));
      const col = columnValues(q.prompt);
      if (col) parts.push(col);
      const prop = proportion(q.prompt);
      if (prop) parts.push(prop);
    }
    if (!parts.length && art) { const pic = courseArt(slug, index); if (pic) parts.push(pic); }
    return parts.length ? el('div', { class: 'qv' }, parts) : null;
  }

  // ---------- Avaliação: uma questão por tela ----------
  // opts: { root, slug, courseTitle, items, left, perWindow, passPercent, submit(answers) -> result, done(result) }
  function exam(opts) {
    const { root, items } = opts;
    const st = { i: 0, view: 'question', answers: Array(items.length).fill(null), flagged: Array(items.length).fill(false), confirm: false };
    const answered = () => st.answers.filter(a => a !== null).length;
    function stateOf(j) { return j === st.i && st.view === 'question' ? 'atual' : st.flagged[j] ? 'revisar' : st.answers[j] !== null ? 'respondida' : 'vazia'; }
    function board() {
      const legend = [['atual', 'Questão atual'], ['respondida', 'Respondida'], ['revisar', 'Para revisar'], ['vazia', 'Sem resposta']];
      return el('aside', { class: 'qz-side card', 'aria-labelledby': 'qzBoardTitle' },
        el('div', { class: 'qz-side-head' }, el('h3', { id: 'qzBoardTitle', text: 'Questões' }), el('span', { class: 'qz-count', text: answered() + ' de ' + items.length + ' respondidas' })),
        el('div', { class: 'qz-meter', 'aria-hidden': 'true' }, el('span', { style: 'width:' + Math.round(answered() * 100 / items.length) + '%' })),
        el('ol', { class: 'qz-board' }, items.map((_, j) => el('li', {}, el('button', { type: 'button', 'data-state': stateOf(j), 'aria-current': stateOf(j) === 'atual' ? 'step' : null,
          'aria-label': 'Questão ' + pad(j + 1) + ': ' + { atual: 'atual', respondida: 'respondida', revisar: 'marcada para revisar', vazia: 'sem resposta' }[stateOf(j)],
          onclick: () => { st.i = j; st.view = 'question'; paint(true); } }, pad(j + 1))))),
        el('ul', { class: 'qz-legend' }, legend.map(([k, t]) => el('li', { 'data-state': k, text: t }))),
        el('button', { type: 'button', class: 'btn btn-ghost wide', onclick: () => { st.view = 'review'; paint(true); } }, icon('list'), 'Revisar respostas'),
        el('p', { class: 'qz-note' }, icon('info'), el('span', { text: 'Antes de enviar, você pode voltar a qualquer questão e trocar a resposta. O envio é único por tentativa.' })));
    }
    function question() {
      const q = items[st.i], qid = 'qzPrompt' + st.i, chosen = st.answers[st.i];
      const charts = q.options.map(chartArt);
      const group = el('div', { class: 'qz-options' + (charts.filter(Boolean).length >= 2 ? ' with-art' : ''), role: 'radiogroup', 'aria-labelledby': qid },
        q.options.map((o, j) => {
          const input = el('input', { type: 'radio', name: 'qz' + st.i, value: String(j), checked: chosen === j, id: 'qz' + st.i + 'o' + j });
          input.addEventListener('change', () => { st.answers[st.i] = j; st.confirm = false; paint(false); document.getElementById('qz' + st.i + 'o' + j)?.focus(); });
          return el('label', { class: 'qz-opt', for: input.id, 'data-chosen': String(chosen === j) }, input,
            el('span', { class: 'letter', 'aria-hidden': 'true', text: LETTERS[j] }), charts.filter(Boolean).length >= 2 ? charts[j] : null, el('span', { class: 'qz-opt-text', text: o }),
            el('span', { class: 'qz-radio', 'aria-hidden': 'true' }));
        }));
      const flag = el('button', { type: 'button', class: 'qz-flag', 'aria-pressed': String(st.flagged[st.i]),
        onclick: () => { st.flagged[st.i] = !st.flagged[st.i]; paint(false); root.querySelector('.qz-flag')?.focus(); } }, icon('bookmark'), st.flagged[st.i] ? 'Marcada para revisar' : 'Marcar para revisar');
      const last = st.i === items.length - 1;
      const segs = el('div', { class: 'qz-segs', 'aria-hidden': 'true' }, items.map((_, j) => el('span', { 'data-state': stateOf(j) })));
      segs.style.setProperty('--n', String(items.length));
      return el('div', { class: 'qz-screen' },
        el('section', { class: 'qz-ask' },
          el('h2', { class: 'qz-num', tabindex: '-1' }, 'Questão ', el('strong', { text: pad(st.i + 1) }), el('span', { text: ' / ' + items.length })),
          segs,
          el('p', { class: 'qz-prompt', id: qid, text: q.prompt }),
          visual(q, { slug: opts.slug, index: st.i })),
        el('section', { class: 'qz-answer', 'aria-label': 'Resposta da questão ' + (st.i + 1) },
          el('div', { class: 'qz-answer-head' }, el('h3', { text: 'Escolha uma resposta' }), flag),
          group,
          el('p', { class: 'qz-saved', role: 'status', text: chosen !== null ? 'Resposta salva nesta tela.' : '' }),
          el('div', { class: 'qz-nav' },
            el('button', { type: 'button', class: 'btn btn-ghost', disabled: st.i === 0, onclick: () => { st.i--; paint(true); } }, icon('chevron-left'), 'Anterior'),
            el('button', { type: 'button', class: 'btn btn-primary', onclick: () => { if (last) st.view = 'review'; else st.i++; paint(true); } },
              last ? 'Revisar respostas' : 'Próxima questão', icon(last ? 'list' : 'arrow-right')))));
    }
    function review() {
      const blank = st.answers.map((a, j) => a === null ? j : null).filter(j => j !== null);
      const marked = st.flagged.map((f, j) => f ? j : null).filter(j => j !== null);
      const status = el('p', { class: 'form-status', role: 'status' });
      const send = el('button', { type: 'button', class: 'btn btn-primary', disabled: blank.length > 0 }, icon('send'), st.confirm ? 'Confirmar envio' : 'Enviar respostas');
      send.addEventListener('click', async () => {
        if (!st.confirm) { st.confirm = true; paint(false); root.querySelector('.qz-review .btn-primary')?.focus(); return; }
        send.disabled = true; status.textContent = 'Enviando…';
        try { const result = await opts.submit(st.answers.map(Number)); st.view = 'result'; st.result = result; paint(true); opts.done?.(result); }
        catch (e) { status.textContent = e.message; send.disabled = false; st.confirm = false; }
      });
      return el('section', { class: 'qz-review card', 'aria-labelledby': 'qzReviewTitle' },
        el('h2', { id: 'qzReviewTitle', class: 'qz-num', tabindex: '-1', text: 'Revisão antes do envio' }),
        el('div', { class: 'qz-review-sum' },
          el('div', { class: 'qz-review-stat' }, icon('check-circle', 'icon'), el('strong', { text: answered() + ' de ' + items.length + ' respondidas' }),
            el('small', { text: marked.length ? (marked.length === 1 ? '1 marcada para revisar' : marked.length + ' marcadas para revisar') : 'Nenhuma marcada para revisar' }))),
        blank.length ? el('p', { class: 'qz-warn' }, icon('alert'), 'Faltam ' + (blank.length === 1 ? 'a questão ' : 'as questões ') + blank.map(j => pad(j + 1)).join(', ') + '. Responda todas para enviar.') : null,
        marked.length ? el('p', { class: 'qz-flagged' }, icon('bookmark'), 'Para revisar: ', marked.map(j => el('button', { type: 'button', class: 'qz-link', onclick: () => { st.i = j; st.view = 'question'; paint(true); } }, 'questão ' + pad(j + 1)))) : null,
        el('ol', { class: 'qz-review-list' }, items.map((q, j) => el('li', { 'data-state': stateOf(j) },
          el('button', { type: 'button', class: 'qz-review-item', onclick: () => { st.i = j; st.view = 'question'; paint(true); } },
            el('span', { class: 'qz-review-n', text: pad(j + 1) }), el('span', { class: 'qz-review-q', text: q.prompt }),
            el('span', { class: 'qz-review-a', text: st.answers[j] === null ? 'Sem resposta' : LETTERS[st.answers[j]] + ') ' + q.options[st.answers[j]] }))))),
        st.confirm ? el('p', { class: 'qz-confirm' }, icon('info'), 'Esta tentativa conta no limite de ' + opts.perWindow + ' a cada 24 horas' + (opts.left ? ' (restam ' + opts.left + ')' : '') + '. Confira e confirme o envio.') : null,
        el('div', { class: 'qz-nav' }, el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => { st.view = 'question'; paint(true); } }, icon('chevron-left'), 'Voltar às questões'), send),
        status);
    }
    function paint(focus) {
      if (st.view === 'result') { root.replaceChildren(result(opts, items, st.result, st.answers)); if (focus) root.querySelector('.qz-num')?.focus(); return; }
      root.replaceChildren(el('div', { class: 'qz', 'data-view': st.view }, el('div', { class: 'qz-main' }, st.view === 'review' ? review() : question()), board()));
      if (focus) root.querySelector('.qz-num')?.focus({ preventScroll: false });
    }
    paint(false);
    return { state: st };
  }

  // Resultado: aproveitamento em anel, aprovação e a correção (todas, acertos e erros). A resposta correta e o comentário
  // aparecem só com a aprovação (gabarito comentado); antes disso, a correção mostra o que foi marcado e se acertou.
  function result(opts, items, res, answers) {
    const pct = res.percent, passed = res.passed;
    const R = 52, C = 2 * Math.PI * R;
    const ring = svg('svg', { viewBox: '0 0 128 128', class: 'qz-ring', 'aria-hidden': 'true' },
      svg('circle', { cx: 64, cy: 64, r: R, class: 'track' }),
      svg('circle', { cx: 64, cy: 64, r: R, class: 'value' + (passed ? ' ok' : ''), 'stroke-dasharray': C.toFixed(1), 'stroke-dashoffset': (C * (1 - pct / 100)).toFixed(1) }));
    const list = (res.results || []).map((r, j) => ({ ...r, j }));
    let tab = 'todas';
    const panel = el('div', { class: 'qz-fix-list' });
    const tabs = el('div', { class: 'qz-tabs', role: 'tablist', 'aria-label': 'Correção da prova' });
    const sets = { todas: list, acertos: list.filter(r => r.right), erros: list.filter(r => !r.right) };
    const names = { todas: 'Todas', acertos: 'Acertos', erros: 'Erros' };
    function paintTabs() {
      tabs.replaceChildren(...Object.keys(sets).map(k => el('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === k), id: 'qzTab-' + k, 'aria-controls': 'qzFix',
        onclick: () => { tab = k; paintTabs(); } }, names[k] + ' (' + sets[k].length + ')')));
      panel.replaceChildren(...(sets[tab].length ? sets[tab].map(r => {
        const q = items[r.j];
        return el('details', { class: 'qz-fix', 'data-right': String(r.right), open: tab === 'erros' && r === sets.erros[0] ? true : null },
          el('summary', {}, el('span', { class: 'badge ' + (r.right ? 'ok' : 'danger'), text: 'Questão ' + pad(r.j + 1) }), el('span', { class: 'qz-fix-q', text: q.prompt })),
          el('dl', { class: 'qz-fix-facts' }, el('div', {}, el('dt', { text: 'Sua resposta' }), el('dd', { text: LETTERS[answers[r.j]] + ') ' + q.options[answers[r.j]] })),
            r.correct !== undefined ? el('div', {}, el('dt', { text: 'Resposta correta' }), el('dd', { text: LETTERS[r.correct] + ') ' + q.options[r.correct] })) : null),
          r.explanation ? el('p', { class: 'qz-fix-why' }, icon('info'), r.explanation)
            : !r.right ? el('p', { class: 'qz-fix-why' }, icon('info'), 'A resposta correta e o comentário aparecem no gabarito comentado depois da aprovação. Revise o conteúdo do curso e tente de novo.') : null);
      }) : [el('p', { class: 'muted', text: tab === 'erros' ? 'Nenhum erro nesta tentativa.' : 'Nenhuma questão nesta lista.' })]));
      panel.setAttribute('aria-labelledby', 'qzTab-' + tab);
    }
    panel.id = 'qzFix'; panel.setAttribute('role', 'tabpanel');
    paintTabs();
    const art = window.NEXO_AVA_IMAGES?.banner(passed ? 'cada-conquista' : 'errar-faz-parte', { cls: 'qz-result-art', decorative: true, sizes: '(max-width: 720px) 86vw, 360px' });
    return el('div', { class: 'qz-result' },
      el('section', { class: 'qz-score card', 'aria-labelledby': 'qzScoreTitle' },
        el('h2', { class: 'qz-num', id: 'qzScoreTitle', tabindex: '-1', text: 'Seu resultado' }),
        el('div', { class: 'qz-ring-box' }, ring, el('div', { class: 'qz-ring-text' }, el('strong', { text: pct + '%' }), el('small', { text: res.correct + ' de ' + items.length + ' acertos' }))),
        el('p', { class: 'qz-verdict' + (passed ? ' ok' : '') }, icon(passed ? 'award' : 'rotate-ccw'), passed ? 'Você passou!' : 'Ainda não foi desta vez'),
        el('p', { class: 'muted', text: passed ? 'Você atingiu o mínimo de ' + res.passPercent + '%.' + (res.certificate ? ' O seu certificado foi emitido.' : ' Complete o nome e o CPF em Meus dados para emitir o certificado.')
          : 'O mínimo é ' + res.passPercent + '%. Revise o conteúdo e tente de novo quando estiver pronto.' }),
        art,
        el('div', { class: 'qz-result-actions' }, ...(opts.actions?.(res) || []))),
      el('section', { class: 'qz-fix-box card', 'aria-labelledby': 'qzFixTitle' }, el('h2', { id: 'qzFixTitle', text: 'Correção da prova' }), tabs, panel));
  }

  // ---------- Atividade prática: roteiro e uma etapa por tela ----------
  // opts: { root, slug, index, activity: { title, instructions, deliverable, checklist, done }, state, materials, complete() }
  // state guarda a etapa aberta e as etapas feitas enquanto a sala de aula está aberta (state.step 0 é o roteiro).
  const list = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
  function activity(opts) {
    const a = opts.activity, steps = a.checklist, n = steps.length, st = opts.state;
    if (!Array.isArray(st.done) || st.done.length !== n) st.done = steps.map(() => false);
    if (a.done) st.done = steps.map(() => true);
    if (!(st.step >= 0 && st.step <= n)) st.step = 0;
    const count = () => st.done.filter(Boolean).length;
    const go = step => { st.step = Math.max(0, Math.min(n, step)); paint(true); };
    const dot = (j, current) => el('span', { class: 'act-dot', 'aria-hidden': 'true' }, st.done[j] && !current ? icon('check', 'icon sm') : String(j + 1));
    function route() {
      const next = st.done.findIndex(d => !d);
      return el('div', { class: 'act' },
        el('section', { class: 'act-intro', 'aria-labelledby': 'actWhat' },
          el('h2', { id: 'actWhat', tabindex: '-1', text: 'O que fazer' }),
          el('p', { class: 'act-text', text: a.instructions }),
          visual({ prompt: a.instructions }, { slug: opts.slug, index: opts.index }),
          el('div', { class: 'act-deliver' }, icon('file', 'icon'), el('div', {}, el('strong', { text: 'Entrega' }), el('p', { text: a.deliverable })))),
        el('aside', { class: 'act-route card', 'aria-labelledby': 'actRoute' },
          el('div', { class: 'qz-side-head' }, el('h2', { id: 'actRoute', text: 'Seu roteiro' }), el('span', { class: 'qz-count', text: count() + ' de ' + n + ' etapas' })),
          el('div', { class: 'qz-meter', 'aria-hidden': 'true' }, el('span', { style: 'width:' + Math.round(count() * 100 / n) + '%' })),
          el('ol', { class: 'act-list' }, steps.map((t, j) => el('li', { 'data-done': String(st.done[j]) },
            el('button', { type: 'button', class: 'act-item', onclick: () => go(j + 1) }, dot(j, false),
              el('span', { class: 'act-item-text', text: t }), el('span', { class: 'sr-only', text: st.done[j] ? ' (concluída)' : ' (pendente)' }))))),
          a.done ? el('button', { type: 'button', class: 'btn btn-ghost wide', disabled: true }, icon('check-circle', 'icon sm'), 'Atividade concluída')
            : el('button', { type: 'button', class: 'btn btn-primary wide', onclick: () => go(next < 0 ? n : next + 1) },
              count() === 0 ? 'Começar a atividade' : 'Continuar da etapa ' + pad((next < 0 ? n - 1 : next) + 1), icon('arrow-right', 'icon sm')),
          opts.materials ? el('a', { class: 'link-more', href: opts.materials }, icon('download', 'icon sm'), 'Arquivos de prática na aba Materiais da aula') : null));
    }
    function run() {
      const j = st.step - 1, last = j === n - 1, t = steps[j];
      const missing = st.done.map((d, k) => !d && k !== j ? k : null).filter(k => k !== null);
      const status = el('p', { class: 'form-status', role: 'status' });
      const label = a.done ? (last ? 'Voltar ao roteiro' : 'Próxima etapa') : last ? 'Concluir a atividade' : 'Concluir etapa';
      const main = el('button', { type: 'button', class: 'btn btn-primary', disabled: !a.done && last && missing.length > 0 },
        !a.done && last ? icon('check-circle', 'icon sm') : null, label, a.done && last ? null : !last ? icon('arrow-right', 'icon sm') : null);
      main.addEventListener('click', async () => {
        if (a.done) return go(last ? 0 : st.step + 1);
        if (!last) { st.done[j] = true; return go(st.step + 1); }
        st.done[j] = true; main.disabled = true; status.textContent = 'Salvando a atividade…';
        try { await opts.complete(); }
        catch (e) { st.done[j] = false; main.disabled = false; status.textContent = e.message; }
      });
      const stepper = el('ol', { class: 'act-stepper', 'aria-label': 'Etapas da atividade' }, steps.map((s2, k) => {
        const state = k === j ? 'atual' : st.done[k] ? 'feita' : 'pendente';
        return el('li', { 'data-state': state },
          el('button', { type: 'button', 'aria-current': state === 'atual' ? 'step' : null, onclick: () => go(k + 1),
            'aria-label': 'Etapa ' + (k + 1) + ' de ' + n + ': ' + s2 + ' (' + { atual: 'atual', feita: 'concluída', pendente: 'pendente' }[state] + ')' },
          dot(k, state === 'atual'), el('span', { class: 'act-lbl', 'aria-hidden': 'true', text: s2 })));
      }));
      const art = visual({ prompt: t }, { slug: opts.slug, index: (opts.index || 0) + j + 1 });
      return el('div', { class: 'act-run' }, stepper,
        el('section', { class: 'act-card card' + (art ? ' with-art' : ''), 'aria-labelledby': 'actStep' },
          el('div', { class: 'act-card-main' },
            el('p', { class: 'qz-kicker', text: 'Etapa ' + pad(j + 1) + ' de ' + pad(n) }),
            el('h2', { id: 'actStep', class: 'act-title', tabindex: '-1', text: t }),
            st.done[j] ? el('p', { class: 'act-ok' }, icon('check-circle', 'icon sm'), el('span', { text: 'Etapa concluída.' }))
              : el('p', { class: 'act-tip' }, icon('info', 'icon sm'), el('span', { text: 'Faça esta etapa no seu arquivo e clique em "' + label + '" quando terminar.' })),
            !a.done && last && missing.length ? el('p', { class: 'qz-warn' }, icon('alert', 'icon sm'),
              el('span', { text: 'Para concluir a atividade, falta' + (missing.length > 1 ? 'm as etapas ' : ' a etapa ') + list(missing.map(k => pad(k + 1))) + '.' }),
              missing.map(k => el('button', { type: 'button', class: 'qz-link', onclick: () => go(k + 1) }, 'Ir para a etapa ' + pad(k + 1)))) : null,
            el('details', { class: 'act-recall' }, el('summary', { text: 'Rever as instruções da atividade' }), el('p', { text: a.instructions }),
              el('p', {}, el('strong', { text: 'Entrega: ' }), a.deliverable)),
            el('div', { class: 'qz-nav' },
              el('button', { type: 'button', class: 'btn btn-ghost', onclick: () => go(st.step - 1) }, icon('chevron-left', 'icon sm'), j === 0 ? 'Voltar ao roteiro' : 'Etapa anterior'),
              main),
            status),
          art ? el('div', { class: 'act-card-art' }, art) : null));
    }
    function paint(focus) {
      opts.root.replaceChildren(st.step === 0 ? route() : run());
      if (focus) opts.root.querySelector(st.step === 0 ? '#actWhat' : '#actStep')?.focus();
    }
    paint(false);
    return { state: st, go };
  }

  window.NexoQuestoes = Object.freeze({ visual, exam, result, chartArt, references, activity });
})();
