import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

// "Avaliações dos alunos": a vitrine pública mostra só avaliações reais, aprovadas na moderação. As 120 avaliações
// de exemplo (perfis, retratos e relatos criados para testes) saíram do site e ficam guardadas como arquivo
// interno em data/avaliacoes-exemplo, fora da pasta publicada, do banco, do SEO e da produção.
const root = new URL('..', import.meta.url);
const pub = name => new URL('apps/public/' + name, root);
const archive = name => new URL('data/avaliacoes-exemplo/' + name, root);
const data = JSON.parse(readFileSync(archive('avaliacoes.json'), 'utf8'));
const all = data.cursos.flatMap(c => c.avaliacoes);
const catalog = (() => { const w = {}; vm.runInNewContext(readFileSync(pub('catalogo-data.js'), 'utf8'), { window: w }); return w.NEXO_CATALOG; })();
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mean = list => list.reduce((s, r) => s + r.nota, 0) / list.length;
// Valores informados pelo titular para conferir a implementação (não estão fixos no código do site).
const EXPECTED = { 'ia-do-zero-na-pratica': [12, '4,83'], 'automacoes-sem-codigo': [14, '4,79'], 'assistente-de-trabalho': [10, '4,90'],
  'rota-de-transicao-de-carreira': [11, '4,82'], 'curriculo-linkedin-entrevistas-ia': [13, '4,85'], 'promocao-e-comunicacao-executiva': [12, '4,92'],
  'de-clt-a-prestador-de-servicos': [10, '4,80'], 'excel-basico': [15, '4,87'], 'excel-intermediario': [12, '4,83'], 'excel-avancado': [11, '4,82'] };

test('Arquivo interno: os 120 exemplos têm id único, curso correto, campos completos e as marcações de simulação', () => {
  assert.equal(all.length, 120);
  assert.equal(new Set(all.map(r => r.id)).size, 120, 'ids únicos');
  assert.deepEqual(data.cursos.map(c => c.slug), Array.from(catalog, c => c.slug), 'os dez cursos do catálogo, na ordem do catálogo');
  assert.ok(data.simulada === true && data.foto_sintetica === true && data.ambiente === 'homologacao');
  for (const c of data.cursos) {
    assert.equal(c.titulo, catalog.find(x => x.slug === c.slug).title);
    for (const r of c.avaliacoes) {
      assert.equal(r.curso_slug, c.slug, r.id + ' no curso do grupo');
      assert.ok(r.simulada === true && r.foto_sintetica === true && r.ambiente === 'homologacao', r.id + ' marcado como exemplo');
      assert.ok(r.nome.trim() && r.cidade.trim() && /^[A-Z]{2}$/.test(r.uf) && r.comentario.trim().length >= 40, r.id);
      assert.ok(Number.isInteger(r.idade) && r.idade >= 18 && Number.isInteger(r.nota) && r.nota >= 1 && r.nota <= 5, r.id);
      // Nada de datas, selos de compra ou comprovação de matrícula nos registros.
      assert.deepEqual(Object.keys(r).sort(), ['ambiente', 'cidade', 'comentario', 'curso_slug', 'foto', 'foto_sintetica', 'id', 'idade', 'nome', 'nota', 'simulada', 'uf']);
    }
  }
});

test('As médias saem das notas individuais e conferem com a tabela do titular', () => {
  for (const c of data.cursos) assert.deepEqual([c.avaliacoes.length, two(mean(c.avaliacoes))], EXPECTED[c.slug], c.slug);
  assert.equal(all.filter(r => r.nota === 5).length, 101);
  assert.equal(all.filter(r => r.nota === 4).length, 19);
  assert.equal(two(mean(all)), '4,84');
});

test('Os 120 retratos existem, são WebP de 204 × 204 px e não sobra arquivo sem registro', () => {
  const files = readdirSync(archive('retratos')).sort();
  assert.deepEqual(files, all.map(r => r.foto.replace('retratos/', '')).sort());
  for (const r of all) {
    assert.match(r.foto, /^retratos\/[a-z0-9_-]+\.webp$/);
    const b = readFileSync(archive(r.foto));
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', r.foto);
    const kind = b.toString('latin1', 12, 16);
    const size = kind === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
      : kind === 'VP8L' ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1]
        : [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    assert.deepEqual(size, [204, 204], r.foto);
  }
});

test('A prévia de exemplos foi retirada: não há chave nem rota para ligá-la, em nenhum ambiente', async () => {
  for (const env of [{ NEXO_ENV: 'homologacao' }, { NEXO_ENV: 'test' }, { NEXO_ENV: 'homologacao', REVIEWS_PREVIEW: 'on' }, { NEXO_ENV: 'production', REVIEWS_PREVIEW: 'on' }]) {
    const res = await worker.fetch(new Request('https://example.test/api/v1/reviews/exemplos'), { DB: database().DB, ...env });
    assert.notEqual(res.status, 200, JSON.stringify(env));
    assert.doesNotMatch(await res.text(), /enabled/);
  }
  for (const file of readdirSync(new URL('services/api/', root))) assert.doesNotMatch(readFileSync(new URL('services/api/' + file, root), 'utf8'), /REVIEWS_PREVIEW|examplesFlag/, file);
  // A publicação não configura mais a variável. O nome só aparece na conferência de entrada, como variável aposentada que a
  // publicação anterior deixou no Worker e que esta remove (sem isso, a atualização seria barrada antes de removê-la).
  const staging = readFileSync(new URL('infrastructure/cloudflare/staging.py', root), 'utf8');
  const mentions = staging.split('\n').filter(line => line.includes('REVIEWS_PREVIEW'));
  assert.equal(mentions.length, 2, 'um comentário e a lista de nomes aceitos na conferência de entrada');
  assert.ok(mentions.every(line => line.trimStart().startsWith('#') || line.includes("b.get('name') in (")), mentions.join('\n'));
  assert.doesNotMatch(staging, /['"]REVIEWS_PREVIEW['"]\s*[:=]|REVIEWS_PREVIEW\s*=/, 'nenhuma atribuição da variável');
});

const uid = (kind, n) => `${kind}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const seed = db => {
  const sql = db.sql;
  // Versão vendável do curso no catálogo, como na homologação.
  const version = uid('d', 1);
  sql.prepare('INSERT INTO courses VALUES (?,?)').run(uid('e', 1), 'Curso (teste)');
  sql.prepare("INSERT INTO course_versions VALUES (?,?,1,'published')").run(version, uid('e', 1));
  const moderator = uid('f', 1);
  sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'admin')").run(moderator, 'moderacao@example.test');
  return (n, slug, rating, comment, status = 'approved') => {
    const u = uid('a', n), e = uid('b', n);
    sql.prepare("INSERT INTO users(id,email,role) VALUES (?,?,'student')").run(u, 'aluno' + n + '@example.test');
    sql.prepare('INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)').run(e, u, version);
    const done = status !== 'pending';
    sql.prepare(`INSERT INTO course_reviews(id,slug,user_id,enrollment_id,rating,comment,display_name,consent,status,moderated_by,moderated_at,created_at)
      VALUES (?,?,?,?,?,?,?,1,?,?,?,?)`).run(uid('c', n), slug, u, e, rating, comment, 'Aluno ' + n, status, done ? moderator : null, done ? 1766000100 + n : null, 1766000000 + n);
  };
};

test('Vitrine: só avaliações reais aprovadas; os relatos aparecem desde a primeira e a média só a partir do mínimo', async () => {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'homologacao' };
  const get = async (q = '') => (await worker.fetch(new Request('https://example.test/api/v1/reviews' + q), env)).json();
  const real = await get();
  assert.equal(real.count, 0);
  assert.deepEqual(real.items, []);
  assert.equal(real.enough, false);
  assert.equal(real.average, null);
  assert.deepEqual(real.distribution, []);
  // Os exemplos nunca entram no banco: o servidor não lê o arquivo interno.
  for (const file of readdirSync(new URL('services/api/', root))) assert.doesNotMatch(readFileSync(new URL('services/api/' + file, root), 'utf8'), /avaliacoes-exemplo|exemplos\/avaliacoes|retratos\//, file);

  const add = seed(db);
  add(1, 'excel-basico', 5, 'Aprendi a montar a planilha do meu controle de gastos.');
  add(2, 'excel-basico', 4, 'Boa didática e exercícios práticos.');
  add(3, 'excel-basico', 3, 'Aguardando moderação.', 'pending');
  add(4, 'ia-do-zero-na-pratica', 5, 'Passei a conferir as respostas da IA antes de usar.');
  add(5, 'excel-basico', 5, null);
  const few = await get();
  assert.equal(few.count, 4, 'conta só as aprovadas, com ou sem relato');
  assert.equal(few.enough, false);
  assert.equal(few.average, null, 'sem o mínimo, a média não é publicada');
  assert.deepEqual(few.distribution, []);
  assert.deepEqual(few.items.map(r => r.id).sort(), [uid('c', 1), uid('c', 2), uid('c', 4)], 'relatos aprovados aparecem; pendente e sem relato ficam fora');
  // Só a identificação pública autorizada, mais a origem (feita na NeXo ou em outra plataforma, migração 0052) e, nas
  // feitas na NeXo, a idade, a cidade, o estado e a foto aprovada (migração 0053; nulos nas avaliações antigas).
  assert.deepEqual(Object.keys(few.items[0]).sort(), ['age', 'city', 'comment', 'course', 'createdAt', 'id', 'name', 'origin', 'photo', 'platform', 'rating', 'slug', 'uf'], 'só a identificação pública autorizada');
  assert.ok(few.items.every(r => !('email' in r) && !('user_id' in r) && !('enrollment_id' in r)), 'sem contatos nem identificadores internos');
  assert.ok(few.items.every(r => r.origin === 'nexo' && r.platform === null), 'avaliações feitas na NeXo, sem plataforma de origem');
  assert.equal(few.imported, 0);
  const course = await get('?curso=ia-do-zero-na-pratica');
  assert.deepEqual(course.items.map(r => r.id), [uid('c', 4)], 'o filtro por curso traz só o curso');
  assert.equal(course.count, 1);
  add(6, 'excel-basico', 4, 'Recomendo para quem está começando.');
  const enough = await get();
  assert.equal(enough.count, 5);
  assert.equal(enough.enough, true);
  assert.equal(enough.average, 4.6, '(5 + 4 + 5 + 5 + 4) / 5');
  assert.deepEqual(enough.distribution.map(d => [d.stars, d.count]), [[5, 3], [4, 2], [3, 0], [2, 0], [1, 0]]);
  assert.equal((await worker.fetch(new Request('https://example.test/api/v1/reviews?curso=../x'), env)).status, 400);
});

test('O site público não traz perfis, retratos, relatos, médias nem rótulos de exemplo', () => {
  for (const name of ['exemplos', 'exemplos.js', 'exemplos.css']) assert.ok(!existsSync(pub(name)), name + ' fora da pasta publicada');
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  const files = walk(pub('').pathname);
  assert.ok(!files.some(f => /retratos/.test(f)), 'nenhum retrato publicado');
  const names = all.slice(0, 120).map(r => r.nome);
  for (const file of files.filter(f => /\.(html|js|json|css|xml|txt)$/.test(f))) {
    const text = readFileSync(file, 'utf8'), where = file.slice(pub('').pathname.length);
    assert.ok(!/exemplos\.(js|css)|\/exemplos\//.test(text), where + ' sem referência à prévia');
    assert.ok(!/Avaliaç(ão|ões) de exemplo|Média de exemplo|gerados por IA|Amostra sintética/.test(text) || /^(gestao|adm-|moderacao)/.test(where), where + ' sem rótulos de exemplo');
    if (!/^(gestao|adm-)/.test(where)) for (const n of names) assert.ok(!text.includes(n), where + ' sem perfil de exemplo: ' + n);
  }
  const js = readFileSync(pub('avaliacoes.js'), 'utf8');
  assert.match(js, /\/api\/v1\/reviews/, 'a seção lê só a API de avaliações reais');
  assert.doesNotMatch(js, /amostra|sintétic|exemplo/i);
  assert.match(js, /Este curso ainda não recebeu avaliações publicadas\./);
  // Uma única seção, com o mesmo título, na página inicial, na página de avaliações e em cada curso.
  for (const page of ['index.html', 'avaliacoes.html', 'curso.html', 'cursos/excel-basico.html', 'cursos/ia-do-zero-na-pratica.html']) {
    const html = readFileSync(pub(page), 'utf8');
    assert.match(html, /Avaliações dos alunos/, page);
    assert.doesNotMatch(html, /Avaliações do curso/, page);
    assert.equal(html.split('data-reviews="').length, 2, page + ' com um único espaço de avaliações');
    assert.equal(html.replace(/\?v=[0-9a-f]{10}"/g, '"').split('<script src="/avaliacoes.js"></script>').length, 2, page);
    // As páginas estáticas não trazem nota nem avaliação nos dados estruturados.
    assert.doesNotMatch(html, /AggregateRating|"@type": ?"Review"|ratingValue/, page);
  }
  assert.match(readFileSync(pub('cursos/excel-basico.html'), 'utf8'), /<section id="avaliacoes"/, 'âncora #avaliacoes preservada');
  // A prévia de avaliações criadas por IA saiu de todas as páginas (19/12/2026): nem a seção nem o script.
  assert.ok(!existsSync(pub('avaliacoes-ia.js')), 'avaliacoes-ia.js fora da pasta publicada');
  for (const page of ['curso.html', 'cursos/excel-basico.html', 'cursos/ia-do-zero-na-pratica.html'])
    assert.doesNotMatch(readFileSync(pub(page), 'utf8'), /data-ia-reviews|avaliacoes-ia\.js|id="avaliacoes-ia"/, page);
  for (const page of ['index.html', 'avaliacoes.html', 'cursos.html']) assert.doesNotMatch(readFileSync(pub(page), 'utf8'), /data-ia-reviews|avaliacoes-ia\.js/, page);
});

test('A versão de produção sai sem arquivos de exemplo e com a seção de avaliações reais', () => {
  const out = mkdtempSync(join(tmpdir(), 'nexo-prod-avaliacoes-'));
  execFileSync('python3', ['scripts/build-public.py', '--producao', '--site', 'https://www.exemplo.invalid', '--out', out], { cwd: root });
  for (const name of ['exemplos', 'exemplos.js', 'exemplos.css', 'acesso-homologacao.html']) assert.ok(!existsSync(join(out, name)), name + ' fora da produção');
  // Os demais arquivos estáticos acompanham a versão de produção.
  for (const name of ['nexo.js', 'nexo.css', 'avaliacoes.js', 'aluno.html', 'gestao.html', '_worker.js', 'assets/icons/app.svg']) assert.ok(existsSync(join(out, name)), name);
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  const sample = all[0].nome, files = walk(out);
  assert.ok(files.length > 100);
  for (const file of files.filter(f => /\.(html|js|json|css|xml|txt)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes('exemplos.js') && !text.includes('exemplos.css') && !text.includes('/exemplos/') && !text.includes(sample), file.slice(out.length));
  }
  assert.ok(!files.some(f => /retratos/.test(f)));
  assert.match(readFileSync(join(out, 'avaliacoes.html'), 'utf8'), /data-reviews="page"/, 'a página de avaliações reais continua na produção');
  // A prévia de avaliações criadas por IA (homologação) não vai para a produção: nem o script, nem a seção nas páginas dos cursos.
  assert.ok(!existsSync(join(out, 'avaliacoes-ia.js')), 'avaliacoes-ia.js fora da produção');
  for (const page of ['curso.html', 'cursos/excel-basico.html']) assert.doesNotMatch(readFileSync(join(out, page), 'utf8'), /data-ia-reviews|avaliacoes-ia\.js/, page);
});
