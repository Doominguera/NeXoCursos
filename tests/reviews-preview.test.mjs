import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import worker from '../services/api/worker.mjs';
import { database } from './support/database.mjs';

// Prévia das avaliações de exemplo: arquivos separados (apps/public/exemplos), ligada só na homologação por
// configuração explícita, sempre identificada como exemplo e fora dos dados reais, do SEO e da produção.
const root = new URL('..', import.meta.url);
const pub = name => new URL('apps/public/' + name, root);
const data = JSON.parse(readFileSync(pub('exemplos/avaliacoes.json'), 'utf8'));
const all = data.cursos.flatMap(c => c.avaliacoes);
const catalog = (() => { const w = {}; vm.runInNewContext(readFileSync(pub('catalogo-data.js'), 'utf8'), { window: w }); return w.NEXO_CATALOG; })();
const two = n => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const mean = list => list.reduce((s, r) => s + r.nota, 0) / list.length;
// Valores informados pelo titular para conferir a implementação (não estão fixos no código do site).
const EXPECTED = { 'ia-do-zero-na-pratica': [12, '4,83'], 'automacoes-sem-codigo': [14, '4,79'], 'assistente-de-trabalho': [10, '4,90'],
  'rota-de-transicao-de-carreira': [11, '4,82'], 'curriculo-linkedin-entrevistas-ia': [13, '4,85'], 'promocao-e-comunicacao-executiva': [12, '4,92'],
  'de-clt-a-prestador-de-servicos': [10, '4,80'], 'excel-basico': [15, '4,87'], 'excel-intermediario': [12, '4,83'], 'excel-avancado': [11, '4,82'] };

test('Os 120 exemplos têm id único, curso correto, campos completos e as marcações de simulação', () => {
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
  const files = readdirSync(pub('exemplos/retratos')).sort();
  assert.deepEqual(files, all.map(r => r.foto.replace('retratos/', '')).sort());
  for (const r of all) {
    assert.match(r.foto, /^retratos\/[a-z0-9_-]+\.webp$/);
    const b = readFileSync(pub('exemplos/' + r.foto));
    assert.equal(b.toString('latin1', 0, 4) + b.toString('latin1', 8, 12), 'RIFFWEBP', r.foto);
    const kind = b.toString('latin1', 12, 16);
    const size = kind === 'VP8 ' ? [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
      : kind === 'VP8L' ? [(b.readUInt32LE(21) & 0x3fff) + 1, ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1]
        : [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
    assert.deepEqual(size, [204, 204], r.foto);
  }
});

test('A prévia fica desligada por padrão e só liga na homologação com a configuração explícita', async () => {
  const flag = async env => (await worker.fetch(new Request('https://example.test/api/v1/reviews/exemplos'), env)).json();
  assert.deepEqual(await flag({ NEXO_ENV: 'homologacao' }), { enabled: false });
  assert.deepEqual(await flag({ NEXO_ENV: 'test' }), { enabled: false });
  assert.deepEqual(await flag({ NEXO_ENV: 'homologacao', REVIEWS_PREVIEW: 'on' }), { enabled: true });
  for (const value of ['1', 'true', 'ON', 'off', '']) assert.deepEqual(await flag({ NEXO_ENV: 'homologacao', REVIEWS_PREVIEW: value }), { enabled: false });
  // Em produção (ou em ambiente não identificado) a prévia nunca liga, mesmo com a variável.
  assert.deepEqual(await flag({ NEXO_ENV: 'production', REVIEWS_PREVIEW: 'on' }), { enabled: false });
  assert.deepEqual(await flag({ REVIEWS_PREVIEW: 'on' }), { enabled: false });
  const post = await worker.fetch(new Request('https://example.test/api/v1/reviews/exemplos', { method: 'POST', headers: { Origin: 'https://example.test' } }), { NEXO_ENV: 'homologacao', REVIEWS_PREVIEW: 'on' });
  assert.notEqual(post.status, 200, 'a configuração só é lida, nunca alterada pela API');
});

test('Os exemplos não entram no banco nem nas avaliações reais, com a prévia ligada', async () => {
  const db = database();
  const env = { DB: db.DB, NEXO_ENV: 'homologacao', REVIEWS_PREVIEW: 'on' };
  const real = await (await worker.fetch(new Request('https://example.test/api/v1/reviews'), env)).json();
  assert.equal(real.count, 0);
  assert.deepEqual(real.items, []);
  assert.equal(real.enough, false, 'sem avaliações reais, o site segue no estado sem avaliações');
  const rows = db.sql.prepare("SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM enrollments) AS enrollments, (SELECT count(*) FROM course_reviews) AS reviews").get();
  assert.deepEqual({ ...rows }, { users: 0, enrollments: 0, reviews: 0 });
  // O código do servidor não lê os arquivos de exemplo: a fonte é separada e estática.
  for (const file of readdirSync(new URL('services/api/', root))) assert.doesNotMatch(readFileSync(new URL('services/api/' + file, root), 'utf8'), /exemplos\/avaliacoes|retratos\//, file);
});

test('A interface identifica os exemplos e não gera dados estruturados, selos de compra nem datas', () => {
  const js = readFileSync(pub('exemplos.js'), 'utf8');
  assert.ok(js.includes("'Avaliações de exemplo · Perfis e relatos criados para testes, com retratos gerados por IA'"), 'aviso com o texto exato');
  assert.ok(js.includes('Média de exemplo'));
  assert.doesNotMatch(js, /ld\+json|AggregateRating|"Review"|schema\.org|verificad|toLocaleDateString|createdAt/i);
  assert.match(js, /config\?\.enabled\) return/, 'sem a configuração explícita, nada é exibido');
  // Homologação: o script entra só nas páginas com espaço para avaliações.
  for (const page of ['index.html', 'cursos.html', 'curso.html', 'avaliacoes.html', 'cursos/excel-basico.html', 'cursos/ia-do-zero-na-pratica.html'])
    assert.equal(readFileSync(pub(page), 'utf8').split('<script src="/exemplos.js"></script>').length, 2, page);
  for (const page of ['combos.html', 'checkout.html', 'entrar.html', 'certificado.html', 'student.html', 'gestao.html', 'carrinho.html'])
    assert.doesNotMatch(readFileSync(pub(page), 'utf8'), /exemplos\.(js|css)/, page);
  // As páginas estáticas não trazem nota nem avaliação nos dados estruturados.
  for (const page of ['index.html', 'cursos.html', 'avaliacoes.html', 'cursos/excel-basico.html'])
    assert.doesNotMatch(readFileSync(pub(page), 'utf8'), /AggregateRating|"@type": ?"Review"|ratingValue/, page);
});

test('A versão de produção sai sem os arquivos de exemplo e sem referência à prévia', () => {
  const out = mkdtempSync(join(tmpdir(), 'nexo-prod-exemplos-'));
  execFileSync('python3', ['scripts/build-public.py', '--producao', '--site', 'https://www.exemplo.invalid', '--out', out], { cwd: root });
  for (const name of ['exemplos', 'exemplos.js', 'exemplos.css', 'acesso-homologacao.html']) assert.ok(!existsSync(join(out, name)), name + ' fora da produção');
  // Os demais arquivos estáticos acompanham a versão de produção.
  for (const name of ['nexo.js', 'nexo.css', 'avaliacoes.js', 'student.html', 'gestao.html', '_worker.js', 'assets/icons/app.svg']) assert.ok(existsSync(join(out, name)), name);
  const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
  const sample = all[0].nome, files = walk(out);
  assert.ok(files.length > 100);
  for (const file of files.filter(f => /\.(html|js|json|css|xml|txt)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes('exemplos.js') && !text.includes('exemplos.css') && !text.includes('/exemplos/') && !text.includes(sample), file.slice(out.length));
  }
  assert.ok(!files.some(f => /retratos/.test(f)));
  assert.match(readFileSync(join(out, 'avaliacoes.html'), 'utf8'), /data-reviews="page"/, 'a página de avaliações reais continua na produção');
});
