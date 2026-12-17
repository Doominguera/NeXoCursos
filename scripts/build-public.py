"""Gera as páginas públicas estáticas da NeXo Cursos a partir de um molde comum.

Uso: python3 scripts/build-public.py
As páginas geradas são versionadas em apps/public; não há etapa de build no deploy.
"""
from pathlib import Path
from html import escape

OUT = Path(__file__).resolve().parent.parent / 'apps' / 'public'

LOGO = ('<svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><rect width="34" height="34" rx="8" fill="#143b63"/>'
        '<path d="M10 24V10l14 14V10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'
        '<circle cx="10" cy="10" r="3" fill="#18a9be"/><circle cx="24" cy="24" r="3" fill="#18a9be"/></svg>')

NAV = [('/cursos', 'Cursos'), ('/combos', 'Combos'), ('/faq', 'Perguntas frequentes'), ('/sobre', 'Sobre'), ('/entrar', 'Entrar')]

FAQ = [
    ('Quanto custam os cursos?',
     'R$ 19,90 por curso. Em combo, dois cursos saem por R$ 34,90 e três por R$ 44,90, à sua escolha. Esta versão do site é um ambiente de homologação: os pagamentos são simulados e nenhuma cobrança real é feita aqui.'),
    ('Que tipo de curso a NeXo oferece?',
     'Cursos livres, em português, com carga horária mínima de 80 horas cada, nas áreas de inteligência artificial, carreira e Excel.'),
    ('Como funciona a aprovação?',
     'A nota mínima é 7. Você tem três tentativas na avaliação e, se precisar, duas recuperações com dez questões cada. Se não atingir a nota nas recuperações, o curso recomeça do início, e o seu histórico de tentativas fica guardado.'),
    ('Como vou pagar?',
     'Por Pix. Cada compra gera uma cobrança própria, com QR Code e código copia e cola. A matrícula é liberada automaticamente quando o pagamento é confirmado pelo banco.'),
    ('O certificado tem validade?',
     'Ao concluir o curso, você recebe um certificado de curso livre com código único, que qualquer pessoa pode conferir na página de verificação. Cursos livres não conferem diploma e não equivalem a cursos de graduação ou técnicos regulados pelo MEC.'),
    ('Como peço ajuda?',
     'Alunos abrem um chamado pela área do aluno e acompanham as respostas no mesmo lugar.'),
    ('O que vocês fazem com os meus dados?',
     'Usamos apenas o necessário para a sua conta, matrícula, pagamento e certificado. A política de privacidade explica cada uso e como solicitar correção ou exclusão.'),
]


def head(title, description, path):
    return f'''<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#143b63">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="NeXo Cursos">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/bricolage-grotesque.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/source-sans-3.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/nexo.css">
</head>
<body>
<a class="skip" href="#conteudo">Ir para o conteúdo</a>
<div class="env" role="region" aria-label="Aviso de homologação"><div class="wrap"><strong>Ambiente de homologação.</strong> Pagamentos simulados: nenhuma cobrança real é feita neste site.</div></div>
<header class="site-header">
<div class="wrap">
<a class="brand" href="/">{LOGO}NeXo Cursos</a>
<nav class="nav" id="site-nav" aria-label="Principal">
<form class="nav-search" action="/cursos" role="search"><label class="sr-only" for="site-q">Pesquisar cursos</label><input id="site-q" name="q" type="search" placeholder="Pesquisar cursos" maxlength="80" autocomplete="off"></form>
{''.join(f'<a href="{h}"' + (' aria-current="page"' if h == path else '') + f'>{t}</a>' for h, t in NAV)}
</nav>
<div class="nav-end"><a class="cart-link" id="cart-link" href="/carrinho" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 7h12l-1.2 10.2a2 2 0 0 1-2 1.8H9.2a2 2 0 0 1-2-1.8L6 7Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 7a3 3 0 0 1 6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><span class="sr-only">Carrinho</span><span class="cart-count" id="cart-count">0</span></a><a class="btn btn-solid" href="/student">Área do aluno</a> <button class="btn btn-line menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button></div>
</div>
</header>
<main id="conteudo">
'''


CART_UI = '''<div class="cart-bar" id="cart-bar" role="region" aria-label="Carrinho de inscrição" hidden><div class="wrap">
<a class="cart-bar-info" href="/carrinho"><strong id="cart-bar-text"></strong><span id="cart-bar-save"></span></a>
<a class="btn btn-solid" id="cart-bar-go" href="/carrinho">Concluir inscrição</a></div></div>
<div class="cart-note" id="cart-note" role="status" aria-live="polite" hidden></div>
'''

FOOTER = f'''</main>
<footer class="site-footer">
<div class="wrap">
<div class="cols">
<div><a class="brand" href="/">{LOGO}NeXo Cursos</a><p>Cursos livres de inteligência artificial, carreira e Excel, em português.</p></div>
<div><h2>Cursos</h2><ul><li><a href="/cursos">Catálogo</a></li><li><a href="/combos">Monte seu combo</a></li><li><a href="/#como-funciona">Como funciona</a></li><li><a href="/certificado">Verificar certificado</a></li></ul></div>
<div><h2>Institucional</h2><ul><li><a href="/sobre">Sobre a NeXo</a></li><li><a href="/faq">Dúvidas</a></li><li><a href="/contato">Contato e suporte</a></li><li><a href="/privacidade">Privacidade</a></li><li><a href="/termos">Termos de uso</a></li></ul></div>
<div><h2>Equipe NeXo</h2><ul><li><a href="/gestao">Gestão</a></li><li><a href="/admin">Painel demonstrativo</a></li></ul></div>
</div>
<p class="legal">NeXo Cursos · Ambiente de homologação. Cursos livres não conferem diploma nem equivalem a cursos regulados pelo MEC.</p>
</div>
</footer>
'''


def page(name, title, description, path, body, scripts=('nexo.js',)):
    # Sem defer: os scripts ficam no fim do corpo e preenchem o catálogo antes da primeira pintura (evita CLS).
    # O carrinho entra em todas as páginas públicas, antes do nexo.js, que usa window.NEXO_CART.
    scripts = tuple(s for s in scripts if s != 'nexo.js' and s != 'carrinho.js')
    # O manifesto das imagens dos cursos acompanha capas.js sempre que a página mostra capas.
    if 'capas.js' in scripts:
        scripts = tuple(s for s in scripts if s != 'capas-imagens.js')
        scripts = scripts[:scripts.index('capas.js')] + ('capas-imagens.js',) + scripts[scripts.index('capas.js'):]
    order = [s for s in scripts if s in ('catalogo-data.js', 'capas-imagens.js', 'capas.js')] + ['carrinho.js', 'nexo.js'] + [s for s in scripts if s not in ('catalogo-data.js', 'capas-imagens.js', 'capas.js')]
    tags = ''.join(f'<script src="/{s}"></script>\n' for s in order)
    html = head(title, description, path) + body + FOOTER + CART_UI + tags + '</body>\n</html>\n'
    (OUT / f'{name}.html').write_text(html, encoding='utf-8')


def faq_items(items):
    return '\n'.join(f'<details><summary>{escape(q)}</summary><p>{escape(a)}</p></details>' for q, a in items)


FILTERS = '''<div class="filters">
<div><label for="search">Pesquisar curso</label><input id="search" type="search" autocomplete="off" placeholder="Ex.: tabela dinâmica, currículo"></div>
<div><label for="category">Área</label><select id="category"><option value="">Todas</option><option>Inteligência artificial</option><option>Carreira</option><option>Excel</option></select></div>
<div><label for="level">Nível</label><select id="level"><option value="">Todos</option><option>Iniciante</option><option>Intermediário</option><option>Avançado</option></select></div>
<div><label for="price">Preço e inscrição</label><select id="price"><option value="">Todos</option><option value="abertas">Inscrições abertas</option><option value="favoritos">Meus favoritos</option></select></div>
<div><label for="sort">Ordenar</label><select id="sort"><option value="">Destaques</option><option value="preco">Menor preço</option><option value="nome">Nome</option></select></div>
</div>
<p class="count" id="count" role="status"></p>
<p class="pedagogy-all" id="pedagogy-all" hidden>Programas em validação pedagógica: a carga horária mínima de 80 horas de cada curso é confirmada ao fim dessa validação.</p>
<div class="grid" id="courses"></div>
<div class="compare-tray" id="compare-tray" hidden><p id="compare-msg" role="status"></p><button class="btn btn-solid" id="compare-open" type="button">Comparar</button><button class="btn btn-line" id="compare-clear" type="button">Limpar</button></div>
<dialog id="compare-dialog" aria-labelledby="compare-title"><form method="dialog"><h2 id="compare-title">Comparar cursos</h2><div class="table-scroll"><table id="compare-table"></table></div><button class="btn btn-solid" type="submit">Fechar</button></form></dialog>'''

# Etapas da inscrição, iguais do carrinho à confirmação. Nas páginas de conta só aparecem quando há cursos escolhidos.
JOURNEY_STEPS = ['Escolha', 'Identificação', 'Pagamento', 'Confirmação']
def journey(current, hidden=False):
    items = ''.join(f'<li{" aria-current=\"step\"" if i == current else (" class=\"done\"" if i < current else "")}>{n}</li>'
                    for i, n in enumerate(JOURNEY_STEPS, 1))
    return f'<ol class="stepper journey" id="journey" aria-label="Etapas da inscrição"{" hidden" if hidden else ""}>{items}</ol>'

CATALOG_SCRIPTS = ('catalogo-data.js', 'capas.js', 'nexo.js')

# Página inicial ---------------------------------------------------------------
# Primeira dobra comercial: proposta, preço de entrada, o que está incluído e as três formas de levar os cursos.
# Os valores estáticos são os aprovados; carrinho.js reescreve [data-price], [data-per], [data-save] e [data-from]
# com as faixas publicadas na gestão, para a página nunca mostrar um preço diferente do checkout.
OFFER = '''<aside class="offer-panel" aria-labelledby="offer-title">
<h2 id="offer-title">Leve um, dois ou três cursos</h2>
<p class="offer-sub">Quanto mais cursos, menor o valor de cada um.</p>
<ul class="offer-rows">
<li data-mod="1"><span class="offer-n">1 curso</span><strong data-price>R$ 19,90</strong><span class="offer-d">Qualquer curso do catálogo</span></li>
<li data-mod="2"><span class="offer-n">2 cursos</span><strong data-price>R$ 34,90</strong><span class="offer-d" data-per>R$ 17,45 por curso</span><span class="offer-save" data-save>Economia de R$ 4,90</span></li>
<li data-mod="3" class="best"><span class="offer-flag">Melhor custo-benefício</span><span class="offer-n">3 cursos</span><strong data-price>R$ 44,90</strong><span class="offer-d" data-per>Aproximadamente R$ 14,97 por curso</span><span class="offer-save" data-save>Economia de R$ 14,80</span></li>
</ul>
<p class="offer-note">Combine cursos de áreas diferentes. Pagamento único via Pix, com a matrícula liberada na confirmação.</p>
<a class="btn btn-cyan wide" href="/combos#escolha">Escolher meus cursos</a>
</aside>'''

page('index', 'NeXo Cursos | Cursos online de IA, carreira e Excel a partir de R$ 19,90',
     'Cursos livres online de inteligência artificial, carreira e Excel, a partir de R$ 19,90. Monte um combo com até três cursos e pague com Pix.',
     '/', f'''<section class="hero hero-sale">
<div class="wrap">
<div class="hero-copy">
<h1>Seu próximo passo profissional começa aqui.</h1>
<p class="lead">Aprenda novas habilidades, desenvolva sua carreira e amplie suas oportunidades.</p>
<p class="from">Cursos a partir de <strong data-from>R$ 19,90</strong></p>
<ul class="hero-points">
<li>100% online</li>
<li>Cursos com carga horária mínima de 80 horas, após validação pedagógica</li>
<li>Aprendizagem no seu ritmo</li>
<li>Conhecimentos aplicáveis à rotina profissional</li>
<li>Combos personalizados</li>
</ul>
<div class="actions"><a class="btn btn-solid btn-lg" href="#catalogo">Conhecer os cursos</a><a class="btn btn-line btn-lg" href="/combos">Montar meu combo</a></div>
</div>
{OFFER}
</div>
</section>
<section class="section shelf-section" id="catalogo" aria-labelledby="catalogo-titulo">
<div class="wrap">
<div class="section-head"><div><h2 id="catalogo-titulo">Escolha seu curso</h2><p>Dez cursos em três áreas. Inscreva-se em um ou junte até três no mesmo pedido.</p></div>
<div class="area-tabs" role="group" aria-label="Mostrar cursos da área"><button type="button" class="chip" data-vitrine="" aria-pressed="true">Todas</button><button type="button" class="chip" data-vitrine="Inteligência artificial" aria-pressed="false">Inteligência artificial</button><button type="button" class="chip" data-vitrine="Carreira" aria-pressed="false">Carreira</button><button type="button" class="chip" data-vitrine="Excel" aria-pressed="false">Excel</button></div></div>
<div class="shelf" id="vitrine"></div>
<p class="pedagogy-all" id="vitrine-pedagogy">Programas em validação pedagógica: a carga horária mínima de 80 horas de cada curso é confirmada ao fim dessa validação.</p>
<p class="shelf-more"><a href="/cursos">Ver o catálogo completo, com busca, filtros e comparador</a></p>
</div>
</section>
<section class="section alt" aria-labelledby="t-presets">
<div class="wrap">
<div class="section-head"><div><h2 id="t-presets">Combos recomendados</h2><p>Três cursos que se completam, com o desconto do combo já aplicado.</p></div><a class="btn btn-line" href="/combos">Ver todos os combos</a></div>
<div class="presets" id="presets" data-limit="3"></div>
</div>
</section>
<section class="section" id="como-funciona" aria-labelledby="como-titulo">
<div class="wrap">
<div class="section-head"><h2 id="como-titulo">Como funciona</h2><p>Da escolha ao certificado, em quatro etapas.</p></div>
<ol class="steps four">
<li><h3>Escolha seus cursos</h3><p>Um curso ou um combo de até três, de qualquer área. Você vê o valor final antes de criar a conta.</p></li>
<li><h3>Crie sua conta</h3><p>Com e-mail e senha. Confirme o e-mail para liberar o pagamento.</p></li>
<li><h3>Pague com Pix</h3><p>Um único Pix para todo o pedido, com confirmação automática e todas as matrículas liberadas juntas.</p></li>
<li><h3>Estude e conclua</h3><p>No seu ritmo, com progresso salvo. Com nota 7 e as horas concluídas, você recebe o certificado.</p></li>
</ol>
</div>
</section>
<section class="section alt" aria-labelledby="regras-titulo">
<div class="wrap split">
<div><h2 id="regras-titulo">O que está incluído em cada curso</h2><p>As mesmas condições para todos os alunos, visíveis antes do pagamento.</p></div>
<dl class="facts">
<div><dt>80 h</dt><dd>Carga horária mínima, com atividades práticas, confirmada após a validação pedagógica.</dd></div>
<div><dt>Nota 7</dt><dd>Nota mínima na avaliação final, com três tentativas e duas recuperações.</dd></div>
<div><dt>Certificado</dt><dd>Digital, com código único que qualquer pessoa pode conferir no site.</dd></div>
<div><dt>Pix</dt><dd>Cobrança exclusiva do seu pedido e confirmação direta com o banco, sem envio de comprovante.</dd></div>
</dl>
</div>
</section>
<section class="section guide-wrap" aria-labelledby="guia-titulo">
<div class="wrap guide">
<div><h2 id="guia-titulo">Ainda não sabe por onde começar?</h2><p>Responda duas perguntas e veja o curso indicado para o seu momento. Nada é salvo ou enviado.</p></div>
<form id="guide" class="guide-form">
<fieldset><legend>O que você quer agora?</legend>
<label><input type="radio" name="goal" value="Inteligência artificial" required> Usar IA no meu trabalho</label>
<label><input type="radio" name="goal" value="Carreira"> Mudar ou crescer na carreira</label>
<label><input type="radio" name="goal" value="Excel"> Dominar planilhas</label>
</fieldset>
<fieldset><legend>Quanto você já sabe sobre isso?</legend>
<label><input type="radio" name="level" value="Iniciante" required> Estou começando</label>
<label><input type="radio" name="level" value="Intermediário"> Já uso no dia a dia</label>
<label><input type="radio" name="level" value="Avançado"> Quero ir além do que já faço</label>
</fieldset>
<button class="btn btn-solid" type="submit">Ver indicação</button>
<div id="guide-result" class="guide-result" aria-live="polite"></div>
</form>
</div>
</section>
<section class="section faq" aria-labelledby="faq-titulo">
<div class="wrap split">
<div><h2 id="faq-titulo">Perguntas frequentes</h2><p><a href="/faq">Ver todas as perguntas</a></p></div>
<div>{faq_items(FAQ[:4])}</div>
</div>
</section>
''', CATALOG_SCRIPTS + ('combos.js',))

# Catálogo -------------------------------------------------------------------
page('cursos', 'Catálogo de cursos | NeXo Cursos',
     'Pesquise os cursos livres da NeXo por área e nível: inteligência artificial, carreira e Excel.', '/cursos',
     f'''<div class="page-head"><div class="wrap"><h1>Catálogo de cursos</h1><p>Pesquise por tema ou filtre por área e nível. Todos os cursos têm no mínimo 80 horas.</p></div></div>
<section class="section open-offers" id="ofertas" aria-labelledby="ofertas-titulo" hidden><div class="wrap"><h2 id="ofertas-titulo">Matrículas abertas</h2><div class="grid" id="offer-list"></div></div></section>
<section class="section" aria-labelledby="lista"><div class="wrap"><h2 class="sr-only" id="lista">Lista de cursos</h2>{FILTERS}</div></section>
''', CATALOG_SCRIPTS)

# Monte seu combo e carrinho ------------------------------------------------
def modality(size, title, price, bullets, label, badge=''):
    items = ''.join(f'<li>{b}</li>' for b in bullets)
    flag = f'<p class="mod-flag">{badge}</p>' if badge else ''
    cls = ' best' if badge else ''
    return (f'<article class="mod{cls}" id="mod-{size}" data-mod="{size}" aria-labelledby="mod-{size}-t">{flag}<h3 id="mod-{size}-t">{title}</h3>'
            f'<p class="mod-price"><strong data-price>{price}</strong></p><ul class="checklist">{items}</ul>'
            f'<button class="btn {"btn-solid" if badge else "btn-line"} wide" type="button" data-target="{size}">{label}</button></article>')


MODALITIES = (modality(1, 'Individual', 'R$ 19,90', ['1 curso à escolha', 'Carga horária mínima de 80 horas', 'Acesso individual', 'Aprendizagem online'], 'Escolher meu curso')
              + modality(2, 'Combo Duplo', 'R$ 34,90', ['2 cursos à escolha', 'Carga horária mínima total de 160 horas', '<span data-per>R$ 17,45 por curso</span>', '<span data-save>Economia de R$ 4,90</span>'], 'Montar meu combo')
              + modality(3, 'Combo Triplo', 'R$ 44,90', ['3 cursos à escolha', 'Carga horária mínima total de 240 horas', '<span data-per>Aproximadamente R$ 14,97 por curso</span>', '<span data-save>Economia de R$ 14,80</span>'], 'Quero escolher meus 3 cursos', 'Melhor custo-benefício'))

page('combos', 'Monte seu combo | NeXo Cursos', 'Escolha 1, 2 ou 3 cursos livres da NeXo: R$ 19,90 cada, R$ 34,90 por dois e R$ 44,90 por três.', '/combos',
     f'''<section class="combo-hero"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Monte seu combo</p>
<h1>Monte seu combo</h1>
<p class="lead">Escolha de um a três cursos, de qualquer área. A partir de dois, o valor de cada curso cai, e o desconto entra sozinho no resumo.</p>
<div class="mods" aria-label="Modalidades">{MODALITIES}</div>
<p class="hint">Cargas horárias sujeitas à validação pedagógica de cada curso. Pagamento único via Pix, com certificado digital incluído.</p>
</div></section>
<section class="section" aria-labelledby="t-presets"><div class="wrap">
<div class="section-head"><h2 id="t-presets">Combos recomendados</h2><p>Sugestões prontas. Escolha uma e troque os cursos se quiser.</p></div>
<div class="presets" id="presets"></div>
</div></section>
<section class="section combo-build" id="escolha" aria-labelledby="escolha-title"><div class="wrap combo-grid">
<div>
<h2 id="escolha-title" tabindex="-1">Escolha seus cursos</h2>
<p class="muted" id="picker-hint">Selecione até três cursos. O resumo ao lado se atualiza a cada escolha.</p>
<div class="area-tabs" role="group" aria-label="Filtrar por área"><button type="button" class="chip" data-area="" aria-pressed="true">Todas</button><button type="button" class="chip" data-area="Inteligência artificial" aria-pressed="false">Inteligência artificial</button><button type="button" class="chip" data-area="Carreira" aria-pressed="false">Carreira</button><button type="button" class="chip" data-area="Excel" aria-pressed="false">Excel</button></div>
<p class="picker-count" id="picker-count" role="status">0 de 3 cursos escolhidos</p>
<ul class="picker" id="picker"></ul>
</div>
<aside class="combo-summary" id="combo-summary" aria-labelledby="summary-title" tabindex="-1"></aside>
</div></section>
''', CATALOG_SCRIPTS + ('combos.js',))

page('carrinho', 'Carrinho | NeXo Cursos', 'Resumo dos cursos escolhidos na NeXo, com o desconto do combo e o valor final no Pix.', '',
     f'''<section class="section cart-page"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Carrinho</p>
{journey(1)}
<h1>Carrinho</h1>
<div class="cart-grid">
<div class="cart-main" id="cart-summary" aria-live="polite"></div>
<section class="cart-more" aria-labelledby="t-more" hidden><h2 id="t-more">Complete o seu combo</h2><p class="muted">Cursos que combinam com a sua escolha. Nada é adicionado sem você clicar.</p><ul class="picker" id="cart-suggest"></ul>
<p><a href="/combos">Ver todos os cursos e combos</a></p></section>
</div>
</div></section>
''', CATALOG_SCRIPTS + ('combos.js',))

# Página do curso ------------------------------------------------------------
page('curso', 'Curso | NeXo Cursos', 'Página de inscrição do curso livre NeXo: programa, carga horária, certificado e investimento.', '',
     '''<div class="pending" id="course-page">
<p class="preview-banner" id="preview-banner" hidden>Pré-visualização da gestão: alterações ainda não publicadas.</p>
<section class="course-hero"><div class="wrap course-hero-grid">
<div>
<p class="crumbs"><a href="/cursos">Cursos</a> / <a id="course-cat" href="/cursos">Área</a></p>
<h1 id="course-title">Carregando curso</h1>
<p class="headline" id="course-headline"></p>
<p id="course-summary"></p>
<ul class="facts-row" id="course-hero-extra" aria-label="Resumo do curso">
<li><strong id="course-hours">80 horas</strong><span>carga horária</span></li>
<li><strong>Online</strong><span>no seu ritmo</span></li>
<li><strong id="course-level"></strong><span>nível</span></li>
<li><strong>Certificado</strong><span>curso livre, verificável</span></li>
</ul>
<p class="pedagogy-note" id="course-pedagogy">Programa e carga horária em validação pedagógica: o conteúdo pode ser ajustado antes da oferta definitiva.</p>
</div>
<aside class="buy-card" id="course-aside" aria-label="Inscrição">
<div class="aside-cover" id="course-cover"></div>
<div class="buy-body"><div id="course-price"></div><div id="course-cta" class="cta-slot"></div>
<p class="hint">Pagamento único via Pix. Acesso liberado assim que o pagamento é confirmado.</p>
<p class="area-line">Área: <span id="course-area"></span></p></div>
</aside>
</div></section>
<nav class="course-tabs" aria-label="Seções do curso"><div class="wrap"><a href="#aprender">O que você aprende</a><a href="#programa">Programa</a><a href="#publico">Para quem é</a><a href="#certificado">Certificado</a><a href="#investimento">Investimento</a><a href="#duvidas">Dúvidas</a></div></nav>
<section class="section" id="course-root"><div class="wrap course-sections">
<section id="aprender" aria-labelledby="t-aprender"><h2 id="t-aprender">O que você vai aprender</h2><ul class="checklist" id="course-practice"></ul></section>
<section id="programa" aria-labelledby="t-programa"><h2 id="t-programa">Conteúdo programático</h2><p class="muted" id="course-modules-total"></p><div class="modules" id="course-modules"></div>
<p class="note">Proposta de conteúdo em revisão pedagógica. Aulas, atividades e materiais finais são publicados com a versão do curso.</p></section>
<section id="publico" aria-labelledby="t-publico" class="two-col">
<div><h2 id="t-publico">Para quem é</h2><p id="course-audience"></p></div>
<div><h3>Antes de começar</h3><p id="course-requirements"></p><h3>Este curso não é para</h3><p id="course-notfor"></p></div></section>
<section id="certificado" aria-labelledby="t-cert" class="two-col">
<div><h2 id="t-cert">Certificado</h2>
<ul class="checklist"><li>Conclua toda a carga horária do curso</li><li>Alcance nota mínima 7 na avaliação final</li><li>Três tentativas regulares e duas recuperações de dez questões</li><li>Código único para consulta pública de autenticidade</li><li>Download em PDF na área do aluno</li></ul>
<p class="muted">Certificado de curso livre: não equivale a diploma nem a curso regulado pelo MEC.</p></div>
<figure class="cert-sample" aria-label="Exemplo de certificado de homologação"><div class="cert-paper">
<p class="cert-tag">Exemplo de homologação · sem validade</p><p class="cert-brand">NeXo Cursos</p><p class="cert-title">Certificado de conclusão</p>
<p class="cert-name">Nome do aluno</p><p class="cert-text">concluiu o curso livre com carga horária de 80 horas e aprovação na avaliação final.</p>
<p class="cert-code">Código de verificação: 0000-0000-0000</p></div><figcaption>Modelo ilustrativo. A assinatura institucional será incluída após o cadastro do CNPJ.</figcaption></figure>
</section>
<section id="investimento" aria-labelledby="t-invest" class="invest">
<div><h2 id="t-invest">Investimento</h2><div id="invest-price"></div><dl class="invest-lines" id="invest-lines"></dl><div id="invest-cta" class="cta-slot"></div></div>
<div><h3>Condições de acesso</h3><p id="invest-access"></p><ul class="checklist"><li>Pagamento único via Pix, sem mensalidade</li><li>Certificado digital incluído, sem taxa de emissão</li><li>Matrícula liberada automaticamente, sem envio de comprovante</li><li>Comece a estudar logo após a confirmação</li></ul></div>
</section>
<section id="duvidas" aria-labelledby="t-duvidas" class="faq"><h2 id="t-duvidas">Dúvidas sobre a inscrição</h2>
<details><summary>Como faço a inscrição?</summary><p>Clique em "Inscrever-se", entre ou crie a sua conta, confira o resumo do pedido e pague com o Pix gerado só para você. Se já tem conta, os seus dados são reaproveitados.</p></details>
<details><summary>Quais são as formas de pagamento?</summary><p>Pagamento único via Pix, à vista, sem mensalidade e sem taxas adicionais. Cupons válidos podem ser aplicados no pedido antes de gerar o Pix.</p></details>
<details><summary>Quanto tempo leva para liberar o acesso?</summary><p>A matrícula é liberada automaticamente assim que o banco confirma o Pix, normalmente em poucos instantes. A página do pedido se atualiza sozinha e mostra o botão para começar.</p></details>
<details><summary>O código Pix expira?</summary><p>Sim. O prazo aparece na tela do pedido. Se expirar antes do pagamento, gere um novo código sem custo; o pedido anterior não é cobrado.</p></details>
<details><summary>Como é contada a carga horária?</summary><p>São 80 horas por curso, distribuídas em módulos. O progresso é registrado na área do aluno, e a avaliação final libera quando toda a carga horária é cumprida.</p></details>
<details><summary>Como funcionam as avaliações?</summary><p>A avaliação final tem dez questões e nota mínima 7. Você tem três tentativas regulares.</p></details>
<details><summary>E se eu não atingir a nota?</summary><p>Depois das três tentativas, abrem-se duas recuperações. Sem aprovação nelas, o curso recomeça com progresso zerado, sem nova cobrança, e o seu histórico é preservado.</p></details>
<details><summary>Como recebo o certificado?</summary><p>Com a aprovação, o certificado de curso livre fica disponível em PDF na área do aluno, com código único para consulta pública de autenticidade. Ele está incluído no valor do curso: não há taxa de emissão.</p></details>
<details><summary>Posso cancelar e pedir reembolso?</summary><p>A política de cancelamento e reembolso está em aprovação e será publicada nos termos de uso antes da abertura das inscrições, respeitando o Código de Defesa do Consumidor.</p></details>
<details><summary>Como peço ajuda?</summary><p>Pela área do aluno, em Suporte. Antes da compra, use a página de contato.</p></details>
</section>
<section aria-labelledby="t-trilha" id="trilha-box"><h2 id="t-trilha">Trilha da área</h2><p class="muted" id="trail-note"></p><ol class="trail" id="trail"></ol></section>
<section aria-labelledby="t-rel"><h2 id="t-rel">Cursos relacionados</h2><ul class="related" id="related"></ul></section>
</div></section>
<div class="mobile-cta" id="mobile-cta"><div id="mobile-price"></div><div id="mobile-cta-action"></div></div>
</div>
''', CATALOG_SCRIPTS)

# Sobre ----------------------------------------------------------------------
page('sobre', 'Sobre | NeXo Cursos', 'Quem é a NeXo Cursos e como os cursos são construídos.', '/sobre',
     '''<div class="page-head"><div class="wrap"><h1>Sobre a NeXo Cursos</h1><p>Uma escola digital de cursos livres para quem quer aplicar o que aprende no trabalho.</p></div></div>
<section class="section"><div class="wrap prose">
<h2>O que fazemos</h2>
<p>A NeXo oferece cursos livres em português nas áreas de inteligência artificial, carreira e Excel. Cada curso combina aulas, atividades práticas e uma avaliação final, com carga mínima de 80 horas.</p>
<h2>Como construímos os cursos</h2>
<ul>
<li>Conteúdo próprio ou licenciado, com revisão pedagógica antes da publicação.</li>
<li>Regras de aprovação iguais para todos e visíveis desde a matrícula.</li>
<li>Progresso salvo automaticamente e histórico de tentativas preservado.</li>
<li>Certificados com código único, que podem ser conferidos publicamente e revogados se houver erro.</li>
</ul>
<h2>Em que fase estamos</h2>
<p>A plataforma está em homologação: as funcionalidades estão sendo testadas com dados fictícios, e os cursos ainda não estão à venda.</p>
</div></section>
''')

# Perguntas frequentes -------------------------------------------------------
page('faq', 'Perguntas frequentes | NeXo Cursos', 'Respostas sobre cursos, pagamento por Pix, avaliação, certificados e privacidade na NeXo Cursos.', '/faq',
     f'''<div class="page-head"><div class="wrap"><h1>Perguntas frequentes</h1><p>Se a sua dúvida não estiver aqui, veja como falar com a gente na página de <a href="/contato">contato</a>.</p></div></div>
<section class="section faq"><div class="wrap prose">{faq_items(FAQ)}</div></section>
''')

# Contato --------------------------------------------------------------------
page('contato', 'Contato e suporte | NeXo Cursos', 'Como falar com a NeXo Cursos e pedir suporte.', '',
     '''<div class="page-head"><div class="wrap"><h1>Contato e suporte</h1><p>Escolha o caminho conforme a sua situação.</p></div></div>
<section class="section"><div class="wrap split">
<div class="prose">
<h2>Já sou aluno</h2>
<p>Entre na área do aluno e abra um chamado na seção de atendimento. Você acompanha as respostas e o histórico da conversa no mesmo lugar.</p>
<p><a class="btn btn-solid" href="/student">Entrar na área do aluno</a></p>
</div>
<div class="prose">
<h2>Ainda não sou aluno</h2>
<p>O canal público de contato será divulgado aqui quando as matrículas forem abertas. Enquanto isso, as <a href="/faq">perguntas frequentes</a> reúnem as principais informações sobre cursos, pagamento e certificados.</p>
<h2>Conferir um certificado</h2>
<p>Use o código impresso no certificado na <a href="/certificado">página de verificação</a>.</p>
</div>
</div></section>
''')

# Privacidade ----------------------------------------------------------------
page('privacidade', 'Política de privacidade | NeXo Cursos', 'Como a NeXo Cursos trata dados pessoais, em conformidade com a LGPD.', '',
     '''<div class="page-head"><div class="wrap"><h1>Política de privacidade</h1><p>Como tratamos os seus dados pessoais, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p></div></div>
<section class="section"><div class="wrap prose">
<p class="note">Minuta para homologação, sujeita à revisão jurídica. Os dados do controlador e do encarregado serão incluídos antes da abertura das matrículas.</p>
<h2>Quais dados usamos</h2>
<ul>
<li><strong>Conta:</strong> nome, e-mail e credenciais de acesso.</li>
<li><strong>Estudos:</strong> matrículas, progresso, tentativas, notas e certificados.</li>
<li><strong>Pagamentos:</strong> identificação do pedido e situação do Pix. Não recebemos dados bancários completos.</li>
<li><strong>Atendimento:</strong> mensagens que você envia nos chamados.</li>
</ul>
<h2>Para que usamos</h2>
<p>Para criar e proteger a sua conta, liberar e acompanhar matrículas, confirmar pagamentos, emitir certificados e responder às suas solicitações. Avisos de comunicação são enviados conforme as preferências que você define na área do aluno.</p>
<h2>Cookies e armazenamento</h2>
<p>Usamos apenas um cookie essencial de sessão, necessário para manter você conectado. O site não usa cookies de publicidade nem ferramentas de rastreamento, e as fontes são carregadas do nosso próprio servidor.</p>
<h2>Com quem compartilhamos</h2>
<p>Com o provedor de pagamento, para gerar e confirmar o Pix, e com a infraestrutura que hospeda a plataforma. Não vendemos dados pessoais.</p>
<h2>Seus direitos</h2>
<p>Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados, e revogar consentimentos. Registros obrigatórios, como os de pagamento e de certificados emitidos, são mantidos pelo prazo exigido em lei.</p>
</div></section>
''')

# Termos ---------------------------------------------------------------------
page('termos', 'Termos de uso | NeXo Cursos', 'Condições de uso da plataforma NeXo Cursos.', '',
     '''<div class="page-head"><div class="wrap"><h1>Termos de uso</h1><p>Condições para usar a plataforma e os cursos da NeXo.</p></div></div>
<section class="section"><div class="wrap prose">
<p class="note">Minuta para homologação, sujeita à revisão jurídica. A identificação da empresa responsável será incluída antes da abertura das matrículas.</p>
<h2>Natureza dos cursos</h2>
<p>Os cursos da NeXo são cursos livres. Eles não conferem diploma e não equivalem a cursos de graduação, pós-graduação ou técnicos regulados pelo MEC.</p>
<h2>Conta e acesso</h2>
<p>A conta é pessoal e intransferível. O acesso ao curso é liberado após a confirmação do pagamento e vale para o titular da matrícula.</p>
<h2>Aprovação e certificado</h2>
<p>Para obter o certificado é preciso cumprir a carga horária do curso e alcançar nota mínima 7, com até três tentativas regulares e duas recuperações. Sem aprovação nas recuperações, o curso recomeça com progresso zerado, preservando o histórico. Certificados emitidos por erro ou fraude podem ser revogados.</p>
<h2>Pagamento</h2>
<p>O pagamento é feito por Pix, com cobrança individual e prazo de validade. Pedidos não pagos no prazo expiram sem custo.</p>
<h2>Direitos autorais</h2>
<p>O conteúdo dos cursos é protegido. É proibido copiar, redistribuir ou revender aulas e materiais.</p>
</div></section>
''')


# Conta: cadastro, entrada, recuperação e confirmação -------------------------
AUTH_SCRIPTS = ('capas.js', 'nexo.js', 'conta.js')

# Resumo do pedido nas páginas de conta: o visitante vê o que escolheu e o valor antes de se identificar.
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

auth_page('cadastro', 'Criar conta', 'Crie sua conta de aluno na NeXo Cursos para estudar e emitir certificados.', 'Criar conta',
  'Leva menos de um minuto. Depois, confirme o e-mail para ativar o acesso.',
  '<form id="register-form" data-action="register" novalidate>' +
  field('name', 'Nome', auto='name', extra='maxlength="80"') +
  field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
  password_field('password', 'Senha', 'new-password', PASSWORD_HINT) +
  '<div class="field check"><input id="acceptTerms" name="acceptTerms" type="checkbox" required aria-describedby="acceptTerms-error">'
  '<label for="acceptTerms">Li e aceito os <a href="/termos">termos de uso</a> e a <a href="/privacidade">política de privacidade</a>.</label>'
  '<span class="field-error" id="acceptTerms-error"></span></div>'
  '<button class="btn btn-solid wide" type="submit">Criar conta</button></form>'
  '<p class="switch">Já tem conta? <a href="/entrar">Entrar</a></p>', BENEFITS)

auth_page('entrar', 'Entrar', 'Entre na sua conta de aluno da NeXo Cursos.', 'Entrar',
  'Use o e-mail e a senha da sua conta.',
  '<form id="login-form" data-action="login" novalidate>' +
  field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
  password_field('password', 'Senha', 'current-password') +
  '<p class="inline-link"><a href="/recuperar-senha">Esqueci a senha</a></p>'
  '<button class="btn btn-solid wide" type="submit">Entrar</button></form>'
  '<button class="btn btn-line wide" id="resend" type="button" hidden>Reenviar link de confirmação</button>'
  '<p class="switch">Ainda não tem conta? <a href="/cadastro">Criar conta</a></p>'
  '<p class="switch">Recebeu um convite da equipe? <a href="/student">Entrar com convite</a></p>', BENEFITS)

auth_page('recuperar-senha', 'Recuperar acesso', 'Peça um link para redefinir a senha da sua conta.', 'Recuperar acesso',
  'Informe o e-mail da conta. Se ele estiver cadastrado, enviaremos um link para criar uma nova senha.',
  '<form id="forgot-form" data-action="forgot" novalidate>' +
  field('email', 'E-mail', 'email', 'email', extra='maxlength="254"') +
  '<button class="btn btn-solid wide" type="submit">Enviar link</button></form>'
  '<p class="switch"><a href="/entrar">Voltar para entrar</a></p>',
  '<h2>Como funciona</h2><p>O link vale por 30 minutos e só pode ser usado uma vez. Ao criar a nova senha, as sessões abertas em outros aparelhos são encerradas.</p>')

auth_page('redefinir-senha', 'Nova senha', 'Crie uma nova senha para a sua conta de aluno na NeXo Cursos.', 'Criar nova senha',
  'Escolha uma senha que você não use em outros sites.',
  '<form id="reset-form" data-action="reset" novalidate>' +
  password_field('password', 'Nova senha', 'new-password', PASSWORD_HINT) +
  password_field('confirm', 'Repita a nova senha', 'new-password') +
  '<button class="btn btn-solid wide" type="submit">Salvar nova senha</button></form>',
  '<h2>Depois de salvar</h2><p>Você entra com a nova senha. Por segurança, as sessões abertas em outros aparelhos são encerradas.</p>')

auth_page('confirmar-email', 'Confirmar e-mail', 'Confirmação do e-mail da conta NeXo Cursos.', 'Confirmar e-mail',
  'Estamos conferindo o seu link.',
  '<div id="verify-box" data-action="verify"><a class="btn btn-solid wide" id="verify-next" href="/entrar" hidden>Entrar</a></div>',
  '<h2>Não recebeu ou expirou?</h2><p>Na página de entrada, informe e-mail e senha e use "Reenviar link de confirmação".</p>')

# Checkout ----------------------------------------------------------------------
page('checkout', 'Matrícula | NeXo Cursos', 'Identificação, pagamento por Pix e confirmação da matrícula na NeXo Cursos.', '',
     """<section class="section checkout-page"><div class="wrap">
<p class="crumbs"><a href="/cursos">Cursos</a> / Matrícula</p>
<h1>Matrícula</h1>
<ol class="stepper" aria-label="Etapas da matrícula"><li class="done" id="step-choose"><a href="/carrinho">Escolha</a></li><li id="step-id" aria-current="step">Identificação</li><li id="step-pay">Pagamento</li><li id="step-done">Confirmação</li></ol>
<p class="sim-banner" id="sim-banner" hidden>Pagamento simulado de homologação. Nenhum valor é cobrado e o código Pix não funciona em bancos.</p>
<div class="checkout-grid">
<div class="checkout-main">
<div id="co-loading" class="skeleton" aria-hidden="true"><span></span><span></span><span></span></div>
<div id="co-empty" hidden><h2>Inscrições ainda não abertas</h2><p>As inscrições deste curso ainda não estão abertas. Veja o catálogo e monte seu combo com os cursos disponíveis.</p><a class="btn btn-solid" href="/cursos">Ver o catálogo</a></div>
<div id="co-signin" hidden><h2>Identifique-se para continuar</h2><p>A matrícula fica vinculada à sua conta, onde você acompanha as aulas e baixa o certificado. Se já tem conta, é só entrar: seus dados são reaproveitados.</p>
<div class="actions-row"><a class="btn btn-solid" id="co-login" href="/entrar">Entrar</a><a class="btn btn-line" id="co-register" href="/cadastro">Criar conta</a></div>
<p class="hint">O curso escolhido e o cupom informado ficam guardados neste navegador até você voltar.</p></div>
<div id="co-enrolled" hidden><h2>Você já está matriculado</h2><p>Continue de onde parou na área do aluno.</p><a class="btn btn-solid" href="/student#cursos">Ir para meus cursos</a></div>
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
<p class="hint" id="co-sim-note" hidden>Homologação: o pagamento simulado é aprovado pela equipe na gestão. Quando isso acontecer, esta página avança sozinha.</p>
<p class="hint">Não é preciso enviar comprovante. Se fechar esta página, o mesmo Pix é retomado quando você voltar.</p>
<div class="actions-row"><button class="btn btn-line" id="co-check" type="button">Já paguei, consultar</button></div>
</div></div>
<div id="co-done" class="done-box" hidden><h2 tabindex="-1">Pagamento confirmado</h2><p id="co-done-text">Sua matrícula está liberada. O curso já aparece na área do aluno.</p><ul class="checklist" id="co-done-list" hidden></ul><a class="btn btn-solid" href="/student#cursos">Começar a estudar</a></div>
<div id="co-conflict" class="conflict-box" hidden><h2>Ajuste o seu pedido</h2><p id="co-conflict-text"></p><div class="actions-row"><a class="btn btn-solid" id="co-conflict-fix" href="/carrinho">Continuar sem esse curso</a><a class="btn btn-line" href="/carrinho">Voltar ao carrinho</a></div></div>
<div id="co-expired" hidden><h2>O código Pix venceu</h2><p>Nenhum valor foi cobrado. Gere um novo código para continuar.</p><button class="btn btn-solid" id="co-retry" type="button">Gerar novo Pix</button></div>
<p id="co-status" class="form-status" role="status" aria-live="polite"></p>
</div>
<aside class="order-summary" aria-labelledby="sum-title">
<div class="sum-cover" id="sum-cover" aria-hidden="true"></div>
<h2 id="sum-title">Resumo do pedido</h2>
<p class="sum-course" id="sum-course"></p>
<p class="sum-meta" id="sum-meta">80 horas · Online · Certificado de curso livre</p>
<ul class="sum-items" id="sum-items" hidden></ul>
<dl id="sum-lines"></dl>
<p class="sum-total"><span>Total</span><strong id="sum-total"></strong></p>
<p class="sum-save" id="sum-save" hidden></p>
<ul class="checklist small"><li>Pagamento único por Pix</li><li>Acesso liberado após a confirmação</li><li>Certificado com código de verificação</li></ul>
</aside>
</div></div></section>
""", ('catalogo-data.js', 'capas.js', 'nexo.js', 'checkout.js'))

# Acesso do proprietário à homologação -------------------------------------------
page('acesso-homologacao', 'Acesso à homologação | NeXo Cursos', 'Gere no seu navegador o código de acesso administrativo da homologação.', '',
     """<section class="auth"><div class="wrap auth-grid">
<div class="auth-card">
<h1>Acesso à homologação</h1>
<p class="lead">Para o proprietário entrar na gestão pela primeira vez, sem depender de outro administrador.</p>
<ol class="access-steps">
<li><button class="btn btn-solid" id="gen" type="button">Gerar código de acesso</button></li>
<li>Copie o <strong>resumo</strong> e cole no campo do workflow
<a href="https://github.com/Doominguera/NeXoCursos/actions/workflows/qa-access.yml" rel="noopener" target="_blank">Acesso do proprietário à homologação</a>
(botão "Run workflow"). Deixe marcada a opção de preparar os dados demonstrativos.</li>
<li>Quando o workflow terminar (cerca de 1 minuto), abra a <a href="/gestao">gestão</a> e cole o <strong>código</strong> em "Convite descartável".</li>
</ol>
<div id="result" hidden>
<div class="field"><label for="hash">Resumo para o GitHub (pode ser compartilhado)</label><div class="coupon-row"><input id="hash" readonly><button class="btn btn-line" type="button" data-copy="hash">Copiar</button></div></div>
<div class="field"><label for="code">Código para a gestão (guarde só para você)</label><div class="coupon-row"><input id="code" readonly><button class="btn btn-line" type="button" data-copy="code">Copiar</button></div></div>
<p class="hint">O código é gerado neste aparelho e não é enviado a lugar nenhum. Ele vale uma única entrada, por até 60 minutos depois do workflow. A sessão da gestão dura 15 minutos; para entrar de novo, gere outro código.</p>
</div>
</div>
<aside class="auth-aside" aria-label="O que fica disponível">
<h2>Depois de entrar</h2>
<ul class="checklist">
<li>Curso demonstrativo publicado, com oferta de R$ 19,90 simulada e cupom HOMOLOGA10</li>
<li>Três alunos fictícios: matriculado, em andamento e com curso concluído</li>
<li>Em "Alunos", use "Emitir convite" para entrar como qualquer um deles na área do aluno</li>
<li>Nenhum valor real é cobrado e nenhum e-mail sai do sistema</li>
</ul>
</aside>
</div></section>
""", ('nexo.js', 'acesso.js'))

# Página não encontrada (o Cloudflare Pages serve 404.html com status 404) ---------
page('404', 'Página não encontrada | NeXo Cursos', 'O endereço acessado não existe na NeXo Cursos.', '',
     '''<div class="page-head"><div class="wrap"><h1>Página não encontrada</h1><p>O endereço pode ter mudado ou estar incompleto. Confira o link ou siga por um destes caminhos.</p>
<div class="actions-row"><a class="btn btn-solid" href="/cursos">Ver o catálogo</a><a class="btn btn-line" href="/">Ir para o início</a><a class="btn btn-line" href="/student">Área do aluno</a></div></div></div>
''')

print('Páginas geradas em', OUT)
