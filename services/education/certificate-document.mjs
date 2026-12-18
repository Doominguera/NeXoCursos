// Certificado de conclusão em PDF (A4 paisagem), gerado no próprio Worker, sem serviços externos:
// fontes-padrão do PDF (texto selecionável), desenho vetorial (logotipo, molduras, selo e QR Code) e
// conteúdo compactado. O layout segue o modelo aprovado; nomes e cursos longos reduzem o corpo do texto
// e, se preciso, quebram em duas linhas, sem invadir o QR Code nem as molduras.
import { WIDTHS, BASE } from './pdf-fonts.mjs';
import { matrix } from './qr.mjs';

const W = 842, H = 595;
const FONT_KEYS = Object.keys(BASE);
const FONT_ID = Object.fromEntries(FONT_KEYS.map((k, i) => [k, 'F' + (i + 1)]));
const CP1252 = { 8364: 128, 8218: 130, 402: 131, 8222: 132, 8230: 133, 8224: 134, 8225: 135, 710: 136, 8240: 137, 352: 138,
  8249: 139, 338: 140, 381: 142, 8216: 145, 8217: 146, 8220: 147, 8221: 148, 8226: 149, 8211: 150, 8212: 151, 732: 152,
  8482: 153, 353: 154, 8250: 155, 339: 156, 382: 158, 376: 159 };

// Texto em WinAnsi (o que as fontes-padrão do PDF sabem desenhar). Letras fora da tabela perdem só o acento.
export function winAnsi(text) {
  const out = [];
  for (const ch of String(text).normalize('NFC')) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) out.push(c);
    else if (c >= 160 && c <= 255) out.push(c);
    else if (CP1252[c]) out.push(CP1252[c]);
    else {
      const plain = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const p = plain.codePointAt(0);
      out.push(plain.length && p >= 32 && p < 127 ? p : 63);
    }
  }
  return out;
}
export function textWidth(text, font, size, spacing = 0) {
  const codes = winAnsi(text), table = WIDTHS[font];
  return codes.reduce((sum, c) => sum + (table[c - 32] || 0), 0) * size / 1000 + spacing * Math.max(0, codes.length - 1);
}
const hex = codes => '<' + codes.map(c => c.toString(16).padStart(2, '0')).join('') + '>';
const n = v => (Math.round(v * 100) / 100).toString();
const color = (value, stroke = false) => {
  const v = parseInt(value.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map(c => n(c / 255)).join(' ') + (stroke ? ' RG' : ' rg');
};

const NAVY = '#0e3354', INK = '#1d3447', SOFT = '#4a6072', TEAL = '#0f6b78', GOLD = '#b8892b', GOLD_2 = '#d9b44a',
  GOLD_3 = '#f3de8a', PAPER = '#fcfbf7', CYAN = '#2fd3df', EMBER = '#e0892f';

// Quebra equilibrada em até duas linhas, no maior corpo que couber.
// Quebra gulosa em várias linhas (lista de cursos da trilha): diminui a letra até caber no número de linhas.
export function wrapLines(text, font, maxWidth, size, maxLines) {
  const words = String(text).trim().split(/\s+/);
  for (let s = size; s >= 7.5; s -= 0.5) {
    const lines = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? cur + ' ' + w : w;
      if (textWidth(next, font, s) <= maxWidth) cur = next; else { if (cur) lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (lines.length <= maxLines) return { size: s, lines };
  }
  return { size: 7.5, lines: [String(text).trim()] };
}
export function fitLines(text, font, maxWidth, maxSize, minSize, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  for (let size = maxSize; size >= minSize; size -= 0.5) {
    if (textWidth(text, font, size) <= maxWidth) return { size, lines: [String(text).trim()] };
  }
  if (maxLines < 2 || words.length < 2) {
    let size = minSize;
    while (size > 8 && textWidth(text, font, size) > maxWidth) size -= 0.5;
    return { size, lines: [String(text).trim()] };
  }
  for (let size = maxSize * 0.86; size >= minSize * 0.8; size -= 0.5) {
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const wa = textWidth(a, font, size), wb = textWidth(b, font, size);
      if (wa <= maxWidth && wb <= maxWidth && (!best || Math.max(wa, wb) < best.w)) best = { w: Math.max(wa, wb), lines: [a, b] };
    }
    if (best) return { size, lines: best.lines };
  }
  let size = minSize * 0.8;
  const half = Math.ceil(words.length / 2), lines = [words.slice(0, half).join(' '), words.slice(half).join(' ')];
  while (size > 8 && lines.some(l => textWidth(l, font, size) > maxWidth)) size -= 0.5;
  return { size, lines };
}

class Canvas {
  constructor() { this.ops = []; }
  push(...lines) { this.ops.push(...lines); return this; }
  text(str, font, size, x, y, fill = INK, { align = 'left', spacing = 0 } = {}) {
    const w = textWidth(str, font, size, spacing);
    const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    this.push('BT', '/' + FONT_ID[font] + ' ' + n(size) + ' Tf', color(fill), n(spacing) + ' Tc', n(left) + ' ' + n(y) + ' Td', hex(winAnsi(str)) + ' Tj', 'ET');
    return w;
  }
  rect(x, y, w, h, fill) { return this.push(color(fill), [x, y, w, h].map(n).join(' ') + ' re f'); }
  strokeRect(x, y, w, h, stroke, width) { return this.push(color(stroke, true), n(width) + ' w', [x, y, w, h].map(n).join(' ') + ' re S'); }
  line(x1, y1, x2, y2, stroke, width) { return this.push(color(stroke, true), n(width) + ' w', `${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`); }
  circlePath(cx, cy, r) {
    const k = 0.5523 * r;
    return [`${n(cx + r)} ${n(cy)} m`, `${n(cx + r)} ${n(cy + k)} ${n(cx + k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c`,
      `${n(cx - k)} ${n(cy + r)} ${n(cx - r)} ${n(cy + k)} ${n(cx - r)} ${n(cy)} c`, `${n(cx - r)} ${n(cy - k)} ${n(cx - k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c`,
      `${n(cx + k)} ${n(cy - r)} ${n(cx + r)} ${n(cy - k)} ${n(cx + r)} ${n(cy)} c`];
  }
  circle(cx, cy, r, fill, stroke, width) {
    const path = this.circlePath(cx, cy, r);
    if (fill && stroke) return this.push(color(fill), color(stroke, true), n(width) + ' w', ...path, 'B');
    if (fill) return this.push(color(fill), ...path, 'f');
    return this.push(color(stroke, true), n(width) + ' w', ...path, 'S');
  }
  roundedPath(x, y, w, h, r) {
    const k = 0.5523 * r;
    return [`${n(x + r)} ${n(y)} m`, `${n(x + w - r)} ${n(y)} l`, `${n(x + w - r + k)} ${n(y)} ${n(x + w)} ${n(y + r - k)} ${n(x + w)} ${n(y + r)} c`,
      `${n(x + w)} ${n(y + h - r)} l`, `${n(x + w)} ${n(y + h - r + k)} ${n(x + w - r + k)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)} c`,
      `${n(x + r)} ${n(y + h)} l`, `${n(x + r - k)} ${n(y + h)} ${n(x)} ${n(y + h - r + k)} ${n(x)} ${n(y + h - r)} c`,
      `${n(x)} ${n(y + r)} l`, `${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)} c`, 'h'];
  }
  polygon(points, fill) { return this.push(color(fill), ...points.map(([x, y], i) => `${n(x)} ${n(y)} ${i ? 'l' : 'm'}`), 'h f'); }
  diamond(cx, cy, r, fill) { return this.polygon([[cx, cy + r], [cx + r, cy], [cx, cy - r], [cx - r, cy]], fill); }
  star(cx, cy, outer, inner, fill) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? inner : outer;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return this.polygon(pts, fill);
  }
  // Logotipo oficial da NeXo (o mesmo do site): quadrado arredondado, "N" contínuo e dois pontos.
  logo(x, y, size, { watermark = false } = {}) {
    const s = size / 34, X = v => x + v * s, Y = v => y + (34 - v) * s;
    if (!watermark) this.push(color(NAVY), ...this.roundedPath(x, y, size, size, 8 * s), 'f');
    else this.push(color(NAVY, true), n(1.6 * s) + ' w', ...this.roundedPath(x, y, size, size, 8 * s), 'S');
    this.push(color(watermark ? NAVY : '#ffffff', true), n(3 * s) + ' w', '1 J', '1 j',
      `${n(X(10))} ${n(Y(24))} m ${n(X(10))} ${n(Y(10))} l ${n(X(24))} ${n(Y(24))} l ${n(X(24))} ${n(Y(10))} l S`, '0 J', '0 j');
    this.circle(X(10), Y(10), 3 * s, watermark ? NAVY : CYAN);
    this.circle(X(24), Y(24), 3 * s, watermark ? NAVY : CYAN);
    return this;
  }
  qr(payload, x, y, size) {
    const q = matrix(payload), quiet = 2, cell = size / (q.size + quiet * 2);
    this.rect(x, y, size, size, '#ffffff').push(color(NAVY));
    for (let r = 0; r < q.size; r++) {
      let start = -1;
      for (let c = 0; c <= q.size; c++) {
        const dark = c < q.size && q.dark(r, c);
        if (dark && start < 0) start = c;
        if (!dark && start >= 0) {
          this.push([x + (quiet + start) * cell, y + size - (quiet + r + 1) * cell, (c - start) * cell, cell].map(n).join(' ') + ' re');
          start = -1;
        }
      }
    }
    return this.push('f');
  }
}

const date = (seconds, long = true) => new Intl.DateTimeFormat('pt-BR', long
  ? { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Sao_Paulo' }
  : { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' }).format(new Date(seconds * 1000));
export const formatGrade = tenths => (tenths / 10).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Desenha a página. Devolve o fluxo de conteúdo e o retângulo clicável do QR Code.
export function drawCertificate(data) {
  const c = new Canvas(), cx = W / 2;
  c.rect(0, 0, W, H, PAPER);
  // Marca-d'água discreta: o símbolo da NeXo em contorno, quase transparente.
  c.push('q', '/GW gs').logo(cx - 150, H / 2 - 165, 300, { watermark: true }).push('Q');
  // Molduras: azul-marinho por fora, filete duplo dourado por dentro e ornamentos nos cantos.
  c.strokeRect(16, 16, W - 32, H - 32, NAVY, 3);
  c.strokeRect(25, 25, W - 50, H - 50, GOLD, 1.3);
  c.strokeRect(29.5, 29.5, W - 59, H - 59, GOLD_2, 0.5);
  for (const [x, y] of [[25, 25], [W - 25, 25], [25, H - 25], [W - 25, H - 25]]) c.diamond(x, y, 6, GOLD);
  // Cabeçalho: logotipo e nome da escola; código de autenticidade à direita.
  c.logo(56, H - 86, 36);
  c.text('NeXo Cursos', 'helveticaBold', 17, 102, H - 67, NAVY);
  c.text('Educação online', 'helvetica', 9, 102, H - 80, SOFT);
  c.text('Código de autenticidade', 'helvetica', 8.5, W - 58, H - 64, SOFT, { align: 'right' });
  c.text(data.code, 'helveticaBold', 11.5, W - 58, H - 79, NAVY, { align: 'right', spacing: 0.6 });

  // Corpo do texto, de cima para baixo, centralizado e limitado à largura útil.
  const maxWidth = 640;
  let y = 452;
  c.text('CERTIFICADO DE CONCLUSÃO', 'timesBold', 27, cx, y, NAVY, { align: 'center', spacing: 3.2 });
  y -= 15;
  c.line(cx - 92, y, cx - 10, y, GOLD, 1.1).line(cx + 10, y, cx + 92, y, GOLD, 1.1).diamond(cx, y, 4, GOLD);
  y -= 27;
  c.text('A NeXo Cursos certifica que', 'timesItalic', 15, cx, y, SOFT, { align: 'center' });
  const name = fitLines(data.studentName, 'timesBold', maxWidth, 36, 22);
  y -= 12 + name.size;
  let widest = 0;
  for (const [i, line] of name.lines.entries()) {
    if (i) y -= name.size * 1.12;
    widest = Math.max(widest, c.text(line, 'timesBold', name.size, cx, y, NAVY, { align: 'center' }));
  }
  y -= 11;
  const rule = Math.min(maxWidth, widest + 48);
  c.line(cx - rule / 2, y, cx + rule / 2, y, GOLD_2, 0.8);
  y -= 24;
  const trail = Array.isArray(data.trail) && data.trail.length > 0;
  c.text('CPF ' + data.cpf + (trail ? ', concluiu integralmente a trilha' : ', concluiu com aproveitamento o curso'), 'times', 14.5, cx, y, INK, { align: 'center' });
  const course = fitLines(data.courseTitle, 'timesBoldItalic', maxWidth, 22, 15);
  y -= 8 + course.size;
  for (const [i, line] of course.lines.entries()) {
    if (i) y -= course.size * 1.15;
    c.text(line, 'timesBoldItalic', course.size, cx, y, TEAL, { align: 'center' });
  }
  y -= 26;
  if (trail) {
    // Certificado de trilha: carga horária validada (soma dos cursos, cada um uma vez) e a lista dos cursos.
    c.text('com carga horária validada de ' + data.hours + ' horas, somando os ' + data.trail.length + ' cursos concluídos:', 'times', 14.5, cx, y, INK, { align: 'center' });
    const list = wrapLines(data.trail.join('  ·  '), 'times', maxWidth, 10.5, 4);
    for (const line of list.lines) { y -= list.size * 1.5; c.text(line, 'times', list.size, cx, y, SOFT, { align: 'center' }); }
    y -= 19;
    c.text('cumprindo os requisitos de conclusão de todos os cursos da trilha.', 'times', 14.5, cx, y, INK, { align: 'center' });
  } else {
    c.text('com carga horária de ' + data.hours + ' horas e nota ' + formatGrade(data.gradeTenths) + ' na avaliação final,', 'times', 14.5, cx, y, INK, { align: 'center' });
    y -= 19;
    c.text('cumprindo os requisitos de conclusão do curso.', 'times', 14.5, cx, y, INK, { align: 'center' });
  }

  // Rodapé: datas e assinatura institucional (sem assinaturas pessoais), selo de conclusão e QR Code.
  const base = 70;
  c.text('Conclusão em ' + date(data.completedAt), 'helvetica', 10.5, 62, base + 92, INK);
  c.text('Emissão em ' + date(data.issuedAt), 'helvetica', 10.5, 62, base + 76, INK);
  c.line(62, base + 60, 230, base + 60, GOLD, 0.9);
  c.text('NeXo Cursos', 'timesBold', 15, 62, base + 40, NAVY);
  c.text('Transformando conhecimento em oportunidades.', 'timesItalic', 11, 62, base + 25, SOFT);

  // Selo de conclusão: medalha dourada com fitas, estrela e a palavra "Concluído".
  const sx = cx, sy = base + 62;
  c.polygon([[sx - 22, sy - 20], [sx - 34, sy - 62], [sx - 21, sy - 55], [sx - 13, sy - 66], [sx - 4, sy - 24]], EMBER);
  c.polygon([[sx + 22, sy - 20], [sx + 34, sy - 62], [sx + 21, sy - 55], [sx + 13, sy - 66], [sx + 4, sy - 24]], GOLD);
  c.circle(sx, sy, 38, GOLD_2, GOLD, 1.6);
  c.circle(sx, sy, 31, null, GOLD_3, 1.2);
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    c.circle(sx + 34.5 * Math.cos(a), sy + 34.5 * Math.sin(a), 0.9, GOLD_3);
  }
  c.star(sx, sy + 7, 11, 4.6, '#fff8e0');
  c.text('CONCLUÍDO', 'helveticaBold', 7.2, sx, sy - 14, '#6b4a0c', { align: 'center', spacing: 1 });

  const qs = 88, qx = W - 58 - qs, qy = base - 2;
  c.qr(data.verifyUrl, qx, qy, qs);
  c.strokeRect(qx - 0.5, qy - 0.5, qs + 1, qs + 1, GOLD_2, 0.6);
  // Bloco de verificação: alinhado à direita, junto ao QR Code, sem avançar sobre o selo central.
  const tx = qx - 12, room = tx - (sx + 52);
  c.text('Verificação de autenticidade', 'helveticaBold', 9, tx, qy + 76, NAVY, { align: 'right' });
  c.text('Aponte a câmera para o QR Code ou', 'helvetica', 8.5, tx, qy + 63, SOFT, { align: 'right' });
  c.text('informe o código na página', 'helvetica', 8.5, tx, qy + 51, SOFT, { align: 'right' });
  const page = data.verifyHost + '/certificado';
  let size = 8.5;
  while (size > 7.5 && textWidth(page, 'helveticaBold', size) > room) size -= 0.25;
  if (textWidth(page, 'helveticaBold', size) <= room) c.text(page, 'helveticaBold', size, tx, qy + 39, TEAL, { align: 'right' });
  else {
    size = 8.5;
    while (size > 6 && textWidth(data.verifyHost, 'helveticaBold', size) > room) size -= 0.25;
    c.text(data.verifyHost, 'helveticaBold', size, tx, qy + 39, TEAL, { align: 'right' });
    c.text('/certificado', 'helveticaBold', size, tx, qy + 29, TEAL, { align: 'right' });
  }
  c.text(data.code, 'helveticaBold', 10, tx, qy + 12, NAVY, { align: 'right', spacing: 0.5 });
  return { stream: c.ops.join('\n'), link: [qx, qy, qx + qs, qy + qs] };
}

const utf16 = text => '<FEFF' + Array.from(String(text)).map(ch => {
  const c = ch.codePointAt(0);
  if (c > 0xffff) { const v = c - 0x10000; return ((0xd800 + (v >> 10)).toString(16) + (0xdc00 + (v & 0x3ff)).toString(16)).padStart(8, '0'); }
  return c.toString(16).padStart(4, '0');
}).join('').toUpperCase() + '>';
const pdfDate = seconds => 'D:' + new Date(seconds * 1000).toISOString().replace(/[-:T]/g, '').slice(0, 14) + 'Z';

async function deflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Monta o arquivo PDF (objetos, tabela xref e trailer) a partir dos dados do certificado.
export async function certificatePdf(data) {
  const { stream, link } = drawCertificate(data);
  const enc = new TextEncoder();
  const content = await deflate(enc.encode(stream));
  const fontObjects = FONT_KEYS.map(k => `<< /Type /Font /Subtype /Type1 /BaseFont /${BASE[k]} /Encoding /WinAnsiEncoding >>`);
  const fontStart = 5;
  const gsId = fontStart + fontObjects.length, annotId = gsId + 1, infoId = annotId + 1;
  const fonts = FONT_KEYS.map((k, i) => `/${FONT_ID[k]} ${fontStart + i} 0 R`).join(' ');
  const uri = data.verifyUrl.replace(/[()\\]/g, m => '\\' + m);
  const objects = [
    `<< /Type /Catalog /Pages 2 0 R /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >> >>`,
    `<< /Type /Pages /Kids [3 0 R] /Count 1 >>`,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << ${fonts} >> /ExtGState << /GW ${gsId} 0 R >> >> /Contents 4 0 R /Annots [${annotId} 0 R] >>`,
    'stream', // objeto 4: conteúdo compactado, montado abaixo
    ...fontObjects,
    `<< /Type /ExtGState /CA 0.055 /ca 0.055 >>`,
    `<< /Type /Annot /Subtype /Link /Rect [${link.map(n).join(' ')}] /Border [0 0 0] /A << /S /URI /URI (${uri}) >> >>`,
    `<< /Title ${utf16((Array.isArray(data.trail) && data.trail.length ? 'Certificado de trilha — ' : 'Certificado de conclusão — ') + data.courseTitle)} /Author ${utf16('NeXo Cursos')} /Subject ${utf16('Certificado ' + data.code)} /Creator ${utf16('NeXo Cursos')} /Producer ${utf16('NeXo Cursos')} /CreationDate (${pdfDate(data.issuedAt)}) >>`
  ];
  const parts = [new Uint8Array([...enc.encode('%PDF-1.7\n%'), 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])];
  const offsets = [];
  let length = parts[0].length;
  objects.forEach((body, i) => {
    offsets.push(length);
    const id = i + 1;
    let chunk;
    if (id === 4) {
      const head = enc.encode(`${id} 0 obj\n<< /Length ${content.length} /Filter /FlateDecode >>\nstream\n`);
      const tail = enc.encode('\nendstream\nendobj\n');
      chunk = new Uint8Array(head.length + content.length + tail.length);
      chunk.set(head, 0); chunk.set(content, head.length); chunk.set(tail, head.length + content.length);
    } else chunk = enc.encode(`${id} 0 obj\n${body}\nendobj\n`);
    parts.push(chunk);
    length += chunk.length;
  });
  const idHex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(data.id + data.code))).slice(0, 16), b => b.toString(16).padStart(2, '0')).join('');
  const xref = 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n' + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoId} 0 R /ID [<${idHex}> <${idHex}>] >>\nstartxref\n${length}\n%%EOF\n`;
  parts.push(enc.encode(xref));
  const total = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
