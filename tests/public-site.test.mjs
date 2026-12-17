import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script, createContext } from 'node:vm';

const dir = new URL('../apps/public/', import.meta.url);
const read = name => readFileSync(new URL(name, dir), 'utf8');
const publicPages = ['index', 'cursos', 'curso', 'combos', 'carrinho', 'sobre', 'faq', 'contato', 'privacidade', 'termos', '404',
  'entrar', 'cadastro', 'recuperar-senha', 'redefinir-senha', 'confirmar-email'];

test('Páginas públicas têm metadados, bloqueio de indexação e nenhum script ou estilo inline', () => {
  const titles = new Set();
  for (const name of publicPages) {
    const html = read(name + '.html');
    assert.match(html, /<html lang="pt-BR">/, name);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/, name);
    assert.match(html, /<meta name="description" content="[^"]{40,}">/, name);
    assert.doesNotMatch(html, /<script>|<style|\sstyle="|\son[a-z]+=/i, name);
    assert.doesNotMatch(html, /https?:\/\/(?!www\.w3\.org)/, name + ' não depende de terceiros');
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!titles.has(title), 'Título repetido: ' + title);
    titles.add(title);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, name + ' tem um único h1');
  }
});

test('Cabeçalhos de segurança aplicam CSP restrita às páginas públicas e noindex a todo o site', () => {
  const headers = read('_headers');
  assert.match(headers, /^\/\*\n(?:  .+\n)*  X-Robots-Tag: noindex, nofollow/m);
  assert.match(headers, /X-Frame-Options: DENY/);
  for (const name of publicPages.filter(n => n !== '404')) {
    const path = name === 'index' ? '/' : '/' + name;
    const block = headers.split(/\n\n/).find(b => b.startsWith(path + '\n'));
    assert.ok(block, 'Sem regra para ' + path);
    assert.match(block, /script-src 'self';/);
    assert.match(block, /frame-ancestors 'none'/);
  }
  assert.match(read('robots.txt'), /^Disallow: \/$/m);
});

test('Catálogo tem dez cursos únicos, três áreas e nenhuma alegação comercial fictícia', () => {
  const context = createContext({ window: {} });
  new Script(read('catalogo-data.js')).runInContext(context);
  const list = context.window.NEXO_CATALOG;
  assert.equal(list.length, 10);
  assert.equal(new Set(list.map(c => c.slug)).size, 10);
  for (const c of list) {
    assert.match(c.slug, /^[a-z0-9-]+$/);
    assert.ok(context.window.NEXO_CATEGORIES.includes(c.category));
    assert.ok(['Iniciante', 'Intermediário', 'Avançado'].includes(c.level));
    assert.equal(c.practice.length, 3);
  }
  const all = publicPages.map(n => read(n + '.html')).join(' ') + JSON.stringify(list);
  assert.doesNotMatch(all, /depoimento|avaliações? de alunos|\d+\s*mil alunos|mais vendido/i);
  // Só aparecem nas páginas estáticas os valores aprovados pelo proprietário em 16/12/2026 (e os derivados deles).
  const approved = new Set(['19,90', '34,90', '44,90', '17,45', '14,97', '4,90', '14,80']);
  const amounts = [...all.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)].map(m => m[1]);
  assert.ok(amounts.length > 0);
  assert.deepEqual(amounts.filter(a => !approved.has(a)), []);
  assert.doesNotMatch(all, /R\$\s*\d+(?![\d.,])/, 'valores sempre com centavos');
});
