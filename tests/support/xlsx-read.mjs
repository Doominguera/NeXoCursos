// Leitor mínimo de XLSX para os testes: abre o ZIP, confere o CRC de cada parte, valida a formação do XML e devolve
// as células de cada aba. Serve para provar que o arquivo gerado no navegador é um XLSX íntegro, sem depender de
// bibliotecas externas.
import { inflateRawSync } from 'node:zlib';

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = bytes => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

export function unzip(bytes) {
  const buf = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw Error('ZIP sem diretório central');
  const count = buf.readUInt16LE(end + 10), size = buf.readUInt32LE(end + 12);
  let at = buf.readUInt32LE(end + 16);
  if (at + size !== end) throw Error('Diretório central fora de posição');
  const files = new Map();
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw Error('Entrada inválida no diretório central');
    const method = buf.readUInt16LE(at + 10), crc = buf.readUInt32LE(at + 16), packed = buf.readUInt32LE(at + 20), plain = buf.readUInt32LE(at + 24);
    const nameLen = buf.readUInt16LE(at + 28), extra = buf.readUInt16LE(at + 30), comment = buf.readUInt16LE(at + 32), local = buf.readUInt32LE(at + 42);
    const name = buf.toString('utf8', at + 46, at + 46 + nameLen);
    if (buf.readUInt32LE(local) !== 0x04034b50) throw Error('Cabeçalho local inválido: ' + name);
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + packed);
    const data = method === 8 ? inflateRawSync(raw) : method === 0 ? raw : (() => { throw Error('Compressão não suportada: ' + method); })();
    if (data.length !== plain) throw Error('Tamanho divergente: ' + name);
    if (crc32(data) !== crc) throw Error('CRC divergente: ' + name);
    files.set(name, data.toString('utf8'));
    at += 46 + nameLen + extra + comment;
  }
  return files;
}

// XML bem formado: declaração, marcações balanceadas e nenhum "&" ou "<" solto.
export function wellFormed(xml, name = 'xml') {
  const body = xml.replace(/^\uFEFF?<\?xml[^?]*\?>\s*/, '');
  const stack = [];
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>|([^<]+)/gy;
  let m, at = 0;
  while ((m = re.exec(body))) {
    at = re.lastIndex;
    if (m[5] !== undefined) { if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(m[5])) throw Error(name + ': "&" sem escape'); continue; }
    if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(m[3])) throw Error(name + ': "&" sem escape em atributo');
    if (m[1]) { const open = stack.pop(); if (open !== m[2]) throw Error(name + ': fechamento de ' + m[2] + ' sem abertura (aberto: ' + open + ')'); }
    else if (!m[4]) stack.push(m[2]);
  }
  if (at !== body.length) throw Error(name + ': marcação inválida perto de "' + body.slice(at, at + 60) + '"');
  if (stack.length) throw Error(name + ': marcações sem fechamento: ' + stack.join(', '));
  return true;
}

const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

// Abre a pasta de trabalho: nomes das abas, células (texto, número ou fórmula), tabelas e painéis congelados.
export function readXlsx(bytes) {
  const files = unzip(bytes);
  for (const [name, text] of files) wellFormed(text, name);
  const names = [...files.get('xl/workbook.xml').matchAll(/<sheet name="([^"]*)" sheetId="(\d+)" r:id="rId(\d+)"\/>/g)].map(m => unescape(m[1]));
  const formats = Object.fromEntries([...files.get('xl/styles.xml').matchAll(/<numFmt numFmtId="(\d+)" formatCode="([^"]*)"\/>/g)].map(m => [m[1], unescape(m[2])]));
  const xfs = [...files.get('xl/styles.xml').match(/<cellXfs[^>]*>([\s\S]*?)<\/cellXfs>/)[1].matchAll(/<xf numFmtId="(\d+)"/g)].map(m => m[1]);
  const sheets = {};
  names.forEach((name, i) => {
    const xml = files.get(`xl/worksheets/sheet${i + 1}.xml`), cells = {};
    for (const m of xml.matchAll(/<c r="([A-Z]+\d+)" s="(\d+)"( t="(\w+)")?>(.*?)<\/c>/g)) {
      const [, ref, style, , type, inner] = m;
      const f = inner.match(/<f>(.*?)<\/f>/)?.[1], v = inner.match(/<v>(.*?)<\/v>/)?.[1], t = inner.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1];
      const numFmt = xfs[Number(style)];
      cells[ref] = { style: Number(style), format: formats[numFmt] || (numFmt === '49' ? '@' : numFmt === '0' ? 'General' : numFmt),
        ...(f !== undefined ? { formula: unescape(f), value: v === undefined ? null : type === 'str' ? unescape(v) : Number(v) }
          : type === 'inlineStr' ? { text: unescape(t ?? '') } : { number: Number(v) }) };
    }
    const rel = files.get(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`)?.match(/Target="\.\.\/tables\/(table\d+\.xml)"/)?.[1];
    const tableXml = rel ? files.get('xl/tables/' + rel) : null;
    sheets[name] = { cells, xml,
      freeze: xml.match(/<pane xSplit="(\d+)" ySplit="(\d+)" topLeftCell="([A-Z]+\d+)"/)?.[3] || null,
      table: tableXml ? { name: tableXml.match(/ name="([^"]*)"/)[1], ref: tableXml.match(/ ref="([^"]*)"/)[1], filter: tableXml.match(/<autoFilter ref="([^"]*)"/)?.[1] || null,
        columns: [...tableXml.matchAll(/<tableColumn id="\d+" name="([^"]*)"\/>/g)].map(m => unescape(m[1])) } : null };
  });
  return { files, names, sheets };
}
