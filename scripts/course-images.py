#!/usr/bin/env python3
"""Gera as capas e thumbnails dos cursos a partir do pacote de artes enviado pela NeXo.

Uso: python3 scripts/course-images.py <pasta-do-pacote-extraido>

Para cada curso: capa e thumbnail em WebP 1280x720 (até ~200 KB) e 640x360, em
apps/public/assets/images/courses/<slug>/, e o manifesto apps/public/capas-imagens.js
com endereços versionados pelo conteúdo (o cache longo nunca serve uma arte antiga).
Opções extras do pacote (por exemplo, uma segunda thumbnail) vão para design/cursos/alternativas/,
fora da pasta publicada. Os originais em alta resolução não entram no repositório.
Depois, rode scripts/course-posters.py para refazer os pôsteres verticais a partir das novas artes.
"""
import hashlib, json, re, sys, unicodedata
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'apps/public/assets/images/courses'
ALT = ROOT / 'design/cursos/alternativas'
MANIFEST = ROOT / 'apps/public/capas-imagens.js'
LIMIT = 200 * 1024

# Pasta numerada do pacote -> slug do curso, texto alternativo da capa e da thumbnail, e a thumbnail escolhida.
COURSES = {
    '01': ('ia-do-zero-na-pratica', 'profissional sorri ao tocar uma interface digital de inteligência artificial',
           'Seu futuro com IA: jovem observa a cidade ao pôr do sol sob traços de luz', 'THUMBNAIL'),
    '02': ('automacoes-sem-codigo', 'profissional monta blocos luminosos que formam um fluxo automatizado',
           'Chega de repetição: envelopes seguem sozinhos por um fluxo até a confirmação', 'THUMBNAIL -'),
    '03': ('assistente-de-trabalho', 'profissional trabalha ao lado de uma assistente virtual feita de luz',
           'Seu assistente de IA: profissional apresenta o ícone de um assistente virtual', 'THUMBNAIL'),
    '04': ('rota-de-transicao-de-carreira', 'profissional caminha por uma passarela ao nascer do sol, rumo a uma nova carreira',
           'Quer mudar de área? Profissional segue confiante, de pasta na mão', 'THUMBNAIL'),
    '05': ('curriculo-linkedin-entrevistas-ia', 'profissional prepara o currículo no notebook, com anotações sobre a mesa',
           'Domine a entrevista: candidato conversa com confiança durante uma entrevista', 'THUMBNAIL'),
    '06': ('promocao-e-comunicacao-executiva', 'executiva apresenta resultados para a equipe em uma sala de reunião',
           'Seu próximo nível: executivo sobe a escada de um escritório', 'THUMBNAIL'),
    '07': ('de-clt-a-prestador-de-servicos', 'profissional trabalha por conta própria em seu escritório, diante da janela',
           'Sua experiência tem valor: transforme conhecimento em serviços', 'THUMBNAIL'),
    '08': ('excel-basico', 'profissional organiza o orçamento da casa em uma planilha no notebook',
           'Aprenda sem medo: Excel Básico na prática, com uma planilha no tablet', 'THUMBNAIL'),
    '09': ('excel-intermediario', 'analista cruza duas tabelas com a função PROCX no Excel',
           'Analise como um profissional: Excel Intermediário', 'THUMBNAIL'),
    '10': ('excel-avancado', 'analista acompanha painéis e automações do Excel em vários monitores',
           'Torne-se um especialista: Excel Avançado na prática', 'THUMBNAIL'),
}


def plain(text):
    return unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()


def fit(image, width, height):
    """Redimensiona para 16:9 exato; se a origem foge alguns pixels da proporção, corta pelo centro."""
    image = image.convert('RGB')
    w, h = image.size
    target = width / height
    if abs(w / h - target) > 1e-3:
        if w / h > target:
            nw = round(h * target); image = image.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
        else:
            nh = round(w / target); image = image.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    out = image.resize((width, height), Image.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=0.6, percent=35, threshold=2))


def save(image, path, start=86, floor=62, limit=LIMIT):
    """WebP com a maior qualidade que caiba no limite de peso."""
    path.parent.mkdir(parents=True, exist_ok=True)
    quality = start
    while True:
        image.save(path, 'WEBP', quality=quality, method=6)
        if path.stat().st_size <= limit or quality <= floor:
            return quality
        quality -= 4


def main(src):
    src = Path(src)
    manifest, report = {}, []
    for folder in sorted(p for p in src.iterdir() if p.is_dir()):
        number = folder.name[:2]
        if number not in COURSES:
            continue
        slug, cover_alt, thumb_alt, _ = COURSES[number]
        files = sorted(p for p in folder.iterdir() if p.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp'))
        covers = [p for p in files if plain(p.name).startswith('capa')]
        thumbs = [p for p in files if plain(p.name).startswith('thumbnail')]
        # A escolhida é a "THUMBNAIL - ..." (sem número); as numeradas ficam como alternativas.
        chosen = next((p for p in thumbs if not re.match(r'thumbnail\s*\d', plain(p.name))), thumbs[0] if thumbs else None)
        entry = {}
        for kind, source, alt in (('cover', covers[0] if covers else None, cover_alt), ('thumbnail', chosen, thumb_alt)):
            if not source:
                report.append(f'{slug}: {kind} ausente no pacote; mantida a ilustração atual')
                continue
            with Image.open(source) as original:
                big, small = fit(original, 1280, 720), fit(original, 640, 360)
            target = OUT / slug
            q1 = save(big, target / f'{kind}.webp')
            q2 = save(small, target / f'{kind}-640.webp', start=82, limit=70 * 1024)
            digest = hashlib.sha256((target / f'{kind}.webp').read_bytes() + (target / f'{kind}-640.webp').read_bytes()).hexdigest()[:10]
            base = f'/assets/images/courses/{slug}/{kind}'
            entry[kind] = {'src': f'{base}.webp?v={digest}', 'small': f'{base}-640.webp?v={digest}', 'alt': alt}
            report.append(f'{slug}: {kind} <- {source.name} | 1280x720 q{q1} {(target / f"{kind}.webp").stat().st_size // 1024} KB, '
                          f'640x360 q{q2} {(target / f"{kind}-640.webp").stat().st_size // 1024} KB')
        for extra in (p for p in thumbs if p != chosen):
            with Image.open(extra) as original:
                n = re.search(r'thumbnail\s*(\d+)', plain(extra.name))
                name = f'thumbnail-{n.group(1) if n else "extra"}.webp'
                save(fit(original, 1280, 720), ALT / slug / name)
            report.append(f'{slug}: alternativa guardada fora do site -> design/cursos/alternativas/{slug}/{name} ({extra.name})')
        if entry:
            manifest[slug] = entry
    MANIFEST.write_text(
        '// Gerado por scripts/course-images.py: não edite à mão.\n'
        '// Capas (cartões, carrinho, combos) e thumbnails (cartão de inscrição da página do curso), em WebP 1280 e 640 px.\n'
        'window.NEXO_COURSE_IMAGES = Object.freeze(' + json.dumps(manifest, ensure_ascii=False, indent=1) + ');\n', encoding='utf-8')
    print('\n'.join(report))
    print(f'{len(manifest)} cursos no manifesto')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
