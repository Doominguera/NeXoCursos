"""Gera os materiais da biblioteca (prioridade 13) em content/materiais/<curso>/ e o manifesto usado na carga do banco.

Uso: python3 scripts/materiais/gerar.py
Confere, para cada arquivo: reabertura com a própria biblioteca (openpyxl, python-docx, python-pptx), conversão pelo
LibreOffice (o arquivo abre) e ausência de qualquer questão das avaliações finais (gabaritos ficam fora da biblioteca).
"""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
import tempfile
import unicodedata
import uuid
import zipfile
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))

from base import to_pdf  # noqa: E402
import carreira  # noqa: E402
import excel  # noqa: E402
import ia  # noqa: E402

OUT = ROOT / 'content' / 'materiais'
FIXED = (2026, 12, 18, 0, 0, 0)
MIME = {'xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation', 'pdf': 'application/pdf'}


def normalize_zip(path: Path):
    """Regrava o pacote Office com data fixa e propriedades fixas: o mesmo conteúdo gera o mesmo arquivo."""
    with zipfile.ZipFile(path) as z:
        entries = [(i.filename, z.read(i.filename)) for i in z.infolist()]
    stamp = '2026-12-18T00:00:00Z'
    fixed = []
    for name, data in entries:
        if name == 'docProps/core.xml':
            text = data.decode('utf-8')
            text = re.sub(r'(<dcterms:created[^>]*>)[^<]*(</dcterms:created>)', r'\g<1>' + stamp + r'\g<2>', text)
            text = re.sub(r'(<dcterms:modified[^>]*>)[^<]*(</dcterms:modified>)', r'\g<1>' + stamp + r'\g<2>', text)
            data = text.encode('utf-8')
        fixed.append((name, data))
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, data in fixed:
            info = zipfile.ZipInfo(name, FIXED)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, data)


def text_of(path: Path) -> str:
    ext = path.suffix[1:]
    if ext in ('docx', 'xlsx', 'pptx'):
        with zipfile.ZipFile(path) as z:
            xml = ' '.join(z.read(n).decode('utf-8', 'ignore') for n in z.namelist() if n.endswith('.xml'))
        return re.sub(r'<[^>]+>', ' ', xml)
    if ext == 'pdf':
        out = subprocess.run(['pdftotext', str(path), '-'], capture_output=True, text=True)
        return out.stdout if out.returncode == 0 else ''
    return path.read_text('utf-8')


def norm(s: str) -> str:
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', s)).strip()


def exam_prompts():
    code = ("import('./services/education/content/index.mjs').then(m => console.log(JSON.stringify("
            "Object.values(m.COURSES).flatMap(c => (c.exam || []).map(q => q.prompt)))))")
    out = subprocess.run(['node', '-e', code], cwd=ROOT, capture_output=True, text=True, check=True)
    return [norm(x) for x in json.loads(out.stdout.strip().split('\n')[-1]) if x]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    items = []

    def item(slug, module, kind, title, description, path, pdf=False):
        path = Path(path)
        if pdf:
            normalize_zip(path)
            pdf_path = to_pdf(path, path.parent)
            path.unlink()
            path = pdf_path
        items.append({'slug': slug, 'moduleId': module, 'lessonId': None, 'kind': kind, 'title': title, 'description': description, 'path': path})

    for fn in (ia.ia_do_zero, ia.automacoes, ia.assistente, carreira.transicao, carreira.curriculo, carreira.promocao, carreira.prestador,
               excel.basico, excel.intermediario, excel.avancado):
        fn_dirs = {'ia_do_zero': 'ia-do-zero-na-pratica', 'automacoes': 'automacoes-sem-codigo', 'assistente': 'assistente-de-trabalho',
                   'transicao': 'rota-de-transicao-de-carreira', 'curriculo': 'curriculo-linkedin-entrevistas-ia',
                   'promocao': 'promocao-e-comunicacao-executiva', 'prestador': 'de-clt-a-prestador-de-servicos',
                   'basico': 'excel-basico', 'intermediario': 'excel-intermediario', 'avancado': 'excel-avancado'}
        (OUT / fn_dirs[fn.__name__]).mkdir(parents=True, exist_ok=True)
        fn(OUT, item)

    prompts = exam_prompts()
    manifest = []
    with tempfile.TemporaryDirectory() as tmp:
        for it in items:
            path: Path = it.pop('path')
            ext = path.suffix[1:]
            if ext in ('xlsx', 'docx', 'pptx'):
                normalize_zip(path)
                # Reabre com a própria biblioteca e converte pelo LibreOffice: o arquivo abre.
                if ext == 'xlsx':
                    import openpyxl; openpyxl.load_workbook(path)
                elif ext == 'docx':
                    import docx; docx.Document(path)
                else:
                    import pptx; pptx.Presentation(path)
                subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', tmp, str(path)], check=True,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
                converted = Path(tmp) / (path.stem + '.pdf')
                assert converted.exists() and converted.stat().st_size > 1000, 'não abriu: ' + str(path)
            else:
                assert path.read_bytes()[:5] == b'%PDF-', 'PDF inválido: ' + str(path)
            body = norm(text_of(path))
            leaked = [p for p in prompts if len(p) > 25 and p[:60] in body]
            assert not leaked, f'{path.name} contém questão de avaliação final: {leaked[0][:60]}'
            data = path.read_bytes()
            assert len(data) <= 4 * 1024 * 1024
            rel = path.relative_to(OUT).as_posix()
            # Identificador estável (UUID v5 do caminho): a mesma carga gera o mesmo material em qualquer banco.
            manifest.append({'id': str(uuid.uuid5(uuid.NAMESPACE_URL, 'https://nexocursos.net.br/materiais/' + rel)), **it, 'seedKey': rel, 'file': rel, 'fileName': path.name, 'mime': MIME[ext], 'size': len(data),
                             'sha256': hashlib.sha256(data).hexdigest(), 'version': 1})
    manifest.sort(key=lambda m: (m['slug'], m['moduleId'] or '', m['title']))
    (OUT / 'manifesto.json').write_text(json.dumps({'generatedAt': datetime(2026, 12, 18).isoformat(), 'items': manifest}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    by = {}
    for m in manifest:
        by.setdefault(m['slug'], []).append(m)
    for slug, ms in by.items():
        print(f'{slug}: {len(ms)} materiais · ' + ', '.join(sorted({m["kind"] for m in ms})))
    print(f'Total: {len(manifest)} arquivos, {sum(m["size"] for m in manifest) / 1024:.0f} KB')


if __name__ == '__main__':
    main()
