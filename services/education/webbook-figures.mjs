// Figuras do WebBook (pedido de 19/12/2026): ilustrações vetoriais originais, geradas a partir do conteúdo de cada
// aula, para referência visual de quem prefere ler. Cada aula ganha um "mapa da aula" (título, objetivo e os três
// pontos principais ao lado de uma cena do tema do curso) e cada capítulo, o caminho das suas aulas. Nada é foto de
// banco de imagens nem marca de terceiros; o texto vem escapado e as figuras não têm scripts.
const FONT = "'Source Sans 3','Segoe UI',Arial,sans-serif";
const C = { bg: '#0B1622', panel: '#0F1E2D', line: '#1E3247', ink: '#EEF5FA', soft: '#C9D8E4', muted: '#8FB3CC', cyan: '#2FD3DF', ember: '#FF5E30', deep: '#050B12' };
// Cena de cada curso: o que a ilustração mostra ao lado do texto.
export const FAMILY = Object.freeze({
  'excel-basico': 'planilha', 'excel-intermediario': 'planilha', 'excel-avancado': 'planilha',
  'ia-do-zero-na-pratica': 'conversa', 'assistente-de-trabalho': 'tarefas', 'curriculo-linkedin-entrevistas-ia': 'curriculo',
  'automacoes-sem-codigo': 'fluxo', 'rota-de-transicao-de-carreira': 'rota', 'promocao-e-comunicacao-executiva': 'apresentacao',
  'de-clt-a-prestador-de-servicos': 'contrato'
});
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const x = text => String(text ?? '').replace(/[&<>"']/g, c => ESC[c]);
// Quebra por palavras pela largura aproximada da fonte (sem cortar o texto: as linhas que faltarem crescem a figura).
export function wrap(text, size, width) {
  const max = Math.max(8, Math.floor(width / (size * 0.56)));
  const lines = [];
  let line = '';
  for (const word of String(text ?? '').split(/\s+/).filter(Boolean)) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= max) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}
const tspans = (lines, xPos, size, lh) => lines.map((l, i) => `<tspan x="${xPos}" dy="${i ? Math.round(size * lh) : 0}">${x(l)}</tspan>`).join('');
const block = (lines, xPos, y, size, color, weight = 400, lh = 1.3) =>
  `<text x="${xPos}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}">${tspans(lines, xPos, size, lh)}</text>`;

// Fórmula citada na aula (para a barra de fórmulas da cena de planilha).
export function formulaOf(lesson) {
  const text = [lesson.explanation, lesson.examples, lesson.application, lesson.exercise?.prompt].flat().filter(Boolean).join(' ');
  const calls = text.match(/=[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9.]*\([^()]{0,40}(?:\([^()]{0,20}\)[^()]{0,20})?\)/g) || [];
  const short = calls.find(f => f.length <= 30);
  if (short) return short;
  const refs = text.match(/=\$?[A-Z]{1,2}\$?\d{1,4}(?:[*+\-/]\$?[A-Z]{1,2}\$?\d{1,4})+/);
  return refs ? refs[0] : null;
}

// Cenas (área de 300 × 300 a partir de x, y).
function scene(family, x0, y0, lesson) {
  const r = (x1, y1, w, h, fill, extra = '') => `<rect x="${x0 + x1}" y="${y0 + y1}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
  const line = (x1, y1, x2, y2, color = C.line, w = 2) => `<line x1="${x0 + x1}" y1="${y0 + y1}" x2="${x0 + x2}" y2="${y0 + y2}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  const t = (x1, y1, text, size, color, weight = 600, anchor = 'start') => `<text x="${x0 + x1}" y="${y0 + y1}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}">${x(text)}</text>`;
  const out = [];
  if (family === 'planilha') {
    // Janela de planilha: barra de fórmulas com a fórmula citada na aula, cabeçalho, seis linhas e a célula do resultado.
    const formula = formulaOf(lesson) || '=SOMA(D2:D5)';
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`), r(14, 14, 272, 34, C.deep, 'rx="8"'), t(26, 37, 'fx', 15, C.cyan, 700),
      line(50, 20, 50, 42, C.line, 1.5), t(60, 36.5, formula, formula.length > 18 ? 12.5 : 14, C.ink, 600));
    const gx = 14, gy = 62, rh = 32, widths = [60, 59, 60, 59];
    out.push(r(gx, gy, 272, 24, '#13283B', 'rx="4"'));
    let left = gx + 34;
    ['A', 'B', 'C', 'D'].forEach((c, i) => { out.push(t(left + widths[i] / 2, gy + 17, c, 12.5, C.muted, 700, 'middle')); left += widths[i]; });
    for (let row = 1; row <= 6; row++) {
      const yy = gy + 24 + (row - 1) * rh;
      out.push(t(gx + 17, yy + 21, String(row), 12.5, C.muted, 700, 'middle'), line(gx, yy + rh, gx + 272, yy + rh, C.line, 1));
      let lx = gx + 34;
      widths.forEach((w, col) => {
        if (row === 1) out.push(r(lx + 7, yy + 12, w - 22, 9, '#2A4A66', 'rx="3"'));
        else if (!(row === 6 && col === 3)) out.push(r(lx + 7, yy + 13, Math.round((w - 18) * (0.42 + ((row * 7 + col * 3) % 5) / 10)), 7, '#1E3A52', 'rx="3"'));
        lx += w;
      });
    }
    [34, 94, 153, 213].forEach(v => out.push(line(gx + v, gy, gx + v, gy + 24 + 6 * rh, C.line, 1)));
    out.push(r(gx + 213 + 2, gy + 24 + 5 * rh + 3, 55, rh - 6, 'none', `rx="4" stroke="${C.cyan}" stroke-width="2.5"`),
      r(gx + 213 + 10, gy + 24 + 5 * rh + 12, 36, 8, C.cyan, 'rx="3" opacity=".85"'));
  } else if (family === 'conversa') {
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`),
      r(96, 26, 180, 62, '#13283B', 'rx="16"'), line(114, 48, 250, 48, '#3B5C78', 7), line(114, 68, 210, 68, '#3B5C78', 7),
      r(24, 108, 210, 92, '#0E3354', 'rx="16"'), `<circle cx="${x0 + 46}" cy="${y0 + 132}" r="11" fill="${C.cyan}"/>`, t(46, 136.5, 'IA', 10.5, C.deep, 800, 'middle'),
      line(66, 132, 210, 132, '#4C8DB0', 7), line(44, 156, 214, 156, '#4C8DB0', 7), line(44, 178, 170, 178, '#4C8DB0', 7),
      r(96, 220, 180, 50, '#13283B', 'rx="16"'), line(114, 245, 236, 245, '#3B5C78', 7), r(24, 236, 50, 30, 'none', `rx="15" stroke="${C.ember}" stroke-width="2.5"`),
      `<circle cx="${x0 + 40}" cy="${y0 + 251}" r="3" fill="${C.ember}"/><circle cx="${x0 + 49}" cy="${y0 + 251}" r="3" fill="${C.ember}"/><circle cx="${x0 + 58}" cy="${y0 + 251}" r="3" fill="${C.ember}"/>`);
  } else if (family === 'tarefas') {
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`), t(24, 42, 'Hoje', 17, C.ink, 700), line(24, 56, 276, 56));
    [0, 1, 2, 3].forEach(i => {
      const yy = 82 + i * 52, done = i < 2;
      out.push(r(24, yy - 14, 24, 24, done ? C.cyan : 'none', `rx="6" stroke="${done ? C.cyan : '#3B5C78'}" stroke-width="2"`),
        done ? `<path d="M${x0 + 30} ${y0 + yy - 2} l5 5 l9 -10" fill="none" stroke="${C.deep}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : '',
        line(62, yy - 6, 62 + [170, 140, 190, 120][i], yy - 6, done ? '#2A4A66' : '#3B5C78', 8), line(62, yy + 9, 62 + [90, 110, 70, 100][i], yy + 9, '#1E3A52', 6));
    });
    out.push(`<circle cx="${x0 + 250}" cy="${y0 + 262}" r="22" fill="${C.ember}"/>`, `<path d="M${x0 + 250} ${y0 + 250} v12 l8 5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`);
  } else if (family === 'curriculo') {
    out.push(r(40, 10, 220, 280, '#F4F7FA', 'rx="12"'), `<circle cx="${x0 + 84}" cy="${y0 + 58}" r="24" fill="#BFD3E3"/>`,
      `<circle cx="${x0 + 84}" cy="${y0 + 52}" r="9" fill="#7C9AB3"/><path d="M${x0 + 68} ${y0 + 74} q16 -16 32 0" fill="#7C9AB3"/>`,
      r(120, 42, 110, 11, '#1F3A52', 'rx="4"'), r(120, 62, 80, 8, '#7C9AB3', 'rx="4"'));
    [0, 1, 2].forEach(i => {
      const yy = 106 + i * 58;
      out.push(r(62, yy, 70, 9, i === 1 ? C.ember : '#2FA9B5', 'rx="4"'), r(62, yy + 18, 176, 7, '#B7C7D6', 'rx="3"'), r(62, yy + 32, 150, 7, '#B7C7D6', 'rx="3"'));
    });
    out.push(r(170, 230, 112, 50, C.deep, `rx="12" stroke="${C.cyan}" stroke-width="2"`), `<path d="M${x0 + 190} ${y0 + 256} l9 9 l17 -19" fill="none" stroke="${C.cyan}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
      line(226, 256, 266, 256, '#3B5C78', 6));
  } else if (family === 'fluxo') {
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`),
      `<circle cx="${x0 + 60}" cy="${y0 + 70}" r="32" fill="#0E3354" stroke="${C.cyan}" stroke-width="2.5"/>`,
      `<path d="M${x0 + 64} ${y0 + 50} l-14 24 h12 l-6 18 l16 -26 h-12 z" fill="${C.cyan}"/>`,
      `<path d="M${x0 + 92} ${y0 + 70} h50" stroke="#3B5C78" stroke-width="3" marker-end="url(#seta)"/>`,
      r(150, 44, 126, 52, '#13283B', `rx="12" stroke="#3B5C78" stroke-width="2"`), line(168, 64, 256, 64, '#4C8DB0', 7), line(168, 80, 230, 80, '#2A4A66', 6),
      `<path d="M${x0 + 213} ${y0 + 98} v40" stroke="#3B5C78" stroke-width="3" marker-end="url(#seta)"/>`,
      `<path d="M${x0 + 213} ${y0 + 148} l40 34 l-40 34 l-40 -34 z" fill="#13283B" stroke="${C.ember}" stroke-width="2.5"/>`, t(213, 187, '?', 22, C.ember, 800, 'middle'),
      `<path d="M${x0 + 171} ${y0 + 182} h-60" stroke="#3B5C78" stroke-width="3" marker-end="url(#seta)"/>`,
      r(24, 156, 80, 52, '#13283B', `rx="12" stroke="#3B5C78" stroke-width="2"`), line(40, 176, 88, 176, '#4C8DB0', 7), line(40, 192, 74, 192, '#2A4A66', 6),
      `<path d="M${x0 + 213} ${y0 + 218} v28" stroke="#3B5C78" stroke-width="3" marker-end="url(#seta)"/>`,
      `<circle cx="${x0 + 213}" cy="${y0 + 270}" r="18" fill="${C.cyan}"/>`, `<path d="M${x0 + 204} ${y0 + 270} l6 6 l11 -12" fill="none" stroke="${C.deep}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`);
  } else if (family === 'rota') {
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`),
      `<path d="M${x0 + 40} ${y0 + 262} C ${x0 + 140} ${y0 + 262}, ${x0 + 40} ${y0 + 170}, ${x0 + 150} ${y0 + 160} S ${x0 + 250} ${y0 + 80}, ${x0 + 250} ${y0 + 52}" fill="none" stroke="#3B5C78" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/>`);
    [[40, 262, '1'], [150, 160, '2'], [250, 52, '3']].forEach(([cx, cy, n], i) => out.push(`<circle cx="${x0 + cx}" cy="${y0 + cy}" r="${i === 2 ? 24 : 19}" fill="${i === 2 ? C.ember : '#0E3354'}" stroke="${i === 2 ? C.ember : C.cyan}" stroke-width="2.5"/>`,
      t(cx, cy + 6, n, 17, i === 2 ? '#fff' : C.cyan, 800, 'middle')));
    out.push(`<path d="M${x0 + 250} ${y0 + 28} v-16 l22 8 l-22 8" fill="${C.cyan}"/>`);
  } else if (family === 'apresentacao') {
    out.push(r(0, 0, 300, 300, C.panel, `rx="16" stroke="${C.line}"`), r(24, 24, 252, 160, '#13283B', `rx="10" stroke="#3B5C78" stroke-width="2"`),
      r(52, 120, 30, 44, '#2A4A66', 'rx="4"'), r(98, 96, 30, 68, '#2FA9B5', 'rx="4"'), r(144, 74, 30, 90, C.cyan, 'rx="4"'),
      `<path d="M${x0 + 196} ${y0 + 150} l20 -26 l18 12 l24 -40" fill="none" stroke="${C.ember}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`,
      line(40, 48, 150, 48, '#4C8DB0', 7), line(150, 184, 150, 212, '#3B5C78', 4), line(110, 212, 190, 212, '#3B5C78', 4),
      `<circle cx="${x0 + 238}" cy="${y0 + 236}" r="17" fill="#BFD3E3"/><path d="M${x0 + 208} ${y0 + 292} q30 -52 60 0" fill="#BFD3E3"/>`,
      `<path d="M${x0 + 214} ${y0 + 250} l-34 -42" stroke="${C.ember}" stroke-width="3" stroke-linecap="round"/>`);
  } else {
    out.push(r(30, 14, 200, 272, '#F4F7FA', 'rx="12"'), r(54, 40, 120, 12, '#1F3A52', 'rx="4"'));
    [0, 1, 2, 3, 4].forEach(i => out.push(r(54, 74 + i * 26, i === 4 ? 100 : 150, 8, '#B7C7D6', 'rx="3"')));
    out.push(line(54, 236, 164, 236, '#1F3A52', 2), `<path d="M${x0 + 60} ${y0 + 228} q12 -18 22 -2 q8 12 18 -6 q8 -12 16 4" fill="none" stroke="${C.ember}" stroke-width="2.5" stroke-linecap="round"/>`,
      `<circle cx="${x0 + 236}" cy="${y0 + 226}" r="44" fill="${C.deep}" stroke="${C.cyan}" stroke-width="3"/>`, t(236, 238, 'R$', 30, C.cyan, 800, 'middle'));
  }
  return out.join('');
}

const DEFS = `<defs><marker id="seta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="#3B5C78"/></marker></defs>`;
const shell = (w, h, label, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${x(label)}">${DEFS}` +
  `<rect width="${w}" height="${h}" rx="24" fill="${C.bg}"/><rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="23" fill="none" stroke="${C.line}" stroke-width="2"/>${body}</svg>`;

// Mapa da aula: cena do curso, rótulo e duração, título, objetivo e os três pontos principais (resumo da aula).
export function lessonFigure(slug, lesson, tag) {
  const family = FAMILY[slug] || 'contrato';
  const W = 1000, left = 380, width = 580;
  const title = wrap(lesson.title, 30, width), objective = wrap(lesson.objective, 18, width);
  const points = (lesson.summary || []).slice(0, 3).map(p => wrap(p, 17, width - 52));
  let y = 76;
  const parts = [`<text x="${left}" y="${y - 26}" font-family="${FONT}" font-size="16" font-weight="700" fill="${C.cyan}">${x(tag)} · ${x(lesson.minutes)} min</text>`];
  parts.push(block(title, left, y + 8, 30, C.ink, 700, 1.2));
  y += 8 + (title.length - 1) * 36 + 34;
  parts.push(block(objective, left, y, 18, C.soft, 400, 1.35));
  y += (objective.length - 1) * 24 + 40;
  parts.push(`<line x1="${left}" y1="${y - 16}" x2="${left + width}" y2="${y - 16}" stroke="${C.line}" stroke-width="2"/>`);
  points.forEach((lines, i) => {
    parts.push(`<circle cx="${left + 15}" cy="${y + 4}" r="15" fill="${i === 0 ? C.ember : '#0E3354'}" stroke="${i === 0 ? C.ember : C.cyan}" stroke-width="2"/>`,
      `<text x="${left + 15}" y="${y + 10}" font-family="${FONT}" font-size="16" font-weight="800" fill="${i === 0 ? '#fff' : C.cyan}" text-anchor="middle">${i + 1}</text>`,
      block(lines, left + 46, y + 10, 17, C.ink, 400, 1.32));
    y += Math.max(38, lines.length * 22.5 + 18);
  });
  const H = Math.max(380, Math.round(y + 14));
  const sy = Math.round((H - 300) / 2);
  const label = 'Mapa da aula (' + tag + '), ' + lesson.title + '. Objetivo: ' + lesson.objective + ' Pontos principais: ' +
    (lesson.summary || []).slice(0, 3).map((p, i) => (i + 1) + ') ' + p).join(' ');
  return { svg: shell(W, H, label, scene(family, 40, sy, lesson) + parts.join('')), alt: label, width: W, height: H };
}

// Caminho do capítulo: as aulas do módulo em ordem, com número e título.
export function chapterFigure(slug, module, chapter) {
  const lessons = module.lessons || [];
  const W = 1000, n = Math.max(1, lessons.length), gap = (W - 160) / Math.max(1, n - 1);
  const titles = lessons.map(l => wrap(l.title, 17, n > 3 ? 190 : 250));
  const maxLines = Math.max(1, ...titles.map(t => t.length));
  const H = 150 + maxLines * 22 + 40;
  const parts = [`<text x="80" y="54" font-family="${FONT}" font-size="18" font-weight="700" fill="${C.cyan}">${x(chapter)} · ${x(module.title)}</text>`];
  const cy = 104;
  parts.push(`<line x1="80" y1="${cy}" x2="${n > 1 ? W - 80 : 80}" y2="${cy}" stroke="#3B5C78" stroke-width="4" stroke-dasharray="3 10" stroke-linecap="round"/>`);
  lessons.forEach((l, i) => {
    const cx = n > 1 ? 80 + i * gap : W / 2;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="22" fill="${i === n - 1 ? C.ember : '#0E3354'}" stroke="${i === n - 1 ? C.ember : C.cyan}" stroke-width="2.5"/>`,
      `<text x="${cx}" y="${cy + 6}" font-family="${FONT}" font-size="17" font-weight="800" fill="${i === n - 1 ? '#fff' : C.cyan}" text-anchor="middle">${i + 1}</text>`,
      `<text x="${cx}" y="${cy + 54}" font-family="${FONT}" font-size="17" font-weight="600" fill="${C.ink}" text-anchor="${n > 1 && i === 0 ? 'start' : n > 1 && i === n - 1 ? 'end' : 'middle'}">` +
      titles[i].map((t, k) => `<tspan x="${n > 1 && i === 0 ? cx - 22 : n > 1 && i === n - 1 ? cx + 22 : cx}" dy="${k ? 22 : 0}">${x(t)}</tspan>`).join('') + '</text>');
  });
  const label = chapter + ', ' + module.title + ': ' + lessons.map((l, i) => (i + 1) + ') ' + l.title).join(', ') + '.';
  return { svg: shell(W, H, label, parts.join('')), alt: label, width: W, height: H };
}
