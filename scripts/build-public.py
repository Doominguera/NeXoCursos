"""Gera as páginas públicas estáticas da NeXo Cursos a partir de um molde comum.

Uso:
  python3 scripts/build-public.py                      homologação: tudo com noindex, robots.txt bloqueando
  python3 scripts/build-public.py --producao --site https://www.exemplo.com.br [--out DIR]
                                                       produção: indexação liberada nas páginas públicas,
                                                       canonical, sitemap.xml e robots.txt com o sitemap
As páginas geradas são versionadas em apps/public; não há etapa de build no deploy da homologação.
"""
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from html import escape

sys.path.insert(0, str(Path(__file__).resolve().parent))
import termos  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
ARGS = sys.argv[1:]
PRODUCTION = '--producao' in ARGS
SITE = (ARGS[ARGS.index('--site') + 1] if '--site' in ARGS else 'https://homologacao.nexo-cursos-hml.pages.dev').rstrip('/')
OUT = Path(ARGS[ARGS.index('--out') + 1]) if '--out' in ARGS else ROOT / 'apps' / 'public'
if PRODUCTION and '--site' not in ARGS:
    sys.exit('Informe o domínio de produção com --site https://...')

EMAIL = 'suporteNeXo@outlook.com'
SLOGAN = 'Conhecimento que transforma. Educação que conecta você ao futuro.'
MAILTO = f'mailto:{EMAIL}'
MANIFESTO = ('Acreditamos que a educação é uma das ferramentas mais poderosas para transformar vidas, ampliar oportunidades '
             'e construir novos caminhos.')
# Acesso vitalício: só pode ser exibido depois de confirmado para todos os cursos (prazo de acesso do cadastro,
# regra de expiração das matrículas e cláusula "Prazos de acesso" dos Termos de Uso). Enquanto a política não
# estiver definida, o site mostra "Estude no seu ritmo" e a versão vitalícia fica pronta atrás desta chave
# (também ligável com --acesso-vitalicio, para conferir a prévia).
LIFETIME_ACCESS = '--acesso-vitalicio' in ARGS

# Catálogo local (mesma fonte do site) para gerar a página de cada curso com título, descrição e dados estruturados.
CATALOG = json.loads(subprocess.run(['node', '-e', '''
global.window = {}; require(process.argv[1]);
const p = window.NEXO_PROGRAMS;
console.log(JSON.stringify(window.NEXO_CATALOG.map(c => ({ ...c, headline: p[c.slug]?.headline || c.summary,
  hours: (p[c.slug]?.modules || []).reduce((s, m) => s + m[1], 0) }))));
''', str(ROOT / 'apps' / 'public' / 'catalogo-data.js')], capture_output=True, text=True, check=True).stdout)

LOGO = ('<svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><rect x=".5" y=".5" width="33" height="33" rx="8" fill="#0e3354" stroke="#2fd3df" stroke-opacity=".55"/>'
        '<path d="M10 24V10l14 14V10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="10" cy="10" r="3" fill="#2fd3df"/><circle cx="24" cy="24" r="3" fill="#2fd3df"/></svg>')


CERT_ICON = '<img class="cert-icon small" src="/assets/icons/certificado.svg" alt="" width="28" height="28">'


def icon(name, cls=''):
    # Certificado: o mesmo ícone colorido (documento, medalha dourada e cores NeXo) em todo o produto.
    if name == 'cert':
        return CERT_ICON
    paths = {
        'arrow': '<path d="M7 17 17 7M9 7h8v8"/>',
        'search': '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
        'cart': '<path d="M6 7h12l-1.2 10.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
        'online': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
        'clock': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
        'cert': '<circle cx="12" cy="9" r="6"/><path d="m9 14-1.5 7L12 19l4.5 2L15 14"/>',
        'pix': '<path d="m12 3 9 9-9 9-9-9 9-9Z"/><path d="m8 12 4-4 4 4-4 4-4-4Z"/>',
        'check': '<path d="m5 12 5 5 9-10"/>',
        'score': '<path d="M4 19h16M7 16V9M12 16V5M17 16v-4"/>',
        'shield': '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
        'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        'route': '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="6" r="2.5"/><path d="M8.5 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5"/>',
        'infinity': '<path d="M7.5 8.5a3.5 3.5 0 1 0 0 7c2.5 0 3.5-2 4.5-3.5s2-3.5 4.5-3.5a3.5 3.5 0 1 1 0 7c-2.5 0-3.5-2-4.5-3.5S10 8.5 7.5 8.5Z"/>',
        'practice': '<path d="M14.5 6.5a4 4 0 0 0-5.2 5.2L4 17l3 3 5.3-5.3a4 4 0 0 0 5.2-5.2l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6Z"/>',
        'resume': '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5 3.5-5 3.5v-7Z"/>',
        'criteria': '<path d="M10 6h10M10 12h10M10 18h10"/><path d="m3.5 6 1.2 1.2L6.8 5M3.5 12l1.2 1.2L6.8 11M3.5 18l1.2 1.2L6.8 17"/>',
        'retry': '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
        'medal': '<circle cx="12" cy="9" r="6"/><path d="m9 14-1.5 7L12 19l4.5 2L15 14"/>',
    }
    return (f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" '
            f'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{paths[name]}</svg>')


ARROW = icon('arrow', 'arrow')
NAV = [('/', 'Início'), ('/cursos', 'Cursos'), ('/sobre', 'Sobre a NeXo'), ('/como-funciona', 'Como Funciona'),
       ('/avaliacoes', 'Avaliações'), ('/duvidas', 'Dúvidas')]
# Páginas que podem ser indexadas em produção (o restante continua noindex: conta, carrinho, checkout).
INDEXABLE = {'/', '/cursos', '/combos', '/sobre', '/como-funciona', '/avaliacoes', '/duvidas', '/termos', '/privacidade', '/contato', '/certificado'}
GENERATED = []  # (caminho público, indexável)


def head(title, description, path, canonical_path, extra_head='', og_image=None):
    indexable = PRODUCTION and canonical_path in INDEXABLE
    robots = 'index,follow,max-image-preview:large' if indexable else 'noindex,nofollow'
    canonical = f'<link rel="canonical" href="{SITE}{canonical_path}">\n' if indexable else ''
    image = og_image or '/assets/images/site/hero-1280.webp'
    nav = ''.join(f'<a href="{h}"' + (' aria-current="page"' if h == path else '') + f'>{t}</a>' for h, t in NAV)
    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<meta name="robots" content="{robots}">
{canonical}<meta name="theme-color" content="#050b12">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="NeXo Cursos">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{SITE}{canonical_path}">
<meta property="og:image" content="{SITE}{image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/source-sans-3.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/base.css">
<link rel="stylesheet" href="/nexo.css">
{extra_head}</head>
<body>
<a class="skip" href="#conteudo">Ir para o conteúdo</a>
<header class="site-header">
<div class="wrap">
<a class="brand" href="/">{LOGO}<span>NeXo Cursos</span></a>
<nav class="nav" id="site-nav" aria-label="Principal">
<form class="nav-search" action="/cursos" role="search"><label class="sr-only" for="site-q-menu">Pesquisar cursos</label><input id="site-q-menu" name="q" type="search" placeholder="Pesquisar cursos" maxlength="80" autocomplete="off"></form>
{nav}
</nav>
<div class="nav-end"><form class="head-search" action="/cursos" role="search">{icon('search')}<label class="sr-only" for="site-q">Pesquisar cursos</label><input id="site-q" name="q" type="search" placeholder="Buscar cursos" maxlength="80" autocomplete="off"></form><a class="icon-link search-link" href="/cursos#lista" aria-label="Pesquisar cursos">{icon('search')}</a><a class="cart-link" id="cart-link" href="/carrinho" aria-label="Carrinho">{icon('cart')}<span class="cart-count" id="cart-count" aria-hidden="true" hidden>0</span></a><a class="btn btn-solid" href="/aluno">Área do Aluno</a><button class="btn btn-line menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button></div>
</div>
</header>
<main id="conteudo">
'''


# Carrinho: barra do "Monte seu combo" (celular), aviso discreto de inclusão e a região de status que os leitores
# de tela anunciam sem tirar o foco de onde o visitante está.
CART_UI = '''<div class="cart-bar" id="cart-bar" role="region" aria-label="Andamento do combo" hidden><div class="wrap">
<a class="cart-bar-info" href="/carrinho"><strong id="cart-bar-text"></strong><span id="cart-bar-save"></span></a>
<a class="btn btn-solid" id="cart-bar-go" href="/carrinho">Finalizar compra</a></div></div>
<div class="cart-note" id="cart-note" hidden></div>
<p class="sr-only" id="cart-live" role="status" aria-live="polite"></p>
'''

FOOTER = f'''</main>
<footer class="site-footer">
<div class="wrap">
<div class="cols">
<div class="foot-brand"><a class="brand" href="/">{LOGO}<span>NeXo Cursos</span></a><p><a class="mail" href="{MAILTO}">{EMAIL}</a></p></div>
<div><h2>Cursos</h2><ul><li><a href="/cursos">Todos os cursos</a></li><li><a href="/cursos?area=Intelig%C3%AAncia%20artificial">Inteligência Artificial</a></li><li><a href="/cursos?area=Carreira">Carreira</a></li><li><a href="/cursos?area=Excel">Excel</a></li><li><a href="/combos">Monte seu combo</a></li></ul></div>
<div class="foot-about"><h2>Institucional</h2><ul><li><a href="/sobre">Sobre a NeXo</a></li><li><a href="/como-funciona">Como Funciona</a></li><li><a href="/avaliacoes">Avaliações</a></li><li><a href="/duvidas">Dúvidas</a></li></ul></div>
<div><h2>Atendimento</h2><ul><li><a href="/aluno">Área do Aluno</a></li><li><a href="/contato">Contato</a></li><li><a href="/certificado">Verificar certificado</a></li><li><a href="/termos">Termos de Uso</a></li><li><a href="/privacidade">Aviso de Privacidade</a></li></ul></div>
</div>
<div class="legal"><p>© 2026 NeXo Cursos. Todos os direitos reservados.</p><p>Cursos online para desenvolver competências profissionais.</p></div>
</div>
</footer>
'''


# Arquivos que só existem na homologação e ficam fora da versão de produção.
STAGING_ONLY = ('acesso-homologacao.html', 'avaliacoes-ia.js')


def page(name, title, description, path, body, scripts=('nexo.js',), extra_head='', og_image=None, canonical=None):
    """name é o arquivo (sem .html) relativo à pasta pública; path marca o item ativo do menu."""
    canonical_path = canonical or ('/' if name == 'index' else '/' + name)
    scripts = tuple(s for s in scripts if s not in ('nexo.js', 'carrinho.js', 'sessao.js'))
    # O manifesto das imagens dos cursos acompanha capas.js sempre que a página mostra capas.
    if 'capas.js' in scripts:
        scripts = tuple(s for s in scripts if s != 'capas-imagens.js')
        scripts = scripts[:scripts.index('capas.js')] + ('capas-imagens.js',) + scripts[scripts.index('capas.js'):]
    first = ('catalogo-data.js', 'capas-imagens.js', 'capas.js')
    order = ['sessao.js'] + [s for s in scripts if s in first] + ['carrinho.js', 'nexo.js'] + [s for s in scripts if s not in first]
    tags = ''.join(f'<script src="/{s}"></script>\n' for s in order)
    html = head(title, description, path, canonical_path, extra_head, og_image) + body + FOOTER + CART_UI + tags + '</body>\n</html>\n'
    target = OUT / f'{name}.html'
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding='utf-8')
    GENERATED.append((canonical_path, PRODUCTION and canonical_path in INDEXABLE))


def faq_items(items):
    return '\n'.join(f'<details><summary>{escape(q)}</summary><p>{a}</p></details>' for q, a in items)


def jsonld(data):
    # Dados estruturados sem avaliações: notas só entram quando houver avaliações reais publicadas (ver nexo.js).
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + '</script>\n'


ORG = {'@context': 'https://schema.org', '@type': 'EducationalOrganization', 'name': 'NeXo Cursos', 'url': SITE + '/',
       'logo': SITE + '/favicon.svg', 'email': EMAIL, 'slogan': SLOGAN,
       'description': 'Cursos online de capacitação e desenvolvimento profissional em inteligência artificial, carreira e Excel.'}

HELP_TEXT = ('Estamos aqui para ajudar você. Precisa de ajuda com seu acesso, curso, pagamento ou certificado? '
             'Entre em contato com nossa equipe de suporte.')
ENVELOPE = ('<svg class="mail-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" '
            'stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>')


def support_block(heading='Central de Suporte', ident='suporte', level='h2', lead=HELP_TEXT):
    """Bloco de suporte padrão: ícone colorido no título, endereço clicável com envelope, "Enviar e-mail" e "Copiar endereço"."""
    return (f'<div class="support-card"><div class="support-head"><img class="support-icon" src="/assets/icons/suporte.svg" alt="" width="48" height="48">'
            f'<{level} id="{ident}">{heading}</{level}></div><p>{lead}</p>'
            f'<p class="support-mail">{ENVELOPE}<a class="mail" href="{MAILTO}">{EMAIL}</a></p>'
            f'<div class="actions-row"><a class="btn btn-solid" href="{MAILTO}">Enviar e-mail</a>'
            f'<button class="btn btn-line" type="button" data-copy="{EMAIL}">Copiar endereço</button></div>'
            f'<p class="copy-status" role="status" aria-live="polite"></p></div>')


HELP = (f'Se você tiver dúvidas, precisar de auxílio com seu acesso, informações sobre os cursos, certificados ou qualquer outra questão '
        f'relacionada à plataforma, entre em contato com nossa equipe de suporte pelo e-mail <a class="mail" href="{MAILTO}">{EMAIL}</a>. '
        'Na Área do Aluno, a Central de Suporte guarda o histórico dos seus chamados.')

# Dúvidas: só regras que a plataforma já aplica. O que ainda não foi definido (prazo de acesso, reembolso fora do
# arrependimento) aponta para a página do curso e para os Termos, sem inventar política.
FAQ_GROUPS = [
    ('funcionamento', 'Funcionamento da plataforma', [
        ('Como funcionam os cursos da NeXo?', 'Os cursos são 100% online, em português, nas áreas de inteligência artificial, carreira e Excel. '
         'Cada curso reúne aulas, atividades práticas e uma avaliação final, e você estuda no seu ritmo pela área do aluno.'),
        ('Preciso instalar algum programa?', 'Não. Basta um navegador atualizado e conexão à internet, no computador ou no celular. '
         'Alguns cursos usam ferramentas específicas, como planilhas, indicadas na seção "Antes de começar" da página do curso.'),
    ]),
    ('compra', 'Compra', [
        ('Como compro um curso?', 'Na página do curso ou no catálogo, use "Comprar". O curso entra no carrinho e você continua navegando de onde '
         'estava. Quando quiser, abra o carrinho no topo da página, confira o resumo e use "Finalizar compra" para entrar ou criar sua conta e '
         'gerar o Pix do pedido.'),
        ('Posso comprar mais de um curso?', 'Sim. Você pode montar um combo com dois ou três cursos de qualquer área no mesmo pedido. '
         'A partir de dois cursos, o valor de cada um diminui, e o desconto aparece no resumo antes do pagamento.'),
        ('Os cupons de desconto valem para combos?', 'Os cupons valem nas condições informadas em cada oferta e não se acumulam com o desconto de combo.'),
    ]),
    ('pagamento', 'Pagamento', [
        ('Quais são as formas de pagamento?', 'Pix, em pagamento único, sem mensalidade e sem taxa de emissão de certificado. Cada pedido tem uma '
         'cobrança própria, com QR Code e código "copia e cola".'),
        ('O código Pix expira?', 'Sim. O prazo aparece na tela do pedido. Se ele vencer antes do pagamento, nada é cobrado e você pode gerar um novo código.'),
        ('Preciso enviar comprovante?', 'Não. A confirmação vem direto da instituição de pagamento, e a página do pedido se atualiza sozinha.'),
    ]),
    ('acesso', 'Acesso do aluno', [
        ('Quando recebo o acesso ao curso?', 'Assim que o pagamento é confirmado, normalmente em poucos instantes. A matrícula é liberada '
         'automaticamente e o curso aparece na área do aluno.'),
        ('Onde estudo?', 'Na Área do Aluno, com o e-mail e a senha da sua conta. Lá ficam os seus cursos, o progresso, as avaliações e os certificados.'),
        ('Por quanto tempo tenho acesso?', 'As condições de acesso de cada curso aparecem na página do curso, na seção "Investimento", antes da compra.'),
    ]),
    ('carga', 'Carga horária', [
        ('Qual é a carga horária dos cursos?', 'A carga horária depende do nível: 20 horas nos cursos iniciantes, 40 horas nos intermediários e '
         '60 horas nos avançados. Ela soma as aulas, que duram de 5 a 10 minutos cada, as atividades práticas, os questionários, a leitura '
         'do WebBook, o projeto e a avaliação final, e aparece na página de cada curso.'),
        ('Como a carga horária é contada?', 'O progresso de cada módulo é registrado na área do aluno. A avaliação final é liberada quando toda a '
         'carga horária do curso é cumprida.'),
    ]),
    ('conteudo-programatico', 'Conteúdo programático', [
        ('Onde vejo o conteúdo do curso?', 'Na página de cada curso, na seção "Programa", com os módulos, as horas de cada um e os temas das aulas. '
         'A página também mostra para quem o curso é indicado e o que é bom saber antes de começar.'),
    ]),
    ('certificacao', 'Certificação', [
        ('Recebo certificado?', 'Sim. Ao concluir todas as aulas e ser aprovado na avaliação final, o certificado é emitido automaticamente '
         'e fica na Área do Aluno, para baixar em PDF, imprimir ou compartilhar, sem custo adicional.'),
        ('Como alguém confere o meu certificado?', 'Qualquer pessoa pode consultar a autenticidade pelo código, na página '
         '<a href="/certificado">Verificar certificado</a>.'),
        ('O que o certificado informa?', 'Seu nome completo e CPF, o nome do curso, a carga horária, a nota final na avaliação, as datas de '
         'conclusão e de emissão e um código de autenticidade com QR Code. Na consulta pública, o CPF aparece mascarado.'),
    ]),
    ('conclusao', 'Critérios de conclusão', [
        ('O que preciso para concluir um curso?', 'Concluir todas as aulas e alcançar pelo menos 70% de aproveitamento na avaliação final '
         '(nota 7 de 10). A avaliação tem dez questões objetivas, corrigidas na hora.'),
        ('E se eu não atingir a nota?', 'Você revisa as aulas e faz a avaliação de novo, sem nova cobrança: até três tentativas a cada 24 horas. '
         'Todas ficam registradas, e a nota da tentativa aprovada vai para o certificado.'),
    ]),
    ('senha', 'Recuperação de senha', [
        ('Esqueci a minha senha. E agora?', 'Use <a href="/recuperar-senha">Esqueci minha senha</a> e informe o e-mail da conta. O link enviado vale por '
         '30 minutos e uma única vez; ao criar a nova senha, as sessões abertas em outros aparelhos são encerradas.'),
        ('Não recebi o e-mail de confirmação.', 'Confira a caixa de spam. Na página de entrada, informe e-mail e senha e use "Reenviar link de confirmação".'),
    ]),
    ('suporte', 'Suporte', [
        ('Como peço ajuda?', HELP),
    ]),
    ('cancelamento', 'Cancelamento e reembolso', [
        ('Posso desistir da compra?', 'Sim. Nas compras pela internet, você pode desistir em até 7 dias, conforme o art. 49 do Código de Defesa do '
         f'Consumidor. Basta escrever para <a href="{MAILTO}">{EMAIL}</a> informando o e-mail da conta e o pedido.'),
        ('Como funciona o reembolso?', 'No direito de arrependimento, o valor pago é devolvido pelo mesmo meio de pagamento. As demais condições '
         'estão nos <a href="/termos">Termos de Uso</a>.'),
    ]),
]
HOME_FAQ = [FAQ_GROUPS[1][2][1], FAQ_GROUPS[2][2][0], FAQ_GROUPS[4][2][0], FAQ_GROUPS[6][2][0]]

CATALOG_SCRIPTS = ('catalogo-data.js', 'capas.js', 'nexo.js')
REVIEW_SCRIPTS = CATALOG_SCRIPTS + ('avaliacoes.js',)
# Prévia de avaliações criadas por IA: só na homologação (a produção sai sem a seção e sem o script).
COURSE_SCRIPTS = REVIEW_SCRIPTS + (() if PRODUCTION else ('avaliacoes-ia.js',))
IA_PREVIEW = '' if PRODUCTION else '<section class="ia-prev" id="avaliacoes-ia" data-ia-reviews aria-labelledby="t-ia" hidden></section>\n'

# ---------- blocos reutilizados ----------
ACCESS_CARD = (f'<li data-access="vitalicio">{icon("infinity")}<h3>Acesso vitalício</h3><p>Acesse o curso por toda a vida e reveja as aulas sempre que quiser.</p></li>'
               if LIFETIME_ACCESS else
               f'<li data-access="ritmo">{icon("resume")}<h3>Estude no seu ritmo</h3><p>Retome de onde parou e acompanhe seu progresso a cada aula.</p></li>')
INCLUDES = f'''<ul class="feature-grid">
<li>{icon('clock')}<h3>Carga horária por nível</h3><p>20 horas no iniciante, 40 no intermediário e 60 no avançado, com aulas de 5 a 10 minutos.</p></li>
<li>{icon('score')}<h3>Aprovação com 70%</h3><p>Avaliação final de dez questões, corrigida na hora, com novas tentativas quando precisar.</p></li>
<li>{icon('cert')}<h3>Certificado digital</h3><p>Emitido na aprovação, com código único para consulta de autenticidade.</p></li>
{ACCESS_CARD}
</ul>'''

STEPS = [('Descubra novas possibilidades', 'Explore os cursos disponíveis e encontre aquele que combina com seus objetivos.'),
         ('Escolha seu próximo passo', 'Conheça os conteúdos, benefícios e características do curso.'),
         ('Aprenda no seu ritmo', 'Acesse os conteúdos educacionais conforme as condições de acesso estabelecidas para o curso.'),
         ('Transforme conhecimento em conquistas', 'Conclua sua jornada de aprendizagem e obtenha seu certificado, conforme os critérios estabelecidos.')]


def how_block(heading_tag='h2', heading='Como funciona', lead='Da curiosidade ao certificado, em quatro passos.', hid='como-titulo'):
    steps = ''.join(f'<li><h3>{escape(t)}</h3><p>{escape(d)}</p></li>' for t, d in STEPS)
    return f'''<div class="how">
<figure class="how-photo"><img src="/assets/images/site/como-funciona-pessoa-960.webp" srcset="/assets/images/site/como-funciona-pessoa-480.webp 480w, /assets/images/site/como-funciona-pessoa-960.webp 960w" sizes="(max-width: 860px) 92vw, 520px" width="960" height="843" alt="Mulher de cabelos cacheados e suéter azul, com a mão no queixo e um leve sorriso, olhando para o lado como quem pensa no próximo passo" loading="lazy" decoding="async"></figure>
<div><{heading_tag} id="{hid}">{heading}</{heading_tag}><p class="muted">{lead}</p><ol class="how-steps">{steps}</ol></div>
</div>'''


CERT_POINTS = '''<ul class="checklist">
<li>Identificação do aluno e nome do curso</li>
<li>Carga horária e data de conclusão</li>
<li>Código único para consulta pública de autenticidade</li>
<li>Download em PDF na área do aluno, sem custo adicional</li>
<li>Pode ser apresentado como comprovante de formação complementar, conforme as regras de quem o recebe</li>
</ul>'''

# Valores estáticos aprovados; carrinho.js reescreve [data-price], [data-per], [data-save] e [data-from] com as faixas publicadas.
def mod_card(scope, size, title, price, lines, badge=''):
    """Cartão de modalidade inteiro clicável (clique, toque e teclado): um rádio nativo por cartão."""
    flag = f'<span class="mod-flag">{badge}</span>' if badge else ''
    ident = f'mod-{size}' if scope == 'combos' else f'{scope}-mod-{size}'
    items = ''.join(f'<li>{b}</li>' for b in lines)
    return (f'<label class="mod-card{" best" if badge else ""}" id="{ident}" data-mod="{size}">'
            f'<input class="mod-radio" type="radio" name="{scope}-modalidade" value="{size}">'
            f'<span class="mod-top"><span class="mod-name">{title}</span>{flag}</span>'
            f'<span class="mod-price"><strong data-price>{price}</strong></span>'
            f'<ul class="mod-lines">{items}</ul>'
            f'<span class="mod-pick" aria-hidden="true"><span class="when-off">Escolher</span><span class="when-on">Selecionada</span></span></label>')


def builder(scope):
    """Montador de combo: modalidade (uma por vez) e, no mesmo fluxo, a escolha dos cursos e o resumo."""
    cards = (mod_card(scope, 1, 'Individual', 'R$ 19,90', ['1 curso à sua escolha', 'De 20 a 60 horas, conforme o nível'])
             + mod_card(scope, 2, 'Combo Duplo', 'R$ 34,90', ['2 cursos à sua escolha', '<span data-per>R$ 17,45 por curso</span>', '<span data-save>Economia de R$ 4,90</span>'])
             + mod_card(scope, 3, 'Combo Triplo', 'R$ 44,90', ['3 cursos à sua escolha', '<span data-per>Aproximadamente R$ 14,97 por curso</span>', '<span data-save>Economia de R$ 14,80</span>'],
                        'Melhor custo-benefício'))
    step = scope == 'combos'
    return (f'<div class="builder" data-builder="{scope}">'
            f'<fieldset class="mod-choice"><legend>{"1. " if step else ""}Escolha a modalidade</legend><div class="mods">{cards}</div></fieldset>'
            f'<div class="builder-pick" data-pick-area{" hidden" if scope == "home" else ""}>'
            f'<h3 class="builder-step">{"2. " if step else ""}Escolha os cursos</h3>'
            '<p class="builder-status" data-builder-status role="status" aria-live="polite" tabindex="-1">Escolha uma modalidade para começar.</p>'
            '<div class="builder-grid"><div class="builder-list" data-builder-list></div><aside class="builder-aside" data-builder-sum aria-label="Resumo do combo"></aside></div>'
            '</div><p class="offer-note">Combine cursos de áreas diferentes. Pagamento único via Pix, com as matrículas liberadas na confirmação.</p></div>')


WHY_ITEMS = [('practice', 'Prática desde o início', 'Aplique o que aprender em tarefas do dia a dia.'),
             ('resume', 'Estudo no seu ritmo', 'Retome a aula de onde parou, no computador ou no celular.'),
             ('criteria', 'Critérios claros', 'Consulte o programa e os requisitos de conclusão antes de se inscrever.'),
             ('retry', 'Novas tentativas', 'Revise o conteúdo e refaça a avaliação conforme as regras do curso.'),
             ('medal', 'Certificado verificável', 'Compartilhe um certificado com código de autenticidade após a aprovação.'),
             ('pix', 'Pagamento único', 'Pague uma vez via Pix, sem mensalidade.')]
WHY = (f'<div class="why"><div class="why-intro"><h2 id="por-que-titulo">Por que aprender com a NeXo</h2>'
       f'<p class="why-lead">Aprenda com situações do trabalho e avance no seu ritmo.</p>'
       f'<a class="btn btn-line" href="/sobre">Conheça a NeXo {ARROW}</a></div><ul class="why-list">'
       + ''.join(f'<li>{icon(i)}<div><h3>{t}</h3><p>{d}</p></div></li>' for i, t, d in WHY_ITEMS) + '</ul></div>')


# ---------- Prévia do certificado: o mesmo desenho do documento emitido (A4 paisagem, 842 × 595), com dados
# fictícios, código sem validade e a palavra "Exemplo" em diagonal, proporcional em qualquer tamanho. ----------
def cert_lines(title, limit=44):
    lines = ['']
    for word in title.split():
        cur = lines[-1]
        if cur and len(cur + ' ' + word) > limit and len(lines) < 2:
            lines.append(word)
        else:
            lines[-1] = (cur + ' ' + word) if cur else word
    return lines


def cert_preview(title='Nome do curso', hours=20):
    import math
    import random
    lines = cert_lines(title)
    size = 19 if max(len(x) for x in lines) > 40 else 22
    navy, ink, soft, teal, gold, gold2, gold3, ember = '#0e3354', '#1d3447', '#4a6072', '#0f6b78', '#b8892b', '#d9b44a', '#f3de8a', '#e0892f'
    serif = 'font-family="\'Times New Roman\', Times, \'Liberation Serif\', Georgia, serif"'
    sans = 'font-family="Helvetica, Arial, \'Liberation Sans\', sans-serif"'
    star = ' '.join(f'{421 + (11 if i % 2 == 0 else 4.6) * math.sin(i * math.pi / 5):.1f},{456 - (11 if i % 2 == 0 else 4.6) * math.cos(i * math.pi / 5):.1f}' for i in range(10))
    # Área do QR Code: um desenho que lembra o código, mas não segue o padrão e não pode ser lido por câmeras.
    rnd = random.Random(7)
    cell = 4.4
    dots = ''.join(f'<rect x="{703 + c * cell:.1f}" y="{446 + r * cell:.1f}" width="{cell:.1f}" height="{cell:.1f}"/>'
                   for r in range(17) for c in range(17)
                   if not ((r < 6 and c < 6) or (r < 6 and c > 10) or (r > 10 and c < 6)) and rnd.random() < .46)
    corners = ''.join(f'<rect x="{x}" y="{y}" width="20" height="20" rx="5" fill="none" stroke="{navy}" stroke-width="3.4"/><circle cx="{x + 10}" cy="{y + 10}" r="3.4"/>'
                      for x, y in ((704.5, 447.5), (754.5, 447.5), (704.5, 497.5)))
    label = (f'Exemplo de certificado de conclusão da NeXo Cursos, com a marca Exemplo em diagonal: nome do aluno, CPF, curso {title}, '
             f'carga horária de {hours} horas, nota, datas, selo de conclusão e código de autenticidade sem validade.')
    return (f'<figure class="cert-sample"><svg class="cert-doc{" two-lines" if len(lines) > 1 else ""}" data-cert-doc viewBox="0 0 842 595" role="img" aria-label="{escape(label)}" focusable="false">'
            f'<rect width="842" height="595" fill="#fcfbf7"/>'
            f'<g fill="none" stroke="{navy}" opacity=".035" transform="translate(271 147.5) scale(8.82)"><rect x=".5" y=".5" width="33" height="33" rx="8" stroke-width="1.2"/><path d="M10 24V10l14 14V10" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>'
            f'<g fill="none"><rect x="16" y="16" width="810" height="563" stroke="{navy}" stroke-width="3"/><rect x="25" y="25" width="792" height="545" stroke="{gold}" stroke-width="1.3"/>'
            f'<rect x="29.5" y="29.5" width="783" height="536" stroke="{gold2}" stroke-width=".5"/></g>'
            f'<g fill="{gold}"><path d="M25 19l6 6-6 6-6-6z"/><path d="M817 19l6 6-6 6-6-6z"/><path d="M25 564l6 6-6 6-6-6z"/><path d="M817 564l6 6-6 6-6-6z"/><path d="M421 154l4 4-4 4-4-4z"/></g>'
            f'<g transform="translate(56 50) scale(1.0588)"><rect width="34" height="34" rx="8" fill="{navy}"/><path d="M10 24V10l14 14V10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="10" cy="10" r="3" fill="#2fd3df"/><circle cx="24" cy="24" r="3" fill="#2fd3df"/></g>'
            f'<g {sans}><text x="102" y="67" font-size="17" font-weight="700" fill="{navy}">NeXo Cursos</text><text x="102" y="80" font-size="9" fill="{soft}">Educação online</text>'
            f'<text x="784" y="64" font-size="8.5" fill="{soft}" text-anchor="end">Código de autenticidade</text><text x="784" y="79" font-size="11.5" font-weight="700" fill="{navy}" text-anchor="end" letter-spacing=".6">NX-0000-0000</text></g>'
            f'<g {serif} text-anchor="middle"><text x="421" y="143" font-size="27" font-weight="700" fill="{navy}" letter-spacing="3.2">CERTIFICADO DE CONCLUSÃO</text>'
            f'<text x="421" y="185" font-size="15" font-style="italic" fill="{soft}">A NeXo Cursos certifica que</text>'
            f'<text x="421" y="233" font-size="36" font-weight="700" fill="{navy}">Nome Completo do Aluno</text>'
            f'<text x="421" y="268" font-size="14.5" fill="{ink}">CPF 000.000.000-00, concluiu com aproveitamento o curso</text>'
            f'<text x="421" y="298" font-size="{size}" font-weight="700" font-style="italic" fill="{teal}" data-cert-course>{escape(lines[0])}</text>'
            f'<text x="421" y="323" font-size="{size}" font-weight="700" font-style="italic" fill="{teal}" data-cert-course2>{escape(lines[1]) if len(lines) > 1 else ""}</text>'
            f'<g class="cert-after"><text x="421" y="324" font-size="14.5" fill="{ink}" data-cert-hours>com carga horária de {hours} horas e nota 9,0 na avaliação final,</text>'
            f'<text x="421" y="343" font-size="14.5" fill="{ink}">cumprindo os requisitos de conclusão do curso.</text></g></g>'
            f'<g stroke="{gold}" stroke-width="1.1"><path d="M329 158h82M431 158h82"/><path d="M62 465h168" stroke-width=".9"/></g><path d="M211 244h420" stroke="{gold2}" stroke-width=".8"/>'
            f'<g {sans} font-size="10.5" fill="{ink}"><text x="62" y="433">Conclusão em 00/00/0000</text><text x="62" y="449">Emissão em 00/00/0000</text></g>'
            f'<g {serif}><text x="62" y="485" font-size="15" font-weight="700" fill="{navy}">NeXo Cursos</text><text x="62" y="500" font-size="11" font-style="italic" fill="{soft}">Transformando conhecimento em oportunidades.</text></g>'
            f'<polygon points="399,483 387,525 400,518 408,529 417,487" fill="{ember}"/><polygon points="443,483 455,525 442,518 434,529 425,487" fill="{gold}"/>'
            f'<circle cx="421" cy="463" r="38" fill="{gold2}" stroke="{gold}" stroke-width="1.6"/><circle cx="421" cy="463" r="31" fill="none" stroke="{gold3}" stroke-width="1.2"/>'
            f'<circle cx="421" cy="463" r="34.5" fill="none" stroke="{gold3}" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="0 9.03"/>'
            f'<polygon points="{star}" fill="#fff8e0"/><text x="421" y="479.5" {sans} font-size="7.2" font-weight="700" fill="#6b4a0c" text-anchor="middle" letter-spacing="1">CONCLUÍDO</text>'
            f'<rect x="696" y="439" width="88" height="88" fill="#fff" stroke="{gold2}" stroke-width=".6"/><g fill="{navy}">{dots}{corners}</g>'
            f'<g {sans} text-anchor="end"><text x="684" y="451" font-size="9" font-weight="700" fill="{navy}">Verificação de autenticidade</text>'
            f'<text x="684" y="464" font-size="8.5" fill="{soft}">Aponte a câmera para o QR Code ou</text><text x="684" y="476" font-size="8.5" fill="{soft}">informe o código na página</text>'
            f'<text x="684" y="488" font-size="8.5" font-weight="700" fill="{teal}">nexocursos.net.br/certificado</text>'
            f'<text x="684" y="515" font-size="10" font-weight="700" fill="{navy}" letter-spacing=".5">NX-0000-0000</text></g>'
            f'<text class="cert-mark" x="421" y="342" {serif} font-size="150" font-weight="700" text-anchor="middle" '
            f'transform="rotate(-24 421 297)" fill="{navy}" fill-opacity=".13" stroke="{navy}" stroke-opacity=".3" stroke-width="1.4" letter-spacing="6">Exemplo</text>'
            f'</svg><figcaption>Exemplo ilustrativo, com código sem validade. O certificado emitido traz os seus dados e os do curso concluído.</figcaption></figure>')


# Encerramento da página inicial: uma capa oficial de cada área, com o título legível.
def closing_covers():
    picks = []
    for area in ('Excel', 'Inteligência artificial', 'Carreira'):
        c = next(x for x in CATALOG if x['category'] == area and x['level'] != 'Avançado' and x['slug'] in
                 ('excel-intermediario', 'automacoes-sem-codigo', 'curriculo-linkedin-entrevistas-ia'))
        picks.append(c)
    return ''.join(f'<li><a href="/cursos/{c["slug"]}"><img src="/assets/images/courses/{c["slug"]}/cover-640.webp" width="640" height="360" '
                   f'alt="Capa do curso {escape(c["title"])}" loading="lazy" decoding="async"></a></li>' for c in picks)


CLOSING_COVERS = closing_covers()

# Na página inicial e em "Sobre", a prévia usa o primeiro curso do catálogo.
CERT_PAPER = cert_preview(CATALOG[0]['title'], CATALOG[0]['hours'])

# ---------- Página inicial ----------
HERO_PRELOAD = ('<link rel="preload" as="image" href="/assets/images/site/hero-1920.webp" type="image/webp" '
                'imagesrcset="/assets/images/site/hero-768.webp 768w, /assets/images/site/hero-1280.webp 1280w, /assets/images/site/hero-1920.webp 1920w" '
                'imagesizes="100vw" media="(min-width: 761px)" fetchpriority="high">\n'
                '<link rel="preload" as="image" href="/assets/images/site/hero-mobile.webp" type="image/webp" media="(max-width: 760px)" fetchpriority="high">\n')

page('index', 'NeXo Cursos | Cursos online de IA, carreira e Excel',
     'Cursos online de capacitação em inteligência artificial, carreira e Excel. Aprenda no seu ritmo, conclua com certificado digital e pague com Pix.',
     '/', f'''<section class="hero-cine" aria-labelledby="hero-t">
<picture class="hero-bg"><source media="(max-width: 760px)" srcset="/assets/images/site/hero-mobile.webp"><img src="/assets/images/site/hero-1920.webp" srcset="/assets/images/site/hero-768.webp 768w, /assets/images/site/hero-1280.webp 1280w, /assets/images/site/hero-1920.webp 1920w" sizes="100vw" width="1920" height="768" alt="" fetchpriority="high" decoding="async"></picture>
<div class="wrap"><div class="hero-copy">
<h1 id="hero-t">Seu próximo passo profissional começa aqui.</h1>
<p class="lead">Aprenda novas habilidades, desenvolva sua carreira e amplie suas oportunidades.</p>
<div class="actions"><a class="btn btn-solid btn-lg" href="#catalogo">Explorar os cursos {ARROW}</a><a class="btn btn-line btn-lg" href="/combos">Montar meu combo</a></div>
<p class="hero-price"><span>Cada curso por <strong data-from>R$ 19,90</strong></span><span class="sep" aria-hidden="true"></span><span>Pagamento via Pix</span></p>
</div></div>
</section>
<section class="value-strip" aria-label="Diferenciais"><ul class="wrap">
<li>{icon('online')}<div><strong>100% online</strong><span>Estude no computador ou no celular</span></div></li>
<li>{icon('route')}<div><strong>No seu ritmo</strong><span>Progresso salvo a cada aula</span></div></li>
<li>{icon('cert')}<div><strong>Certificado digital</strong><span>Com código de verificação</span></div></li>
<li>{icon('pix')}<div><strong>Pagamento via Pix</strong><span>Único, sem mensalidade</span></div></li>
</ul></section>
<section class="section" id="catalogo" aria-labelledby="catalogo-titulo">
<div class="wrap">
<div class="section-head solo"><h2 id="catalogo-titulo">Escolha seu próximo curso</h2><p>Três áreas para desenvolver competências que fazem diferença no trabalho: inteligência artificial, carreira e Excel.</p></div>
<div id="vitrine"></div>
</div>
</section>
<section class="section tight" id="monte-seu-combo" aria-labelledby="offer-title"><div class="wrap">
<div class="section-head"><div><h2 id="offer-title">Monte seu combo</h2><p>Escolha a modalidade e, em seguida, os cursos, de qualquer área. Quanto mais cursos, menor o valor de cada um.</p></div><a class="btn btn-line" href="/combos">Ver combos recomendados {ARROW}</a></div>
{builder('home')}
</div></section>
<section class="section" aria-labelledby="t-presets">
<div class="wrap">
<div class="section-head"><div><h2 id="t-presets">Combos recomendados</h2><p>Três cursos que se completam, com o desconto do combo já aplicado.</p></div><a class="btn btn-line" href="/combos">Ver todos os combos {ARROW}</a></div>
<div class="presets" id="presets" data-limit="3"></div>
</div>
</section>
<section class="section" aria-labelledby="por-que-titulo"><div class="wrap">{WHY}</div></section>
<section class="section" aria-labelledby="inclui-titulo"><div class="wrap">
<div class="section-head"><div><h2 id="inclui-titulo">O que cada curso inclui</h2><p>As mesmas condições para todos os alunos, visíveis antes do pagamento.</p></div></div>
{INCLUDES}
</div></section>
<section class="section" aria-labelledby="cert-titulo"><div class="wrap cert-band">
<div><h2 id="cert-titulo">Certificado digital, pronto para apresentar</h2><p class="muted">Ao concluir o curso, você recebe um certificado que registra a sua formação e pode ser conferido por qualquer pessoa.</p>
{CERT_POINTS}<a class="btn btn-line" href="/certificado">Verificar um certificado {ARROW}</a></div>
{CERT_PAPER}
</div></section>
<section class="section" id="como-funciona" aria-labelledby="como-titulo"><div class="wrap">{how_block()}</div></section>
<section class="section soft" id="avaliacoes-home" aria-labelledby="rev-titulo"><div class="wrap">
<div class="section-head solo"><h2 id="rev-titulo">Avaliações dos alunos</h2><p data-reviews-lead>Relatos de alunos matriculados, publicados com autorização e após moderação.</p></div>
<div data-reviews="home"></div>
</div></section>
<section class="section" id="indicacao" aria-labelledby="guia-titulo">
<div class="wrap guide">
<div class="guide-intro"><h2 id="guia-titulo">Ainda não sabe por onde começar?</h2><p>Responda duas perguntas e veja o curso indicado para o seu momento. Nada é salvo ou enviado.</p></div>
<form id="guide" class="guide-form">
<fieldset><legend>O que você quer agora?</legend><div class="guide-options">
<label><input type="radio" name="goal" value="Inteligência artificial" required><span>Usar IA no meu trabalho</span></label>
<label><input type="radio" name="goal" value="Carreira"><span>Mudar ou crescer na carreira</span></label>
<label><input type="radio" name="goal" value="Excel"><span>Dominar planilhas</span></label>
</div></fieldset>
<fieldset><legend>Quanto você já sabe sobre isso?</legend><div class="guide-options">
<label><input type="radio" name="level" value="Iniciante" required><span>Estou começando</span></label>
<label><input type="radio" name="level" value="Intermediário"><span>Já uso no dia a dia</span></label>
<label><input type="radio" name="level" value="Avançado"><span>Quero ir além do que já faço</span></label>
</div></fieldset>
<button class="btn btn-solid" type="submit">Ver indicação {ARROW}</button>
</form>
<div id="guide-result" class="guide-result" aria-live="polite" hidden></div>
</div>
</section>
<section class="section faq" aria-labelledby="faq-titulo">
<div class="wrap split">
<div><h2 id="faq-titulo">Perguntas frequentes</h2><p class="muted">As respostas para as dúvidas mais comuns antes da inscrição.</p><a class="btn btn-line" href="/duvidas">Ver todas as dúvidas {ARROW}</a></div>
<div>{faq_items(HOME_FAQ)}</div>
</div>
</section>
<section class="closing" aria-labelledby="cta-titulo"><div class="wrap closing-grid">
<div class="closing-copy"><h2 id="cta-titulo">Comece a aprender hoje</h2>
<p>Quer organizar melhor suas planilhas, automatizar tarefas ou se preparar para uma entrevista? Escolha um curso para dar o primeiro passo.</p>
<div class="closing-actions"><a class="btn btn-solid btn-lg" href="/cursos">Ver os cursos</a><a class="btn btn-line btn-lg" href="/combos">Montar meu combo</a></div></div>
<ul class="closing-covers" aria-label="Um curso de cada área">{CLOSING_COVERS}</ul>
</div></section>
''', REVIEW_SCRIPTS + ('combos.js',), HERO_PRELOAD + jsonld(ORG), '/assets/images/site/hero-1280.webp')

# ---------- Catálogo ----------
FILTERS = '''<div class="filters">
<div><label for="search">Pesquisar curso</label><input id="search" type="search" autocomplete="off" placeholder="Ex.: tabela dinâmica, currículo"></div>
<div><label for="category">Área</label><select id="category"><option value="">Todas</option><option>Inteligência artificial</option><option>Carreira</option><option>Excel</option></select></div>
<div><label for="level">Nível</label><select id="level"><option value="">Todos</option><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select></div>
<div><label for="price">Preço e inscrição</label><select id="price"><option value="">Todos</option><option value="abertas">Disponíveis para compra</option><option value="favoritos">Meus favoritos</option></select></div>
<div><label for="sort">Ordenar</label><select id="sort"><option value="">Destaques</option><option value="preco">Menor preço</option><option value="nome">Nome</option></select></div>
</div>
<p class="count" id="count" role="status"></p>
<div class="grid" id="courses"></div>'''

page('cursos', 'Cursos online de IA, carreira e Excel | NeXo Cursos',
     'Pesquise os cursos online da NeXo por área e nível: inteligência artificial, carreira e Excel, com certificado digital.', '/cursos',
     f'''<div class="page-head"><div class="wrap"><h1>Cursos</h1><p>Pesquise por tema ou filtre por área e nível. A carga horária vai de 20 a 60 horas, conforme o nível, e todos os cursos têm certificado digital.</p></div></div>
<section class="section tight" id="lista" aria-labelledby="lista-titulo"><div class="wrap"><h2 class="sr-only" id="lista-titulo">Lista de cursos</h2>{FILTERS}</div></section>
''', CATALOG_SCRIPTS)


# ---------- Monte seu combo e carrinho ----------
page('combos', 'Monte seu combo | NeXo Cursos', 'Escolha 1, 2 ou 3 cursos online da NeXo: R$ 19,90 cada, R$ 34,90 por dois e R$ 44,90 por três.', '/cursos',
     f'''<section class="combo-hero"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Monte seu combo</p>
<h1>Monte seu combo</h1>
<p class="lead">Escolha a modalidade e, no mesmo passo, os cursos, de qualquer área. A partir de dois cursos, o valor de cada um cai, e o desconto do combo entra sozinho no resumo.</p>
</div></section>
<section class="section flush combo-build" id="escolha" aria-labelledby="escolha-title"><div class="wrap">
<h2 class="sr-only" id="escolha-title" tabindex="-1">Escolha a modalidade e os cursos</h2>
{builder('combos')}
<p class="hint">Cada curso informa a sua carga horária: 20 horas no iniciante, 40 no intermediário e 60 no avançado. Pagamento único via Pix, com certificado digital incluído.</p>
</div></section>
<section class="section" aria-labelledby="t-presets"><div class="wrap">
<div class="section-head"><div><h2 id="t-presets">Combos recomendados</h2><p>Sugestões prontas. Escolha uma e troque os cursos se quiser.</p></div></div>
<div class="presets" id="presets"></div>
</div></section>
''', CATALOG_SCRIPTS + ('combos.js',))

JOURNEY_STEPS = ['Escolha', 'Identificação', 'Pagamento', 'Confirmação']


def journey(current, hidden=False):
    items = ''.join(f'<li{" aria-current=\"step\"" if i == current else (" class=\"done\"" if i < current else "")}>{n}</li>'
                    for i, n in enumerate(JOURNEY_STEPS, 1))
    return f'<ol class="stepper journey" id="journey" aria-label="Etapas da inscrição"{" hidden" if hidden else ""}>{items}</ol>'


page('carrinho', 'Carrinho | NeXo Cursos', 'Resumo dos cursos escolhidos na NeXo, com o desconto do combo e o valor final no Pix.', '',
     f'''<section class="section cart-page"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Carrinho</p>
{journey(1)}
<h1>Carrinho</h1>
<p class="cart-lead">Confira os cursos escolhidos. A compra só começa quando você usar "Finalizar compra".</p>
<div class="cart-restore" id="cart-restore" role="status" tabindex="-1" hidden></div>
<div class="cart-grid">
<div class="cart-main" id="cart-summary" aria-live="polite"></div>
<section class="cart-more" aria-labelledby="t-more" hidden><h2 id="t-more">Complete o seu combo</h2><p class="muted">Cursos que combinam com a sua escolha. Nada é adicionado sem você clicar.</p><ul class="picker" id="cart-suggest"></ul>
<p><a href="/combos">Ver todos os cursos e combos</a></p></section>
</div>
</div></section>
''', CATALOG_SCRIPTS + ('combos.js',))


# ---------- Página do curso (molde comum e uma página por curso) ----------
def course_body(c=None):
    title = escape(c['title']) if c else 'Carregando curso'
    headline = escape(c['headline']) if c else ''
    summary = escape(c['summary']) if c else ''
    hours = f"{c['hours']} horas" if c else '—'
    level = escape(c['level']) if c else ''
    cat = escape(c['category']) if c else 'Área'
    data_cat = f' data-cat="{cat}"' if c else ''
    return f'''<div class="pending" id="course-page">
<p class="preview-banner" id="preview-banner" hidden>Pré-visualização da gestão: alterações ainda não publicadas.</p>
<section class="course-hero" id="course-hero"{data_cat}><div class="course-backdrop" id="course-backdrop" aria-hidden="true"></div><div class="wrap course-hero-grid">
<div>
<p class="crumbs"><a href="/cursos">Cursos</a> / <a id="course-cat" href="/cursos">{cat}</a></p>
<p class="course-kicker" id="course-kicker">{cat}{(' · ' + level) if c else ''}</p>
<h1 id="course-title">{title}</h1>
<p class="headline" id="course-headline">{headline}</p>
<p id="course-summary">{summary}</p>
<ul class="facts-row" id="course-hero-extra" aria-label="Resumo do curso">
<li><strong id="course-hours">{hours}</strong><span>carga horária</span></li>
<li><strong>Online</strong><span>no seu ritmo</span></li>
<li><strong id="course-level">{level}</strong><span>nível</span></li>
<li><strong>Certificado</strong><span>digital e verificável</span></li>
</ul>
</div>
<aside class="buy-card" id="course-aside" aria-label="Inscrição">
<div class="aside-cover" id="course-cover"></div>
<div class="buy-body"><div id="course-price"></div><div id="course-cta" class="cta-slot"></div>
<p class="hint">Pagamento único via Pix. Acesso liberado assim que o pagamento é confirmado.</p>
<p class="area-line">Área: <span id="course-area">{cat if c else ''}</span></p></div>
</aside>
</div></section>
<nav class="course-tabs" aria-label="Seções do curso"><div class="wrap"><a href="#aprender">Visão geral</a><a href="#programa">Programa</a><a href="#publico">Para quem é</a><a href="#certificado">Certificado</a><a href="#investimento">Investimento</a><a href="#avaliacoes">Avaliações</a><a href="#duvidas">Dúvidas</a></div></nav>
<section class="section" id="course-root"><div class="wrap course-sections">
<section id="aprender" aria-labelledby="t-aprender"><h2 id="t-aprender">O que você vai aprender</h2><ul class="learn-grid" id="course-practice"></ul>
<h3 class="sr-only">Benefícios</h3><ul class="feature-grid three spaced">
<li>{icon('online')}<h3>100% online</h3><p>Estude no computador ou no celular, no horário que funcionar para você.</p></li>
<li>{icon('route')}<h3>Progresso salvo</h3><p>Cada aula concluída fica registrada para você retomar de onde parou.</p></li>
<li>{icon('cert')}<h3>Certificado verificável</h3><p>Na aprovação, certificado digital com código único de autenticidade.</p></li></ul></section>
<section id="programa" aria-labelledby="t-programa"><h2 id="t-programa">Conteúdo programático</h2><p class="muted" id="course-modules-total"></p><div class="modules" id="course-modules"></div></section>
<section id="publico" aria-labelledby="t-publico" class="two-col">
<div><h2 id="t-publico">Para quem é</h2><p id="course-audience" class="muted"></p></div>
<div><h3>Antes de começar</h3><p id="course-requirements" class="muted"></p><h3>Este curso não é para</h3><p id="course-notfor" class="muted"></p></div></section>
<section id="certificado" aria-labelledby="t-cert" class="two-col">
<div><h2 id="t-cert">Certificado</h2>
<ul class="checklist"><li>Conclua todas as aulas do curso</li><li>Alcance pelo menos 70% na avaliação final (nota 7 de 10)</li><li>Novas tentativas quando precisar: até três a cada 24 horas</li><li>Código de autenticidade com QR Code para consulta pública</li><li>PDF para baixar, imprimir e compartilhar na Área do Aluno</li></ul>
<p class="muted">O certificado traz seu nome completo, CPF, carga horária, nota final e as datas de conclusão e de emissão.</p></div>
{cert_preview(c['title'], c['hours']) if c else cert_preview()}
</section>
<section id="investimento" aria-labelledby="t-invest" class="invest">
<div><h2 id="t-invest">Investimento</h2><div id="invest-price"></div><dl class="invest-lines" id="invest-lines"></dl><div id="invest-cta" class="cta-slot"></div></div>
<div><h3>Condições de acesso</h3><p id="invest-access" class="muted"></p><ul class="checklist"><li>Pagamento único via Pix, sem mensalidade</li><li>Certificado digital incluído, sem taxa de emissão</li><li>Matrícula liberada automaticamente, sem envio de comprovante</li><li>Comece a estudar logo após a confirmação</li></ul></div>
</section>
<section id="avaliacoes" aria-labelledby="t-aval"><h2 id="t-aval">Avaliações dos alunos</h2><div data-reviews="course"></div></section>
{IA_PREVIEW}<section id="duvidas" aria-labelledby="t-duvidas" class="faq"><h2 id="t-duvidas">Dúvidas sobre este curso</h2>
<details><summary>Como faço a inscrição?</summary><p>Use "Comprar": o curso entra no carrinho e você continua na página. Quando quiser, abra o carrinho no topo, use "Finalizar compra", entre ou crie a sua conta e pague com o Pix gerado só para você.</p></details>
<details><summary>Quais são as formas de pagamento?</summary><p>Pagamento único via Pix, à vista, sem mensalidade e sem taxas adicionais. Cupons válidos podem ser aplicados no pedido antes de gerar o Pix.</p></details>
<details><summary>Quanto tempo leva para liberar o acesso?</summary><p>A matrícula é liberada automaticamente assim que o banco confirma o Pix, normalmente em poucos instantes. A página do pedido se atualiza sozinha e mostra o botão para começar.</p></details>
<details><summary>Como é contada a carga horária?</summary><p>A carga horária deste curso aparece no topo da página e é a soma das horas dos módulos. O progresso é registrado na área do aluno, e a avaliação final é liberada quando toda a carga horária é cumprida.</p></details>
<details><summary>Como funcionam as avaliações?</summary><p>Cada módulo tem atividades e um questionário com explicação das respostas. A avaliação final tem dez questões objetivas e é corrigida na hora; a aprovação pede pelo menos 70% de aproveitamento. Se precisar, refaça a avaliação: até três tentativas a cada 24 horas, todas registradas.</p></details>
<details><summary>Como recebo o certificado?</summary><p>Com a aprovação, o certificado fica disponível em PDF na área do aluno, com código único para consulta pública de autenticidade. Ele está incluído no valor do curso.</p></details>
<details><summary>Posso desistir da compra?</summary><p>Sim. Nas compras pela internet, você pode desistir em até 7 dias (art. 49 do Código de Defesa do Consumidor). Veja os <a href="/termos">Termos de Uso</a> ou escreva para <a href="{MAILTO}">{EMAIL}</a>.</p></details>
<details><summary>Como peço ajuda?</summary><p>{HELP}</p></details>
</section>
<section aria-labelledby="t-trilha" id="trilha-box"><h2 id="t-trilha">Trilha da área</h2><p class="muted" id="trail-note"></p><ol class="trail-steps" id="trail"></ol></section>
<section aria-labelledby="t-rel"><h2 id="t-rel">Você também pode gostar</h2><ul class="related" id="related"></ul></section>
</div></section>
<div class="mobile-cta" id="mobile-cta"><div id="mobile-price"></div><div id="mobile-cta-action"></div></div>
</div>
'''


page('curso', 'Curso | NeXo Cursos', 'Página do curso online da NeXo: programa, carga horária, certificado e investimento.', '', course_body(), COURSE_SCRIPTS)
for c in CATALOG:
    schema = {'@context': 'https://schema.org', '@type': 'Course', 'name': c['title'], 'description': c['summary'],
              'url': f"{SITE}/cursos/{c['slug']}", 'inLanguage': 'pt-BR', 'educationalLevel': c['level'],
              'timeRequired': f"PT{c['hours']}H",
              'provider': {'@type': 'EducationalOrganization', 'name': 'NeXo Cursos', 'url': SITE + '/'},
              'hasCourseInstance': {'@type': 'CourseInstance', 'courseMode': 'online', 'courseWorkload': f"PT{c['hours']}H"}}
    INDEXABLE.add(f"/cursos/{c['slug']}")
    page(f"cursos/{c['slug']}", f"{c['title']} | Curso online | NeXo Cursos", c['summary'], '/cursos', course_body(c), COURSE_SCRIPTS,
         jsonld(schema), f"/assets/images/courses/{c['slug']}/cover.webp", f"/cursos/{c['slug']}")

# ---------- Sobre a NeXo ----------
VALUES = [('Educação transformadora', 'Aprender para abrir caminhos e mudar realidades.'), ('Excelência', 'Conteúdo cuidadoso, revisado e atual.'),
          ('Inovação', 'Formatos e temas conectados ao trabalho de hoje.'), ('Ética e transparência', 'Regras e preços claros, sem letras miúdas.'),
          ('Acessibilidade', 'Aprendizagem possível para mais pessoas, em qualquer lugar.'), ('Desenvolvimento contínuo', 'Cada curso como um passo de uma jornada maior.'),
          ('Respeito ao aluno', 'Ouvir, responder e tratar cada pessoa com cuidado.'), ('Compromisso com o conhecimento', 'Ensinar o que funciona, com rigor e responsabilidade.')]
# Propósito, Missão e Visão: imagem e texto alternam de lado; a foto inteira aparece, sem recorte, em qualquer largura.
STORIES = [
    ('proposito', 'Nosso propósito', 'Acreditamos que a educação é uma das ferramentas mais poderosas para transformar vidas, ampliar oportunidades e construir novos caminhos. '
     'A NeXo Cursos nasceu com o propósito de aproximar pessoas do conhecimento, tornando o aprendizado mais acessível, relevante e conectado às exigências de um mundo em constante evolução.',
     'sobre-proposito', 'Estudante com livros nos braços sorri diante do horizonte de São Paulo, com o sol baixo no céu'),
    ('missao', 'Missão', 'Democratizar o acesso ao conhecimento e proporcionar experiências educacionais capazes de contribuir para o desenvolvimento pessoal e profissional dos alunos.',
     'sobre-missao', 'Uma senhora e um jovem estudam juntos diante de um notebook em uma biblioteca'),
    ('visao', 'Visão', 'Tornar-se uma referência em educação digital, reconhecida pela qualidade de seus conteúdos, inovação, acessibilidade e compromisso com a aprendizagem.',
     'sobre-visao', 'Professor fala com alunos que acompanham a aula ao vivo por vídeo, em um estúdio de educação digital'),
]


def story(ident, title, text, image, alt):
    side = ' story-flip' if ident == 'missao' else ''
    base = f'/assets/images/site/{image}'
    load = 'loading="eager" fetchpriority="high"' if ident == 'proposito' else 'loading="lazy"'
    return (f'<section class="story{side}" aria-labelledby="{ident}"><div class="wrap story-grid">'
            f'<figure class="story-media"><img src="{base}-1080.webp" srcset="{base}-720.webp 720w, {base}-1080.webp 1080w, {base}-1600.webp 1600w" '
            f'sizes="(max-width: 899px) calc(100vw - 40px), 700px" width="1600" height="900" alt="{alt}" {load} decoding="async"></figure>'
            f'<div class="story-text"><h2 id="{ident}">{title}</h2><p>{text}</p></div></div></section>\n')


page('sobre', 'Sobre a NeXo | NeXo Cursos', f'NeXo Cursos: {SLOGAN} Conheça o propósito, a missão, a visão e os valores da escola.', '/sobre',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Sobre a NeXo</p><h1>Sobre a NeXo</h1><p>NeXo Cursos — {SLOGAN}</p></div></div>
{''.join(story(*item) for item in STORIES)}
<section class="section" aria-labelledby="valores"><div class="wrap">
<div class="section-head"><div><h2 id="valores">Valores</h2><p>O que orienta cada curso, cada regra e cada atendimento.</p></div></div>
<ul class="values">{''.join(f'<li><strong>{t}</strong><span>{d}</span></li>' for t, d in VALUES)}</ul>
</div></section>
<section class="section" aria-labelledby="certificacao"><div class="wrap cert-band">
<div><h2 id="certificacao">Certificação</h2>
<p class="muted">Ao cumprir a carga horária e alcançar a nota mínima, o aluno recebe um certificado digital de conclusão, fácil de acessar e de apresentar.</p>
<ul class="checklist">
<li>Certificado digital, emitido em PDF na área do aluno</li>
<li>Identificação do aluno e nome do curso concluído</li>
<li>Carga horária e registro da data de conclusão</li>
<li>Código único que permite a qualquer pessoa validar a autenticidade no site</li>
<li>Nota final na avaliação, para mostrar o seu aproveitamento</li>
</ul>
<p class="muted">Os cursos da NeXo desenvolvem competências aplicadas ao trabalho, e o certificado registra o que você concluiu, com autenticidade verificável.</p>
<a class="btn btn-line" href="/certificado">Verificar um certificado {ARROW}</a></div>
{CERT_PAPER}
</div></section>
<section class="section" aria-labelledby="fale"><div class="wrap">{support_block('Fale com a NeXo', 'fale')}</div></section>
''', ('nexo.js',), jsonld(ORG))

# ---------- Como funciona ----------
page('como-funciona', 'Como funciona | NeXo Cursos', 'Da escolha do curso ao certificado: veja como estudar na NeXo Cursos em quatro passos.', '/como-funciona',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Como Funciona</p><h1>Como funciona</h1><p>Uma jornada simples, do primeiro clique ao certificado. Você decide o ritmo; a NeXo cuida para que cada etapa seja clara.</p></div></div>
<section class="section" aria-labelledby="passos"><div class="wrap">{how_block('h2', 'Quatro passos para a sua próxima conquista', 'Tudo online, com as regras visíveis desde o início.', 'passos')}</div></section>
<section class="section" aria-labelledby="inclui"><div class="wrap">
<div class="section-head"><div><h2 id="inclui">O que cada curso inclui</h2><p>As mesmas condições para todos os alunos.</p></div></div>{INCLUDES}</div></section>
<section class="section" aria-labelledby="pagar"><div class="wrap split">
<div><h2 id="pagar">Da escolha ao primeiro acesso</h2><p class="muted">Você vê o valor final antes de criar a conta, e nada é cobrado até gerar o Pix.</p></div>
<ol class="how-steps flat">
<li><h3>Escolha um curso ou monte um combo</h3><p>Até três cursos de qualquer área no mesmo pedido, com o desconto calculado na hora.</p></li>
<li><h3>Entre ou crie a sua conta</h3><p>Com e-mail e senha. A confirmação do e-mail libera o pagamento.</p></li>
<li><h3>Pague com Pix</h3><p>Um único Pix para todo o pedido, com confirmação automática.</p></li>
<li><h3>Comece a estudar</h3><p>As matrículas aparecem na Área do Aluno assim que o pagamento é confirmado.</p></li>
</ol></div></section>
<section class="final-cta" aria-labelledby="cta"><div class="wrap"><h2 id="cta">Pronto para o primeiro passo?</h2><p>Veja os cursos e escolha o que combina com o seu momento.</p>
<div class="actions"><a class="btn btn-solid btn-lg" href="/cursos">Ver os cursos {ARROW}</a><a class="btn btn-line btn-lg" href="/duvidas">Tirar dúvidas</a></div></div></section>
''', ('nexo.js',))

# ---------- Avaliações ----------
page('avaliacoes', 'Avaliações dos alunos | NeXo Cursos', 'Notas e depoimentos de alunos matriculados nos cursos da NeXo, publicados após moderação.', '/avaliacoes',
     '''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Avaliações</p><h1>Avaliações dos alunos</h1><p>Somente alunos matriculados podem avaliar um curso, uma vez por curso. Cada avaliação passa por moderação antes de aparecer aqui.</p></div></div>
<section class="section" aria-labelledby="aval-titulo"><div class="wrap"><h2 class="sr-only" id="aval-titulo">Notas e relatos</h2><div data-reviews="page"></div></div></section>
<section class="section" aria-labelledby="regras-aval"><div class="wrap split">
<div><h2 id="regras-aval">Como as avaliações funcionam</h2><p class="muted">Regras pensadas para que cada nota reflita uma experiência real.</p></div>
<ul class="checklist">
<li>Só quem está matriculado no curso pode avaliá-lo, e apenas uma vez</li>
<li>O aluno autoriza a publicação e escolhe como o nome aparece</li>
<li>Todas as avaliações passam por moderação, e qualquer aluno pode denunciar um conteúdo impróprio</li>
<li>Médias, totais e distribuição são calculados automaticamente a partir das avaliações publicadas</li>
<li>Avaliações legítimas não são editadas nem removidas por terem nota baixa</li>
</ul></div></section>
''', REVIEW_SCRIPTS)

# ---------- Dúvidas ----------
groups = ''.join(f'<section class="faq-group faq" id="{gid}" aria-labelledby="g-{gid}"><h2 id="g-{gid}">{escape(gt)}</h2>{faq_items(items)}</section>'
                 for gid, gt, items in FAQ_GROUPS)
index = ''.join(f'<a href="#{gid}">{escape(gt)}</a>' for gid, gt, _ in FAQ_GROUPS)
faq_schema = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
    {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for _, _, items in FAQ_GROUPS for q, a in items]}
page('duvidas', 'Dúvidas | NeXo Cursos', 'Respostas sobre compra, pagamento por Pix, acesso, carga horária, certificados e suporte na NeXo Cursos.', '/duvidas',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Dúvidas</p><h1>Dúvidas</h1><p>Encontre a resposta por tema. Se precisar, nossa equipe atende pelo e-mail <a class="mail" href="{MAILTO}">{EMAIL}</a>.</p></div></div>
<section class="section" aria-label="Perguntas por tema"><div class="wrap faq-cats">
<nav class="faq-index" aria-label="Temas">{index}</nav>
<div>{groups}</div>
</div></section>
<section class="section" aria-labelledby="ajuda"><div class="wrap">{support_block('Como peço ajuda?', 'ajuda')}</div></section>
''', ('nexo.js',), jsonld(faq_schema))
# Endereço antigo: continua funcionando e leva às Dúvidas.
(OUT / 'faq.html').write_text('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
                              '<meta http-equiv="refresh" content="0; url=/duvidas"><link rel="canonical" href="/duvidas"><title>Dúvidas | NeXo Cursos</title></head>'
                              '<body><p><a href="/duvidas">Ir para Dúvidas</a></p></body></html>\n', encoding='utf-8')

# ---------- Contato ----------
page('contato', 'Contato | NeXo Cursos', f'Fale com a NeXo Cursos pelo e-mail {EMAIL}.', '',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Contato</p><h1>Contato</h1><p>Estamos aqui para ajudar com cursos, acesso, pagamentos e certificados.</p></div></div>
<section class="section"><div class="wrap">
{support_block('Central de Suporte', 'central-suporte')}
<ul class="feature-grid three spaced">
<li>{icon('online')}<h3>Já sou aluno</h3><p>Na <a href="/aluno#suporte">Área do Aluno</a>, a Central de Suporte guarda o histórico dos seus chamados.</p></li>
<li>{icon('search')}<h3>Dúvidas frequentes</h3><p>Compra, pagamento, acesso e certificados: veja as <a href="/duvidas">Dúvidas</a>.</p></li>
<li>{icon('cert')}<h3>Conferir um certificado</h3><p>Use o código impresso no certificado na <a href="/certificado">página de verificação</a>.</p></li>
</ul></div></section>
''')

# ---------- Descadastro de e-mails (prioridade 02) ----------
# O link de cada recado ou oferta traz um token depois do #, que não chega ao servidor nem a registros de acesso.
# Avisos necessários à conta (códigos, senha, pagamento, liberação e certificado) continuam chegando.
page('descadastro', 'Descadastro de e-mails | NeXo Cursos', 'Escolha quais e-mails da NeXo Cursos você não quer mais receber.', '',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Descadastro</p><h1>Descadastro de e-mails</h1><p>Escolha o que você não quer mais receber. Os avisos sobre a sua conta, pagamentos, cursos liberados e certificados continuam chegando.</p></div></div>
<section class="section"><div class="wrap narrow">
<div class="unsub" id="unsub" data-state="loading">
<p id="unsubIntro">Use o link que veio no e-mail da NeXo Cursos.</p>
<div class="unsub-actions" id="unsubActions" hidden>
<button class="btn btn-solid" type="button" data-tipo="ofertas">Não quero receber ofertas</button>
<button class="btn btn-line" type="button" data-tipo="recados">Não quero receber recados nem lembretes de estudo</button>
<button class="btn btn-line" type="button" data-tipo="tudo">Não quero receber nenhum dos dois</button>
</div>
<p id="unsubStatus" role="status"></p>
</div></div></section>
''', scripts=('descadastro.js',))

# ---------- Aviso de Privacidade ----------
page('privacidade', 'Aviso de Privacidade | NeXo Cursos', 'Como a NeXo Cursos trata dados pessoais, em conformidade com a LGPD.', '',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Aviso de Privacidade</p><h1>Aviso de Privacidade</h1><p>Como tratamos os seus dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p></div></div>
<section class="section"><div class="wrap prose">
<h2>Quais dados usamos</h2>
<ul>
<li><strong>Conta:</strong> nome completo, e-mail e senha. A senha é guardada somente em forma cifrada e irreversível, nunca em texto.</li>
<li><strong>Entrada na conta:</strong> códigos de confirmação enviados ao seu e-mail, guardados apenas em forma cifrada e válidos por até 10 minutos, sessões ativas (início e último uso) e registros de entrada e saída, usados para proteger a conta.</li>
<li><strong>Certificados:</strong> CPF, informado por você para constar no certificado, além do nome completo, da nota final e das datas de conclusão e emissão.</li>
<li><strong>Estudos:</strong> matrículas, progresso, tentativas, notas e certificados.</li>
<li><strong>Favoritos:</strong> os cursos que você marca, guardados na sua conta para aparecerem em qualquer dispositivo.</li>
<li><strong>Origem da visita:</strong> o canal da primeira visita (busca, redes sociais, e-mail, anúncio, campanha, outro site ou acesso direto), com o nome do site ou da campanha quando houver, registrado na conta ao criar o cadastro.</li>
<li><strong>Carrinho:</strong> os cursos que você escolhe. Sem a conta conectada, ficam só no seu navegador; com a conta de aluno conectada, ficam guardados também na conta, para aparecerem em outros dispositivos.</li>
<li><strong>Pagamentos:</strong> identificação do pedido e situação do Pix. Não recebemos dados bancários completos.</li>
<li><strong>Atendimento e avaliações:</strong> mensagens que você envia e avaliações que você autoriza publicar.</li>
</ul>
<h2>Para que usamos</h2>
<p>Para criar e proteger a sua conta, confirmar que o e-mail é seu, liberar e acompanhar matrículas, confirmar pagamentos, emitir e permitir a verificação de certificados e responder às suas solicitações. Avisos de comunicação são enviados conforme as preferências que você define na área do aluno. Se você aceitou receber ofertas por e-mail e deixar cursos no carrinho sem concluir a compra, podemos enviar um único lembrete daquela seleção, com um link de validade limitada que só recupera os cursos escolhidos (não entra na sua conta); o cancelamento das ofertas também encerra esses lembretes.</p>
<h2>Cookies e armazenamento</h2>
<p>Usamos apenas cookies essenciais: um de sessão, que mantém você conectado neste navegador até você sair ou até a sessão expirar (no máximo 60 dias), e um temporário, que guarda a etapa de confirmação da entrada por até 30 minutos. Nenhum deles guarda senha ou código. O site não usa cookies de publicidade nem ferramentas de rastreamento entre sites, e as fontes são carregadas do nosso próprio servidor. Também guardamos neste navegador, por até 30 dias, o canal da primeira visita, sem endereço completo nem identificador; ele acompanha as contagens anônimas de visitas aos cursos e vai para a conta no cadastro. Quem ativa "Não rastrear" ou o Controle Global de Privacidade (GPC) no navegador fica sem esse registro e fora das contagens. Para contar as visitas às páginas, usamos o Cloudflare Web Analytics, da empresa que hospeda a plataforma: ele não usa cookies nem identifica quem visita; recebe o endereço da página (sem o trecho depois do #), a página de origem, o tipo de navegador e o país aproximado. Sem a conta conectada, o carrinho fica guardado somente no seu navegador; ao sair da conta, o carrinho dela deixa de aparecer neste navegador e continua guardado na conta.</p>
<h2>Verificação pública de certificados</h2>
<p>O código e o QR Code do certificado levam a uma página de verificação que mostra a situação do certificado, o nome, o curso, a carga horária, a data de conclusão, o código e a NeXo como emissora. O CPF aparece mascarado, nenhum dado pessoal vai no endereço da página e o arquivo do certificado não fica disponível ali.</p>
<h2>Com quem compartilhamos</h2>
<p>Com a instituição de pagamento, para gerar e confirmar o Pix, e com a infraestrutura que hospeda a plataforma. Não vendemos dados pessoais.</p>
<h2>Seus direitos</h2>
<p>Você pode pedir confirmação do tratamento, acesso, correção, portabilidade ou eliminação dos seus dados, e revogar consentimentos, pelo e-mail <a href="{MAILTO}">{EMAIL}</a>. Registros obrigatórios, como os de pagamento e de certificados emitidos, são mantidos pelo prazo exigido em lei.</p>
<h2>Mais informações</h2>
<p>As condições de uso da plataforma estão nos <a href="/termos">Termos de Uso</a>.</p>
</div></section>
''')


# ---------- Termos de Uso ----------
def clause_html(blocks, internal=False):
    out = []
    for b in blocks:
        if b[0] == 'p':
            out.append(f'<p>{escape(b[1])}</p>')
        elif b[0] == 'ul':
            out.append('<ul>' + ''.join(f'<li>{escape(i)}</li>' for i in b[1]) + '</ul>')
        elif b[0] == 'pend':
            out.append(f'<p>{escape(b[1])}</p>')
    return ''.join(out)


toc = ''.join(f'<li><a href="#{a}">{escape(t)}</a></li>' for a, t, _ in termos.CLAUSES)
clauses = ''.join(f'<h2 id="{a}">{i}. {escape(t)}</h2>{clause_html(b)}' for i, (a, t, b) in enumerate(termos.CLAUSES, 1))
page('termos', 'Termos de Uso | NeXo Cursos', 'Termos de Uso da plataforma NeXo Cursos: cadastro, compra, pagamento, acesso, certificação, direitos e deveres.', '',
     f'''<div class="page-head"><div class="wrap"><p class="crumbs"><a href="/">Início</a> / Termos de Uso</p><h1>Termos de Uso</h1><p>Condições para usar a plataforma e contratar os cursos da NeXo.</p></div></div>
<section class="section"><div class="wrap terms">
<nav class="terms-toc" aria-labelledby="toc-t"><h2 id="toc-t">Sumário</h2><ol>{toc}</ol></nav>
<div class="prose"><p class="terms-meta"><span>Versão {termos.VERSION}</span><span>Atualizado em {termos.DATE}</span></p>{clauses}</div>
</div></section>
''')

# ---------- Verificação de certificado ----------
page('certificado', 'Verificar certificado | NeXo Cursos', 'Confira a autenticidade de um certificado emitido pela NeXo Cursos pelo código ou pelo QR Code.', '',
     '''<section class="auth"><div class="wrap auth-grid">
<div class="auth-card verify-card">
<h1>Verificar certificado</h1>
<p class="lead">Informe o código de autenticidade impresso no certificado, como NX-7K3P-Q9WD, ou aponte a câmera para o QR Code.</p>
<form id="lookup" action="/certificado" method="get" novalidate>
<div class="field"><label for="code">Código de autenticidade</label><input type="text" id="code" name="codigo" required maxlength="40" autocomplete="off" spellcheck="false" autocapitalize="characters" placeholder="NX-0000-0000" aria-describedby="status"></div>
<button class="btn btn-solid wide" type="submit">Consultar certificado</button>
</form>
<p class="form-status" id="status" role="status"></p>
<article id="result" class="verify-result" hidden aria-labelledby="result-title">
<div class="verify-head"><img src="/assets/icons/certificado.svg" alt="" width="56" height="56"><div><p class="verify-badge" id="result-badge"></p><h2 id="result-title">Certificado de conclusão</h2></div></div>
<dl class="verify-data">
<div><dt>Nome</dt><dd id="r-name"></dd></div>
<div><dt>CPF</dt><dd id="r-cpf"></dd></div>
<div class="wide"><dt id="r-course-label">Curso</dt><dd id="r-course"></dd></div>
<div class="wide" id="r-trail-row" hidden><dt>Cursos concluídos na trilha</dt><dd><ul class="verify-trail" id="r-trail"></ul></dd></div>
<div><dt>Carga horária</dt><dd id="r-hours"></dd></div>
<div><dt>Conclusão</dt><dd id="r-date"></dd></div>
<div><dt>Código</dt><dd id="r-code"></dd></div>
<div><dt>Emissor</dt><dd id="r-issuer"></dd></div>
</dl>
<p class="muted" id="r-note"></p>
</article>
<p class="muted cert-id" id="identifier"></p>
<div id="comparison" hidden><div class="field spaced"><label for="file">Comparar o PDF com o registro</label><input type="file" accept="application/pdf" id="file"></div>
<p class="muted">O arquivo fica no seu dispositivo: o navegador calcula a impressão digital (SHA-256) localmente.</p></div>
</div>
<aside class="auth-aside" aria-label="Sobre a verificação"><h2>Como funciona</h2>
<ul class="checklist"><li>Cada certificado tem um código de autenticidade e um QR Code próprios</li><li>A consulta mostra se o certificado é válido ou foi revogado e os dados da conclusão</li><li>O CPF aparece mascarado, e o arquivo do certificado não fica disponível nesta página</li></ul></aside>
</div></section>
''', ('nexo.js', 'certificado.js'))

# ---------- Conta: cadastro, entrada, recuperação e confirmação ----------
AUTH_SCRIPTS = ('capas.js', 'nexo.js', 'conta.js')
AUTH_ORDER = '''<section class="auth-order" id="auth-order" aria-labelledby="auth-order-t" hidden>
<h2 id="auth-order-t">Seu pedido</h2>
<ul class="auth-order-items" id="auth-order-items"></ul>
<p class="auth-order-total"><span>Total no Pix</span><strong id="auth-order-total"></strong></p>
<p class="auth-order-save" id="auth-order-save" hidden></p>
<p class="auth-order-edit"><a href="/carrinho">Alterar a escolha</a></p>
</section>'''
PASSWORD_HINT = 'Mínimo de 10 caracteres, com letras e números.'


def auth_page(name, title, description, heading, lead, form, aside=''):
    page(name, title + ' | NeXo Cursos', description, '', f'''<section class="auth"><div class="wrap auth-grid">
<div class="auth-card">
{journey(2, hidden=True)}
<h1>{heading}</h1>
<p class="lead">{lead}</p>
{form}
<p class="form-status" id="form-status" role="status" aria-live="polite"></p>
</div>
<aside class="auth-aside" aria-label="Informações">{AUTH_ORDER}{aside}</aside>
</div></section>
''', AUTH_SCRIPTS)


def field(name, label, kind='text', auto='', hint='', extra=''):
    hint_html = f'<span class="hint" id="{name}-hint">{hint}</span>' if hint else ''
    described = f'{name}-hint {name}-error' if hint else f'{name}-error'
    return (f'<div class="field"><label for="{name}">{label}</label>{hint_html}'
            f'<input id="{name}" name="{name}" type="{kind}" autocomplete="{auto}" required aria-describedby="{described}" {extra}>'
            f'<span class="field-error" id="{name}-error"></span></div>')


def password_field(name, label, auto, hint=''):
    hint_html = f'<span class="hint" id="{name}-hint">{hint}</span>' if hint else ''
    described = f'{name}-hint {name}-error' if hint else f'{name}-error'
    return (f'<div class="field"><label for="{name}">{label}</label>{hint_html}<div class="password">'
            f'<input id="{name}" name="{name}" type="password" autocomplete="{auto}" required maxlength="128" aria-describedby="{described}">'
            f'<button class="reveal" type="button" aria-controls="{name}" aria-pressed="false">Mostrar</button></div>'
            f'<span class="field-error" id="{name}-error"></span></div>')


BENEFITS = '''<h2>Com a sua conta</h2><ul class="checklist">
<li>Acompanhe o progresso de cada curso e retome de onde parou</li>
<li>Pague por Pix e tenha a matrícula liberada automaticamente</li>
<li>Baixe certificados com código de verificação pública</li></ul>'''

# Etapa "Confirme seu e-mail", comum à entrada e ao cadastro. O código chega ao e-mail da própria conta.
CODE_STEP = ('<section class="code-step" id="code-step" aria-labelledby="code-title" hidden>'
             '<h2 id="code-title" tabindex="-1">Confirme seu e-mail</h2>'
             '<p>Enviamos um código de 6 dígitos para <strong id="code-dest"></strong>. Ele vale por 10 minutos e só pode ser usado uma vez.</p>'
             '<form id="code-form" data-step="code" novalidate>'
             '<div class="field"><label for="code">Código de confirmação</label><span class="hint" id="code-hint">Não chegou? Confira também a caixa de spam ou lixo eletrônico.</span>'
             '<input id="code" name="code" class="code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required aria-describedby="code-hint code-error">'
             '<span class="field-error" id="code-error"></span></div>'
             '<button class="btn btn-solid wide" type="submit">Confirmar e entrar</button></form>'
             '<div class="code-actions"><button class="btn btn-line" id="code-resend" type="button" disabled>Reenviar código</button><span class="code-timer" id="code-timer"></span></div>'
             '<p class="switch"><button class="linklike" id="code-change" type="button">Corrigir e-mail</button></p>'
             '</section>')

auth_page('cadastro', 'Criar conta', 'Crie sua conta de aluno na NeXo Cursos para estudar e emitir certificados.', 'Criar conta',
          'Leva menos de um minuto. Em seguida, confirme o código que enviaremos para o seu e-mail.',
          '<form id="register-form" data-action="register" novalidate>' +
          field('name', 'Nome completo', auto='name', hint='Como deve aparecer no certificado.', extra='maxlength="80"') +
          field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
          password_field('password', 'Senha', 'new-password', PASSWORD_HINT) +
          '<div class="field check"><input id="acceptTerms" name="acceptTerms" type="checkbox" required aria-describedby="acceptTerms-error">'
          '<label for="acceptTerms">Li e aceito os <a href="/termos">Termos de Uso</a> e o <a href="/privacidade">Aviso de Privacidade</a>.</label>'
          '<span class="field-error" id="acceptTerms-error"></span></div>'
          '<button class="btn btn-solid wide" type="submit">Criar conta</button>'
          '<p class="switch">Já tem conta? <a href="/entrar">Entrar</a></p></form>' + CODE_STEP, BENEFITS)

auth_page('entrar', 'Entrar', 'Entre na sua conta da NeXo Cursos com e-mail, senha e código de confirmação.', 'Entrar',
          'Use o e-mail e a senha da sua conta. Na primeira entrada neste navegador, confirmamos com um código enviado ao seu e-mail.',
          '<form id="login-form" data-action="login" novalidate>' +
          field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
          password_field('password', 'Senha', 'current-password') +
          '<p class="inline-link"><a href="/recuperar-senha">Esqueci minha senha</a></p>'
          '<button class="btn btn-solid wide" type="submit">Continuar</button>'
          '<p class="switch">Ainda não tem conta? <a href="/cadastro">Criar conta</a></p></form>' + CODE_STEP, BENEFITS)

auth_page('recuperar-senha', 'Esqueci minha senha', 'Peça um link para criar uma nova senha da sua conta.', 'Esqueci minha senha',
          'Informe o e-mail da conta. Se ele estiver cadastrado, enviaremos um link para criar uma nova senha.',
          '<form id="forgot-form" data-action="forgot" novalidate>' +
          field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
          '<button class="btn btn-solid wide" type="submit">Enviar link</button></form>'
          '<p class="switch"><a href="/entrar">Voltar para entrar</a></p>',
          '<h2>Como funciona</h2><p>O link vale por 30 minutos e só pode ser usado uma vez. Ao criar a nova senha, as sessões abertas em todos os aparelhos são encerradas e você entra de novo com a nova senha.</p>')

auth_page('redefinir-senha', 'Nova senha', 'Crie uma nova senha para a sua conta na NeXo Cursos.', 'Criar nova senha',
          'Escolha uma senha que você não use em outros sites.',
          '<form id="reset-form" data-action="reset" novalidate>' +
          password_field('password', 'Nova senha', 'new-password', PASSWORD_HINT) +
          password_field('confirm', 'Repita a nova senha', 'new-password') +
          '<button class="btn btn-solid wide" type="submit">Salvar nova senha</button></form>',
          '<h2>Depois de salvar</h2><p>Por segurança, as sessões abertas em todos os aparelhos são encerradas. Entre com a nova senha e confirme o código enviado ao seu e-mail.</p>')


def redirect_stub(name, target, title):
    """Endereço antigo que continua funcionando: leva ao destino atual sem script e sem conceder nada."""
    (OUT / f'{name}.html').write_text('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
                                      f'<meta http-equiv="refresh" content="0; url={target}"><title>{title} | NeXo Cursos</title></head>'
                                      f'<body><p><a href="{target}">Continuar para {title}</a></p></body></html>\n', encoding='utf-8')


# Links antigos de confirmação por e-mail e do acesso por convite levam à entrada normal, sem permissão alguma.
redirect_stub('confirmar-email', '/entrar', 'Entrar')
redirect_stub('catalogo', '/cursos', 'Cursos')
if not PRODUCTION:
    redirect_stub('acesso-homologacao', '/entrar', 'Entrar')

# ---------- Checkout ----------
page('checkout', 'Inscrição | NeXo Cursos', 'Identificação, pagamento por Pix e confirmação da matrícula na NeXo Cursos.', '',
     """<section class="section checkout-page"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Inscrição</p>
<h1>Inscrição</h1>
<ol class="stepper" aria-label="Etapas da inscrição"><li class="done" id="step-choose"><a href="/carrinho">Escolha</a></li><li id="step-id" aria-current="step">Identificação</li><li id="step-pay">Pagamento</li><li id="step-done">Confirmação</li></ol>
<div class="checkout-grid">
<div class="checkout-main">
<div id="co-loading" class="skeleton" aria-hidden="true"><span></span><span></span><span></span></div>
<div id="co-empty" hidden><h2>Curso indisponível para compra</h2><p>Este curso não está disponível para compra no momento. Veja o catálogo e monte seu combo com os cursos disponíveis.</p><a class="btn btn-solid" href="/cursos">Ver o catálogo</a></div>
<div id="co-signin" hidden><h2>Identifique-se para continuar</h2><p>A matrícula fica vinculada à sua conta, onde você acompanha as aulas e baixa o certificado. Se já tem conta, é só entrar: seus dados são reaproveitados.</p>
<div class="actions-row"><a class="btn btn-solid" id="co-login" href="/entrar">Entrar</a><a class="btn btn-line" id="co-register" href="/cadastro">Criar conta</a></div>
<p class="hint">O curso escolhido e o cupom informado ficam guardados neste navegador até você voltar.</p></div>
<div id="co-enrolled" hidden><h2>Você já está matriculado</h2><p>Continue de onde parou na área do aluno.</p><a class="btn btn-solid" href="/aluno#cursos">Acessar curso</a></div>
<p class="who" id="co-who" hidden><span class="ok-dot" aria-hidden="true"></span><span>Identificação concluída: <strong id="co-who-name"></strong></span><button class="linklike" id="co-logout" type="button">Não é você? Sair</button></p>
<div id="co-method" class="pay-method" hidden><h2>Forma de pagamento</h2>
<p class="method-card"><span class="method-mark" aria-hidden="true">Pix</span><span><strong>Pix à vista</strong><br>Pagamento único, sem mensalidade e sem taxas. A matrícula é liberada assim que o banco confirma.</span></p></div>
<p class="hint" id="co-combo-note" hidden>O desconto do combo já está aplicado. Cupons valem para compras de um curso e não se acumulam com o combo.</p>
<form id="co-coupon" hidden novalidate><label for="coupon">Cupom de desconto <span class="hint">(opcional)</span></label>
<div class="coupon-row"><input id="coupon" name="coupon" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-describedby="coupon-msg"><button class="btn btn-line" type="submit">Aplicar</button></div>
<p id="coupon-msg" class="coupon-msg" role="status"></p></form>
<button class="btn btn-solid wide" id="co-pay" type="button" hidden>Gerar Pix</button>
<div id="co-pix" class="pix-box" hidden>
<div class="pix-qr"><img id="co-qr" alt="QR Code do Pix deste pedido" width="220" height="220"></div>
<div class="pix-info">
<p class="pix-amount" id="co-amount-pix"></p>
<p class="pix-expiry" id="co-expiry"></p>
<label for="co-code">Pix Copia e Cola</label>
<div class="coupon-row"><input id="co-code" readonly><button class="btn btn-line" id="co-copy" type="button">Copiar</button></div>
<p class="watch" id="co-watch"><span class="pulse" aria-hidden="true"></span>Aguardando a confirmação do banco. Esta página se atualiza sozinha.</p>
<p class="hint">Não é preciso enviar comprovante. Se fechar esta página, o mesmo Pix é retomado quando você voltar.</p>
<div class="actions-row"><button class="btn btn-line" id="co-check" type="button">Já paguei, consultar</button></div>
</div></div>
<div id="co-done" class="done-box" hidden><h2 tabindex="-1">Pagamento confirmado</h2><p id="co-done-text">Sua matrícula está liberada. O curso já aparece na área do aluno.</p><ul class="checklist" id="co-done-list" hidden></ul><a class="btn btn-solid" href="/aluno#cursos">Comece a aprender</a></div>
<div id="co-conflict" class="conflict-box" hidden><h2>Ajuste o seu pedido</h2><p id="co-conflict-text"></p><div class="actions-row"><a class="btn btn-solid" id="co-conflict-fix" href="/carrinho">Continuar sem esse curso</a><a class="btn btn-line" href="/carrinho">Voltar ao carrinho</a></div></div>
<div id="co-expired" hidden><h2>O código Pix venceu</h2><p>Nenhum valor foi cobrado. Gere um novo código para continuar.</p><button class="btn btn-solid" id="co-retry" type="button">Gerar novo Pix</button></div>
<p id="co-status" class="form-status" role="status" aria-live="polite"></p>
</div>
<aside class="order-summary" aria-labelledby="sum-title">
<div class="sum-cover" id="sum-cover" aria-hidden="true"></div>
<h2 id="sum-title">Resumo do pedido</h2>
<p class="sum-course" id="sum-course"></p>
<p class="sum-meta" id="sum-meta">Online · Certificado digital</p>
<ul class="sum-items" id="sum-items" hidden></ul>
<dl id="sum-lines"></dl>
<p class="sum-total"><span>Total</span><strong id="sum-total"></strong></p>
<p class="sum-save" id="sum-save" hidden></p>
<ul class="checklist small"><li>Pagamento único por Pix</li><li>Acesso liberado após a confirmação</li><li>Certificado com código de verificação</li></ul>
</aside>
</div></div></section>
""", ('catalogo-data.js', 'capas.js', 'nexo.js', 'checkout.js'))

# ---------- Página não encontrada (o Cloudflare Pages serve 404.html com status 404) ----------
page('404', 'Página não encontrada | NeXo Cursos', 'O endereço acessado não existe na NeXo Cursos.', '',
     f'''<div class="page-head"><div class="wrap"><h1>Página não encontrada</h1><p>O endereço pode ter mudado ou estar incompleto. Confira o link ou siga por um destes caminhos.</p>
<div class="actions-row"><a class="btn btn-solid" href="/cursos">Ver os cursos {ARROW}</a><a class="btn btn-line" href="/">Ir para o início</a><a class="btn btn-line" href="/aluno">Área do Aluno</a></div></div></div>
''')

# ---------- Indexação: robots.txt, sitemap.xml e cabeçalhos ----------
if PRODUCTION:
    urls = sorted(p for p, ok in GENERATED if ok)
    (OUT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
                                     ''.join(f'<url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n', encoding='utf-8')
    (OUT / 'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: /gestao\nDisallow: /aluno\nDisallow: /student\nDisallow: /api/\nDisallow: /checkout\n'
                                    'Disallow: /carrinho\nDisallow: /entrar\nDisallow: /cadastro\nDisallow: /descadastro\n'
                                    f'Sitemap: {SITE}/sitemap.xml\n', encoding='utf-8')
else:
    (OUT / 'robots.txt').write_text('# Homologação: nenhuma página deve ser indexada. A produção gera este arquivo com\n'
                                    '# scripts/build-public.py --producao --site <domínio>, com Allow e o sitemap.\n'
                                    'User-agent: *\nDisallow: /\n', encoding='utf-8')

# Única origem externa: o Cloudflare Web Analytics (prioridade 20), contagem de visitas sem cookies. O script vem de
# static.cloudflareinsights.com e as medições vão para cloudflareinsights.com (instalação no projeto do Pages) ou para
# o próprio endereço, em /cdn-cgi/rum (instalação automática do domínio).
CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self' https://static.cloudflareinsights.com; font-src 'self'; "
       "connect-src 'self' https://cloudflareinsights.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
NO_REFERRER = {'/entrar', '/cadastro', '/recuperar-senha', '/redefinir-senha', '/certificado', '/descadastro'}
rules = ['/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: strict-origin-when-cross-origin',
         '  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()', '  X-Frame-Options: DENY']
if not PRODUCTION:
    rules.append('  X-Robots-Tag: noindex, nofollow')
rules += ['', '/fonts/*', '  Cache-Control: public, max-age=31536000, immutable', '', '/assets/images/*', '  Cache-Control: public, max-age=31536000, immutable',
          '', '/nexo.css', '  Cache-Control: public, max-age=3600', '', '/nexo.js', '  Cache-Control: public, max-age=3600',
          '', '/catalogo-data.js', '  Cache-Control: public, max-age=3600']
if PRODUCTION:
    for p in ('/gestao', '/aluno', '/checkout', '/carrinho'):
        rules += ['', p, '  X-Robots-Tag: noindex, nofollow']
paths = sorted({p for p, _ in GENERATED} | {'/cursos/*'})
for p in paths:
    if p.startswith('/cursos/') and p != '/cursos/*':
        continue
    rules += ['', p, f'  Content-Security-Policy: {CSP}']
    if p in NO_REFERRER:
        rules.append('  Referrer-Policy: no-referrer')
    if PRODUCTION and p in NO_REFERRER | {'/404'}:
        rules.append('  X-Robots-Tag: noindex, nofollow')
(OUT / '_headers').write_text('\n'.join(rules) + '\n', encoding='utf-8')

# Produção em pasta própria: os arquivos estáticos que não são gerados (scripts, estilos, imagens, área do aluno,
# administração) são copiados de apps/public, sem sobrescrever as páginas geradas e sem os arquivos da homologação.
if PRODUCTION and OUT.resolve() != (ROOT / 'apps' / 'public').resolve():
    import shutil
    source = ROOT / 'apps' / 'public'
    for item in sorted(source.rglob('*')):
        rel = item.relative_to(source)
        if item.is_dir() or rel.parts[0] in STAGING_ONLY or (OUT / rel).exists():
            continue
        (OUT / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(item, OUT / rel)
    # Endereços de produção (prioridade 04): site e Área do Aluno no domínio, Administração em admin.<domínio>.
    from urllib.parse import urlparse
    host = urlparse(SITE).hostname or ''
    host = host[4:] if host.startswith('www.') else host
    router = (OUT / '_worker.js').read_text(encoding='utf-8')
    for old, new in (("const ENV='homologacao';", "const ENV='producao';"), ("const DOMAIN='nexocursos.net.br',", f"const DOMAIN='{host}',")):
        if old not in router:
            raise SystemExit('Roteador de produção sem o marcador: ' + old)
        router = router.replace(old, new, 1)
    (OUT / '_worker.js').write_text(router, encoding='utf-8')

# Versão de conteúdo nos estilos e scripts locais (?v= dez primeiros dígitos do SHA-256 do arquivo). O domínio do
# site guarda nexo.css, nexo.js e catalogo-data.js no cache da Cloudflare e do navegador por até 4 horas: sem a
# versão no endereço, uma página nova chegava com o estilo ou o catálogo da publicação anterior. Vale também para as
# páginas escritas à mão (Área do Aluno, Administração); rodar o build de novo só troca a versão.
ASSET_REF = re.compile(r'((?:src|href)="/)([A-Za-z0-9_./-]+\.(?:js|css))(?:\?v=[0-9a-f]{10})?"')


def stamp_assets(folder):
    versions = {}

    def version(rel):
        if rel not in versions:
            f = folder / rel
            versions[rel] = hashlib.sha256(f.read_bytes()).hexdigest()[:10] if f.is_file() else None
        return versions[rel]

    for html in sorted(folder.rglob('*.html')):
        text = html.read_text(encoding='utf-8')
        new = ASSET_REF.sub(lambda m: m.group(1) + m.group(2) + (('?v=' + version(m.group(2))) if version(m.group(2)) else '') + '"', text)
        if new != text:
            html.write_text(new, encoding='utf-8')


stamp_assets(OUT)
print('Páginas geradas em', OUT, '(produção)' if PRODUCTION else '(homologação, noindex)')
