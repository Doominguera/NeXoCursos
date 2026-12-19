import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Script, createContext } from 'node:vm';

const dir = new URL('../apps/public/', import.meta.url);
const read = name => readFileSync(new URL(name, dir), 'utf8');
const coursePages = readdirSync(new URL('cursos/', dir)).filter(f => f.endsWith('.html')).map(f => 'cursos/' + f.slice(0, -5));
const publicPages = ['index', 'cursos', 'curso', 'combos', 'carrinho', 'sobre', 'como-funciona', 'avaliacoes', 'duvidas', 'contato', 'privacidade',
  'termos', 'certificado', '404', 'entrar', 'cadastro', 'recuperar-senha', 'redefinir-senha', 'checkout', ...coursePages];
const all = () => publicPages.map(n => read(n + '.html')).join('\n');
// Texto visível aproximado (sem marcação e sem dados estruturados), para conferir a linguagem das páginas.
const text = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,;:])/g, '$1');

test('Páginas públicas têm metadados, bloqueio de indexação e nenhum script ou estilo inline', () => {
  const titles = new Set();
  assert.equal(coursePages.length, 10, 'uma página por curso');
  for (const name of publicPages) {
    const html = read(name + '.html');
    assert.match(html, /<html lang="pt-BR">/, name);
    assert.match(html, /<meta name="robots" content="noindex,nofollow">/, name);
    assert.match(html, /<meta name="description" content="[^"]{40,}">/, name);
    assert.match(html, /<meta property="og:image" content="https:\/\/[^"]+">/, name);
    assert.doesNotMatch(html, /<script>|<style|\sstyle="|\son[a-z]+=/i, name);
    // Nenhum recurso de terceiros: scripts, folhas de estilo, imagens e fontes vêm do próprio site.
    assert.doesNotMatch(html, /\s(?:src|href|srcset)="https?:\/\//, name + ' não depende de terceiros');
    for (const ld of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(ld[1]);
      assert.doesNotMatch(JSON.stringify(data), /aggregateRating|"review"/i, name + ': dados estruturados sem avaliações estáticas');
    }
    const title = html.match(/<title>([^<]+)<\/title>/)[1];
    assert.ok(!titles.has(title), 'Título repetido: ' + title);
    titles.add(title);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, name + ' tem um único h1');
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], name + ' sem IDs repetidos');
  }
  assert.match(read('faq.html'), /url=\/duvidas/, 'endereço antigo leva às Dúvidas');
  // Links antigos de confirmação por link e de acesso por convite levam à entrada normal, sem conceder nada.
  for (const old of ['confirmar-email', 'acesso-homologacao']) {
    const html = read(old + '.html');
    assert.match(html, /<meta http-equiv="refresh" content="0; url=\/entrar">/, old);
    assert.doesNotMatch(html, /<script|<form|<input/i, old + ' sem script nem formulário');
  }
});

test('Cabeçalhos de segurança aplicam CSP restrita às páginas públicas e noindex a todo o site', () => {
  const headers = read('_headers');
  assert.match(headers, /^\/\*\n(?:  .+\n)*  X-Robots-Tag: noindex, nofollow/m);
  assert.match(headers, /X-Frame-Options: DENY/);
  for (const name of [...publicPages.filter(n => n !== '404' && !n.startsWith('cursos/')), 'cursos/*']) {
    const path = name === 'index' ? '/' : '/' + name;
    const block = headers.split(/\n\n/).find(b => b.startsWith(path + '\n'));
    assert.ok(block, 'Sem regra para ' + path);
    // Só o próprio site e o script do Cloudflare Web Analytics (prioridade 20); nada inline, nenhum curinga.
    assert.match(block, /script-src 'self' https:\/\/static\.cloudflareinsights\.com;/);
    assert.match(block, /connect-src 'self' https:\/\/cloudflareinsights\.com;/);
    assert.doesNotMatch(block.split('\n').find(l => l.includes('Content-Security-Policy')), /unsafe-|\*|http:/);
    assert.match(block, /style-src 'self';/);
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
  const pages = all() + JSON.stringify(list);
  // As páginas falam do sistema de avaliações, mas nunca trazem notas, totais ou depoimentos escritos no HTML:
  // tudo vem da API, só com avaliações reais aprovadas.
  assert.doesNotMatch(text(pages), /\d+\s*mil alunos|mais vendido|\b[1-5][,.]\d\s*(?:estrelas|de 5)\b|\d+\s+avaliações\b/i);
  assert.doesNotMatch(pages, /<figure class="review"|<blockquote/);
  // Só aparecem nas páginas estáticas os valores aprovados pelo proprietário em 16/12/2026 (e os derivados deles).
  // O preço de referência vem da API e só é exibido em produção depois de validado na gestão.
  const approved = new Set(['19,90', '34,90', '44,90', '17,45', '14,97', '4,90', '14,80']);
  const amounts = [...pages.matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)].map(m => m[1]);
  assert.ok(amounts.length > 0);
  assert.deepEqual(amounts.filter(a => !approved.has(a)), []);
  assert.doesNotMatch(pages, /R\$\s*\d+(?![\d.,])/, 'valores sempre com centavos');
});

test('Interfaces públicas sem atalhos administrativos nem referências a ambiente de teste', () => {
  for (const name of publicPages) {
    const html = read(name + '.html');
    assert.doesNotMatch(html, /href="\/(?:gestao|admin|acesso-homologacao)/, name + ' sem links administrativos');
    assert.doesNotMatch(text(html), /curso livre|cursos livres|homologa|simulad|demonstrativ|fictíci|matrículas abertas|ambiente de testes?|Equipe NeXo|Painel demonstrativo|Inscrições abertas/i, name);
    // Carga horária: 80 h é o mínimo, nunca a carga de todos os cursos.
    assert.doesNotMatch(text(html), /São 80 horas por curso|80 horas cada|todos os cursos têm 80 horas/, name);
  }
  assert.ok(!existsSync(new URL('admin.html', dir)), 'painel demonstrativo público removido');
  for (const file of ['nexo.js', 'carrinho.js', 'combos.js', 'checkout.js', 'conta.js', 'avaliacoes.js', 'certificado.js'])
    assert.doesNotMatch(read(file), /['"`][^'"`\n]*(?:curso livre|homologação|Inscrever-se)[^'"`\n]*['"`]/i, file + ': textos exibidos');
});

test('Cabeçalho, rodapé e páginas institucionais seguem o conteúdo aprovado', () => {
  const home = read('index.html');
  const nav = home.match(/<nav class="nav"[\s\S]*?<\/nav>/)[0];
  assert.deepEqual([...nav.matchAll(/<a href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map(m => m[2]), ['Início', 'Cursos', 'Sobre a NeXo', 'Como Funciona', 'Avaliações', 'Dúvidas']);
  assert.match(home, /class="btn btn-solid" href="\/aluno">Área do Aluno</);
  const footer = home.match(/<footer[\s\S]*<\/footer>/)[0];
  for (const item of ['Termos de Uso', 'Aviso de Privacidade', '© 2026 NeXo Cursos'])
    assert.ok(footer.includes(item), item);
  // Pedido de 19/12: o slogan, o texto "Acreditamos..." e "com certificado de conclusão verificável" saíram do rodapé.
  for (const gone of ['Conhecimento que transforma.', 'Acreditamos que a educação', 'certificado de conclusão verificável'])
    for (const name of publicPages) {
      const foot = (read(name + '.html').match(/<footer[\s\S]*<\/footer>/) || [''])[0];
      assert.ok(!foot.includes(gone), name + ': ' + gone);
    }
  assert.match(footer, /href="mailto:suporteNeXo@outlook\.com"/);
  // "Cursos" substitui "Catálogo" em todos os rótulos visíveis.
  assert.match(footer, /<a href="\/cursos">Todos os cursos<\/a>/);
  for (const name of publicPages) assert.doesNotMatch(text(read(name + '.html')), /Catálogo/, name + ': rótulo "Cursos" no lugar de "Catálogo"');
  assert.match(home, /assets\/images\/site\/hero-1920\.webp/, 'capa de fundo enviada pelo proprietário');

  const sobre = text(read('sobre.html'));
  for (const item of ['NeXo Cursos — Conhecimento que transforma. Educação que conecta você ao futuro.', 'A NeXo Cursos nasceu com o propósito de aproximar pessoas do conhecimento',
    'Democratizar o acesso ao conhecimento e proporcionar experiências educacionais capazes de contribuir para o desenvolvimento pessoal e profissional dos alunos.',
    'Tornar-se uma referência em educação digital, reconhecida pela qualidade de seus conteúdos, inovação, acessibilidade e compromisso com a aprendizagem.',
    'Educação transformadora', 'Excelência', 'Inovação', 'Ética e transparência', 'Acessibilidade', 'Desenvolvimento contínuo', 'Respeito ao aluno', 'Compromisso com o conhecimento'])
    assert.ok(sobre.includes(item), item);
  assert.match(read('sobre.html'), /href="mailto:suporteNeXo@outlook\.com"/);
  assert.doesNotMatch(sobre, /reconhecid[ao] pelo MEC|credenciad|equivalente a diploma/i);

  const how = text(read('como-funciona.html'));
  for (const step of ['Descubra novas possibilidades', 'Explore os cursos disponíveis e encontre aquele que combina com seus objetivos.',
    'Escolha seu próximo passo', 'Conheça os conteúdos, benefícios e características do curso.', 'Aprenda no seu ritmo',
    'Acesse os conteúdos educacionais conforme as condições de acesso estabelecidas para o curso.', 'Transforme conhecimento em conquistas',
    'Conclua sua jornada de aprendizagem e obtenha seu certificado, conforme os critérios estabelecidos.']) assert.ok(how.includes(step), step);

  const faq = read('duvidas.html');
  assert.ok(text(faq).includes('Se você tiver dúvidas, precisar de auxílio com seu acesso, informações sobre os cursos, certificados ou qualquer outra questão relacionada à plataforma, entre em contato com nossa equipe de suporte pelo e-mail suporteNeXo@outlook.com.'));
  assert.match(faq, /<a href="mailto:suporteNeXo@outlook\.com">/);
  assert.doesNotMatch(faq, /O que vocês fazem com/);
  assert.ok((faq.match(/<section class="faq-group/g) || []).length >= 10, 'dúvidas organizadas por tema');

  const terms = read('termos.html');
  assert.equal((terms.match(/<h2 id="[a-z-]+">\d+\. /g) || []).length, 24, '24 cláusulas numeradas');
  assert.match(text(terms), /art\. 49 do Código de Defesa do Consumidor/);
  assert.doesNotMatch(terms, /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, 'nenhum CNPJ inventado');
  for (const name of ['index', 'privacidade']) assert.doesNotMatch(read(name + '.html').match(/<nav class="nav"[\s\S]*?<\/nav>/)[0], /privacidade/i, 'Aviso de Privacidade fora do menu principal');
  assert.match(read('cadastro.html'), /href="\/privacidade">Aviso de Privacidade</, 'Aviso de Privacidade no formulário de cadastro');
});

test('Build de produção libera indexação só das páginas públicas, com sitemap e sem a ferramenta interna', () => {
  const out = mkdtempSync(join(tmpdir(), 'nexo-prod-'));
  execFileSync('python3', ['scripts/build-public.py', '--producao', '--site', 'https://www.exemplo.invalid', '--out', out], { cwd: new URL('..', import.meta.url) });
  const file = name => readFileSync(join(out, name), 'utf8');
  assert.match(file('index.html'), /<meta name="robots" content="index,follow/);
  assert.match(file('index.html'), /<link rel="canonical" href="https:\/\/www\.exemplo\.invalid\/">/);
  assert.match(file('cursos/excel-basico.html'), /<meta name="robots" content="index,follow/);
  assert.match(file('cursos/excel-basico.html'), /"@type": "Course"/);
  assert.match(file('checkout.html'), /<meta name="robots" content="noindex,nofollow">/);
  assert.match(file('entrar.html'), /<meta name="robots" content="noindex,nofollow">/);
  assert.ok(!existsSync(join(out, 'acesso-homologacao.html')), 'ferramenta interna fora da produção');
  const sitemap = file('sitemap.xml');
  assert.match(sitemap, /<loc>https:\/\/www\.exemplo\.invalid\/cursos\/excel-basico<\/loc>/);
  assert.doesNotMatch(sitemap, /checkout|entrar|gestao|student|aluno|carrinho/);
  assert.match(file('robots.txt'), /^Sitemap: https:\/\/www\.exemplo\.invalid\/sitemap\.xml$/m);
  assert.match(file('robots.txt'), /^Disallow: \/gestao$/m);
  const headers = file('_headers');
  assert.doesNotMatch(headers.split('\n\n')[0], /X-Robots-Tag/, 'produção indexável');
  assert.match(headers, /\/gestao\n  X-Robots-Tag: noindex, nofollow/);
});
