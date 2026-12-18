"""Pôsteres verticais (2:3) dos cursos para a Área do Aluno e a Administração.

Recorta, de cada arte oficial (capa ou miniatura 1280x720), o lado da foto, sem o texto da arte,
grava poster.webp (480x720) e poster-320.webp (320x480) na pasta do curso e acrescenta o pôster,
com endereço versionado pelo conteúdo, ao manifesto apps/public/capas-imagens.js.
Uso: python3 scripts/course-posters.py
"""
import hashlib, json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / 'apps/public/assets/images/courses'
MANIFEST = ROOT / 'apps/public/capas-imagens.js'
HEAD = 'window.NEXO_COURSE_IMAGES = Object.freeze('
# curso: (arte de origem, lado da foto, deslocamento em px a partir da borda)
SPEC = {
    'assistente-de-trabalho': ('thumbnail', 'right', 0),
    'automacoes-sem-codigo': ('cover', 'left', 40),
    'curriculo-linkedin-entrevistas-ia': ('cover', 'right', 0),
    'de-clt-a-prestador-de-servicos': ('thumbnail', 'left', 60),
    'excel-avancado': ('thumbnail', 'right', 20),
    'excel-basico': ('cover', 'right', 0),
    'excel-intermediario': ('cover', 'right', 60),
    'ia-do-zero-na-pratica': ('cover', 'right', 0),
    'promocao-e-comunicacao-executiva': ('cover', 'left', 40),
    'rota-de-transicao-de-carreira': ('thumbnail', 'left', 80),
}


def main():
    text = MANIFEST.read_text(encoding='utf-8')
    manifest = json.loads(text[text.index(HEAD) + len(HEAD):text.rindex(');')])
    for slug, (src, side, offset) in SPEC.items():
        art = Image.open(BASE / slug / f'{src}.webp').convert('RGB')
        width, height = art.size
        poster_width = round(height * 2 / 3)
        x0 = width - poster_width - offset if side == 'right' else offset
        poster = art.crop((x0, 0, x0 + poster_width, height)).resize((480, 720), Image.LANCZOS)
        poster.save(BASE / slug / 'poster.webp', 'WEBP', quality=80, method=6)
        poster.resize((320, 480), Image.LANCZOS).save(BASE / slug / 'poster-320.webp', 'WEBP', quality=78, method=6)
        digest = hashlib.sha256((BASE / slug / 'poster.webp').read_bytes() + (BASE / slug / 'poster-320.webp').read_bytes()).hexdigest()[:10]
        base = f'/assets/images/courses/{slug}/poster'
        manifest[slug]['poster'] = {'src': f'{base}.webp?v={digest}', 'small': f'{base}-320.webp?v={digest}', 'alt': manifest[slug][src]['alt']}
        print(slug, 'ok')
    MANIFEST.write_text(
        '// Gerado por scripts/course-images.py (capas e thumbnails) e scripts/course-posters.py (pôsteres): não edite à mão.\n'
        '// Capas (cartões, carrinho, combos), thumbnails (cartão de inscrição da página do curso), em WebP 1280 e 640 px,\n'
        '// e pôsteres verticais 2:3 (Área do Aluno e Administração), em WebP 480x720 e 320x480.\n'
        + HEAD + json.dumps(manifest, ensure_ascii=False, indent=1) + ');\n', encoding='utf-8')


if __name__ == '__main__':
    main()
