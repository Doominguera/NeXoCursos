"""Gera a minuta dos Termos de Uso em PDF (capa, controle de versão, sumário com páginas, cláusulas numeradas,
pendências destacadas, cabeçalho e rodapé com paginação), a partir da mesma fonte da página /termos.

Uso: python3 scripts/termos-pdf.py SAIDA.pdf
Requer o Playwright do projeto (Chromium) e o pdftotext (poppler) para numerar o sumário.
"""
import re
import subprocess
import sys
import tempfile
from html import escape
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import termos  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]).resolve()
FONTS = ROOT / 'apps' / 'public' / 'fonts'
LOGO = ('<svg viewBox="0 0 34 34" width="56" height="56" aria-hidden="true"><rect x=".5" y=".5" width="33" height="33" rx="8" fill="#0e3354" stroke="#2fd3df" stroke-opacity=".7"/>'
        '<path d="M10 24V10l14 14V10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="10" cy="10" r="3" fill="#2fd3df"/><circle cx="24" cy="24" r="3" fill="#2fd3df"/></svg>')
LAWS = ['Lei nº 8.078/1990 — Código de Defesa do Consumidor', 'Lei nº 10.406/2002 — Código Civil', 'Lei nº 12.965/2014 — Marco Civil da Internet',
        'Lei nº 13.709/2018 — Lei Geral de Proteção de Dados Pessoais', 'Decreto nº 7.962/2013 — comércio eletrônico',
        'Lei nº 9.610/1998 — direitos autorais', 'Lei nº 9.279/1996 — propriedade industrial']


def clause(i, anchor, title, blocks):
    out, n = [f'<section class="clause" id="{anchor}"><h2><span class="num">Cláusula {i}</span>{escape(title)}</h2>'], 0
    for b in blocks:
        if b[0] == 'p':
            n += 1
            out.append(f'<p><span class="sub">{i}.{n}.</span> {escape(b[1])}</p>')
        elif b[0] == 'ul':
            out.append('<ol class="items">' + ''.join(f'<li>{escape(x)}</li>' for x in b[1]) + '</ol>')
        elif b[0] == 'pend':
            n += 1
            out.append(f'<p><span class="sub">{i}.{n}.</span> {escape(b[1])}</p>'
                       f'<aside class="pend"><strong>Pendência para validação</strong>{escape(b[2])}</aside>')
    out.append('</section>')
    return ''.join(out)


def html(pages=None):
    pages = pages or {}
    toc = ''.join(f'<li><a href="#{a}"><span>{i}. {escape(t)}</span><span class="dots"></span><span class="pg">{pages.get(i, "")}</span></a></li>'
                  for i, (a, t, _) in enumerate(termos.CLAUSES, 1))
    body = ''.join(clause(i, a, t, b) for i, (a, t, b) in enumerate(termos.CLAUSES, 1))
    pend = ''.join(f'<li>{escape(p)}</li>' for p in termos.PENDING_GENERAL)
    laws = ''.join(f'<li>{escape(x)}</li>' for x in LAWS)
    return f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>NeXo Cursos — Minuta dos Termos de Uso</title>
<style>
@font-face {{ font-family: 'Bricolage Grotesque'; src: url('{(FONTS / "bricolage-grotesque.woff2").as_uri()}') format('woff2'); font-weight: 200 800; }}
@font-face {{ font-family: 'Source Sans 3'; src: url('{(FONTS / "source-sans-3.woff2").as_uri()}') format('woff2'); font-weight: 200 900; }}
@page {{ size: A4; margin: 22mm 20mm 20mm; }}
@page :first {{ margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font: 11pt/1.55 'Source Sans 3', sans-serif; color: #1c2733; }}
h1, h2, h3 {{ font-family: 'Bricolage Grotesque', sans-serif; color: #0b2238; letter-spacing: -0.01em; }}
.cover {{ height: 297mm; width: 210mm; padding: 26mm 22mm; color: #eef5fa; background: radial-gradient(70% 50% at 100% 0%, rgba(47,211,223,.28), transparent 70%),
  radial-gradient(60% 40% at 0% 100%, rgba(255,160,77,.22), transparent 70%), #050b12; display: flex; flex-direction: column; page-break-after: always; }}
.cover .brand {{ display: flex; align-items: center; gap: 14px; font-family: 'Bricolage Grotesque'; font-weight: 700; font-size: 20pt; color: #fff; }}
.cover h1 {{ color: #fff; font-size: 34pt; line-height: 1.05; margin: 46mm 0 8mm; max-width: 14ch; }}
.cover .tag {{ display: inline-block; border: 1px solid #ffa04d; color: #ffc27a; padding: 4px 12px; border-radius: 999px; font-weight: 700; font-size: 10.5pt; }}
.cover .slogan {{ font-family: 'Bricolage Grotesque'; font-size: 14pt; color: #c9d8e4; max-width: 32ch; margin: 10mm 0 0; }}
.cover dl {{ margin-top: auto; display: grid; grid-template-columns: auto 1fr; gap: 3mm 8mm; font-size: 10.5pt; color: #c9d8e4; border-top: 1px solid rgba(150,196,230,.3); padding-top: 6mm; }}
.cover dt {{ color: #8beef5; font-weight: 700; }}
.cover dd {{ margin: 0; }}
.cover .warn {{ margin-top: 6mm; font-size: 9.5pt; color: #9aaec0; }}
.block {{ page-break-after: always; }}
h2.title {{ font-size: 18pt; border-bottom: 2px solid #2fd3df; padding-bottom: 2mm; margin: 0 0 5mm; }}
table {{ width: 100%; border-collapse: collapse; font-size: 10pt; margin: 0 0 8mm; }}
th, td {{ text-align: left; border-bottom: 1px solid #cfd9e3; padding: 2.4mm 2mm; vertical-align: top; }}
th {{ background: #eef4f8; }}
.pendlist {{ background: #fff7ec; border: 1px solid #f2b56b; border-left: 4px solid #e08a1e; padding: 4mm 6mm; border-radius: 2mm; }}
.pendlist h3 {{ margin: 0 0 2mm; font-size: 12pt; color: #7a4100; }}
.pendlist ol {{ margin: 0; padding-left: 5mm; }}
.toc ol {{ list-style: none; padding: 0; margin: 0; }}
.toc li a {{ display: flex; gap: 2mm; color: #1c2733; text-decoration: none; padding: 1.4mm 0; }}
.toc .dots {{ flex: 1; border-bottom: 1px dotted #9aaec0; margin-bottom: 1.4mm; }}
.toc .pg {{ min-width: 8mm; text-align: right; font-variant-numeric: tabular-nums; }}
.clause {{ margin: 0 0 7mm; }}
.clause h2 {{ font-size: 13.5pt; margin: 0 0 3mm; break-after: avoid; break-inside: avoid; page-break-inside: avoid; }}
.laws {{ margin: 7mm 0 3mm; }}
.lawlist {{ columns: 2; column-gap: 8mm; font-size: 9.5pt; margin: 0; padding-left: 5mm; }}
.clause h2 .num {{ display: block; font-family: 'Source Sans 3'; font-weight: 700; font-size: 9pt; color: #0b6f7e; letter-spacing: .02em; }}
.clause p {{ margin: 0 0 2.4mm; text-align: justify; hyphens: auto; orphans: 3; widows: 3; }}
.sub {{ font-weight: 700; color: #0b2238; margin-right: 1mm; }}
.items {{ margin: 0 0 3mm; padding-left: 9mm; list-style: lower-alpha; }}
.items li {{ margin-bottom: 1.2mm; }}
.pend {{ break-inside: avoid; margin: 1mm 0 3mm; padding: 2.6mm 4mm; background: #fff7ec; border-left: 3.5px solid #e08a1e; font-size: 9.8pt; color: #5a3200; }}
.pend strong {{ display: block; font-size: 8.5pt; letter-spacing: .02em; color: #9a5300; }}
.end {{ break-before: page; }}
.sign {{ margin-top: 14mm; display: grid; grid-template-columns: 1fr 1fr; gap: 14mm; font-size: 10pt; }}
.sign div {{ border-top: 1px solid #1c2733; padding-top: 2mm; }}
</style></head><body>
<section class="cover">
<div class="brand">{LOGO}<span>NeXo Cursos</span></div>
<h1>Termos de Uso da Plataforma</h1>
<p><span class="tag">MINUTA PARA REVISÃO JURÍDICA</span></p>
<p class="slogan">NeXo Cursos — Conhecimento que transforma. Educação que conecta você ao futuro.</p>
<dl><dt>Versão</dt><dd>{termos.VERSION} (minuta)</dd><dt>Data de elaboração</dt><dd>{termos.DATE}</dd>
<dt>Situação</dt><dd>Aguardando revisão jurídica e decisões comerciais</dd><dt>Contato</dt><dd>{termos.EMAIL}</dd></dl>
<p class="warn">Documento interno. Não publicar como versão definitiva antes da validação por advogado habilitado e do preenchimento das pendências destacadas.</p>
</section>
<section class="block">
<h2 class="title">Controle de versão</h2>
<table><thead><tr><th>Versão</th><th>Data</th><th>Descrição</th><th>Situação</th></tr></thead>
<tbody><tr><td>{termos.VERSION}</td><td>{termos.DATE}</td><td>Elaboração da minuta completa, com 24 cláusulas, a partir das regras efetivamente aplicadas pela plataforma.</td><td>Minuta</td></tr>
<tr><td>—</td><td>—</td><td>Revisão jurídica</td><td>Pendente</td></tr></tbody></table>
<h2 class="title">Como ler esta minuta</h2>
<p>O texto das cláusulas é o mesmo publicado na página <strong>/termos</strong> da plataforma. As caixas em laranja marcam informações que a NeXo ainda não forneceu ou decisões ainda não tomadas; elas não aparecem no site. Nenhum dado institucional (nome empresarial, CNPJ, endereço, prazos ou políticas) foi presumido.</p>
<div class="pendlist"><h3>Pendências desta versão</h3><ol>{pend}</ol></div>
<h2 class="title laws">Base legal considerada</h2><ul class="lawlist">{laws}</ul>
</section>
<section class="block toc"><h2 class="title">Sumário</h2><ol>{toc}</ol></section>
<main>{body}</main>
<section class="end"><h2 class="title">Aprovação</h2>
<p>Esta minuta deverá ser revisada por advogado habilitado e aprovada pela NeXo Cursos antes da publicação comercial.</p>
<div class="sign"><div>Revisão jurídica — nome, OAB e data</div><div>Aprovação da NeXo Cursos — nome e data</div></div></section>
</body></html>'''


NODE = r'''
const { chromium } = require(process.argv[1]);
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + process.argv[2], { waitUntil: 'load' });
  await p.pdf({ path: process.argv[3], format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
    headerTemplate: '<div style="font:8px sans-serif;width:100%;padding:0 20mm;color:#5b6b7b;display:flex;justify-content:space-between"><span>NeXo Cursos · Termos de Uso</span><span>Minuta v__V__ · __D__</span></div>',
    footerTemplate: '<div style="font:8px sans-serif;width:100%;padding:0 20mm;color:#5b6b7b;display:flex;justify-content:space-between"><span>Minuta para revisão jurídica · documento interno</span><span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span></div>' });
  await b.close();
})();
'''.replace('__V__', termos.VERSION).replace('__D__', termos.DATE)


def render(doc, target):
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / 'minuta.html'
        page.write_text(doc, encoding='utf-8')
        subprocess.run(['node', '-e', NODE, str(ROOT / 'node_modules' / 'playwright'), str(page), str(target)], check=True)


# 1ª passagem: descobre a página de cada cláusula; 2ª: grava o sumário com os números de página.
render(html(), OUT)
pages = {}
total = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', str(OUT)], capture_output=True, text=True).stdout).group(1))
for n in range(1, total + 1):
    text = subprocess.run(['pdftotext', '-f', str(n), '-l', str(n), '-layout', str(OUT), '-'], capture_output=True, text=True).stdout
    for i in range(1, len(termos.CLAUSES) + 1):
        if i not in pages and re.search(rf'^\s*Cláusula {i}\s*$', text, re.M):
            pages[i] = n
render(html(pages), OUT)
missing = [i for i in range(1, len(termos.CLAUSES) + 1) if i not in pages]
print(OUT, total, 'páginas', '(sumário completo)' if not missing else f'(sem página: {missing})')
