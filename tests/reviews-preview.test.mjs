import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';
import { previewData, photoBytes, batches } from './support/avaliacoes-ia.mjs';

// Prévia de avaliações criadas por IA (pedido do titular em 18/12/2026): 120 avaliações, 12 por curso, importadas
// uma única vez numa tabela própria, separada das avaliações reais; exibidas só com a prévia ligada, só fora da
// produção e sempre com o aviso de origem.
const root = new URL('..', import.meta.url);
const catalog = (() => { const w = {}; vm.runInNewContext(readFileSync(new URL('apps/public/catalogo-data.js', root), 'utf8'), { window: w }); return w.NEXO_CATALOG; })();
const all = previewData.cursos.flatMap(c => c.avaliacoes);
// Médias informadas no cabeçalho de cada curso nas imagens enviadas pelo titular.
const HEADER = { 'ia-do-zero-na-pratica': '4,83', 'automacoes-sem-codigo': '4,92', 'assistente-de-trabalho': '4,83', 'rota-de-transicao-de-carreira': '4,83',
  'curriculo-linkedin-entrevistas-ia': '4,92', 'promocao-e-comunicacao-executiva': '4,83', 'de-clt-a-prestador-de-servicos': '4,83', 'excel-basico': '4,92',
  'excel-intermediario': '4,83', 'excel-avancado': '4,92' };
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function setup(NEXO_ENV = 'homologacao') {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV };
  const raw = (path, init) => worker.fetch(new Request('https://example.test/api/v1/' + path, init), env);
  const as = user => async (path, body) => {
    const res = await raw(path, { method: body === undefined ? 'GET' : 'POST', headers: { Cookie: user.cookie, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
    const type = res.headers.get('content-type') || '';
    return { status: res.status, data: type.includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer()), headers: res.headers };
  };
  const admin = as(await db.identity('admin'));
  const open = async path => { const res = await raw(path); return { status: res.status, data: (res.headers.get('content-type') || '').includes('json') ? await res.json() : new Uint8Array(await res.arrayBuffer()), headers: res.headers }; };
  return { ...db, env, raw, as, admin, open };
}
const importAll = async s => { for (const itens of batches()) { const r = await s.admin('admin/reviews/previa/importar', { itens }); assert.ok([200, 201].includes(r.status), JSON.stringify(r.data)); } };

test('Origem: 120 avaliações, 12 por curso na ordem do catálogo, campos completos, fotos WebP com hash e médias iguais às do cabeçalho', () => {
  assert.equal(all.length, 120);
  assert.equal(previewData.criadas_por_ia, true);
  assert.deepEqual(previewData.cursos.map(c => c.slug), Array.from(catalog, c => c.slug));
  assert.equal(new Set(all.map(r => r.id)).size, 120);
  for (const [i, c] of previewData.cursos.entries()) {
    assert.equal(c.avaliacoes.length, 12, c.slug);
    assert.equal(two(c.avaliacoes.reduce((s, r) => s + r.nota, 0) / 12), HEADER[c.slug], c.slug);
    c.avaliacoes.forEach((r, k) => {
      assert.equal(r.id, `ia-${String(i + 1).padStart(2, '0')}-${String(k + 1).padStart(2, '0')}`);
      assert.equal(r.posicao, k + 1);
      assert.equal(r.curso_slug, c.slug);
      assert.ok(r.nome.trim() === r.nome && r.nome.length >= 2 && r.cidade && /^[A-Z]{2}$/.test(r.uf) && r.comentario.length >= 10, r.id);
      assert.ok(Number.isInteger(r.idade) && r.idade >= 18 && r.idade <= 60 && [4, 5].includes(r.nota), r.id);
      const b = photoBytes(r);
      assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', r.foto);
      assert.equal(createHash('sha256').update(b).digest('hex'), r.foto_sha256, r.foto);
    });
  }
  assert.deepEqual(readdirSync(new URL('data/avaliacoes-ia/fotos/', root)).sort(), all.map(r => r.foto.replace('fotos/', '')).sort(), 'nenhuma foto sem registro');
  // Conferência de transcrição: trechos de comentários e nomes com acentos e aspas, como nas imagens.
  const byId = Object.fromEntries(all.map(r => [r.id, r]));
  assert.equal(byId['ia-01-01'].comentario, 'Eu abria a conversa, escrevia “faz um e-mail” e torcia pra sair bom. Hoje conto pra quem vai, o que preciso resolver e até o tamanho que eu quero. Que diferença!');
  assert.equal(byId['ia-08-10'].comentario, 'Achei que aquele monte de #### era erro na conta. Alarguei a coluna e lá estava a data. Ri sozinha aqui!');
  assert.deepEqual([byId['ia-01-09'].nome, byId['ia-03-04'].nome, byId['ia-03-11'].nome], ['Iago Pimenta', 'Iara Lopes', 'Érica Mattos']);
});

test('Importação única: 12 por curso, sem duplicar; repetir não cria nada; divergência não reescreve', async () => {
  const s = await setup();
  await importAll(s);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM review_previews').get().n, 120);
  assert.deepEqual(s.sql.prepare('SELECT slug, count(*) AS n FROM review_previews GROUP BY slug').all().map(r => r.n), Array(10).fill(12));
  for (const itens of batches()) {
    const r = await s.admin('admin/reviews/previa/importar', { itens });
    assert.deepEqual([r.status, r.data.created, r.data.existing, r.data.total], [200, 0, 12, 120], 'segunda importação não duplica');
  }
  const changed = batches()[0].slice(0, 1).map(it => ({ ...it, comentario: it.comentario + ' (alterado)' }));
  const div = await s.admin('admin/reviews/previa/importar', { itens: changed });
  assert.equal(div.status, 409);
  assert.deepEqual(div.data.divergent, ['ia-01-01']);
  assert.equal(s.sql.prepare("SELECT comment FROM review_previews WHERE source_id='ia-01-01'").get().comment, all[0].comentario, 'texto original preservado');
  // Conteúdo preservado sem reescrita: todos os campos iguais à origem.
  const rows = s.sql.prepare('SELECT source_id, name, age, city, uf, rating, comment, photo, origin FROM review_previews ORDER BY source_id').all();
  for (const row of rows) {
    const r = all.find(x => x.id === row.source_id);
    assert.deepEqual([row.name, row.age, row.city, row.uf, row.rating, row.comment, row.origin], [r.nome, r.idade, r.cidade, r.uf, r.nota, r.comentario, 'ia']);
    assert.ok(Buffer.from(row.photo).equals(photoBytes(r)), r.id + ' foto idêntica');
  }
  assert.throws(() => s.sql.prepare("UPDATE review_previews SET comment='x' WHERE source_id='ia-01-01'").run(), /immutable preview/);
  assert.equal(s.sql.prepare("SELECT count(*) AS n FROM audit_events WHERE action='review.preview.import'").get().n, 10);
});

test('Importação recusa lote inválido: curso fora da posição do catálogo, posição diferente do id, foto que não confere e lote grande demais', async () => {
  const s = await setup();
  const [first] = batches();
  const it = first[0];
  for (const [bad, msg] of [[{ ...it, curso_slug: 'excel-basico' }, /posição do catálogo/], [{ ...it, posicao: 2 }, /posição/], [{ ...it, foto_sha256: '0'.repeat(64) }, /não confere/],
    [{ ...it, foto_base64: Buffer.from('nao e webp'.repeat(200)).toString('base64') }, /WebP/], [{ ...it, nota: 6 }, /nota/], [{ ...it, id: 'demo-01-01' }, /Identificador/]]) {
    const r = await s.admin('admin/reviews/previa/importar', { itens: [bad] });
    assert.equal(r.status, 400, JSON.stringify(r.data)); assert.match(r.data.error, msg);
  }
  assert.equal((await s.admin('admin/reviews/previa/importar', { itens: [...first, it] })).status, 400, 'mais de 12 no lote');
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM review_previews').get().n, 0);
});

test('Vitrine: desligada não mostra nada; ligada mostra 12 por curso com aviso de origem, média, quantidade e fotos; as avaliações reais não mudam', async () => {
  const s = await setup();
  assert.deepEqual((await s.open('reviews/previa?curso=excel-basico')).data, { active: false });
  assert.equal((await s.admin('admin/reviews/previa/ativar', { ativa: true })).status, 409, 'sem importação, não liga');
  await importAll(s);
  assert.deepEqual((await s.open('reviews/previa?curso=excel-basico')).data, { active: false }, 'importada, mas ainda desligada');
  const on = await s.admin('admin/reviews/previa/ativar', { ativa: true });
  assert.deepEqual([on.status, on.data.active, on.data.total], [200, true, 120]);
  for (const c of previewData.cursos) {
    const r = (await s.open('reviews/previa?curso=' + c.slug)).data;
    assert.equal(r.active, true);
    assert.equal(r.origin, 'ia');
    assert.match(r.notice, /criadas por inteligência artificial \(IA\)/);
    assert.equal(r.count, 12);
    assert.equal(two(r.average), HEADER[c.slug], c.slug);
    assert.deepEqual(r.items.map(i => [i.name, i.age, i.city, i.uf, i.rating, i.comment]), c.avaliacoes.map(a => [a.nome, a.idade, a.cidade, a.uf, a.nota, a.comentario]));
    assert.deepEqual(Object.keys(r.items[0]).sort(), ['age', 'city', 'comment', 'id', 'name', 'photo', 'rating', 'uf']);
  }
  const first = (await s.open('reviews/previa?curso=ia-do-zero-na-pratica')).data.items[0];
  const pic = await s.open(first.photo.replace('/api/v1/', ''));
  assert.equal(pic.status, 200);
  assert.equal(pic.headers.get('content-type'), 'image/webp');
  assert.ok(Buffer.from(pic.data).equals(photoBytes(all[0])));
  const overall = (await s.open('reviews/previa')).data;
  assert.equal(overall.count, 120);
  assert.equal(overall.courses.length, 10);
  // Separação: a vitrine das avaliações reais continua vazia e sem média.
  const real = (await s.open('reviews')).data;
  assert.deepEqual([real.count, real.average, real.items.length], [0, null, 0]);
  assert.equal(s.sql.prepare('SELECT count(*) AS n FROM course_reviews').get().n, 0);
  // Desligar: some da vitrine e as fotos deixam de ser servidas publicamente; a gestão continua vendo tudo.
  await s.admin('admin/reviews/previa/ativar', { ativa: false });
  assert.deepEqual((await s.open('reviews/previa?curso=excel-basico')).data, { active: false });
  assert.equal((await s.open(first.photo.replace('/api/v1/', ''))).status, 404);
  const adm = await s.admin('admin/reviews/previa');
  assert.deepEqual([adm.data.active, adm.data.total, adm.data.items.length, adm.data.realApproved], [false, 120, 120, 0]);
  assert.equal((await s.admin(adm.data.items[0].photo.replace('/api/v1/', ''))).status, 200, 'a gestão vê as fotos com a prévia desligada');
  assert.deepEqual(s.sql.prepare("SELECT action FROM audit_events WHERE action LIKE 'review.preview.o%' ORDER BY rowid").all().map(r => r.action), ['review.preview.on', 'review.preview.off']);
});

test('Gestão: filtros por curso e nota, quantidade e média por curso; perfil sem edição não liga a prévia', async () => {
  const s = await setup();
  await importAll(s);
  const all4 = await s.admin('admin/reviews/previa?nota=4');
  assert.equal(all4.data.items.length, 16);
  assert.ok(all4.data.items.every(i => i.rating === 4));
  const one = await s.admin('admin/reviews/previa?curso=excel-basico&nota=5');
  assert.equal(one.data.items.length, 11);
  assert.ok(one.data.items.every(i => i.slug === 'excel-basico'));
  assert.deepEqual(one.data.courses.map(c => [c.slug, c.count, two(c.average)]), previewData.cursos.map(c => [c.slug, 12, HEADER[c.slug]]));
  assert.equal((await s.admin('admin/reviews/previa?nota=9')).status, 400);
  const editor = s.as(await s.identity('admin', 'editor@example.invalid', 'Editor', 'editor-aulas'));
  assert.equal((await editor('admin/reviews/previa/ativar', { ativa: true })).status, 403);
});

test('Produção: nenhuma leitura, gravação ou foto da prévia, mesmo com registros e a prévia ligada no banco', async () => {
  const s = await setup('homologacao');
  await importAll(s);
  await s.admin('admin/reviews/previa/ativar', { ativa: true });
  const prod = { DB: s.DB, NEXO_ENV: 'production' };
  const get = async path => worker.fetch(new Request('https://example.test/api/v1/' + path), prod);
  assert.deepEqual(await (await get('reviews/previa?curso=excel-basico')).json(), { active: false });
  const id = s.sql.prepare('SELECT id FROM review_previews LIMIT 1').get().id;
  assert.equal((await get('reviews/previa/foto/' + id)).status, 404);
  const admin = await s.identity('admin', 'prod@example.invalid');
  const res = await worker.fetch(new Request('https://example.test/api/v1/admin/reviews/previa', { headers: { Cookie: admin.cookie } }), prod);
  assert.equal(res.status, 404);
  // A migração não traz linhas e começa desligada.
  const fresh = database();
  assert.equal(fresh.sql.prepare('SELECT count(*) AS n FROM review_previews').get().n, 0);
  assert.equal(fresh.sql.prepare('SELECT active FROM review_preview_state').get().active, 0);
});
