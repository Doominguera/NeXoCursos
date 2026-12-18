// Capturas públicas da prévia de avaliações criadas por IA, feitas no endereço publicado da homologação.
// Roda no fluxo "Homologação integrada NeXo" depois da carga da prévia: abre as 10 páginas de curso no
// computador (1366 px) e no celular (390 px), confere o que a pessoa vê e imprime as imagens em base64 no
// registro do fluxo, entre marcadores, para que possam ser remontadas fora do GitHub. Só lê páginas públicas:
// não entra em conta, não envia formulário e não guarda nada.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const SITE = (process.argv[2] || 'https://nexocursos.net.br').replace(/\/$/, '');
const data = JSON.parse(readFileSync(new URL('../data/avaliacoes-ia/avaliacoes.json', import.meta.url), 'utf8'));
const NOTICE = 'Avaliações criadas por inteligência artificial (IA) para a prévia do site. Nomes, fotos e comentários não são de alunos da NeXo.';
const media = c => (c.avaliacoes.reduce((s, r) => s + r.nota, 0) / c.avaliacoes.length).toFixed(2).replace('.', ',');
const VIEWS = [
  { name: 'computador', viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 },
  { name: 'celular', viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
];

function emit(name, buf) {
  const b64 = buf.toString('base64');
  console.log(`::group::Captura ${name} (${buf.length} bytes)`);
  console.log(`@@CAPTURA-INICIO ${name} ${buf.length}`);
  for (let i = 0; i < b64.length; i += 1000) console.log('@@' + b64.slice(i, i + 1000));
  console.log(`@@CAPTURA-FIM ${name}`);
  console.log('::endgroup::');
}

const browser = await chromium.launch();
const problems = [];
const lines = [];
try {
  for (const view of VIEWS) {
    const ctx = await browser.newContext({ viewport: view.viewport, deviceScaleFactor: view.deviceScaleFactor, isMobile: !!view.isMobile, hasTouch: !!view.hasTouch, locale: 'pt-BR', ignoreHTTPSErrors: process.env.CAPTURA_LOCAL === '1' });
    const page = await ctx.newPage();
    for (const course of data.cursos) {
      const url = `${SITE}/cursos/${course.slug}`;
      const res = await page.goto(url, { waitUntil: 'domcontentloaded' });
      const box = page.locator('#avaliacoes-ia');
      try { await box.locator('.iar-track .iar-card').first().waitFor({ timeout: 20000 }); }
      catch { problems.push(`${view.name} ${course.slug}: a seção da prévia não apareceu (HTTP ${res?.status()})`); continue; }
      await box.scrollIntoViewIfNeeded();
      await page.evaluate(() => Promise.race([
        Promise.all([...document.querySelectorAll('#avaliacoes-ia .iar-track .iar-photo')].slice(0, 3).map(i => i.decode().catch(() => null))),
        new Promise(r => setTimeout(r, 8000))]));
      const seen = await page.evaluate(() => {
        const box = document.querySelector('#avaliacoes-ia');
        const cards = [...box.querySelectorAll('.iar-track .iar-card')];
        const photo = cards[0]?.querySelector('.iar-photo');
        return {
          notice: box.querySelector('.iar-top .iar-notice')?.textContent.trim(),
          flag: box.querySelector('.iar-top .iar-flag')?.textContent.trim(),
          avg: box.querySelector('.iar-score strong')?.textContent.trim(),
          count: box.querySelector('.iar-count')?.textContent.trim(),
          cards: cards.length,
          names: cards.map(c => c.querySelector('.iar-name')?.textContent.trim()),
          noticeInCards: box.querySelectorAll('.iar-track .iar-notice, .iar-track .iar-flag').length,
          photo: photo ? { w: photo.naturalWidth, radius: getComputedStyle(photo).borderRadius } : null,
          overflow: document.scrollingElement.scrollWidth - innerWidth
        };
      });
      const want = media(course);
      const check = [
        [seen.notice === NOTICE, 'aviso de IA no cabeçalho'],
        [seen.flag === 'Prévia · Criadas por IA', 'selo do cabeçalho'],
        [seen.avg === want, `média ${seen.avg} (esperada ${want})`],
        [seen.count === '12 avaliações', `quantidade "${seen.count}"`],
        [seen.cards === 12, `${seen.cards} cartões`],
        [seen.names.join('|') === course.avaliacoes.map(r => r.nome).join('|'), 'nomes na ordem importada'],
        [seen.noticeInCards === 0, 'aviso repetido nos cartões'],
        [seen.photo && seen.photo.w >= 200 && seen.photo.radius === '50%', 'foto circular carregada'],
        [seen.overflow <= 0, `rolagem horizontal de ${seen.overflow} px`]
      ];
      for (const [ok, what] of check) if (!ok) problems.push(`${view.name} ${course.slug}: ${what}`);
      lines.push(`${view.name.padEnd(10)} ${course.slug.padEnd(24)} média ${seen.avg} · ${seen.count} · ${seen.cards} cartões · foto ${seen.photo?.w}px · rolagem lateral ${Math.max(0, seen.overflow)} px`);
      // No celular a seção é mais alta que a tela e a barra fixa de compra ficaria sobre ela: só durante a captura
      // da seção, a janela cresce até caber a seção inteira e as barras fixas ficam ocultas; depois tudo volta.
      const bars = '.mobile-cta, .cart-bar, .cart-note';
      if (view.isMobile) {
        const tall = await box.evaluate(b => Math.ceil(b.getBoundingClientRect().height));
        await page.setViewportSize({ width: view.viewport.width, height: tall + 260 });
        await page.evaluate(sel => document.querySelectorAll(sel).forEach(n => { n.style.visibility = 'hidden'; }), bars);
        await box.scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
      }
      emit(`${course.slug}-${view.name}.jpg`, await box.screenshot({ type: 'jpeg', quality: 80 }));
      if (view.isMobile) {
        await page.evaluate(sel => document.querySelectorAll(sel).forEach(n => { n.style.visibility = ''; }), bars);
        await page.setViewportSize(view.viewport);
      }
      if (course.slug === 'excel-basico') {
        await box.getByRole('button', { name: 'Ver todas as avaliações' }).click();
        const dialog = page.getByRole('dialog', { name: 'Todas as avaliações da prévia' });
        await dialog.waitFor();
        await page.waitForTimeout(400);
        const all = await dialog.locator('.iar-card').count();
        if (all !== 12) problems.push(`${view.name} excel-basico: Ver todas mostrou ${all} cartões`);
        emit(`excel-basico-ver-todas-${view.name}.jpg`, await page.screenshot({ type: 'jpeg', quality: 80 }));
        await dialog.getByRole('button', { name: 'Fechar' }).click();
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
}
// O domínio próprio recusa navegadores automatizados de datacenter (HTTP 403 da proteção da Cloudflare), por isso as
// capturas usam o endereço .pages.dev da mesma publicação. Aqui se confere, sem navegador, que o domínio entrega
// exatamente o mesmo HTML das 10 páginas de curso.
const DOMAIN = process.env.CAPTURA_DOMINIO;
if (DOMAIN && !process.env.CAPTURA_LOCAL) {
  const same = [], refused = [];
  for (const course of data.cursos) {
    const get = async base => { const r = await fetch(`${base}/cursos/${course.slug}`, { headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0' } }); return [r.status, await r.text()]; };
    const [[a, htmlA], [b, htmlB]] = await Promise.all([get(SITE), get(DOMAIN)]);
    if (a === 200 && b === 200 && htmlA === htmlB && htmlA.includes('data-ia-reviews')) same.push(course.slug);
    else if (b === 403) refused.push(course.slug);
    else problems.push(`${DOMAIN}/cursos/${course.slug}: HTTP ${b}, ${htmlA === htmlB ? 'mesmo HTML' : 'HTML diferente do .pages.dev'}`);
  }
  console.log(`Domínio ${DOMAIN}: ${same.length} de ${data.cursos.length} páginas de curso com o mesmo HTML da publicação capturada (seção da prévia incluída).`);
  // HTTP 403 é a proteção contra robôs do domínio recusando este cliente do datacenter do GitHub (o mesmo vale para
  // o navegador automatizado). Não é falha da publicação: a etapa "Conferir links" confere o domínio com outro
  // cliente e a página abre normalmente num navegador comum. Fica registrado, sem contornar a proteção.
  if (refused.length) console.log(`Domínio ${DOMAIN}: ${refused.length} página(s) recusada(s) com HTTP 403 pela proteção contra robôs para este cliente automatizado; publicação conferida pelo .pages.dev e pela etapa de domínio.`);
}
console.log(`Prévia de avaliações conferida em ${SITE}:`);
for (const l of lines) console.log('  ' + l);
if (problems.length) { console.error('Problemas:\n  ' + problems.join('\n  ')); process.exit(1); }
console.log(`Capturas: ${lines.length} páginas de curso (10 no computador e 10 no celular) e a janela "Ver todas" nos dois formatos.`);
