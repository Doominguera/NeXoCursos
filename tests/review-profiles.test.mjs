import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

// Foto do perfil na Área do Aluno e avaliações com nome, idade, cidade, estado e foto (pedido do titular de 19/12/2026,
// migração 0053). A avaliação e a foto só aparecem no site depois da aprovação da equipe.
const origin = 'https://example.test';
// Imagens mínimas: o servidor confere só o formato pelos primeiros bytes e o tamanho.
const webp = (n = 1, size = 2400) => { const b = Buffer.alloc(size, n); b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(size - 8, 4); b.write('WEBP', 8, 'latin1'); return b; };
const jpeg = (n = 2, size = 3000) => { const b = Buffer.alloc(size, n); b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; b[3] = 0xe0; return b; };
const sha = b => createHash('sha256').update(b).digest('hex');

async function setup() {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'test' };
  const raw = (path, init) => worker.fetch(new Request(origin + '/api/v1/' + path, init), env);
  const as = user => async (path, body) => {
    const res = await raw(path, { method: body === undefined ? 'GET' : 'POST', headers: { Cookie: user.cookie, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body) });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
  };
  const open = async path => { const res = await raw(path); const type = res.headers.get('content-type') || '';
    return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) }; };
  const course = randomUUID(), version = randomUUID();
  db.sql.prepare('INSERT INTO courses VALUES (?,?)').run(course, 'Excel Básico (teste)');
  db.sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, course);
  db.sql.prepare("UPDATE catalog_courses SET version_id=? WHERE slug='excel-basico'").run(version);
  let n = 0;
  const student = async () => {
    const id = await db.identity('student', 'aluno' + (n++) + '@example.invalid');
    db.sql.prepare('INSERT INTO enrollments VALUES (?,?,?)').run(randomUUID(), id.id, version);
    return { ...id, call: as(id) };
  };
  const adminId = await db.identity('admin');
  return { ...db, env, raw, open, student, admin: as(adminId), adminId };
}
const review = (over = {}) => ({ curso: 'excel-basico', nota: 5, comentario: 'Curso muito bem organizado e prático.', nome: 'Ana Souza', idade: 34,
  cidade: 'Blumenau', uf: 'SC', comFoto: true, autorizo: true, ...over });
const details = (s, id) => ({ ...s.sql.prepare('SELECT age, city, uf, photo_status AS status, photo_sha AS sha, length(photo) AS bytes FROM course_review_details WHERE review_id=?').get(id) });

test('Foto do perfil: o aluno envia, troca e remove; só WebP ou JPEG de 1 KB a 150 KB; só para a própria conta', async () => {
  const s = await setup();
  const a = await s.student();
  assert.equal((await a.call('profile')).data.photo, null);
  assert.equal((await a.call('perfil/foto')).status, 404);
  for (const [foto, why] of [['iVBORw0KGgo' + 'A'.repeat(2000), 'PNG não convertido'], [webp(1, 500).toString('base64'), 'pequena demais'],
    [webp(1, 160000).toString('base64'), 'grande demais'], ['não é base64!', 'texto qualquer']]) {
    const r = await a.call('perfil/foto', { foto });
    assert.equal(r.status, 422, why);
    assert.equal(r.data.field, 'foto', why);
  }
  assert.equal((await a.call('perfil/foto', { foto: webp().toString('base64'), extra: 1 })).status, 400);
  const sent = await a.call('perfil/foto', { foto: webp().toString('base64') });
  assert.equal(sent.status, 200);
  assert.deepEqual([sent.data.photo.v, sent.data.reviewsPending], [sha(webp()).slice(0, 12), 0]);
  assert.equal((await a.call('profile')).data.photo.v, sha(webp()).slice(0, 12));
  const mine = await a.call('perfil/foto');
  assert.deepEqual([mine.status, mine.headers.get('content-type'), mine.headers.get('cache-control')], [200, 'image/webp', 'private, no-store']);
  assert.ok(mine.data.equals(webp()));
  // Trocar por JPEG e remover; outra conta não vê a foto de ninguém.
  assert.equal((await a.call('perfil/foto', { foto: jpeg().toString('base64') })).data.photo.v, sha(jpeg()).slice(0, 12));
  assert.equal((await a.call('perfil/foto')).headers.get('content-type'), 'image/jpeg');
  const b = await s.student();
  assert.equal((await b.call('perfil/foto')).status, 404);
  assert.equal((await s.admin('perfil/foto', { foto: webp().toString('base64') })).status, 403, 'equipe não tem foto de aluno');
  assert.deepEqual((await a.call('perfil/foto/remover', {})).data, { photo: null, reviewsWithdrawn: 0 });
  assert.equal((await a.call('perfil/foto')).status, 404);
  assert.equal((await s.raw('perfil/foto')).status, 401);
  assert.deepEqual(s.sql.prepare("SELECT action FROM audit_events WHERE entity_id=? AND action LIKE 'profile.photo%' ORDER BY rowid").all(a.id).map(r => r.action),
    ['profile.photo', 'profile.photo', 'profile.photo_remove']);
});

test('Avaliação pede nome, idade, cidade e estado; a foto do perfil vai junto se autorizada; tudo só aparece depois da aprovação', async () => {
  const s = await setup();
  const a = await s.student();
  for (const [over, field] of [[{ idade: undefined }, 'idade'], [{ idade: 17 }, 'idade'], [{ idade: '30' }, 'idade'], [{ cidade: 'B' }, 'cidade'],
    [{ cidade: '<b>Blumenau</b>' }, 'cidade'], [{ uf: 'XX' }, 'uf'], [{ nome: 'A' }, 'nome']]) {
    const r = await a.call('reviews', review(over));
    assert.equal(r.status, 400, JSON.stringify(over));
    assert.equal(r.data.field, field, JSON.stringify(over));
  }
  assert.equal((await a.call('reviews', review({ comFoto: 'sim' }))).status, 400);
  const noPhoto = await a.call('reviews', review());
  assert.deepEqual([noPhoto.status, noPhoto.data.field], [422, 'foto'], 'sem foto no perfil, pede para adicionar');
  await a.call('perfil/foto', { foto: webp().toString('base64') });
  const sent = await a.call('reviews', review());
  assert.equal(sent.status, 201);
  assert.deepEqual(details(s, sent.data.id), { age: 34, city: 'Blumenau', uf: 'SC', status: 'pending', sha: sha(webp()), bytes: webp().length });
  // Antes da aprovação: nada no site, nem a foto.
  assert.equal((await s.open('reviews')).data.count, 0);
  assert.equal((await s.open('reviews/' + sent.data.id + '/foto')).status, 404);
  // Na fila da equipe: idade, cidade, estado e a foto para conferir.
  const queue = (await s.admin('admin/reviews?situacao=pending')).data.items;
  assert.deepEqual(queue.map(r => [r.name, r.age, r.city, r.uf, r.photoStatus]), [['Ana Souza', 34, 'Blumenau', 'SC', 'pending']]);
  assert.equal(queue[0].photo, '/api/v1/admin/reviews/' + sent.data.id + '/foto?v=' + sha(webp()).slice(0, 12));
  const adminPic = await s.admin(queue[0].photo.replace('/api/v1/', '').split('?')[0]);
  assert.deepEqual([adminPic.status, adminPic.headers.get('cache-control')], [200, 'private, no-store']);
  assert.ok(adminPic.data.equals(webp()));
  // Publicar com a foto.
  const ok = await s.admin('admin/reviews/' + sent.data.id + '/moderar', { decisao: 'approved' });
  assert.deepEqual(ok.data, { id: sent.data.id, status: 'approved', photo: true });
  const pub = (await s.open('reviews?curso=excel-basico')).data.items[0];
  assert.deepEqual([pub.name, pub.age, pub.city, pub.uf, pub.rating, pub.comment], ['Ana Souza', 34, 'Blumenau', 'SC', 5, 'Curso muito bem organizado e prático.']);
  assert.equal(pub.photo, '/api/v1/reviews/' + sent.data.id + '/foto?v=' + sha(webp()).slice(0, 12));
  const pic = await s.open(pub.photo.replace('/api/v1/', '').split('?')[0]);
  assert.deepEqual([pic.status, pic.headers.get('content-type'), pic.headers.get('cache-control')], [200, 'image/webp', 'public, max-age=300']);
  assert.ok(pic.data.equals(webp()));
  assert.ok(!('email' in pub) && !('photoSha' in pub));
});

test('Sem autorizar a foto, a avaliação sai com as iniciais; a equipe pode publicar sem a foto; recusar a avaliação apaga a foto', async () => {
  const s = await setup();
  const a = await s.student(), b = await s.student(), c = await s.student();
  await a.call('perfil/foto', { foto: webp(3).toString('base64') });
  const plain = await a.call('reviews', review({ comFoto: false, nome: 'Ana S.' }));
  assert.equal(details(s, plain.data.id).status, 'none');
  await b.call('perfil/foto', { foto: webp(4).toString('base64') });
  const without = await b.call('reviews', review({ nome: 'Bruno L.', idade: 41, cidade: 'Joinville' }));
  await c.call('perfil/foto', { foto: webp(5).toString('base64') });
  const refused = await c.call('reviews', review({ nome: 'Carla M.' }));
  assert.equal((await s.admin('admin/reviews/' + plain.data.id + '/moderar', { decisao: 'approved' })).data.photo, false);
  assert.equal((await s.admin('admin/reviews/' + without.data.id + '/moderar', { decisao: 'approved', foto: false })).data.photo, false);
  assert.equal((await s.admin('admin/reviews/' + refused.data.id + '/moderar', { decisao: 'rejected' })).status, 200);
  assert.equal((await s.admin('admin/reviews/' + refused.data.id + '/moderar', { decisao: 'approved', foto: 'não' })).status, 400);
  assert.deepEqual([details(s, without.data.id).status, details(s, without.data.id).bytes], ['rejected', null]);
  assert.deepEqual([details(s, refused.data.id).status, details(s, refused.data.id).bytes], ['rejected', null]);
  const items = (await s.open('reviews')).data.items;
  assert.deepEqual(items.map(r => [r.name, r.photo]).sort(), [['Ana S.', null], ['Bruno L.', null]]);
  // A foto recusada não volta com uma foto nova no perfil.
  assert.equal((await b.call('perfil/foto', { foto: jpeg(6).toString('base64') })).data.reviewsPending, 0);
  assert.equal(details(s, without.data.id).status, 'rejected');
});

test('Trocar a foto do perfil leva a nova para a aprovação; tirar a foto do perfil tira a foto das avaliações', async () => {
  const s = await setup();
  const a = await s.student();
  await a.call('perfil/foto', { foto: webp(7).toString('base64') });
  const sent = await a.call('reviews', review());
  await s.admin('admin/reviews/' + sent.data.id + '/moderar', { decisao: 'approved' });
  const photoOf = async () => (await s.open('reviews?curso=excel-basico')).data.items[0].photo;
  assert.match(await photoOf(), new RegExp('v=' + sha(webp(7)).slice(0, 12) + '$'));
  // Foto nova: o cartão mostra as iniciais até a equipe aprovar; a equipe vê a avaliação em "fotos".
  assert.equal((await a.call('perfil/foto', { foto: jpeg(8).toString('base64') })).data.reviewsPending, 1);
  assert.equal(await photoOf(), null);
  assert.equal((await s.open('reviews/' + sent.data.id + '/foto')).status, 404);
  const fotos = (await s.admin('admin/reviews?situacao=fotos')).data.items;
  assert.deepEqual(fotos.map(r => [r.id, r.status, r.photoStatus]), [[sent.data.id, 'approved', 'pending']]);
  assert.equal((await s.admin('admin/reviews/' + sent.data.id + '/foto', { aprovar: 'sim' })).status, 400);
  assert.deepEqual((await s.admin('admin/reviews/' + sent.data.id + '/foto', { aprovar: true })).data, { id: sent.data.id, photoStatus: 'approved' });
  assert.equal((await s.admin('admin/reviews/' + sent.data.id + '/foto', { aprovar: true })).status, 409, 'nada mais aguardando');
  assert.match(await photoOf(), new RegExp('v=' + sha(jpeg(8)).slice(0, 12) + '$'));
  const pic = await s.open('reviews/' + sent.data.id + '/foto');
  assert.deepEqual([pic.headers.get('content-type'), pic.data.equals(jpeg(8))], ['image/jpeg', true]);
  // Tirar a foto do perfil: sai da avaliação na hora; uma foto nova depois volta a aguardar aprovação.
  assert.deepEqual((await a.call('perfil/foto/remover', {})).data, { photo: null, reviewsWithdrawn: 1 });
  assert.equal(await photoOf(), null);
  assert.deepEqual([details(s, sent.data.id).status, details(s, sent.data.id).bytes], ['withdrawn', null]);
  assert.equal((await a.call('perfil/foto', { foto: webp(9).toString('base64') })).data.reviewsPending, 1);
  assert.equal(details(s, sent.data.id).status, 'pending');
  // Recusar a foto nova: a avaliação continua publicada, com as iniciais.
  assert.equal((await s.admin('admin/reviews/' + sent.data.id + '/foto', { aprovar: false })).data.photoStatus, 'rejected');
  const card = (await s.open('reviews?curso=excel-basico')).data.items[0];
  assert.deepEqual([card.name, card.photo, card.age], ['Ana Souza', null, 34]);
  assert.deepEqual(s.sql.prepare("SELECT action FROM audit_events WHERE entity_id=? AND action LIKE 'review.photo%' ORDER BY rowid").all(sent.data.id).map(r => r.action),
    ['review.photo_approved', 'review.photo_rejected']);
});

test('Banco: idade, cidade e estado não mudam, a foto só é aprovada pela equipe e nada é apagado; conta excluída leva a foto junto', async () => {
  const s = await setup();
  const a = await s.student();
  await a.call('perfil/foto', { foto: webp(10).toString('base64') });
  const sent = await a.call('reviews', review());
  const id = sent.data.id;
  assert.throws(() => s.sql.prepare('UPDATE course_review_details SET age=40 WHERE review_id=?').run(id), /immutable review details/);
  assert.throws(() => s.sql.prepare("UPDATE course_review_details SET photo_status='approved', photo_changed_by=? WHERE review_id=?").run(a.id, id), /admin required/);
  assert.throws(() => s.sql.prepare('DELETE FROM course_review_details WHERE review_id=?').run(id), /keep reviews/);
  assert.throws(() => s.sql.prepare("INSERT INTO student_photos(user_id,photo,photo_type,photo_sha) VALUES (?,?,'image/webp',?)").run(s.adminId.id, webp(), sha(webp())), /student required/);
  await s.admin('admin/reviews/' + id + '/moderar', { decisao: 'approved' });
  assert.throws(() => s.sql.prepare("INSERT INTO course_review_details(review_id,age,city,uf,photo_status) VALUES (?,30,'Blumenau','SC','none')").run(id), /UNIQUE|details only/);
  assert.equal((await s.open('reviews')).data.count, 1);
  // Exclusão da conta a pedido do titular: a foto do perfil e a da avaliação saem, e a avaliação some do site.
  const del = await s.admin('admin/people/' + a.id + '/excluir', { reason: 'Pedido do aluno pelo chamado 123', confirm: a.email });
  assert.equal(del.status, 200);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM student_photos WHERE user_id=?').get(a.id).n, 0);
  assert.deepEqual([details(s, id).status, details(s, id).bytes], ['withdrawn', null]);
  assert.equal((await s.open('reviews')).data.count, 0);
  assert.equal((await s.open('reviews/' + id + '/foto')).status, 404);
});
