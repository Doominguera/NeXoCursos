import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import assert from 'node:assert/strict';
import { Script } from 'node:vm';
import { database } from '../tests/support/database.mjs';

function files(path) {
  return statSync(path).isDirectory()
    ? readdirSync(path).flatMap(name => files(path + '/' + name))
    : [path];
}
const sources = ['apps/public', 'services', 'tests', 'scripts', 'playwright.config.mjs']
  .flatMap(files).filter(path => /\.m?js$/.test(path));
for (const file of sources) execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
console.log('Sintaxe JS aprovada:', sources.length);
const pages = readdirSync('apps/public').filter(f => f.endsWith('.html')).map(f => f.slice(0,-5));
for (const name of pages) {
  const html = readFileSync('apps/public/' + name + '.html', 'utf8');
  assert.match(html, /lang="pt-BR"/);
  for (const [, source] of html.matchAll(/<script>([\s\S]*?)<\/script>/gi)) new Script(source, { filename:name+'.html' });
  const ids = Array.from(html.matchAll(/\sid="([^"]+)"/g), m => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [, script] of html.matchAll(/<script src="\/([^"?]+\.js)(?:\?v=[0-9a-f]{10})?"/g)) {
    const js = readFileSync('apps/public/' + script, 'utf8');
    for (const [, id] of js.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(id), 'ID ausente: ' + id);
  }
}
const { sql, files: migrations } = database();
try {
  assert.equal(sql.prepare('PRAGMA foreign_keys').get().foreign_keys, 1);
  assert.equal(sql.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.deepEqual(sql.prepare('PRAGMA foreign_key_check').all(), []);
  assert.ok(migrations.length >= 16);
  migrations.forEach((file, i) => assert.ok(file.startsWith(String(i + 1).padStart(4, '0') + '_')));
  console.log('Interfaces validadas:', pages.length, '· Migrações SQLite íntegras:', migrations.length);
} finally { sql.close(); }
