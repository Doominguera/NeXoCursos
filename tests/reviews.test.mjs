import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { syntheticReviews } from '../services/api/reviews.mjs';

// Avaliações: só reais, de matriculados, moderadas e autorizadas na vitrine; amostras sintéticas isoladas e
// proibidas em produção. Preço de referência exibível só com fundamento validado em produção.
const origin = 'https://example.test';
async function setup(envName = 'test') {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: envName };
  const raw = (path, init) => worker.fetch(new Request(origin + '/api/v1/' + path, init), env);
  const open = async path => (await raw(path)).json();
  const session = async user => {
    const r = await raw('login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: user.code }) });
    const cookie = r.headers.get('set-cookie').split(';')[0];
    return async (path, body) => {
      const res = await raw(path, { method: body === undefined ? 'GET' : 'POST', headers: { Cookie: cookie, 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) });
      return { status: res.status, data: await res.json() };
    };
  };
  // Versão vendável do curso no catálogo, como na homologação.
  const versionOf = slug => {
    const course = crypto.randomUUID(), version = crypto.randomUUID();
    db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, slug + ' (teste)');
    db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
    db.sql.prepare('UPDATE catalog_courses SET version_id=? WHERE slug=?').run(version, slug);
    return version;
  };
  const students = [];
  const student = async () => { const id = await db.identity('student', 'aluno' + students.length + '@example.invalid'); students.push(id); return { id, call: await session(id) }; };
  return { ...db, env, raw, open, admin: await session(await db.identity('admin')), student, versionOf };
}
const enroll = (s, user, version) => s.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(crypto.randomUUID(), user.id, version);
const review = (over = {}) => ({ curso: 'excel-basico', nota: 5, comentario: 'Curso muito bem organizado e prático.', nome: 'Ana S.', autorizo: true, ...over });

test('Vitrine sem avaliações reais suficientes não mostra notas nem depoimentos', async () => {
  const s = await setup();
  const r = await s.open('reviews');
  assert.deepEqual([r.count, r.average, r.enough, r.items.length, r.minimum], [0, null, false, 0, 5]);
  assert.equal((await s.raw('reviews?curso=../x')).status, 400);
});

test('Só aluno matriculado avalia, uma vez por curso, com autorização; publicação depende da moderação', async () => {
  const s = await setup();
  const version = s.versionOf('excel-basico');
  const a = await s.student();
  assert.equal((await a.call('reviews', review())).status, 403, 'sem matrícula');
  enroll(s, a.id, version);
  assert.match((await a.call('reviews', review({ autorizo: false }))).data.error, /autorizar/);
  assert.match((await a.call('reviews', review({ nota: 6 }))).data.error, /1 a 5/);
  assert.equal((await a.call('reviews', review({ extra: 1 }))).status, 400);
  assert.equal((await s.admin('reviews', review())).status, 403, 'gestão não avalia');
  const sent = await a.call('reviews', review());
  assert.deepEqual([sent.status, sent.data.status], [201, 'pending']);
  assert.equal((await a.call('reviews', review({ nota: 4 }))).status, 409, 'sem duplicidade');
  assert.equal((await s.open('reviews?curso=excel-basico')).count, 0, 'pendente não aparece');

  // Cinco aprovadas: a vitrine passa a mostrar a média calculada dos registros, sem ajuste.
  const pending = (await s.admin('admin/reviews')).data.items;
  assert.equal(pending.length, 1);
  assert.equal((await s.admin('admin/reviews/' + sent.data.id + '/moderar', { decisao: 'approved' })).status, 200);
  assert.equal((await s.admin('admin/reviews/' + sent.data.id + '/moderar', { decisao: 'rejected' })).status, 409, 'decisão única');
  for (const [nota, decisao] of [[4, 'approved'], [3, 'approved'], [5, 'approved'], [5, 'approved'], [1, 'rejected']]) {
    const b = await s.student(); enroll(s, b.id, version);
    const id = (await b.call('reviews', review({ nota, nome: 'Aluno ' + nota }))).data.id;
    await s.admin('admin/reviews/' + id + '/moderar', { decisao });
  }
  const pub = await s.open('reviews?curso=excel-basico');
  assert.deepEqual([pub.count, pub.average, pub.enough], [5, 4.4, true]);
  assert.deepEqual(pub.distribution.map(d => d.count), [3, 1, 1, 0, 0]);
  assert.ok(pub.items.every(i => i.name && i.course && !('email' in i) && !('user_id' in i)));

  // Denúncia: uma por pessoa e avaliação.
  const c = await s.student();
  assert.equal((await c.call('reviews/' + sent.data.id + '/denuncia', { motivo: 'Conteúdo ofensivo' })).status, 201);
  assert.equal((await c.call('reviews/' + sent.data.id + '/denuncia', { motivo: 'De novo' })).data.duplicate, true);
  assert.throws(() => s.sql.prepare('UPDATE course_reviews SET rating=1').run(), /immutable review/);
  assert.throws(() => s.sql.prepare('DELETE FROM course_reviews').run(), /keep reviews/);
});

test('Amostras sintéticas: só na gestão e em ambiente interno, separadas das reais e dentro dos parâmetros de teste', async () => {
  const s = await setup('homologacao');
  const a = await s.student();
  assert.equal((await a.call('admin/reviews/amostras', {})).status, 403);
  const made = await s.admin('admin/reviews/amostras', {});
  assert.equal(made.status, 201);
  assert.equal((await s.admin('admin/reviews/amostras', {})).data.created, 0, 'não duplica');
  for (const slug of s.sql.prepare('SELECT slug FROM catalog_courses').all().map(r => r.slug)) {
    const sample = (await s.admin('admin/reviews/amostras?curso=' + slug)).data;
    assert.equal(sample.synthetic, true);
    assert.ok(sample.count >= 35 && sample.count <= 148, slug + ' total ' + sample.count);
    assert.ok(sample.written >= 15 && sample.written <= 62, slug + ' escritas ' + sample.written);
    assert.ok(sample.average >= 4.6 && sample.average <= 5, slug + ' média ' + sample.average);
  }
  const pub = await s.open('reviews');
  assert.equal(pub.count, 0, 'a vitrine nunca lê amostras');
  // Produção: geração e leitura de amostras indisponíveis.
  const prod = await setup('production');
  assert.equal((await prod.admin('admin/reviews/amostras', {})).status, 404);
  assert.equal((await prod.admin('admin/reviews/amostras')).status, 404);
  assert.equal(prod.sql.prepare('SELECT count(*) n FROM review_samples').get().n, 0);
});

test('Gerador sintético é determinístico e variado', () => {
  const a = syntheticReviews('excel-basico', 'Excel'), b = syntheticReviews('excel-basico', 'Excel');
  assert.deepEqual(a, b);
  const texts = new Set(a.filter(r => r.comment).map(r => r.comment));
  assert.ok(texts.size > a.filter(r => r.comment).length * 0.8, 'comentários variados');
});

test('Preço de referência: De R$ 219,90 por R$ 19,90 (91%) nos ambientes internos; em produção, só com fundamento validado', async () => {
  const s = await setup();
  const c = await s.open('catalog/excel-basico');
  assert.deepEqual([c.referenceCents, c.finalCents, c.referenceSavingsCents, c.referencePercent], [21990, 1990, 20000, 91]);
  const prod = await setup('production');
  assert.equal((await prod.open('catalog/excel-basico')).referenceCents, undefined, 'sem validação, nada de preço anterior em produção');
  const weak = await prod.admin('admin/catalog/excel-basico', { referenceValidated: true });
  assert.equal(weak.status, 400);
  assert.match(weak.data.error, /fundamento/);
  const basis = 'Curso vendido por R$ 219,90 entre 01/02/2027 e 30/04/2027, conforme notas fiscais.';
  assert.equal((await prod.admin('admin/catalog/excel-basico', { referenceBasis: basis, referenceValidated: true })).status, 200);
  assert.equal((await prod.admin('admin/catalog/excel-basico/publish', {})).status, 200);
  assert.equal((await prod.open('catalog/excel-basico')).referencePercent, 91);
  assert.equal((await prod.admin('admin/catalog/excel-basico', { referenceCents: 1500 })).status, 400, 'referência menor que o preço');
});
