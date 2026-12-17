import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { inspect, MAX_VERSIONS } from '../services/api/course-images.mjs';

// Gerenciador de imagens da gestão: só administradores, validação pela estrutura do arquivo, versões imutáveis,
// troca e volta à arte original sem publicação, histórico e entrega pública com cache permanente.
const origin = 'https://example.test';
const asset = (slug, file) => readFileSync(`apps/public/assets/images/courses/${slug}/${file}`);
const big = asset('excel-basico', 'thumbnail.webp'), small = asset('excel-basico', 'thumbnail-640.webp');
const b64 = buf => Buffer.from(buf).toString('base64');
const frame = { zoom: 1, x: 0.5, y: 0.5 };
const upload = (over = {}) => ({ slug: 'excel-avancado', kind: 'cover', big: b64(big), small: b64(small),
  alt: 'Planilha com gráfico de barras e indicadores do curso', framing: frame, ...over });
// Variação estrutural válida (muda um byte de dados), para simular arquivos diferentes.
const variant = (buf, n) => { const c = Buffer.from(buf); c[c.length - 3] = (c[c.length - 3] + n) % 256; return c; };
// JPEG mínimo com SOF0 1280x720 (estrutura válida para a checagem do servidor).
function jpeg(width, height) {
  return Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01,
    0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x12, 0x34, 0xff, 0xd9]);
}

async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test' };
  const raw = (path, init) => worker.fetch(new Request(origin + '/api/v1/' + path, init), env);
  const session = async user => {
    const r = await raw('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: user.code }) });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    return async (path, body) => {
      const res = await raw(path, { method: body === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, data: await res.json() };
    };
  };
  return { ...db, raw, admin: await session(await db.identity('admin')), student: await session(await db.identity('student')) };
}

test('Estrutura do arquivo: WebP e JPEG reconhecidos pelas dimensões reais; SVG, PNG e dados sobrando recusados', () => {
  assert.deepEqual(inspect(big), { mime: 'image/webp', width: 1280, height: 720 });
  assert.deepEqual(inspect(small), { mime: 'image/webp', width: 640, height: 360 });
  assert.deepEqual(inspect(jpeg(1280, 720)), { mime: 'image/jpeg', width: 1280, height: 720 });
  assert.equal(inspect(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>')), null);
  assert.equal(inspect(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')), null);
  assert.equal(inspect(Buffer.concat([big, Buffer.from('<script>alert(1)</script>')])), null, 'polyglota com HTML no fim');
  assert.equal(inspect(Buffer.concat([jpeg(1280, 720), Buffer.from('<html>')])), null, 'JPEG sem fim correto');
});

test('Gestão envia capa, o catálogo passa a mostrá-la sem publicação e a imagem sai com cache permanente e segura', async () => {
  const s = await setup();
  assert.equal((await s.raw('admin/course-images?slug=excel-avancado')).status, 401);
  assert.equal((await s.student('admin/course-images?slug=excel-avancado')).status, 403);
  assert.equal((await s.student('admin/course-images', upload())).status, 403);
  const before = await (await s.raw('catalog/excel-avancado')).json();
  assert.equal(before.images, undefined, 'sem envio, vale a arte publicada com o site');

  const sent = await s.admin('admin/course-images', upload());
  assert.equal(sent.status, 201);
  const after = await (await s.raw('catalog/excel-avancado')).json();
  assert.deepEqual(after.images.cover, { src: sent.data.src, small: sent.data.small, alt: 'Planilha com gráfico de barras e indicadores do curso' });
  assert.equal(after.images.thumbnail, undefined, 'capa e thumbnail são independentes');
  const list = await (await s.raw('catalog')).json();
  assert.ok(list.items.find(c => c.slug === 'excel-avancado').images.cover);
  assert.equal(list.items.find(c => c.slug === 'excel-basico').images, undefined);

  const media = await s.raw(sent.data.src.replace('/api/v1/', ''));
  assert.equal(media.status, 200);
  assert.deepEqual(Buffer.from(await media.arrayBuffer()), big);
  assert.equal(media.headers.get('content-type'), 'image/webp');
  assert.equal(media.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(media.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(media.headers.get('content-security-policy'), "default-src 'none'; sandbox");
  assert.deepEqual(Buffer.from(await (await s.raw(sent.data.small.replace('/api/v1/', ''))).arrayBuffer()), small);
  assert.equal((await s.raw('media/00000000-0000-4000-8000-000000000000/1280')).status, 404);
  assert.notEqual((await s.raw('media/../../etc/1280')).status, 200);

  // O mesmo arquivo de novo não duplica: reaproveita a versão existente.
  const again = await s.admin('admin/course-images', upload());
  assert.deepEqual([again.status, again.data.reused, again.data.id], [200, true, sent.data.id]);
  assert.equal(s.sql.prepare('SELECT count(*) n FROM course_images').get().n, 1);
});

test('Validação recusa formato, tamanho, dimensões, texto alternativo, enquadramento e curso inexistente', async () => {
  const s = await setup();
  const svg = b64(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'));
  const cases = [
    [upload({ big: svg }), 422, /Formato não aceito/],
    [upload({ big: b64(Buffer.concat([big, Buffer.from('<?php system($_GET[1]); ?>')])) }), 422, /Formato não aceito/],
    [upload({ big: b64(small) }), 422, /1280×720/],
    [upload({ small: b64(big) }), 422, /passou de 100 KB|640×360/],
    [upload({ big: b64(Buffer.alloc(310 * 1024, 1)) }), 422, /passou de 300 KB/],
    [upload({ big: b64(jpeg(1280, 720)) }), 422, /mesmo formato/],
    [upload({ alt: 'curta' }), 422, /leitores de tela/],
    [upload({ framing: { zoom: 9, x: 0.5, y: 0.5 } }), 422, /Enquadramento/],
    [upload({ kind: 'banner' }), 422, /tipo de imagem/],
    [upload({ slug: 'nao-existe' }), 404, /não encontrado/],
    [upload({ big: 'não é base64!' }), 422, /ilegível/],
    [{ ...upload(), extra: 1 }, 422, /Dados inválidos/]
  ];
  for (const [body, status, message] of cases) {
    const r = await s.admin('admin/course-images', body);
    assert.equal(r.status, status, JSON.stringify(r.data));
    assert.match(r.data.error, message);
  }
  assert.equal(s.sql.prepare('SELECT count(*) n FROM course_images').get().n, 0);
  // JPEG (navegadores sem codificador WebP) é aceito e entregue como JPEG.
  const ok = await s.admin('admin/course-images', upload({ kind: 'thumbnail', big: b64(jpeg(1280, 720)), small: b64(jpeg(640, 360)) }));
  assert.equal(ok.status, 201);
  assert.equal((await s.raw(ok.data.src.replace('/api/v1/', ''))).headers.get('content-type'), 'image/jpeg');
});

test('Versões anteriores, volta à arte original, histórico com responsável e limite de versões', async () => {
  const s = await setup();
  const first = await s.admin('admin/course-images', upload());
  const second = await s.admin('admin/course-images', upload({ big: b64(variant(big, 1)), alt: 'Segunda versão da capa do Excel Avançado' }));
  assert.equal(second.status, 201);
  let state = await s.admin('admin/course-images?slug=excel-avancado');
  assert.equal(state.data.active.cover, second.data.id);
  assert.equal(state.data.versions.length, 2);
  assert.ok(state.data.versions.every(v => !('big' in v) && v.src.startsWith('/api/v1/media/')), 'listagem sem os bytes');

  assert.equal((await s.admin('admin/course-images/activate', { slug: 'excel-avancado', kind: 'cover', imageId: first.data.id })).status, 200);
  assert.equal((await (await s.raw('catalog/excel-avancado')).json()).images.cover.src, first.data.src);
  // Imagem de outro curso ou de outro tipo não pode ser ativada.
  assert.equal((await s.admin('admin/course-images/activate', { slug: 'excel-basico', kind: 'cover', imageId: first.data.id })).status, 404);
  assert.equal((await s.admin('admin/course-images/activate', { slug: 'excel-avancado', kind: 'thumbnail', imageId: first.data.id })).status, 404);
  assert.equal((await s.admin('admin/course-images/activate', { slug: 'excel-avancado', kind: 'cover', imageId: null })).status, 200);
  assert.equal((await (await s.raw('catalog/excel-avancado')).json()).images, undefined, 'de volta à arte original');

  state = await s.admin('admin/course-images?slug=excel-avancado');
  assert.deepEqual(state.data.history.map(h => h.action), ['original', 'activate', 'upload', 'upload']);
  assert.ok(state.data.history.every(h => h.by));
  assert.equal(s.sql.prepare("SELECT count(*) n FROM audit_events WHERE action LIKE 'course_image.%'").get().n, 4);
  assert.throws(() => s.sql.prepare('DELETE FROM course_images').run(), /keep image history/);
  assert.throws(() => s.sql.prepare("UPDATE course_images SET alt='x'").run(), /immutable image/);
  assert.throws(() => s.sql.prepare('DELETE FROM course_image_history').run(), /immutable history/);

  for (let n = 2; n < MAX_VERSIONS; n++) assert.equal((await s.admin('admin/course-images', upload({ big: b64(variant(big, n)) }))).status, 201);
  const over = await s.admin('admin/course-images', upload({ big: b64(variant(big, 99)) }));
  assert.equal(over.status, 409);
  assert.match(over.data.error, /Limite de 20 versões/);
});
