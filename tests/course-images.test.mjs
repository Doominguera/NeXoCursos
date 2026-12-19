import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { createHash } from 'node:crypto';

// Manifesto das imagens dos cursos: capa e thumbnail independentes, arquivos presentes, 16:9, WebP leve
// e endereço versionado pelo conteúdo (cache longo sem servir arte antiga).
const run = file => { const window = {}; new Script(readFileSync(file, 'utf8')).runInNewContext({ window }); return window; };
const images = run('apps/public/capas-imagens.js').NEXO_COURSE_IMAGES;
const catalog = run('apps/public/catalogo-data.js').NEXO_CATALOG;

// Largura e altura de um WebP (formatos VP8, VP8L e VP8X).
function size(buffer) {
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF');
  assert.equal(buffer.toString('ascii', 8, 12), 'WEBP');
  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8 ') return [buffer.readUInt16LE(26) & 0x3fff, buffer.readUInt16LE(28) & 0x3fff];
  if (chunk === 'VP8L') { const b = buffer.readUInt32LE(21); return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  if (chunk === 'VP8X') return [buffer.readUIntLE(24, 3) + 1, buffer.readUIntLE(27, 3) + 1];
  throw new Error('WebP desconhecido: ' + chunk);
}

test('Cada um dos 10 cursos tem capa e thumbnail próprias, em arquivos independentes', () => {
  assert.equal(catalog.length, 10);
  assert.deepEqual(Object.keys(images).sort(), Array.from(catalog, c => c.slug).sort());
  const seen = new Set();
  for (const c of catalog) {
    const { cover, thumbnail } = images[c.slug];
    for (const [kind, set] of [['cover', cover], ['thumbnail', thumbnail]]) {
      assert.match(set.src, new RegExp(`^/assets/images/courses/${c.slug}/${kind}\\.webp\\?v=[a-f0-9]{10}$`));
      assert.match(set.small, new RegExp(`^/assets/images/courses/${c.slug}/${kind}-640\\.webp\\?v=[a-f0-9]{10}$`));
      assert.ok(set.alt.length >= 20, 'texto alternativo descritivo em ' + c.slug);
      for (const url of [set.src, set.small]) { assert.ok(!seen.has(url)); seen.add(url); }
    }
    assert.notEqual(cover.src.split('?')[0], thumbnail.src.split('?')[0]);
  }
});

test('Arquivos publicados: WebP 1280x720 até 200 KB e 640x360, com versão igual ao conteúdo', () => {
  for (const [slug, sets] of Object.entries(images)) {
    for (const [kind, set] of Object.entries(sets)) {
      const big = readFileSync('apps/public' + set.src.split('?')[0]);
      const small = readFileSync('apps/public' + set.small.split('?')[0]);
      // Pôster vertical 2:3 (Área do Aluno e Administração); capa e thumbnail em 16:9.
      assert.deepEqual(size(big), kind === 'poster' ? [480, 720] : [1280, 720], slug + ' ' + kind);
      assert.deepEqual(size(small), kind === 'poster' ? [320, 480] : [640, 360], slug + ' ' + kind);
      assert.ok(big.length <= 200 * 1024, `${slug} ${kind}: ${big.length} bytes`);
      assert.ok(small.length <= 70 * 1024, `${slug} ${kind} 640: ${small.length} bytes`);
      const digest = createHash('sha256').update(Buffer.concat([big, small])).digest('hex').slice(0, 10);
      assert.equal(set.src.split('?v=')[1], digest, 'versão desatualizada em ' + slug + ' ' + kind);
    }
  }
});

test('Nada além das imagens em uso vai para o site; alternativas ficam fora da pasta publicada', () => {
  const published = readdirSync('apps/public/assets/images/courses', { recursive: true }).filter(f => f.endsWith('.webp'));
  const used = Object.values(images).flatMap(s => Object.values(s).flatMap(x => [x.src, x.small])).map(u => u.split('?')[0].replace('/assets/images/courses/', ''));
  assert.deepEqual(published.map(f => f.replaceAll('\\', '/')).sort(), used.sort());
  assert.ok(existsSync('design/cursos/alternativas/automacoes-sem-codigo/thumbnail-2.webp'));
  assert.ok(statSync('design/cursos/alternativas/automacoes-sem-codigo/thumbnail-2.webp').size < 300 * 1024);
});

test('Imagens servidas com cache longo e permitidas pela política de conteúdo', () => {
  const headers = readFileSync('apps/public/_headers', 'utf8');
  assert.match(headers, /\/assets\/images\/\*\n {2}Cache-Control: public, max-age=31536000, immutable/);
  for (const csp of headers.match(/Content-Security-Policy: .*/g)) assert.match(csp, /img-src 'self'/);
});
