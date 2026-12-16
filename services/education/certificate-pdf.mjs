// Renderização local com o Chromium de QA. Não depende de serviços remotos.
import { image } from './qr.mjs';

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

export async function demoPdf(browser, origin, fields) {
  const url = new URL(origin);
  if (url.hostname !== '127.0.0.1' || fields.mode !== 'demo') throw Error('Uso restrito a QA local');
  const link = url.origin + '/certificado?id=' + encodeURIComponent(fields.id);
  const qr = image(link);
  const date = new Date(fields.issued).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const duration = Math.floor(fields.minutes / 60) + ' h' + (fields.minutes % 60 ? ' ' + fields.minutes % 60 + ' min' : '');
  const page = await browser.newPage();
  try {
    await page.route('**/*', route => route.abort());
    await page.setContent(`<!doctype html><html lang="pt-BR"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';img-src data:">
    <title>NeXo Cursos — demonstração de conclusão</title>
    <style>
    @page{size:A4 landscape;margin:0}
    *{box-sizing:border-box}
    body{margin:0;color:#113750;background:#f9fbfc;font:13pt Arial,sans-serif}
    main{width:296.8mm;height:209.7mm;padding:13mm 18mm;display:flex;flex-direction:column;
      border-left:6mm solid #16445d}
    header,footer{display:flex;align-items:center;gap:6mm}
    header{justify-content:space-between;border-bottom:1pt solid #a5c3c9;padding-bottom:7mm}
    strong{font-size:20pt;letter-spacing:-1pt}
    b{color:#107678}
    span,h2{letter-spacing:1.5pt;font-size:10pt;font-weight:700}
    span{background:#fff2d7;color:#724412;padding:3mm 5mm}
    article{flex:1;display:flex;flex-direction:column;justify-content:center}
    h1{font:normal 39pt Georgia,serif;margin:0 0 7mm}
    h2{color:#087877;margin:0 0 3mm}
    h3{font-size:24pt;line-height:1.16;margin:2mm 0 5mm;overflow-wrap:anywhere}
    p{line-height:1.5;margin:0}
    footer{border-top:1pt solid #a5c3c9;padding-top:5mm;color:#355263;font-size:10pt}
    footer img{width:34mm;height:34mm}
    code{font:10pt monospace;display:block;margin:2mm 0}
    </style><main>
    <header><strong>Ne<b>X</b>o Cursos</strong><span>HOMOLOGAÇÃO • SEM VALIDADE INSTITUCIONAL</span></header>
    <article><h2>CURSO LIVRE</h2><h1>Certificado de conclusão</h1>
    <p>O participante fictício da homologação concluiu com aprovação o curso</p>
    <h3>` + escape(fields.title) + `</h3>
    <p>Carga horária de teste de <b>` + escape(duration) + `</b> · Versão ` + Number(fields.version) +
      ' · Emissão em ' + date + `</p></article>
    <footer><img alt="Verificação de teste" src="` + qr + `"><div>
    <h2>VERIFICAÇÃO LOCAL</h2><code>` + escape(fields.id) + `</code>
    <p>Use o QR no ambiente local ativo para comparar o PDF com o manifesto assinado.<br>
    Assinatura experimental Ed25519 sobre o manifesto com SHA-256. Sem equivalência à ICP-Brasil.</p>
    </div></footer></main></html>`);
    await page.locator('img').evaluate(img => img.decode());
    const fits = await page.evaluate(() => {
      const title = document.querySelector('h3'), main = document.querySelector('main');
      for (let size = 24; size >= 13; size--) {
        title.style.fontSize = size + 'pt';
        if (title.offsetHeight < 180 && main.scrollHeight <= main.clientHeight) return true;
      }
      return false;
    });
    if (!fits) throw Error('Título excedeu o espaço previsto no certificado');
    return await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true });
  } finally { await page.close(); }
}
