import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// Estilos e scripts locais levam a versão do conteúdo no endereço (?v=). O domínio do site guarda nexo.css, nexo.js e
// catalogo-data.js no cache da Cloudflare e do navegador por horas: sem a versão, uma página nova abria com o estilo ou o
// catálogo da publicação anterior. Estes testes impedem publicar uma página com versão desatualizada ou sem versão.
const root = new URL('..', import.meta.url).pathname;
const REF = /(?:src|href)="\/([A-Za-z0-9_./-]+\.(?:js|css))(\?v=[0-9a-f]{10})?"/g;
const version = file => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 10);
const pages = dir => readdirSync(dir, { recursive: true }).filter(f => String(f).endsWith('.html')).map(f => join(dir, String(f)));

function check(dir) {
  let refs = 0;
  for (const page of pages(dir)) {
    for (const [, path, v] of readFileSync(page, 'utf8').matchAll(REF)) {
      const file = join(dir, path);
      if (!existsSync(file)) continue;
      refs++;
      assert.equal(v, '?v=' + version(file), `${page.slice(dir.length)} → /${path}: versão desatualizada; rode python3 scripts/build-public.py`);
    }
  }
  return refs;
}

test('homologação: toda página referencia estilos e scripts com a versão do conteúdo atual', () => {
  const refs = check(join(root, 'apps/public'));
  assert.ok(refs > 200, 'referências conferidas: ' + refs);
  const course = readFileSync(join(root, 'apps/public/cursos/excel-basico.html'), 'utf8');
  for (const asset of ['nexo.css', 'nexo.js', 'catalogo-data.js', 'avaliacoes.js']) assert.match(course, new RegExp(`"/${asset.replace('.', '\\.')}\\?v=[0-9a-f]{10}"`));
  // A prévia de avaliações criadas por IA saiu das páginas dos cursos (19/12/2026).
  assert.ok(!course.includes('avaliacoes-ia.js') && !course.includes('data-ia-reviews'));
});

test('produção: o build próprio também versiona estilos e scripts', () => {
  const out = mkdtempSync(join(tmpdir(), 'nexo-versao-'));
  try {
    execFileSync('python3', ['scripts/build-public.py', '--producao', '--site', 'https://www.exemplo.invalid', '--out', out], { cwd: root });
    assert.ok(check(out) > 200);
  } finally { rmSync(out, { recursive: true, force: true }); }
});
