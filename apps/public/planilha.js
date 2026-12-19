// NeXo Cursos — geração de planilhas no navegador: XLSX nativo (sem macros, sem conexões externas) e CSV compatível
// com o Excel. Segue o padrão visual do modelo de vendas da NeXo: título e subtítulo, subtotais das linhas visíveis,
// cabeçalho fixo, filtros nativos em todas as colunas, linhas alternadas, valores como números e códigos como texto.
// O mesmo arquivo roda no navegador e nos testes (Node), sem dependências.
(root => {
  const TZ = 10800; // America/Sao_Paulo (UTC−3)
  const enc = new TextEncoder();
  const esc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const colName = n => { let s = ''; for (n += 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const ref = (r, c) => colName(c) + (r + 1);
  // Data e hora no horário de Brasília, como número de série do Excel (ordenável).
  const serial = ts => (ts - TZ) / 86400 + 25569;
  const daySerial = day => Date.parse(day + 'T00:00:00Z') / 86400000 + 25569;

  // ---------- Estilos ----------
  const FONTS = ['<font><sz val="11"/><color rgb="FF142F45"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="15"/><color rgb="FF0D2A40"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF0A6A70"/><name val="Calibri"/><family val="2"/></font>',
    '<font><sz val="10"/><color rgb="FF495F70"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF0D2A40"/><name val="Calibri"/><family val="2"/></font>',
    '<font><sz val="11"/><color rgb="FFCCDFE3"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="11"/><color rgb="FF7A4300"/><name val="Calibri"/><family val="2"/></font>'];
  const fill = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
  const FILLS = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>', fill('076B70'), fill('0D2A40'), fill('DEF5F2'), fill('F1F7FA'), fill('FFF1D6')];
  const BORDERS = ['<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFC9DCE4"/></bottom><diagonal/></border>'];
  const FORMATS = { money: [164, '"R$" #,##0.00;[Red]("R$" #,##0.00);"R$" 0.00'], datetime: [165, 'dd/mm/yyyy hh:mm'], int: [166, '#,##0'], pct: [167, '0.00%'], duration: [168, '[h]:mm'], decimal: [169, '#,##0.00'], date: [170, 'dd/mm/yyyy'] };
  // nome → [fonte, preenchimento, borda, formato, alinhamento]
  const XF = {
    normal: [0, 0, 0, 0], title: [1, 0, 0, 0], subtitle: [2, 0, 0, 0], note: [3, 0, 0, 0], marker: [6, 0, 0, 0],
    header: [4, 2, 0, 0, 'header'], section: [4, 3, 0, 0], kpiHead: [5, 4, 0, 0, 'wrap'], label: [5, 4, 0, 0],
    text: [0, 0, 0, 49], money: [0, 0, 0, 164], int: [0, 0, 0, 166], pct: [0, 0, 0, 167], datetime: [0, 0, 0, 165], date: [0, 0, 0, 170], duration: [0, 0, 0, 168], decimal: [0, 0, 0, 169],
    action: [7, 6, 0, 49], subMoney: [5, 4, 0, 164], subInt: [5, 4, 0, 166], wrap: [0, 0, 1, 0, 'wrap'], wrapBold: [5, 0, 1, 0, 'wrap'],
    altText: [0, 5, 0, 49], altMoney: [0, 5, 0, 164], altInt: [0, 5, 0, 166], altPct: [0, 5, 0, 167], altDecimal: [0, 5, 0, 169], altDuration: [0, 5, 0, 168],
    boldMoney: [5, 0, 1, 164], boldInt: [5, 0, 1, 166], boldText: [5, 0, 1, 49]
  };
  const XF_KEYS = Object.keys(XF);
  const styleId = name => Math.max(0, XF_KEYS.indexOf(name));
  const ALIGN = { wrap: '<alignment vertical="top" wrapText="1"/>', header: '<alignment vertical="center" wrapText="1"/>' };
  const stylesXml = () => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
    + `<numFmts count="${Object.keys(FORMATS).length}">` + Object.values(FORMATS).map(([id, code]) => `<numFmt numFmtId="${id}" formatCode="${esc(code)}"/>`).join('') + '</numFmts>'
    + `<fonts count="${FONTS.length}">${FONTS.join('')}</fonts><fills count="${FILLS.length}">${FILLS.join('')}</fills><borders count="${BORDERS.length}">${BORDERS.join('')}</borders>`
    + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    + `<cellXfs count="${XF_KEYS.length}">` + XF_KEYS.map(k => { const [f, fl, b, n, a] = XF[k];
      return `<xf numFmtId="${n}" fontId="${f}" fillId="${fl}" borderId="${b}" xfId="0"${n ? ' applyNumberFormat="1"' : ''}${f ? ' applyFont="1"' : ''}${fl ? ' applyFill="1"' : ''}${b ? ' applyBorder="1"' : ''}${a ? ' applyAlignment="1">' + ALIGN[a] + '</xf>' : '/>'}`; }).join('')
    + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/></styleSheet>';

  // ---------- Planilha (aba) ----------
  class Sheet {
    constructor(name) { this.name = name; this.cells = new Map(); this.widths = new Map(); this.heights = new Map(); this.freeze = null; this.table = null; this.maxRow = 0; this.maxCol = 0; }
    put(r, c, cell) { if (!this.cells.has(r)) this.cells.set(r, new Map()); this.cells.get(r).set(c, cell); this.maxRow = Math.max(this.maxRow, r); this.maxCol = Math.max(this.maxCol, c); return this; }
    text(r, c, value, style = 'text') { return value === null || value === undefined || value === '' ? this : this.put(r, c, { t: 's', v: String(value), s: style }); }
    num(r, c, value, style = 'int') { return typeof value === 'number' && Number.isFinite(value) ? this.put(r, c, { t: 'n', v: value, s: style }) : this; }
    formula(r, c, f, style = 'int', cached) { return this.put(r, c, { t: 'f', v: f, s: style, cached }); }
    width(c, w) { this.widths.set(c, w); return this; }
    xml(hasTable) {
      const rows = [...this.cells.keys()].sort((a, b) => a - b).map(r => {
        const cells = [...this.cells.get(r).entries()].sort((a, b) => a[0] - b[0]).map(([c, cell]) => {
          const at = `r="${ref(r, c)}" s="${styleId(cell.s)}"`;
          if (cell.t === 's') return `<c ${at} t="inlineStr"><is><t xml:space="preserve">${esc(cell.v)}</t></is></c>`;
          if (cell.t === 'f') return `<c ${at}${typeof cell.cached === 'string' ? ' t="str"' : ''}><f>${esc(cell.v)}</f>${cell.cached === undefined || cell.cached === null ? '' : `<v>${esc(cell.cached)}</v>`}</c>`;
          return `<c ${at}><v>${cell.v}</v></c>`;
        }).join('');
        return `<row r="${r + 1}"${this.heights.has(r) ? ` ht="${this.heights.get(r)}" customHeight="1"` : ''}>${cells}</row>`;
      }).join('');
      const cols = [...this.widths.entries()].sort((a, b) => a[0] - b[0]).map(([c, w]) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('');
      const pane = this.freeze ? `<pane xSplit="${this.freeze[1]}" ySplit="${this.freeze[0]}" topLeftCell="${ref(this.freeze[0], this.freeze[1])}" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="${ref(this.freeze[0], this.freeze[1])}" sqref="${ref(this.freeze[0], this.freeze[1])}"/>` : '';
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        + '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' + `<dimension ref="A1:${ref(this.maxRow, this.maxCol)}"/>`
        + `<sheetViews><sheetView showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
        + (cols ? `<cols>${cols}</cols>` : '') + `<sheetData>${rows}</sheetData>`
        + '<pageMargins left="0.4" right="0.4" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>'
        + (hasTable ? '<tableParts count="1"><tablePart r:id="rId1"/></tableParts>' : '') + '</worksheet>';
    }
  }

  // ---------- ZIP (com compressão quando o navegador oferece) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = bytes => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function deflate(bytes) {
    if (typeof CompressionStream !== 'function' || bytes.length < 64) return null;
    try {
      const out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
      return out.length < bytes.length ? out : null;
    } catch { return null; }
  }
  async function zip(files) {
    const parts = [], central = [];
    let offset = 0;
    const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const [name, content] of files) {
      const data = typeof content === 'string' ? enc.encode(content) : content, nameBytes = enc.encode(name);
      const packed = await deflate(data), body = packed || data, method = packed ? 8 : 0, crc = crc32(data);
      const head = new DataView(new ArrayBuffer(30));
      head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(6, 0x0800, true); head.setUint16(8, method, true); head.setUint16(10, time, true); head.setUint16(12, date, true);
      head.setUint32(14, crc, true); head.setUint32(18, body.length, true); head.setUint32(22, data.length, true); head.setUint16(26, nameBytes.length, true);
      parts.push(new Uint8Array(head.buffer), nameBytes, body);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true); cd.setUint16(10, method, true); cd.setUint16(12, time, true); cd.setUint16(14, date, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, body.length, true); cd.setUint32(24, data.length, true); cd.setUint16(28, nameBytes.length, true); cd.setUint32(42, offset, true);
      central.push(new Uint8Array(cd.buffer), nameBytes);
      offset += 30 + nameBytes.length + body.length;
    }
    const cdSize = central.reduce((s, p) => s + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    const out = new Uint8Array(offset + cdSize + 22);
    let at = 0;
    for (const p of [...parts, ...central, new Uint8Array(end.buffer)]) { out.set(p, at); at += p.length; }
    return out;
  }

  // ---------- Pasta de trabalho ----------
  const safeSheet = (name, used) => {
    let base = String(name).replace(/[\[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Planilha', n = base, i = 2;
    while (used.has(n.toLowerCase())) n = base.slice(0, 31 - String(i).length - 1) + ' ' + i++;
    used.add(n.toLowerCase());
    return n;
  };
  async function workbook(sheets) {
    const used = new Set();
    for (const s of sheets) s.name = safeSheet(s.name, used);
    const tables = sheets.filter(s => s.table);
    const files = [];
    files.push(['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
      + sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')
      + tables.map((_, i) => `<Override PartName="/xl/tables/table${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/>`).join('')
      + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
      + '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'
      + '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>']);
    files.push(['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
      + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'
      + '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>']);
    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    files.push(['docProps/core.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">'
      + `<dc:title>NeXo Cursos</dc:title><dc:creator>NeXo Cursos</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`]);
    files.push(['docProps/app.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>NeXo Cursos</Application></Properties>']);
    files.push(['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
      + '<bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15600"/></bookViews><sheets>'
      + sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>']);
    files.push(['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`]);
    files.push(['xl/styles.xml', stylesXml()]);
    let t = 0;
    sheets.forEach((s, i) => {
      files.push([`xl/worksheets/sheet${i + 1}.xml`, s.xml(!!s.table)]);
      if (!s.table) return;
      t += 1;
      files.push([`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table${t}.xml"/></Relationships>`]);
      files.push([`xl/tables/table${t}.xml`, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
        + `<table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="${t}" name="${esc(s.table.name)}" displayName="${esc(s.table.name)}" ref="${s.table.ref}" totalsRowShown="0">`
        + `<autoFilter ref="${s.table.ref}"/><tableColumns count="${s.table.columns.length}">` + s.table.columns.map((c, k) => `<tableColumn id="${k + 1}" name="${esc(c)}"/>`).join('')
        + '</tableColumns><tableStyleInfo name="TableStyleLight1" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>']);
    });
    return zip(files);
  }

  // ---------- Valores por tipo ----------
  const STYLE_OF = { t: 'text', m: 'money', i: 'int', p: 'pct', n: 'decimal', d: 'datetime', D: 'date', h: 'duration', b: 'text' };
  function place(sheet, r, c, type, value, style) {
    if (value === null || value === undefined || value === '') return;
    if (type === 'm') sheet.num(r, c, Math.round(value) / 100, style || 'money');
    else if (type === 'i' || type === 'n' || type === 'p') sheet.num(r, c, Number(value), style || STYLE_OF[type]);
    else if (type === 'd') sheet.num(r, c, serial(Number(value)), style || 'datetime');
    else if (type === 'D') sheet.num(r, c, daySerial(String(value)), style || 'date');
    else if (type === 'h') sheet.num(r, c, Number(value) / 86400, style || 'duration');
    else if (type === 'b') sheet.text(r, c, value ? 'Sim' : 'Não', style || 'text');
    else sheet.text(r, c, value, style || 'text'); // códigos e textos sempre como texto literal (um "=" inicial não vira fórmula)
  }
  const widthOf = (col, rows, k) => {
    const sample = rows.slice(0, 200).reduce((m, row) => Math.max(m, row[k] === null || row[k] === undefined ? 0 : (col.type === 't' ? String(row[k]).length : 0)), 0);
    const base = { m: 15, i: 11, p: 12, n: 12, d: 18, D: 13, h: 12, b: 10 }[col.type] || 12;
    return Math.max(base, Math.min(52, Math.max(sample, Math.ceil(col.label.length * 0.62 + 4)) + 2));
  };
  const tableName = (name, used) => { let base = String(name).normalize('NFD').replace(/[^A-Za-z0-9]/g, '') || 'Tabela'; if (!/^[A-Za-z]/.test(base)) base = 'T' + base; let n = base, i = 2; while (used.has(n)) n = base + i++; used.add(n); return n; };
  // Cabeçalhos únicos (exigência das tabelas do Excel).
  const uniqueLabels = columns => { const seen = new Map(); return columns.map(c => { const n = (seen.get(c.label) || 0) + 1; seen.set(c.label, n); return n > 1 ? c.label + ' (' + n + ')' : c.label; }); };
  // Colunas de valor que entram nos subtotais e na conferência, pela ordem de leitura do financeiro: o que entrou, o que
  // foi devolvido e o saldo; depois, as demais colunas de valor, na ordem da tabela. No máximo quatro.
  const TOTAL_FIRST = ['recebido', 'receita', 'entrada', 'total_pago', 'estornado', 'estornos', 'devolucao', 'total_estornado', 'saldo', 'movimento'];
  const totalColumns = columns => columns.map((col, k) => [col, k]).filter(([col]) => col.type === 'm')
    .map(([col, k]) => [col, k, TOTAL_FIRST.includes(col.key) ? TOTAL_FIRST.indexOf(col.key) : 100 + k]).sort((a, b) => a[2] - b[2]).slice(0, 4);

  // Aba de dados no padrão NeXo: título, subtítulo, nota, subtotais das linhas visíveis, cabeçalho e tabela com filtros.
  function dataSheet({ name, title, note, columns, rows, plain, tableNames }) {
    const s = new Sheet(name), labels = uniqueLabels(columns);
    const c0 = plain ? 0 : 1, head = plain ? 0 : 7, first = head + 1, last = head + rows.length;
    if (!plain) {
      s.width(0, 2.8).text(1, 1, title, 'title').text(2, 1, name, 'subtitle').text(4, 1, note, 'note').text(head, 0, 'x', 'marker');
      // Subtotais das linhas visíveis: respondem aos filtros aplicados no Excel (diferentes dos totais gerais do Resumo).
      const span = k => `${ref(first, c0 + k)}:${ref(Math.max(last, first), c0 + k)}`;
      s.text(5, 1, 'Linhas visíveis', 'label').formula(5, 2, `SUBTOTAL(103,${span(0)})`, 'subInt', rows.length);
      let at = 3;
      for (const [, k] of totalColumns(columns)) {
        const total = rows.reduce((sum, row) => sum + (typeof row[k] === 'number' ? Math.round(row[k]) : 0), 0) / 100;
        s.text(5, at, labels[k], 'label').formula(5, at + 1, `SUBTOTAL(109,${span(k)})`, 'subMoney', total);
        at += 2;
      }
    }
    columns.forEach((col, k) => { s.text(head, c0 + k, labels[k], 'header').width(c0 + k, widthOf(col, rows, k)); });
    s.heights.set(head, 30);
    rows.forEach((row, i) => columns.forEach((col, k) => place(s, first + i, c0 + k, col.type, row[k], col.action && row[k] ? 'action' : undefined)));
    const ids = Math.max(1, Math.min(3, columns.findIndex(c => !c.id) < 0 ? 1 : columns.findIndex(c => !c.id)));
    s.freeze = [first, c0 + ids];
    if (rows.length) s.table = { name: tableName(name, tableNames), ref: `${ref(head, c0)}:${ref(last, c0 + columns.length - 1)}`, columns: labels };
    s.info = { head, first, last, c0, labels };
    return s;
  }

  const fmtMoney = cents => 'R$ ' + (Math.round(cents) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dateTimeText = ts => new Date((ts - TZ) * 1000).toISOString().replace(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}).*$/, '$3/$2/$1 $4:$5');
  const dayText = day => day ? String(day).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3/$2/$1') : '';
  const periodText = p => p.nulls === 'somente' ? 'Somente registros sem data' : (p.from ? dayText(p.from) + ' a ' + dayText(p.to) : 'Todo o histórico disponível') + (p.nulls === 'incluir' ? ', incluindo registros sem data' : '');
  function putIndicator(s, r, c, ind, style) {
    if (ind.value === null || ind.value === undefined) return s.text(r, c, 'n.d.', style === 'kpi' ? 'boldText' : 'text');
    const map = { m: ['money', 'boldMoney'], i: ['int', 'boldInt'], p: ['pct', 'pct'], n: ['decimal', 'decimal'], h: ['duration', 'duration'] }[ind.type] || ['text', 'boldText'];
    place(s, r, c, ind.type, ind.value, map[style === 'kpi' ? 1 : 0]);
  }

  // Resumo: período, critério de data, totais gerais (calculados no servidor sobre o conjunto completo), distribuições e conferência.
  function summarySheet(pack, dataSheets) {
    const s = new Sheet('Resumo');
    s.width(0, 2.8).width(1, 34).width(2, 20).width(3, 20).width(4, 20).width(5, 20).width(6, 20).width(7, 20);
    s.text(1, 1, pack.title, 'title').text(2, 1, 'Resumo', 'subtitle').text(4, 1, pack.note, 'note');
    let r = 6;
    for (const t of pack.tables) {
      s.text(r, 0, 'x', 'marker');
      for (let c = 1; c <= 7; c++) s.text(r, c, c === 1 ? t.sheet + ' · totais gerais da exportação' : ' ', 'section');
      r += 1;
      if (t.reading) { s.text(r, 1, t.reading, 'note'); r += 1; }
      r += 1;
      // Indicadores um embaixo do outro (pedido de 19/12/2026): uma linha por indicador, com o valor ao lado e a forma de
      // cálculo, em vez de vários indicadores lado a lado.
      const list = [{ label: t.grouped ? 'Linhas (grupos)' : 'Registros', type: 'i', value: t.total }, ...t.indicators];
      ['Indicador', 'Valor', 'Como é calculado'].forEach((h, k) => s.text(r, 1 + k, h, 'kpiHead'));
      r += 1;
      for (const ind of list) {
        s.text(r, 1, ind.label, 'wrapBold');
        putIndicator(s, r, 2, ind);
        if (ind.note) { s.text(r, 3, ind.note, 'wrap'); s.heights.set(r, Math.min(60, 15 * Math.ceil(ind.note.length / 40))); }
        r += 1;
      }
      r += 1;
      if (t.comparison) {
        s.text(r, 1, `Comparação com o período anterior (${dayText(t.comparison.from)} a ${dayText(t.comparison.to)})`, 'subtitle'); r += 1;
        ['Indicador', 'Atual', 'Anterior', 'Diferença', 'Variação', 'Pontos percentuais'].forEach((h, k) => s.text(r, 1 + k, h, 'kpiHead')); r += 1;
        for (const c of t.comparison.indicators) {
          s.text(r, 1, c.label, 'wrapBold');
          putIndicator(s, r, 2, { type: c.type, value: c.current }); putIndicator(s, r, 3, { type: c.type, value: c.previous }); putIndicator(s, r, 4, { type: c.type, value: c.difference });
          if (c.change === null || c.change === undefined) s.text(r, 5, 'n.d.'); else s.num(r, 5, c.change, 'pct');
          if (c.points !== null && c.points !== undefined) s.num(r, 6, c.points, 'decimal');
          r += 1;
        }
        r += 1;
      }
      for (const b of t.breakdowns || []) {
        s.text(r, 1, b.title, 'subtitle'); r += 1;
        [b.label, ...b.measures.map(m => m.label), ...(b.share ? ['% do total'] : [])].forEach((h, k) => s.text(r, 1 + k, h, 'kpiHead'));
        r += 1;
        const start = r, shareAt = b.share ? b.measures.findIndex(m => m.key === b.share) : -1, sum = shareAt >= 0 ? b.rows.reduce((a, row) => a + (row[1 + shareAt] || 0), 0) : 0;
        for (const row of b.rows) {
          s.text(r, 1, row[0] === null || row[0] === undefined ? 'Sem informação' : row[0], 'wrap');
          b.measures.forEach((m, k) => place(s, r, 2 + k, m.type, row[1 + k]));
          if (shareAt >= 0) { if (sum) s.num(r, 2 + b.measures.length, (row[1 + shareAt] || 0) / sum, 'pct'); else s.text(r, 2 + b.measures.length, 'n.d.'); }
          r += 1;
        }
        if (b.rows.length > 1) {
          s.text(r, 1, 'Total', 'boldText');
          b.measures.forEach((m, k) => s.formula(r, 2 + k, `SUM(${ref(start, 2 + k)}:${ref(r - 1, 2 + k)})`, m.type === 'm' ? 'boldMoney' : 'boldInt', b.rows.reduce((a, row) => a + (row[1 + k] || 0), 0) / (m.type === 'm' ? 100 : 1)));
          r += 1;
        }
        r += 1;
      }
      // Conferência: a soma das colunas de valor na aba (por fórmula) precisa fechar com o total calculado no servidor.
      const ds = dataSheets.get(t.table);
      if (ds && ds.info.last >= ds.info.first && !t.partial) {
        const money = totalColumns(t.columns);
        if (money.length) {
          s.text(r, 1, 'Conferência dos totais com a aba ' + ds.name, 'subtitle'); r += 1;
          ['Valor conferido', 'Soma das linhas da aba', 'Total calculado no servidor', 'Diferença'].forEach((h, k) => s.text(r, 1 + k, h, 'kpiHead')); r += 1;
          for (const [col, k] of money) {
            const total = t.rows.reduce((a, row) => a + (typeof row[k] === 'number' ? Math.round(row[k]) : 0), 0) / 100;
            const range = `'${ds.name.replace(/'/g, "''")}'!${ref(ds.info.first, ds.info.c0 + k)}:${ref(ds.info.last, ds.info.c0 + k)}`;
            s.text(r, 1, ds.info.labels[k], 'wrap').formula(r, 2, `SUM(${range})`, 'money', total).num(r, 3, total, 'money').formula(r, 4, `ROUND(${ref(r, 2)}-${ref(r, 3)},2)`, 'money', 0);
            r += 1;
          }
          r += 1;
        }
      }
      r += 1;
    }
    s.text(r, 1, 'Os filtros de cada aba atualizam os subtotais das linhas visíveis. Os totais deste resumo são os da exportação inteira.', 'note');
    return s;
  }

  // Critérios: data e hora da exportação, fuso, filtros efetivos (sem termos pessoais), unidade de cada linha, critérios de
  // cálculo, contagem por aba, informações indisponíveis e divisão em partes.
  function criteriaSheet(pack) {
    const s = new Sheet('Critérios');
    s.width(0, 2.8).width(1, 34).width(2, 46).width(3, 78);
    s.text(1, 1, 'Critérios desta exportação', 'title').text(2, 1, 'Critérios', 'subtitle').text(4, 1, pack.note, 'note');
    let r = 6;
    const section = title => { s.text(r, 0, 'x', 'marker'); for (let c = 1; c <= 3; c++) s.text(r, c, c === 1 ? title : ' ', 'section'); r += 2; };
    const heads = list => { list.forEach((h, k) => s.text(r, 1 + k, h, 'kpiHead')); r += 1; };
    const line = (a, b, c) => { s.text(r, 1, a, 'wrapBold').text(r, 2, b, 'wrap').text(r, 3, c, 'wrap'); r += 1; };
    section('Filtros e recorte');
    heads(['Campo', 'Seleção', 'Como interpretar']);
    line('Exportado em', dateTimeText(pack.exportedAt) + ', horário de Brasília', 'Data e hora em que o arquivo foi gerado.');
    line('Fuso horário', 'America/Sao_Paulo (UTC−3)', 'Todas as datas e horas do arquivo estão no horário de Brasília.');
    line('Corte dos dados', dateTimeText(pack.asOf) + ', horário de Brasília', 'Registros criados depois desse horário ficam fora do arquivo. Situações (pago, estornado, suspenso) refletem o momento da leitura.');
    for (const t of pack.tables) {
      line('Aba ' + t.sheet + ' · data de referência', t.period.refLabel, 'Período: ' + periodText(t.period) + '. O intervalo inclui o primeiro dia desde 00h e o último até o início do dia seguinte.');
      if (t.grain) line('Aba ' + t.sheet + ' · agrupamento', { dia: 'Por dia', semana: 'Por semana (segunda a domingo)', mes: 'Por mês' }[t.grain], 'Cada linha reúne os eventos do período indicado.');
      for (const f of t.applied) line('Aba ' + t.sheet + ' · ' + f.label, f.text, f.personal ? 'O termo de busca não é gravado no arquivo nem no registro da exportação.' : 'Valores no mesmo filtro usam OU; filtros diferentes usam E.');
      if (!t.applied.length) line('Aba ' + t.sheet + ' · filtros', 'Nenhum filtro além do período', 'A aba traz todos os registros do período.');
    }
    line('Escopo', pack.scope, 'Indica se o arquivo traz todos os resultados filtrados, só os registros selecionados ou só a página da prévia.');
    line('Dados que identificam pessoas', pack.personal, 'Nome e e-mail só entram quando marcados de propósito por quem tem permissão.');
    if (pack.parts > 1) line('Partes', 'Parte ' + pack.part + ' de ' + pack.parts, 'O arquivo foi dividido em partes numeradas. A contagem total de cada aba está abaixo; esta parte traz as linhas indicadas.');
    r += 1;
    section('Abas e contagens');
    heads(['Aba', 'Linhas', 'O que cada linha representa']);
    for (const t of pack.tables) line(t.sheet, (t.partRows !== undefined && t.partRows !== t.total ? t.partRows.toLocaleString('pt-BR') + ' nesta parte, de ' : '') + t.total.toLocaleString('pt-BR') + (t.total === 1 ? ' linha' : ' linhas'), t.unit);
    r += 1;
    section('Leitura dos indicadores');
    heads(['Indicador', 'Resultado', 'Cálculo ou origem']);
    for (const t of pack.tables) for (const i of t.indicators) {
      const value = i.value === null || i.value === undefined ? 'n.d.' : i.type === 'm' ? fmtMoney(i.value) : i.type === 'p' ? (i.value * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
        : i.type === 'h' ? Math.floor(i.value / 3600) + ':' + String(Math.round(i.value % 3600 / 60)).padStart(2, '0') : Number(i.value).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
      line(t.sheet + ' · ' + i.label, value, i.note || 'Contagem ou soma direta das linhas da seleção.');
    }
    r += 1;
    section('Critérios de cálculo');
    heads(['Aba', 'Critério', ' ']);
    for (const t of pack.tables) for (const c of t.criteria) { s.text(r, 1, t.sheet, 'wrapBold').text(r, 2, c, 'wrap'); s.heights.set(r, Math.min(90, 15 * Math.ceil(c.length / 44))); r += 1; }
    line('Todas', 'Valores calculados em centavos e gravados como números com duas casas. Percentuais são proporções numéricas. Com denominador zero, o resultado é "n.d.". Data desconhecida fica em branco.', '');
    line('Todas', 'Subtotais das linhas visíveis (linha 6 de cada aba) respondem aos filtros do Excel; os totais do Resumo são os da exportação inteira.', '');
    r += 1;
    const missing = pack.tables.flatMap(t => (t.missing || []).map(m => [t.sheet, m]));
    if (missing.length) {
      section('Informações indisponíveis');
      heads(['Aba', 'O que a base ainda não registra', ' ']);
      for (const [sheet, m] of missing) { s.text(r, 1, sheet, 'wrapBold').text(r, 2, m, 'wrap'); s.heights.set(r, Math.min(90, 15 * Math.ceil(m.length / 44))); r += 1; }
    }
    return s;
  }

  // pack: { title, note, exportedAt, asOf, scope, personal, part, parts, dataOnly, summaryOnly,
  //         tables: [{ table, sheet, unit, reading, total, partRows, grouped, columns, rows, indicators, breakdowns, comparison, period, applied, criteria, missing, grain, partial }] }
  async function buildXlsx(pack) {
    const names = new Set(), sheets = [], dataSheets = new Map();
    if (!pack.summaryOnly) for (const t of pack.tables) {
      const ds = dataSheet({ name: t.sheet, title: t.title || t.sheet, note: (t.unit || '') + ' ' + (t.reading || '') + ' Use os filtros do cabeçalho; a linha 6 mostra os subtotais das linhas visíveis.', columns: t.columns, rows: t.rows, plain: pack.dataOnly, tableNames: names });
      dataSheets.set(t.table, ds);
    }
    if (!pack.dataOnly) sheets.push(summarySheet(pack, dataSheets));
    sheets.push(...dataSheets.values());
    if (!pack.dataOnly) sheets.push(criteriaSheet(pack));
    return workbook(sheets);
  }

  // ---------- CSV compatível com o Excel: UTF-8 com BOM, ponto e vírgula, vírgula decimal, aspas e quebras tratadas ----------
  // Textos começando por =, +, - ou @ (mesmo depois de espaços ou tabulações) ganham um apóstrofo para não virarem fórmula.
  // Números legítimos, inclusive negativos, vêm de colunas numéricas e não passam por essa regra.
  const csvText = v => {
    let s = String(v).replace(/\u0000/g, '');
    if (/^[\s]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = "'" + s;
    return /[;"\r\n]/.test(s) || /^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csvNumber = (n, digits) => Number(n).toLocaleString('pt-BR', { useGrouping: false, minimumFractionDigits: digits, maximumFractionDigits: digits });
  function csvCell(type, v) {
    if (v === null || v === undefined || v === '') return '';
    if (type === 'm') return csvNumber(Math.round(v) / 100, 2);
    if (type === 'i') return String(Math.round(v));
    if (type === 'n') return csvNumber(v, 2);
    if (type === 'p') return csvNumber(v, 4);
    if (type === 'd') return dateTimeText(Number(v));
    if (type === 'D') return dayText(v);
    if (type === 'h') return Math.floor(v / 3600) + ':' + String(Math.floor(v % 3600 / 60)).padStart(2, '0');
    if (type === 'b') return v ? 'Sim' : 'Não';
    return csvText(v);
  }
  function buildCsv(columns, rows) {
    const lines = [uniqueLabels(columns).map(csvText).join(';')];
    for (const row of rows) lines.push(columns.map((c, k) => csvCell(c.type, row[k])).join(';'));
    return enc.encode('\ufeff' + lines.join('\r\n') + '\r\n');
  }

  // Nome do arquivo: assunto, data de referência e período; nunca nomes de pessoas ou e-mails.
  const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function fileName({ subject, ref, period, part, parts, extension }) {
    const range = period && period.from ? period.from + '_a_' + period.to : 'todo-o-historico';
    return ['NeXo', slug(subject) || 'Relatorio', slug(ref).toLowerCase(), range].filter(Boolean).join('_')
      + (parts > 1 ? '_parte-' + String(part).padStart(2, '0') + '-de-' + String(parts).padStart(2, '0') : '') + '.' + extension;
  }

  // ---------- Coleta: prévia de cada tabela, linhas em lotes até o fim e divisão em partes numeradas ----------
  // call(caminho, corpo) fala com a API da gestão e devolve { ok, status, data }. Todas as tabelas usam o mesmo
  // horário de corte. Uma exportação só é dada como concluída quando todas as linhas de todas as tabelas chegaram.
  class ExportError extends Error { constructor(message, status, data) { super(message); this.status = status; this.data = data; } }
  async function collect({ call, requests, meta = {}, partSize = 50000, onProgress = () => {}, signal }) {
    const stop = () => { if (signal && signal.aborted) throw new ExportError('Exportação cancelada.', 0, { cancelled: true }); };
    const tables = [];
    let asOf = meta.asOf || null;
    for (const req of requests) {
      stop();
      const p = await call('/preview', { ...req.body, table: req.table, ...(asOf ? { asOf } : {}) });
      if (!p.ok) throw new ExportError(p.data && p.data.error || 'Não foi possível conferir o relatório.', p.status, p.data);
      asOf = asOf || p.data.asOf;
      tables.push({ req, preview: p.data, rows: [] });
    }
    const grand = tables.reduce((s, t) => s + (meta.summaryOnly ? 0 : t.preview.total), 0);
    let done = 0;
    if (!meta.summaryOnly) for (const t of tables) {
      let cursor = null;
      for (;;) {
        stop();
        const r = await call('/rows', { ...t.req.body, table: t.req.table, asOf, cursor });
        if (!r.ok) throw new ExportError(r.data && r.data.error || 'A leitura das linhas foi interrompida.', r.status, r.data);
        t.rows.push(...r.data.rows);
        done += r.data.rows.length;
        onProgress({ done, total: Math.max(grand, done), table: t.preview.sheet });
        if (!r.data.next) break;
        cursor = r.data.next;
      }
    }
    stop();
    const exportedAt = Math.floor(Date.now() / 1000);
    const longest = tables.reduce((m, t) => Math.max(m, t.rows.length), 0), parts = Math.max(1, Math.ceil(longest / partSize));
    const packs = [];
    for (let part = 1; part <= parts; part++) {
      const from = (part - 1) * partSize;
      packs.push({ title: meta.title || 'Relatório da NeXo Cursos', note: meta.note || '', exportedAt, asOf, scope: meta.scope || 'Todos os resultados filtrados', personal: meta.personal || 'Somente códigos',
        part, parts, dataOnly: !!meta.dataOnly, summaryOnly: !!meta.summaryOnly,
        tables: tables.map(t => {
          const slice = t.rows.slice(from, from + partSize), total = meta.summaryOnly ? t.preview.total : t.rows.length;
          return { table: t.req.table, sheet: t.preview.sheet, title: t.preview.title, unit: t.preview.unit, reading: t.preview.reading, total, partRows: slice.length, grouped: t.preview.ids === null,
            columns: t.preview.columns, rows: slice, indicators: t.preview.indicators, breakdowns: t.preview.breakdowns, comparison: t.preview.comparison, period: t.preview.period,
            applied: t.preview.applied, criteria: t.preview.criteria, missing: t.preview.missing, grain: t.preview.grain, partial: parts > 1 && t.rows.length > partSize,
            previewTotal: t.preview.total };
        }).filter(t => part === 1 || t.rows.length) });
    }
    return { packs, asOf, exportedAt, parts, tables: tables.map(t => ({ table: t.req.table, sheet: t.preview.sheet, rows: meta.summaryOnly ? 0 : t.rows.length, previewTotal: t.preview.total, columns: t.preview.columns.map(c => c.key), period: t.preview.period })) };
  }

  root.NEXO_PLANILHA = { buildXlsx, buildCsv, fileName, collect, ExportError, zip, crc32, Sheet, workbook, serial, csvCell, csvText, periodText, dateTimeText, dayText, fmtMoney };
})(typeof window !== 'undefined' ? window : globalThis);
