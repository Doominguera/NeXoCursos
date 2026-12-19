"""Publicação autorizada no domínio comercial (nexocursos.net.br), em 19/12/2026.

O titular autorizou publicar no domínio, e no banco que o atende, a versão validada na homologação independente.
O domínio é atendido pelos recursos antigos da homologação (Pages nexo-cursos-homologacao, branch homologacao, Worker
nexo-cursos-homologacao-api e D1 nexo-cursos-homologacao-db), que ficaram congelados em 2d229a9 até esta autorização.
Esta publicação troca só o código e aplica as migrações pendentes: nada muda no DNS, nos segredos, no modo do Pix
(simulado), no modo de e-mail nem no ambiente (homologacao), e o Worker continua sem rotina agendada, para que nenhum
envio automático comece. Antes de publicar, o script registra como desfazer: a publicação anterior do Pages, a versão
anterior do Worker e o marcador de Time Travel do banco.

Modos: preflight (conferências e configuração do Worker) e verify (conferências somente leitura depois de publicar).
"""
import datetime as dt
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import staging  # noqa: E402  (mesmas leituras da esteira: API, D1, trava financeira e Worker privado)

PROJECT = 'nexo-cursos-homologacao'
BRANCH = 'homologacao'
WORKER = PROJECT + '-api'
DATABASE = PROJECT + '-db'
SITE = 'https://nexocursos.net.br'
CONFIG = Path('wrangler.producao.json')
# O que o Worker do domínio tem hoje e continua tendo depois da publicação (só a versão muda).
KEEP = {'NEXO_ENV': 'homologacao', 'PIX_MODE': 'simulated', 'MAIL_MODE': 'simulated',
        'MAIL_FROM': 'acesso@nexocursos.net.br', 'NEXO_ADMIN_EMAIL': 'nexocursos@outlook.com'}
BINDINGS = {'DB', 'EMAIL', 'QA_REVISION', *KEEP}
MIGRATIONS = staging.MIGRATIONS
AGENT = {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-Producao/1.0 (+https://github.com/Doominguera/NeXoCursos)'}
# Páginas do domínio que precisam mostrar a versão nova (marcadores fixos, sem a versão ?v= dos arquivos).
PAGES = {
    '/': ['Avaliações dos alunos', 'src="/avaliacoes.js"', 'id="avaliacoes-home" aria-labelledby="rev-titulo" hidden'],
    '/cursos/excel-basico': ['data-reviews="course"', 'src="/avaliacoes.js"'],
    '/aluno': ['src="/questoes.js"', 'src="/loja.js"', 'src="/avisos.js"', 'src="/ava-imagens.js"', 'id="loja"', 'id="compras"', 'id="homeTip"',
               'src="/perfil-foto.js"', 'id="photoField"', 'id="reviewWithPhoto"', 'id="reviewUf"'],
    '/gestao': ['src="/avaliacoes-importadas-gestao.js"', 'id="importadas"', 'src="/avisos-gestao.js"', 'data-panel="atendimento/avisos"', '<option value="fotos">'],
    '/entrar': ['id="login-form"', 'src="/conta.js"'],
}


def revision():
    value = os.environ.get('PROD_REVISION', '')
    staging.require(re.fullmatch('[0-9a-f]{40}', value), 'Versão da publicação inválida')
    staging.require(os.environ.get('GITHUB_REPOSITORY') == 'Doominguera/NeXoCursos' and
                    os.environ.get('GITHUB_REF') == 'refs/heads/dev/qa-invites-revocation', 'Origem da publicação inválida')
    return value


def database_id():
    found = [db for db in staging.cloud('/d1/database?per_page=100') if db.get('name') == DATABASE]
    staging.require(len(found) == 1, 'Banco do domínio ausente ou ambíguo')
    return str(uuid.UUID(found[0]['uuid']))


def binding_values(bindings):
    """Nome → valor (texto das variáveis; banco do D1; remetentes do e-mail)."""
    out = {}
    for b in bindings:
        name, kind = b.get('name'), b.get('type')
        if kind == 'plain_text':
            out[name] = b.get('text')
        elif kind == 'd1':
            out[name] = b.get('id') or b.get('database_id')
        elif kind == 'send_email':
            out[name] = tuple(b.get('allowed_sender_addresses') or ())
        else:
            out[name] = kind
    return out


def build_config(bindings, db_id, target):
    """Configuração do Worker igual à de hoje, trocando só QA_REVISION. Qualquer diferença do esperado (variável a
    mais, modo do Pix ou do e-mail, ambiente, banco ou remetente) para a publicação antes de mexer em algo."""
    values = binding_values(bindings)
    staging.require(set(values) == BINDINGS, 'O Worker do domínio tem configuração diferente da esperada: publicação parada')
    staging.require(all(values[k] == v for k, v in KEEP.items()), 'Ambiente, Pix ou e-mail do Worker do domínio mudaram: publicação parada')
    staging.require(values['DB'] == db_id, 'O Worker do domínio aponta para outro banco: publicação parada')
    staging.require(values['EMAIL'] == (KEEP['MAIL_FROM'],), 'Remetente do e-mail do Worker do domínio mudou: publicação parada')
    return {
        'name': WORKER, 'main': 'services/api/worker.mjs', 'compatibility_date': '2026-12-01',
        'workers_dev': False, 'preview_urls': False, 'observability': {'enabled': False},
        'vars': {'QA_REVISION': target, **KEEP},
        # Sem rotina agendada, como hoje: nenhum envio automático começa com a publicação.
        'triggers': {'crons': []},
        'send_email': [{'name': 'EMAIL', 'allowed_sender_addresses': [KEEP['MAIL_FROM']]}],
        'd1_databases': [{'binding': 'DB', 'database_name': DATABASE, 'database_id': db_id, 'migrations_dir': 'database/migrations'}],
    }


def time_travel_bookmark():
    """Marcador do banco antes das migrações: com ele, o banco volta ao estado de agora (wrangler d1 time-travel restore)."""
    done = subprocess.run([staging.WRANGLER, 'd1', 'time-travel', 'info', DATABASE, '--json'], capture_output=True, text=True,
                          env={**os.environ, 'WRANGLER_SEND_METRICS': 'false', 'CI': '1'})
    staging.require(done.returncode == 0, 'Marcador de Time Travel do banco não lido: publicação parada')
    try:
        bookmark = json.loads(done.stdout).get('bookmark')
    except ValueError:
        bookmark = None
    staging.require(isinstance(bookmark, str) and re.fullmatch(r'[0-9a-f-]{20,120}', bookmark), 'Marcador de Time Travel inválido: publicação parada')
    return bookmark


def preflight():
    target = revision()
    staging.cost_gate(dt.datetime.now(dt.timezone.utc))
    db_id = database_id()
    staging.database_size_ok(db_id)
    applied = [row['name'] for row in staging.query(db_id, 'SELECT name FROM d1_migrations ORDER BY id')]
    staging.require(applied and applied == MIGRATIONS[:len(applied)], 'Histórico de migrações do banco do domínio incompatível')
    staging.require(not staging.query(db_id, 'PRAGMA foreign_key_check'), 'Integridade referencial do banco do domínio não confirmada')
    path = '/workers/scripts/' + WORKER
    config = build_config(staging.cloud(path + '/settings')['bindings'], db_id, target)
    sub = staging.cloud(path + '/subdomain')
    staging.require(sub.get('enabled') is False and sub.get('previews_enabled') is False, 'Worker do domínio público')
    schedules = staging.cloud(path + '/schedules').get('schedules') or []
    staging.require(not schedules, 'O Worker do domínio já tem rotina agendada: publicação parada para conferência')
    staging.WORKER = WORKER  # a conferência de rotas e domínios próprios vale para o Worker do domínio
    staging.private_worker()
    pages = staging.cloud('/pages/projects/' + PROJECT)
    staging.require(pages['production_branch'] == 'production-reserved', 'Branch de produção do Pages divergente')
    staging.require((pages['deployment_configs']['preview'].get('services') or {}).get('NEXO_API', {}).get('service') == WORKER,
                    'O Pages do domínio não está ligado ao Worker esperado')
    staging.require('nexocursos.net.br' in (pages.get('domains') or []), 'O domínio não está no projeto Pages esperado')
    deployments = staging.cloud('/pages/projects/' + PROJECT + '/deployments?env=preview&per_page=10')
    current = next((d for d in deployments if ((d.get('deployment_trigger') or {}).get('metadata') or {}).get('branch') == BRANCH), None)
    staging.require(current, 'Publicação atual do domínio não encontrada')
    versions = staging.cloud(path + '/deployments').get('deployments') or []
    worker_version = ((versions[0].get('versions') or [{}])[0].get('version_id')) if versions else None
    bookmark = time_travel_bookmark()
    CONFIG.write_text(json.dumps(config), encoding='utf8')
    pending = MIGRATIONS[len(applied):]
    print('Publicação autorizada no domínio: versão', target[:7], '· migrações a aplicar:',
          (pending[0][:4] + ' a ' + pending[-1][:4]) if pending else 'nenhuma')
    print('Como desfazer: (1) Pages — publicar de novo o commit',
          (((current.get('deployment_trigger') or {}).get('metadata') or {}).get('commit_hash') or '?')[:7],
          'na branch', BRANCH, '(publicação atual', current.get('id'), ');',
          '(2) Worker — wrangler rollback', worker_version or '(versão anterior)', ';',
          '(3) banco — wrangler d1 time-travel restore', DATABASE, '--bookmark=' + bookmark,
          'ou as reversões de database/rollback na ordem inversa')
    print('Configuração do Worker conferida: ambiente homologacao, Pix simulado, e-mail simulado e sem rotina agendada (inalterados)')


def page_ok(route, data):
    return all(m.encode() in staging.unversioned(data) for m in PAGES[route])


def assets_ok(route, bust):
    """Arquivos com versão (?v=) de uma página do domínio iguais aos desta publicação (a página é pedida com uma
    consulta própria, para não vir do cache do domínio)."""
    code, _, html = staging.http(SITE + route + '?v=' + bust, dict(AGENT))
    if code != 200:
        return False, 0
    refs = sorted(set(staging.VERSIONED.findall(html)))
    for asset, version in refs:
        code, _, data = staging.http(SITE + asset.decode() + '?v=' + version.decode(), dict(AGENT))
        local = Path('apps/public') / asset.decode().lstrip('/')
        if code != 200 or hashlib.sha256(data).hexdigest()[:10] != version.decode() or not local.is_file() or data != local.read_bytes():
            return False, len(refs)
    return bool(refs), len(refs)


def verify():
    target = revision()
    # A troca da publicação no domínio pode levar alguns segundos: repete por até 3 minutos.
    for attempt in range(36):
        code, _, raw = staging.http(SITE + '/api/v1/health', dict(AGENT))
        try:
            health = json.loads(raw) if code == 200 else {}
        except ValueError:
            health = {}
        pages = {route: staging.http(SITE + route + '?v=' + target[:7], dict(AGENT)) for route in PAGES}
        if health.get('revision') == target and health.get('status') == 'ok' and all(p[0] == 200 and page_ok(r, p[2]) for r, p in pages.items()):
            break
        if attempt < 35:
            time.sleep(5)
    else:
        raise RuntimeError('O domínio ainda não serve a versão publicada')
    staging.require(health.get('environment') == 'homologacao', 'Ambiente do domínio mudou')
    total = 0
    for route in ('/cursos/excel-basico', '/aluno', '/gestao'):
        for attempt in range(12):
            ok, count = assets_ok(route, target[:7])
            if ok:
                total += count
                break
            time.sleep(5)
        else:
            raise RuntimeError('O domínio entregou estilos ou scripts de outra publicação em ' + route)
    print('Domínio nexocursos.net.br servindo a versão', target[:7], '(API e páginas), com', total, 'estilos e scripts iguais aos publicados')
    reviews = json.loads(staging.http(SITE + '/api/v1/reviews?curso=excel-basico', dict(AGENT))[2])
    staging.require(isinstance(reviews.get('imported'), int) and 'structured' in reviews and isinstance(reviews.get('items'), list) and
                    all({'age', 'city', 'uf', 'photo'} <= set(item) for item in reviews['items']), 'Avaliações do domínio fora do formato da versão publicada')
    # Uma única seção de avaliações por curso: a prévia de avaliações criadas por IA não aparece mais no domínio.
    course = staging.unversioned(pages['/cursos/excel-basico'][2])
    staging.require(b'data-ia-reviews' not in course and b'/avaliacoes-ia.js' not in course, 'A página do curso ainda traz a prévia de avaliações criadas por IA')
    previa = json.loads(staging.http(SITE + '/api/v1/reviews/previa?curso=excel-basico', dict(AGENT))[2])
    staging.require(previa == {'active': False}, 'A prévia de avaliações criadas por IA ainda responde no domínio')
    for path in ('/avaliacoes-ia.js', '/api/v1/reviews/' + str(uuid.uuid4()) + '/foto'):
        staging.require(staging.http(SITE + path, dict(AGENT))[0] == 404, 'Resposta inesperada no domínio em ' + path.split('?')[0])
    print('Prévia de avaliações criadas por IA fora das páginas e da API do domínio; foto de avaliação só depois da aprovação')
    for path, want in (('/api/v1/admin/students', 401), ('/api/v1/admin/reviews/importadas', 401), ('/admin', 404)):
        code = staging.http(SITE + path, dict(AGENT))[0]
        staging.require(code == want, 'Resposta inesperada no domínio em ' + path + ' (HTTP ' + str(code) + ')')
    print('Avaliações dos alunos no domínio:', reviews.get('count'), 'publicada(s), ' + str(reviews['imported']) + ' de outra plataforma;',
          'rotas da equipe sem sessão HTTP 401 e /admin 404')
    db_id = database_id()
    applied = [row['name'] for row in staging.query(db_id, 'SELECT name FROM d1_migrations ORDER BY id')]
    staging.require(applied == MIGRATIONS, 'Migrações do banco do domínio incompletas')
    staging.require(not staging.query(db_id, 'PRAGMA foreign_key_check'), 'Integridade referencial do banco do domínio não confirmada')
    path = '/workers/scripts/' + WORKER
    values = binding_values(staging.cloud(path + '/settings')['bindings'])
    staging.require(values.get('QA_REVISION') == target and all(values.get(k) == v for k, v in KEEP.items()) and set(values) == BINDINGS,
                    'Configuração do Worker do domínio diferente da esperada depois da publicação')
    staging.require(not (staging.cloud(path + '/schedules').get('schedules') or []), 'Rotina agendada apareceu no Worker do domínio')
    print('Banco do domínio com', len(applied), 'migrações e integridade conferida; Worker com ambiente, Pix e e-mail inalterados e sem rotina agendada')
    staging.cost_gate(dt.datetime.now(dt.timezone.utc))


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ''
    if mode == 'preflight':
        preflight()
    elif mode == 'verify':
        verify()
    else:
        raise RuntimeError('Modo inválido')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as problem:
        raise SystemExit(str(problem)) from None
    except Exception as problem:
        raise SystemExit('Interrupção da publicação no domínio: ' + type(problem).__name__) from None
