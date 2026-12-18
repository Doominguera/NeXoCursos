"""Sincroniza a prévia das avaliações de exemplo (somente homologação) a partir de uma pasta com
avaliacoes.json e retratos/.

Uso:
  python3 scripts/avaliacoes-exemplo.py PASTA            confere e grava em data/avaliacoes-exemplo (arquivo interno, fora do site)
  python3 scripts/avaliacoes-exemplo.py PASTA --conferir só confere e mostra o resumo, sem gravar

O arquivo de origem tem cursos[].avaliacoes[]; o campo id é o identificador estável. Uma nova execução regrava a
mesma prévia (nada é duplicado) e remove retratos que saíram da origem. Divergências de curso, de id, de foto ou
entre os totais declarados na origem e as notas individuais interrompem a sincronização. As médias exibidas no site
são sempre calculadas pelas notas; os totais da origem servem só para esta conferência.
Nada vai para o banco: os exemplos ficam em arquivos separados, fora da produção.
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / 'data' / 'avaliacoes-exemplo'
FIELDS = ('id', 'curso_slug', 'nome', 'idade', 'cidade', 'uf', 'nota', 'comentario', 'foto')
ID = re.compile(r'[a-z0-9][a-z0-9_-]{2,79}')


def catalog():
    """Slug e título dos cursos do catálogo (a mesma fonte das páginas públicas)."""
    out = subprocess.run(['node', '-e', 'globalThis.window = {}; require(process.argv[1]); '
                          'console.log(JSON.stringify(window.NEXO_CATALOG.map(c => [c.slug, c.title])))',
                          str(ROOT / 'apps' / 'public' / 'catalogo-data.js')], capture_output=True, text=True, check=True).stdout
    return dict(json.loads(out))


def same(declared, computed):
    """A origem informa a média com duas casas; a conferência compara com a média das notas, arredondada."""
    return isinstance(declared, (int, float)) and abs(declared - computed) <= 0.005 + 1e-9


def check(source):
    """Devolve (dados normalizados, retratos por id, divergências)."""
    issues, notices, seen, photos, courses = [], [], set(), {}, []
    raw = json.loads((source / 'avaliacoes.json').read_text(encoding='utf8'))
    titles = catalog()
    groups = raw.get('cursos') if isinstance(raw, dict) else None
    if not isinstance(groups, list):
        return None, {}, ['avaliacoes.json sem a lista cursos[]']
    for group in groups:
        slug = group.get('slug') or group.get('curso_slug')
        if slug not in titles:
            issues.append(f'curso fora do catálogo: {slug}')
            continue
        items = []
        for r in group.get('avaliacoes') or []:
            rid = str(r.get('id', ''))
            if any(r.get(k) in (None, '') for k in FIELDS):
                issues.append(f'{rid or "(sem id)"}: campo obrigatório ausente')
                continue
            if not ID.fullmatch(rid) or rid in seen:
                issues.append(f'id inválido ou repetido: {rid}')
                continue
            seen.add(rid)
            if r['curso_slug'] != slug:
                issues.append(f'{rid}: curso_slug {r["curso_slug"]} diverge do grupo {slug}')
                continue
            if not (isinstance(r['nota'], int) and 1 <= r['nota'] <= 5 and isinstance(r['idade'], int) and 18 <= r['idade'] <= 110
                    and re.fullmatch(r'[A-Z]{2}', str(r['uf']))):
                issues.append(f'{rid}: nota, idade ou UF inválida')
                continue
            if any(r.get(k, raw.get(k)) is not v for k, v in (('simulada', True), ('foto_sintetica', True))) or r.get('ambiente', raw.get('ambiente')) != 'homologacao':
                issues.append(f'{rid}: precisa manter simulada = true, ambiente = "homologacao" e foto_sintetica = true')
                continue
            photo = (source / str(r['foto'])).resolve()
            if source.resolve() not in photo.parents or not photo.is_file():
                issues.append(f'{rid}: foto não encontrada ({r["foto"]})')
                continue
            if r.get('curso') not in (None, group.get('nome', r.get('curso'))):
                issues.append(f'{rid}: curso "{r["curso"]}" diverge do grupo "{group.get("nome")}"')
                continue
            try:
                with Image.open(photo) as img:
                    size = img.size
                    img.load()
            except Exception:
                issues.append(f'{rid}: retrato ilegível ({r["foto"]})')
                continue
            if size != (204, 204):
                issues.append(f'{rid}: retrato com {size[0]} × {size[1]} px (esperado 204 × 204)')
                continue
            photos[rid] = photo
            items.append({'id': rid, 'curso_slug': slug, 'nome': str(r['nome']).strip(), 'idade': r['idade'], 'cidade': str(r['cidade']).strip(),
                          'uf': r['uf'], 'nota': r['nota'], 'comentario': re.sub(r'\s+', ' ', str(r['comentario'])).strip(),
                          'foto': f'retratos/{rid}.webp', 'simulada': True, 'ambiente': 'homologacao', 'foto_sintetica': True})
        notes = [r['nota'] for r in items]
        if group.get('quantidade') not in (None, len(items)):
            issues.append(f'{slug}: a origem declara {group["quantidade"]} avaliações e traz {len(items)}')
        if group.get('media') is not None and notes and not same(group['media'], sum(notes) / len(notes)):
            issues.append(f'{slug}: a origem declara média {group["media"]} e as notas dão {sum(notes) / len(notes):.4f}')
        if group.get('nome') not in (None, titles[slug]):
            notices.append(f'{slug}: a origem chama o curso de "{group["nome"]}"; o site usa o título do catálogo, "{titles[slug]}"')
        courses.append({'slug': slug, 'titulo': titles[slug], 'avaliacoes': items})
    missing = [s for s in titles if s not in {c['slug'] for c in courses}]
    if missing:
        issues.append('cursos do catálogo sem exemplos: ' + ', '.join(missing))
    every = [r['nota'] for c in courses for r in c['avaliacoes']]
    if raw.get('total') not in (None, len(every)):
        issues.append(f'a origem declara {raw["total"]} avaliações no total e traz {len(every)}')
    if raw.get('media') is not None and every and not same(raw['media'], sum(every) / len(every)):
        issues.append(f'a origem declara média geral {raw["media"]} e as notas dão {sum(every) / len(every):.4f}')
    for note in notices:
        print('Aviso:', note)
    data = {'descricao': 'Avaliações de exemplo: perfis e relatos criados para testes, com retratos gerados por IA. Não são avaliações de alunos.',
            'simulada': True, 'ambiente': 'homologacao', 'foto_sintetica': True, 'cursos': courses}
    return data, photos, issues


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if len(args) != 1:
        sys.exit(__doc__)
    data, photos, issues = check(Path(args[0]))
    if data:
        notes = [r['nota'] for c in data['cursos'] for r in c['avaliacoes']]
        for c in data['cursos']:
            n = [r['nota'] for r in c['avaliacoes']]
            print(f"{c['slug']:36} {len(n):3}  " + (f'{sum(n) / len(n):.2f}'.replace('.', ',') if n else '—'))
        print(f"Total: {len(notes)} avaliações de exemplo, média {sum(notes) / max(len(notes), 1):.2f}".replace('.', ','),
              '| por nota:', {k: notes.count(k) for k in sorted(set(notes), reverse=True)})
    if issues:
        sys.exit('Divergências encontradas (nada foi gravado):\n- ' + '\n- '.join(issues))
    if '--conferir' in sys.argv:
        print('Conferência concluída sem divergências; nada foi gravado.')
        return
    (DEST / 'retratos').mkdir(parents=True, exist_ok=True)
    for old in (DEST / 'retratos').glob('*.webp'):
        if old.stem not in photos:
            old.unlink()
    for rid, photo in photos.items():
        target = DEST / 'retratos' / f'{rid}.webp'
        with Image.open(photo) as img:
            webp = img.format == 'WEBP'
            if not webp:
                img.convert('RGB').save(target, 'WEBP', quality=84, method=6)
        if webp and (not target.exists() or target.read_bytes() != photo.read_bytes()):
            shutil.copyfile(photo, target)
    (DEST / 'avaliacoes.json').write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
    print('Prévia atualizada em', DEST.relative_to(ROOT), f'({len(photos)} retratos).')


if __name__ == '__main__':
    main()
