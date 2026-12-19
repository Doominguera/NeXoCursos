"""Atualização exclusiva dos recursos de homologação já existentes da NeXo Cursos."""
import base64
import datetime as dt
import hashlib
import json
import subprocess
import os
import re
import secrets
import sys
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

# Homologação independente (desde 18/12/2026): Pages, Worker e D1 próprios, sem o domínio comercial. Os recursos
# antigos (FROZEN_*) atendem nexocursos.net.br e só mudam pela publicação autorizada no domínio
# (.github/workflows/producao.yml e producao.py); esta esteira só os lê (cópia do banco na criação da homologação
# independente e conferência de que o domínio segue na versão publicada nele, FROZEN_REVISION).
PROJECT = 'nexo-cursos-hml'
WORKER = PROJECT + '-api'
DATABASE = PROJECT + '-db'
SITE = 'https://homologacao.' + PROJECT + '.pages.dev'
CONFIG = Path('wrangler.homologacao.json')
FROZEN_PROJECT = 'nexo-cursos-homologacao'
FROZEN_DATABASE = FROZEN_PROJECT + '-db'
# Versão do domínio comercial: 2d229a9 até 19/12/2026; 46f00c9 desde a publicação autorizada pelo titular nessa data.
FROZEN_REVISION = '46f00c97ab23a258cfb4b5ef58c6c0cd2a8f6974'
WRANGLER = os.environ.get('WRANGLER') or str(Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'tools' / 'node_modules' / '.bin' / 'wrangler')
# Tabelas cujos identificadores precisam sobreviver à cópia: contas, pedidos, matrículas, progresso, anotações,
# tentativas e certificados.
IDENTITY_TABLES = ('users', 'account_credentials', 'financial_orders', 'order_items', 'enrollments', 'learning_position',
                   'lesson_marks', 'student_notes', 'exam_attempts', 'academic_attempts', 'certificates', 'study_plans')
# Prévia das 120 avaliações de exemplo (perfis e relatos criados para testes, com retratos gerados por IA).
# Só existe na homologação. Para desligar: troque para False e publique; o site volta ao estado sem avaliações.
ADMIN_EMAIL = 'nexocursos@outlook.com'
# Domínio remetente dos e-mails de acesso (Cloudflare Email Sending, remetente acesso@<domínio>) e endereço do site
# de venda. None em MAIL_DOMAIN desliga o envio: a entrada para na etapa do código.
MAIL_DOMAIN = 'nexocursos.net.br'
PUBLIC_SITE = 'https://nexocursos.net.br'
# Aluno de teste do titular (só homologação): variação do e-mail administrativo, que chega à mesma caixa de entrada.
# A conta nasce sem senha; quem cria a senha é o titular, no cadastro do site, com o código enviado ao e-mail.
TEST_STUDENT = ADMIN_EMAIL.replace('@', '+aluno@')
TEST_COURSES = ('excel-basico', 'ia-do-zero-na-pratica', 'curriculo-linkedin-entrevistas-ia')
PBKDF2_ITERATIONS = 100000
MIGRATIONS = sorted(p.name for p in Path('database/migrations').glob('*.sql'))
ACTIVE_ADMINS = ("SELECT 1 FROM team_members m JOIN users u ON u.id=m.user_id "
                 "WHERE m.role_id='administrador' AND u.role='admin' LIMIT 1")


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def http(url, headers, body=None, method=None):
    if url.startswith(SITE + '/'):
        headers['User-Agent'] = 'NeXoCursos-QA/1.0 (+https://github.com/Doominguera/NeXoCursos)'
    if body is not None:
        headers['Content-Type'] = 'application/json'
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(),
                                 headers=headers, method=method)
    try:
        response = urllib.request.build_opener(NoRedirect).open(req, timeout=20)
    except urllib.error.HTTPError as exc:
        response = exc
    with response:
        return response.code, response.headers, response.read()


def cloud(path, data=None, method=None):
    base = 'https://api.cloudflare.com/client/v4/accounts/' + os.environ['CLOUDFLARE_ACCOUNT_ID']
    status, _, raw = http(base + path, {'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']}, data, method)
    require(status == 200, 'API Cloudflare HTTP ' + str(status) + ' em ' + path.split('/')[1])
    result = json.loads(raw)
    require(result.get('success') is True, 'Operação Cloudflare recusada')
    return result['result']


def probe(path, data=None, root=False):
    """Leitura que nunca falha: devolve (HTTP, sucesso, resultado). Não imprime corpo nem credencial."""
    base = 'https://api.cloudflare.com/client/v4' + ('' if root else '/accounts/' + os.environ['CLOUDFLARE_ACCOUNT_ID'])
    try:
        status, _, raw = http(base + path, {'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']}, data,
                              'POST' if data is not None else None)
        body = json.loads(raw or b'{}')
    except (OSError, ValueError):
        return 0, False, None
    return status, body.get('success') is True or ('data' in body and not body.get('errors')), body.get('result', body.get('data'))


def cost_report():
    """Diagnóstico somente leitura do que a API oficial permite comprovar sobre plano, cobrança e consumo."""
    lines = []
    status, ok, subs = probe('/subscriptions')
    lines.append(f'Assinaturas: HTTP {status}, ' + (f'{len(subs)} ativa(s), planos {sorted(str((x.get("rate_plan") or {}).get("id")) for x in subs)}'
                                                     if ok and isinstance(subs, list) else 'não legível'))
    status, ok, profile = probe('/billing/profile')
    lines.append(f'Perfil de cobrança: HTTP {status}, ' + ('legível' if ok else 'não legível') +
                 (', forma de pagamento cadastrada: ' + ('sim' if any(profile.get(k) for k in ('payment_gateway', 'card_number', 'card_expiry_month')) else 'não')
                  if ok and isinstance(profile, dict) else ''))
    for label, path, root in [('Histórico de cobrança (conta)', '/billing/history?per_page=50', False),
                              ('Histórico de cobrança (usuário)', '/user/billing/history?per_page=50', True)]:
        status, ok, hist = probe(path, root=root)
        lines.append(f'{label}: HTTP {status}, ' + (f'{len(hist)} lançamento(s), soma {sum(float(h.get("amount") or 0) for h in hist):.2f}'
                                                     if ok and isinstance(hist, list) else 'não legível'))
    status, ok, r2 = probe('/r2/buckets')
    lines.append(f'R2: HTTP {status}, ' + (f'{len((r2 or {}).get("buckets", []))} bucket(s)' if ok else 'não habilitado ou não legível'))
    status, ok, kv = probe('/storage/kv/namespaces?per_page=100')
    lines.append(f'KV: HTTP {status}, ' + (f'{len(kv)} namespace(s)' if ok and isinstance(kv, list) else 'não legível'))
    status, ok, dbs = probe('/d1/database?per_page=100')
    if ok and isinstance(dbs, list):
        for db in dbs:
            _, ok2, info = probe('/d1/database/' + db['uuid'])
            size = (info or {}).get('file_size') if ok2 else None
            lines.append(f'D1 {db.get("name")}: ' + (f'{size / 1048576:.2f} MB' if isinstance(size, (int, float)) else 'tamanho não legível'))
    status, ok, scripts = probe('/workers/scripts')
    lines.append(f'Workers: HTTP {status}, ' + (f'{len(scripts)} script(s), modelos de uso {sorted({str(x.get("usage_model")) for x in scripts})}'
                                                 if ok and isinstance(scripts, list) else 'não legível'))
    if ok and isinstance(scripts, list):
        on = 0
        for script in scripts:
            _, ok2, settings = probe('/workers/scripts/' + str(script.get('id')) + '/settings')
            obs = (settings or {}).get('observability') or {} if ok2 and isinstance(settings, dict) else None
            on += 1 if obs is None or obs.get('enabled') is True or any((obs.get(k) or {}).get('enabled') is True for k in ('logs', 'traces')) else 0
        lines.append(f'Registros dos Workers (plano Observability): {on} script(s) com registros ligados ou não legíveis')
    today = dt.datetime.now(dt.timezone.utc).date()
    gql = {'query': 'query($a:String!,$s:Date!,$e:Date!){viewer{accounts(filter:{accountTag:$a}){'
                    'workersInvocationsAdaptive(limit:100,filter:{date_geq:$s,date_leq:$e}){sum{requests errors} dimensions{date}}'
                    'd1AnalyticsAdaptiveGroups(limit:100,filter:{date_geq:$s,date_leq:$e}){sum{rowsRead rowsWritten readQueries writeQueries} dimensions{date}}}}}',
           'variables': {'a': os.environ['CLOUDFLARE_ACCOUNT_ID'], 's': str(today - dt.timedelta(days=2)), 'e': str(today)}}
    status, ok, data = probe('/graphql', gql, root=True)
    if ok and data:
        acc = (data.get('viewer') or {}).get('accounts') or [{}]
        for name, key in [('Workers (requisições por dia)', 'workersInvocationsAdaptive'), ('D1 (linhas por dia)', 'd1AnalyticsAdaptiveGroups')]:
            rows = acc[0].get(key) or []
            days = {}
            for r in rows:
                d = r['dimensions']['date']; days.setdefault(d, {})
                for k, v in r['sum'].items(): days[d][k] = days[d].get(k, 0) + (v or 0)
            lines.append(f'{name}: ' + (json.dumps(days, sort_keys=True) if days else 'sem uso registrado'))
    else:
        lines.append(f'Análises (GraphQL): HTTP {status}, não legíveis')
    status, ok, verify = probe('/user/tokens/verify', root=True)
    lines.append(f'Token: HTTP {status}, ' + (str((verify or {}).get('status')) if ok else 'não verificável'))
    # Envio de e-mail: o que esta credencial consegue ler (o envio gratuito só alcança destinatários verificados).
    status, ok, zones = probe('/zones?per_page=50', root=True)
    lines.append(f'Zonas: HTTP {status}, ' + ((', '.join(sorted(f"{z.get('name')} ({z.get('status')})" for z in zones)) or 'nenhuma visível para esta credencial')
                                               if ok and isinstance(zones, list) else 'não legíveis'))
    for zone in (zones if ok and isinstance(zones, list) else []):
        status2, ok2, routes = probe('/zones/' + str(zone.get('id')) + '/workers/routes', root=True)
        lines.append(f'Rotas de Workers em {zone.get("name")}: HTTP {status2}, ' +
                     (', '.join(f"{r.get('pattern')} → {r.get('script')}" for r in routes) or 'nenhuma' if ok2 and isinstance(routes, list) else 'não legíveis'))
    status, ok, limits = probe('/email/sending/limits')
    lines.append(f'Email Sending: HTTP {status}, ' + ('destinatários ' + str(limits.get('recipient_mode')) if ok and isinstance(limits, dict) else 'não legível'))
    lines.append('Destinatários verificados legíveis: ' + str(len(verified_destinations())))
    if PUBLIC_SITE:
        lines += domain_report()
    return lines


def query(database, sql, *params):
    result = cloud('/d1/database/' + database + '/query', {'sql': sql, 'params': list(params)})
    require(len(result) == 1 and result[0]['success'], 'Consulta D1 não confirmada')
    return result[0]['results']


# Limites do plano Workers Free (documentação oficial da Cloudflare, consultada em 17/12/2026). No plano gratuito,
# o excedente é bloqueado, não cobrado; o bloqueio aqui protege a publicação de falhar no meio.
FREE_LIMITS = {'workers_requests': 100_000, 'd1_rows_read': 5_000_000, 'd1_rows_written': 100_000, 'd1_database_mb': 500}
FREE_PLANS = ('workers_free', 'workers-free')
ZONE_FREE_PLANS = ('free',)
# Plano pago contratado e autorizado pelo titular em 18/12/2026: Observability (50 GB de ingestão e 10 GB-mês de
# armazenamento incluídos por ciclo; o excedente é cobrado). A regra do titular: não ultrapassar o incluído e não
# gerar cobrança adicional. Qualquer outro plano pago continua bloqueando a publicação.
AUTHORIZED_PLANS = ('observability_paid',)


def plans_ok(subscriptions, history, now):
    """Trava financeira lida a cada publicação: só planos gratuitos e o plano pago autorizado pelo titular, e nenhuma
    cobrança nos últimos 45 dias além do valor fixo desse plano. Dado ilegível, ambíguo ou desconhecido bloqueia."""
    if not isinstance(subscriptions, list) or not isinstance(history, list):
        return False
    fixed = 0.0
    for item in subscriptions:
        plan = str((item.get('rate_plan') or {}).get('id', '')).lower()
        try:
            price = float(item.get('price') or 0)
        except (TypeError, ValueError):
            return False
        if plan in AUTHORIZED_PLANS:
            fixed += max(price, 0.0)
        elif plan not in FREE_PLANS + ZONE_FREE_PLANS or price > 0:
            return False
    since = now - dt.timedelta(days=45)
    for item in history:
        try:
            amount = float(item.get('amount') or 0)
            when = dt.datetime.fromisoformat(str(item.get('occurred_at')).replace('Z', '+00:00'))
        except (TypeError, ValueError):
            return False
        if amount > 0 and (when.tzinfo is None or when >= since) and amount > fixed + 0.005:
            return False
    return True


def observability_idle():
    """O plano Observability cobra o que passar do incluído. Com os registros (logs e traces) desligados em todos
    os Workers da conta, a ingestão é zero por construção. Devolve a quantidade de scripts conferidos."""
    status, ok, scripts = probe('/workers/scripts')
    require(status == 200 and ok and isinstance(scripts, list), 'Workers não legíveis: consumo do plano Observability não comprovado')
    for script in scripts:
        status, ok, settings = probe('/workers/scripts/' + str(script.get('id')) + '/settings')
        require(status == 200 and ok and isinstance(settings, dict), 'Configuração do Worker não legível: consumo do plano Observability não comprovado')
        obs = settings.get('observability') or {}
        active = obs.get('enabled') is True or any((obs.get(k) or {}).get('enabled') is True for k in ('logs', 'traces'))
        require(not active and not settings.get('logpush'),
                'Registros (logs ou traces) ligados em um Worker: publicação bloqueada até a conferência do consumo do plano Observability')
    return len(scripts)


def usage_today(now):
    """Consumo do dia (UTC) pela API de análises; None quando a leitura não é permitida."""
    day = str(now.date())
    gql = {'query': 'query($a:String!,$d:Date!){viewer{accounts(filter:{accountTag:$a}){'
                    'workersInvocationsAdaptive(limit:1000,filter:{date_geq:$d,date_leq:$d}){sum{requests}}'
                    'd1AnalyticsAdaptiveGroups(limit:1000,filter:{date_geq:$d,date_leq:$d}){sum{rowsRead rowsWritten}}}}}',
           'variables': {'a': os.environ['CLOUDFLARE_ACCOUNT_ID'], 'd': day}}
    status, ok, data = probe('/graphql', gql, root=True)
    if status != 200 or not ok or not data:
        return None
    account = ((data.get('viewer') or {}).get('accounts') or [{}])[0]
    total = lambda key, field: sum((row.get('sum') or {}).get(field) or 0 for row in account.get(key) or [])
    return {'workers_requests': total('workersInvocationsAdaptive', 'requests'),
            'd1_rows_read': total('d1AnalyticsAdaptiveGroups', 'rowsRead'),
            'd1_rows_written': total('d1AnalyticsAdaptiveGroups', 'rowsWritten')}


def cost_gate(now):
    """Trava financeira automática, só com leituras: substitui a confirmação manual diária do titular."""
    status, ok, subscriptions = probe('/subscriptions')
    require(status == 200 and ok, 'Assinaturas não legíveis: custo zero não comprovado, publicação bloqueada')
    status, ok, history = probe('/billing/history?per_page=50&order=occurred_at&direction=desc')
    require(status == 200 and ok, 'Histórico de cobrança não legível: custo zero não comprovado, publicação bloqueada')
    require(not (isinstance(history, list) and len(history) >= 50), 'Histórico de cobrança extenso demais para conferência automática')
    require(plans_ok(subscriptions, history, now), 'Assinatura paga não autorizada ou cobrança além do plano autorizado: publicação bloqueada')
    scripts = observability_idle()
    usage = usage_today(now)
    if usage is None:
        print('Consumo do dia não legível pela API de análises; no plano gratuito o excedente é bloqueado, não cobrado')
    else:
        for key, used in usage.items():
            require(used < 0.9 * FREE_LIMITS[key], f'Consumo de {key} acima de 90% do limite gratuito: publicação adiada')
        print('Consumo do dia dentro do plano gratuito:', ', '.join(f'{k} {v}/{FREE_LIMITS[k]}' for k, v in usage.items()))
    print('Trava financeira conferida pela API: só planos gratuitos e o plano autorizado pelo titular (Observability), nenhuma',
          'cobrança além do valor fixo do plano nos últimos 45 dias e registros desligados em', scripts, 'Worker(s): ingestão zero')


def database_size_ok(db_id):
    status, ok, info = probe('/d1/database/' + db_id)
    size = (info or {}).get('file_size') if ok else None
    require(isinstance(size, (int, float)), 'Tamanho do D1 não legível')
    require(size < 0.9 * FREE_LIMITS['d1_database_mb'] * 1048576, 'D1 acima de 90% do limite gratuito por banco')
    print(f'D1 com {size / 1048576:.2f} MB de {FREE_LIMITS["d1_database_mb"]} MB do plano gratuito')


def check_resources(revision):
    require(os.environ.get('GITHUB_REPOSITORY') == 'Doominguera/NeXoCursos' and
            os.environ.get('GITHUB_REF') == 'refs/heads/dev/qa-invites-revocation' and
            re.fullmatch('[0-9a-f]{40}', revision), 'Origem da atualização inválida')
    cost_gate(dt.datetime.now(dt.timezone.utc))
    databases = [db for db in cloud('/d1/database?per_page=100') if db.get('name') == DATABASE]
    require(len(databases) == 1, 'Banco dedicado ausente ou ambíguo')
    db_id = str(uuid.UUID(databases[0]['uuid']))
    database_size_ok(db_id)
    path = '/workers/scripts/' + WORKER
    bindings = cloud(path + '/settings')['bindings']
    require(any(b.get('type') == 'd1' and b.get('name') == 'DB' and b.get('id') == db_id for b in bindings),
            'Binding D1 não corresponde ao banco exclusivo')
    # REVIEWS_PREVIEW é uma variável aposentada (prévia de avaliações de exemplo, retirada do site): a publicação anterior
    # a deixou no Worker e esta a remove, porque a configuração nova não a declara. Qualquer outro nome fora da lista
    # continua barrando a atualização.
    require(all(b.get('name') in ('DB', 'QA_REVISION', 'NEXO_ENV', 'PIX_MODE', 'MAIL_MODE', 'MAIL_FROM', 'EMAIL', 'NEXO_ADMIN_EMAIL', 'REVIEWS_PREVIEW', 'SITE_URL')
                for b in bindings), 'Configuração adicional do Worker requer preservação')
    sub = cloud(path + '/subdomain')
    require(sub.get('enabled') is False and sub.get('previews_enabled') is False, 'Worker público')
    private_worker()
    pages = cloud('/pages/projects/' + PROJECT)
    require(pages['production_branch'] == 'production-reserved', 'Branch de produção divergente')
    configs = pages['deployment_configs']
    require(configs['preview']['services']['NEXO_API']['service'] == WORKER, 'Binding de preview divergente')
    production = json.dumps(configs.get('production', {}))
    require(WORKER not in production and db_id not in production, 'Produção compartilha recurso')
    require(not pages.get('canonical_deployment') or
            pages['canonical_deployment'].get('environment') == 'production', 'Ambiente inesperado')
    applied = [row['name'] for row in query(db_id, 'SELECT name FROM d1_migrations ORDER BY id')]
    require(applied and applied == MIGRATIONS[:len(applied)], 'Histórico D1 incompatível')
    print('Pages de preview, Worker privado e D1 dedicado conferidos. Migrações registradas:', len(applied))
    return db_id, applied


def private_worker():
    """O Worker da API é privado: só o Pages fala com ele, pelo vínculo de serviço. Uma rota de zona ou um domínio
    próprio apontando para ele exporia a API sem as proteções do Pages (métodos e origem) e, no domínio do site,
    responderia no lugar das páginas. Encontrado, a publicação para até a rota ser retirada."""
    checked = []
    status, ok, zones = probe('/zones?per_page=50', root=True)
    for zone in (zones if ok and isinstance(zones, list) else []):
        status, ok, routes = probe('/zones/' + str(zone.get('id')) + '/workers/routes', root=True)
        if ok and isinstance(routes, list):
            checked.append('rotas de ' + str(zone.get('name')))
            exposed = [str(r.get('pattern')) for r in routes if r.get('script') == WORKER]
            require(not exposed, 'Worker privado exposto por rota de zona (' + ', '.join(exposed) + '): retire a rota em Workers → Domínios e rotas')
    status, ok, domains = probe('/workers/domains')
    if ok and isinstance(domains, list):
        checked.append('domínios próprios de Workers')
        exposed = [str(d.get('hostname')) for d in domains if d.get('service') == WORKER]
        require(not exposed, 'Worker privado exposto por domínio próprio (' + ', '.join(exposed) + '): retire o domínio do Worker')
    print('Worker privado sem rota nem domínio próprio' + (' (conferido: ' + ', '.join(checked) + ')' if checked else ' visíveis para esta credencial (rotas não legíveis)'))


def sending_domain():
    """Domínio remetente configurado, conferido pela API quando a credencial da esteira consegue ler a zona.
    Um problema visível (zona inativa, envio desligado ou DNS incompleto) deixa o Worker sem envio, e a entrada
    para na etapa do código (acesso protegido). Se a credencial não lê a zona, vale o domínio configurado."""
    if not MAIL_DOMAIN:
        print('Envio de e-mail: desligado na configuração; entrada protegida até a configuração')
        return None
    status, ok, zones = probe('/zones?name=' + MAIL_DOMAIN, root=True)
    zone = next((z for z in zones if z.get('name') == MAIL_DOMAIN), None) if ok and isinstance(zones, list) else None
    if not zone:
        print('Envio de e-mail: a credencial da esteira não lê a zona do domínio (HTTP ' + str(status) + '); vale o domínio configurado')
        return MAIL_DOMAIN
    if zone.get('status') != 'active':
        print('Envio de e-mail: a zona do domínio ainda não está ativa; entrada protegida até a ativação')
        return None
    base = '/zones/' + str(zone.get('id')) + '/email/sending/subdomains'
    status, ok, subs = probe(base, root=True)
    if not ok or not isinstance(subs, list):
        print('Envio de e-mail: zona ativa; a credencial da esteira não lê o Email Sending (HTTP ' + str(status) + '); vale o domínio configurado')
        return MAIL_DOMAIN
    sub = next((x for x in subs if x.get('name') == MAIL_DOMAIN), None)
    if not sub or sub.get('enabled') is not True:
        print('Envio de e-mail: o domínio não está habilitado no Email Sending; entrada protegida até a configuração')
        return None
    status, ok, dns = probe(base + '/' + str(sub.get('tag')) + '/dns/status', root=True)
    if ok and isinstance(dns, dict) and dns.get('status') != 'ready':
        print('Envio de e-mail: registros DNS do domínio incompletos (' + str(dns.get('status')) + '); entrada protegida até a correção')
        return None
    print('Envio de e-mail: domínio conferido pela API (zona ativa, envio habilitado' + (' e DNS pronto)' if ok else ')'))
    return MAIL_DOMAIN


def verified_destinations():
    """Quantos endereços de destino verificados existem (o envio gratuito só alcança esses endereços)."""
    status, ok, items = probe('/email/routing/addresses?per_page=50')
    return sorted({(i.get('email') or '').lower() for i in items if i.get('verified')}) if ok and isinstance(items, list) else []


def configure(db_id, revision):
    domain = sending_domain()
    config = {
        'name': WORKER, 'main': 'services/api/worker.mjs', 'compatibility_date': '2026-12-01',
        'workers_dev': False, 'preview_urls': False, 'observability': {'enabled': False},
        'vars': {'QA_REVISION': revision, 'NEXO_ENV': 'homologacao', 'PIX_MODE': 'simulated', 'MAIL_MODE': 'simulated',
                 'NEXO_ADMIN_EMAIL': ADMIN_EMAIL, 'SITE_URL': SITE},
        # Rotina agendada (gratuita): fila de e-mails e acompanhamentos da central de comunicação a cada 15 minutos.
        'triggers': {'crons': ['*/15 * * * *']},
        'd1_databases': [{'binding': 'DB', 'database_name': DATABASE, 'database_id': db_id,
                          'migrations_dir': 'database/migrations'}]
    }
    if domain:
        sender = 'acesso@' + domain
        config['vars']['MAIL_FROM'] = sender
        config['send_email'] = [{'name': 'EMAIL', 'allowed_sender_addresses': [sender]}]
        verified = verified_destinations()
        print('Envio de e-mail: Cloudflare Email Sending com remetente no domínio habilitado;',
              len(verified), 'destino(s) verificado(s); conta administrativa', 'verificada' if ADMIN_EMAIL in verified else 'não conferida ou ainda não verificada',
              '· aluno de teste', 'verificado' if TEST_STUDENT in verified else 'não conferido ou ainda não verificado')
    CONFIG.write_text(json.dumps(config), encoding='utf8')


def api(path, status=200, body=None, cookie=None, method=None):
    headers = {'Cache-Control': 'no-cache'}
    if body is not None:
        headers['Origin'] = SITE
    if cookie:
        headers['Cookie'] = cookie
    code, response, raw = http(SITE + '/api/v1/' + path, headers, body, method)
    if code != status:
        print('Resposta inesperada, formato', response.get_content_type(), 'HTTP', code)
    require(code == status, 'HTTP ' + str(code) + ' inesperado em ' + path.split('?')[0])
    if status == 200 and path.startswith(('admin/finance.csv', 'admin/overview.csv')):
        require(raw.startswith(b'\xef\xbb\xbfIndicador;Valor') and b'@' not in raw, 'CSV inválido')
        return None
    require('application/json' in response.get('content-type', ''), 'Contrato de resposta inválido')
    return json.loads(raw)


def session_for(db_id, user_id, seconds=300):
    """Sessão efêmera criada pela própria esteira, que já tem acesso de escrita ao D1 dedicado.
    Não existe rota na aplicação para isso; o token não é impresso e a sessão é revogada ao final."""
    token = secrets.token_hex(32)
    query(db_id, 'INSERT INTO sessions(token_hash,user_id,expires_at,absolute_at,created_at,last_seen_at) '
                 'VALUES (?,?,unixepoch()+?,unixepoch()+?,unixepoch(),unixepoch())',
          hashlib.sha256(token.encode()).hexdigest(), user_id, seconds, seconds)
    return '__Host-nexo=' + token


def end_session(db_id, cookie):
    """Revoga só a sessão efêmera criada pela esteira (as sessões abertas pelo titular continuam valendo)."""
    token = cookie.split('=', 1)[1]
    query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE token_hash=? AND revoked_at IS NULL', hashlib.sha256(token.encode()).hexdigest())


def pbkdf2(password, salt):
    return hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), PBKDF2_ITERATIONS, 32).hex()


def password_ok(password, email):
    local = email.split('@')[0]
    return (isinstance(password, str) and 10 <= len(password) <= 128 and re.search(r'[A-Za-zÀ-ÿ]', password)
            and re.search(r'\d', password) and not (len(local) >= 4 and local in password.lower()))


def grant_staff(db_id, uid):
    """Conta temporária da esteira na equipe com o perfil Administrador, só enquanto dura a verificação."""
    query(db_id, "INSERT INTO team_members(user_id,role_id) VALUES (?,'administrador')", uid)


def retire_staff(db_id, uid, email):
    """Desativa a conta temporária (histórico preservado) e só então tira o vínculo com a equipe: uma conta
    desativada não conta como administrador, então a proteção do último administrador não é afetada."""
    query(db_id, "UPDATE users SET role='student' WHERE id=? AND email=? AND role='admin'", uid, email)
    query(db_id, "DELETE FROM team_members WHERE user_id=? AND user_id IN (SELECT id FROM users WHERE role<>'admin')", uid)


def provision_admin(db_id):
    """Conta administrativa inicial: e-mail fixo, senha só pelo segredo NEXO_HML_ADMIN_INITIAL_PASSWORD.
    Cria uma única vez e nunca redefine a senha numa publicação. Nada é impresso além da situação."""
    password = os.environ.get('NEXO_HML_ADMIN_INITIAL_PASSWORD', '')
    found = query(db_id, 'SELECT u.id,u.role,c.user_id AS cred FROM users u LEFT JOIN account_credentials c ON c.user_id=u.id WHERE u.email=?', ADMIN_EMAIL)
    if found and found[0]['role'] == 'admin' and found[0]['cred']:
        # Equipe e acessos: sem nenhum administrador ativo (ex.: base anterior aos perfis), a conta institucional
        # recebe o perfil Administrador. Havendo administrador, o perfil definido pela equipe é mantido.
        if not query(db_id, ACTIVE_ADMINS):
            query(db_id, "INSERT INTO team_members(user_id,role_id) VALUES (?,'administrador') "
                         "ON CONFLICT(user_id) DO UPDATE SET role_id='administrador', updated_at=unixepoch()", found[0]['id'])
            print('Perfil Administrador atribuído à conta institucional (nenhum administrador ativo)')
        print('Conta administrativa inicial já provisionada; senha preservada')
        return
    require(not found or found[0]['role'] == 'admin', 'E-mail administrativo em uso por perfil de aluno: intervenção manual necessária')
    if not password:
        print('Configuração pendente: segredo NEXO_HML_ADMIN_INITIAL_PASSWORD ausente; conta administrativa inicial não provisionada')
        return
    if not password_ok(password, ADMIN_EMAIL):
        print('Configuração pendente: a senha inicial definida no segredo não atende à política (10+ caracteres, letras e números)')
        return
    uid = found[0]['id'] if found else str(uuid.uuid4())
    salt = secrets.token_hex(16)
    if not found:
        query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'admin')", uid, ADMIN_EMAIL)
    query(db_id, 'INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at) '
                 'VALUES (?,?,?,?,?,unixepoch())', uid, 'Equipe NeXo', pbkdf2(password, salt), salt, PBKDF2_ITERATIONS)
    query(db_id, "INSERT INTO team_members(user_id,role_id) VALUES (?,'administrador') "
                 "ON CONFLICT(user_id) DO UPDATE SET role_id='administrador', updated_at=unixepoch()", uid)
    query(db_id, "INSERT INTO audit_events(id,actor_id,action,entity_id) VALUES (?,?,'admin.provision',?)", str(uuid.uuid4()), uid, uid)
    print('Conta administrativa inicial provisionada com a senha do segredo (valor não exibido)')


def retire_invites(db_id):
    """Convites ficam só como histórico: os pendentes são invalidados nesta homologação."""
    pending = query(db_id, 'SELECT count(*) AS n FROM login_invites WHERE used_at IS NULL')[0]['n']
    if pending:
        query(db_id, 'UPDATE login_invites SET used_at=unixepoch() WHERE used_at IS NULL')
    print('Convites pendentes invalidados:', pending, '(histórico preservado; nenhuma rota emite, aceita ou renova convites)')


def mail_outcome(db_id, code, raw):
    """Explica a resposta da entrada com o endereço fictício da esteira. Com o envio ligado no Worker, a recusa
    precisa vir do provedor e dizer respeito ao destinatário (endereço fora dos verificados): isso mostra que o
    Worker alcançou o Email Sending com remetente e mensagem válidos. Qualquer outra falha reprova a publicação."""
    if code == 202:
        return 'código enviado'
    bound = any(b.get('name') == 'EMAIL' for b in cloud('/workers/scripts/' + WORKER + '/settings')['bindings'])
    if not bound:
        return 'sem envio configurado no Worker'
    try:
        detail = json.loads(raw).get('code')
    except ValueError:
        detail = None
    last = query(db_id, "SELECT error_code FROM mail_deliveries WHERE provider='cloudflare' AND status='failed' ORDER BY created_at DESC, rowid DESC LIMIT 1")
    error = (last[0]['error_code'] if last else None) or 'sem código'
    require(detail == 'mail_restricted' or error.startswith('E_RECIPIENT'),
            'Envio de e-mail pelo Worker recusado pelo provedor por motivo que não é o destinatário: ' + error)
    return 'envio ligado no Worker; o provedor recusou o endereço fictício por não ser destinatário verificado'


def verify_access(db_id):
    """Entrada real na homologação publicada: senha errada recusada, código errado, certo e reutilizado.
    O desafio de código é gravado pela esteira com um código aleatório que não é impresso."""
    uid, password = str(uuid.uuid4()), 'Qa' + secrets.token_hex(8) + '7'
    email = 'acesso-' + uid + '@example.invalid'
    salt = secrets.token_hex(16)
    try:
        query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'student')", uid, email)
        query(db_id, 'INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at) '
                     'VALUES (?,?,?,?,?,unixepoch())', uid, 'QA de acesso', pbkdf2(password, salt), salt, PBKDF2_ITERATIONS)
        api('account/login', 401, {'email': email, 'password': 'Errada123456'})
        code, response, raw = http(SITE + '/api/v1/account/login', {'Origin': SITE, 'Cache-Control': 'no-cache'},
                                   {'email': email, 'password': password}, 'POST')
        require(code in (202, 503) and '__Host-nexo=' not in ''.join(response.get_all('Set-Cookie') or []),
                'Senha certa não pode abrir sessão sem o código')
        print('Senha errada HTTP 401; senha certa HTTP', code, '(' + mail_outcome(db_id, code, raw) + '), sem sessão')
        challenge, pin = secrets.token_hex(32), str(secrets.randbelow(1000000)).zfill(6)
        digest = hashlib.sha256(challenge.encode()).hexdigest()
        query(db_id, 'UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL', uid)
        query(db_id, 'INSERT INTO login_challenges(id_hash,user_id,code_hash,destination,purpose,sent_at,expires_at) '
                     "VALUES (?,?,?,?,'login',unixepoch(),unixepoch()+300)",
              digest, uid, hashlib.sha256((digest + ':' + pin).encode()).hexdigest(), 'ac•••@example.invalid')
        cookie = '__Host-nexo-desafio=' + challenge
        wrong = str((int(pin) + 1) % 1000000).zfill(6)
        api('account/code', 400, {'code': wrong}, cookie)
        code, response, raw = http(SITE + '/api/v1/account/code', {'Origin': SITE, 'Cookie': cookie, 'Cache-Control': 'no-cache'}, {'code': pin}, 'POST')
        session = next((c.split(';')[0] for c in (response.get_all('Set-Cookie') or []) if c.startswith('__Host-nexo=')), None)
        require(code == 200 and session and all(k in ''.join(response.get_all('Set-Cookie')) for k in ['HttpOnly', 'Secure', 'SameSite=Strict']), 'Código certo não abriu a sessão')
        require(api('me', cookie=session)['id'] == uid, 'Sessão de outra conta')
        require(api('account/code', 400, {'code': pin}, cookie).get('restart') is True, 'Código reutilizado aceito')
        api('admin/students', 403, cookie=session)
        api('logout', body={}, cookie=session)
        api('me', 401, cookie=session)
        api('admin/invites', 401)
        print('Código errado HTTP 400, código certo HTTP 200 com cookie HttpOnly/Secure/SameSite, reutilizado recusado; aluno sem Administração; saída encerra a sessão')
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)
        query(db_id, 'UPDATE login_challenges SET used_at=unixepoch() WHERE user_id=? AND used_at IS NULL', uid)


# Páginas que o Pages entrega ao _worker.js para decidir o endereço (domínio do site ou .pages.dev).
WORKER_PAGES = ('/aluno', '/gestao', '/entrar', '/cadastro')


def run_cli(*args):
    """Wrangler da esteira, sem telemetria; a saída só aparece se falhar (sem dados do banco no registro)."""
    done = subprocess.run([WRANGLER, *args], capture_output=True, text=True,
                          env={**os.environ, 'WRANGLER_SEND_METRICS': 'false', 'CI': '1'})
    require(done.returncode == 0, 'Wrangler falhou em ' + ' '.join(args[:2]) + ': ' + (done.stderr or done.stdout)[-400:])


def primary_key(db_id, table):
    cols = sorted((c['pk'], c['name']) for c in query(db_id, "SELECT name, pk FROM pragma_table_info(?)", table) if c['pk'])
    require(cols, 'Tabela sem chave primária: ' + table)
    return [name for _, name in cols]


def identifiers(db_id, table, key):
    return {json.dumps([row[k] for k in key]) for row in query(db_id, 'SELECT ' + ','.join(key) + ' FROM ' + table)}


def database_ids():
    found = {db.get('name'): str(uuid.UUID(db['uuid'])) for db in cloud('/d1/database?per_page=100')
             if db.get('name') in (DATABASE, FROZEN_DATABASE)}
    require(set(found) == {DATABASE, FROZEN_DATABASE}, 'Bancos da homologação ausentes')
    return found[DATABASE], found[FROZEN_DATABASE]


def preserved_identifiers(new_id, old_id):
    """Todo identificador da publicação congelada existe na homologação independente (contas, pedidos, matrículas,
    progresso, anotações, tentativas e certificados). Devolve a contagem conferida por tabela."""
    counts = {}
    for table in IDENTITY_TABLES:
        key = primary_key(old_id, table)
        old = identifiers(old_id, table, key)
        missing = old - identifiers(new_id, table, key)
        require(not missing, 'Identificadores da publicação congelada ausentes na homologação independente: ' + table)
        counts[table] = len(old)
    return counts


def bootstrap(revision):
    """Homologação independente: na primeira publicação, copia o banco congelado (esquema, histórico de migrações e
    dados, com os mesmos identificadores), publica o Worker próprio e liga o Pages ao Worker. Nas seguintes, só confere.
    Nada é gravado no banco, no Worker ou no Pages congelados."""
    require(DATABASE != FROZEN_DATABASE and PROJECT != FROZEN_PROJECT, 'A homologação independente não pode usar os recursos congelados')
    new_id, old_id = database_ids()
    tables = query(new_id, "SELECT count(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' "
                           "AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'")[0]['n']
    if not tables:
        dump = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'homologacao-congelada.sql'
        run_cli('d1', 'export', FROZEN_DATABASE, '--remote', '--output', str(dump))
        try:
            run_cli('d1', 'execute', DATABASE, '--remote', '--file', str(dump), '--yes')
        finally:
            dump.unlink(missing_ok=True)
        print('Banco da homologação independente criado como cópia do banco congelado (esquema, migrações e dados)')
    counts = preserved_identifiers(new_id, old_id)
    print('Identificadores preservados na homologação independente:', ', '.join(f'{t} {n}' for t, n in counts.items()))
    scripts = [w.get('id') for w in cloud('/workers/scripts')]
    if WORKER not in scripts:
        configure(new_id, revision)
        run_cli('deploy', '--config', str(CONFIG))
        print('Worker privado da homologação independente publicado:', WORKER)
    project = cloud('/pages/projects/' + PROJECT)
    services = project['deployment_configs']['preview'].get('services') or {}
    if (services.get('NEXO_API') or {}).get('service') != WORKER:
        require(not services, 'O Pages da homologação independente já tem outra ligação')
        cloud('/pages/projects/' + PROJECT, {'deployment_configs': {'preview': {'services': {'NEXO_API': {'service': WORKER, 'environment': 'production'}},
                                                                         'compatibility_date': '2026-12-16'}}}, method='PATCH')
        print('Pages da homologação independente ligado ao Worker', WORKER)


def verify_frozen_domain():
    """A publicação congelada no domínio comercial não muda com esta esteira: o domínio continua respondendo com a
    versão congelada. Domínio fora do ar só gera aviso."""
    try:
        code, _, raw = http(PUBLIC_SITE + '/api/v1/health', {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0'})
        live = json.loads(raw).get('revision') if code == 200 else None
    except (OSError, ValueError):
        code, live = 0, None
    if code != 200:
        print('Aviso: o domínio comercial não respondeu agora (HTTP ' + str(code) + '); nada foi conferido nele')
        return
    require(live == FROZEN_REVISION, 'O domínio comercial deixou de servir a publicação congelada')
    print('Domínio comercial intocado: continua na publicação congelada ' + FROZEN_REVISION[:7] + ', separado desta homologação')


def verify_pages(revision):
    links = {'/': ['id="catalogo"', 'id="vitrine"', 'src="/capas-imagens.js"', 'href="/aluno"', 'href="/certificado"', 'hero-1920.webp', 'src="/avaliacoes.js"',
                   'id="cart-link"', 'id="cart-live"', 'data-cert-doc', 'Comece a aprender hoje', 'como-funciona-pessoa-960.webp'],
             '/aluno': ['src="/student.js"', 'src="/capas.js"', 'src="/sessao.js"', 'src="/estudo.js"', 'id="player"', 'id="profileForm"', 'Central de Suporte',
                        'href="#evolucao"', 'id="evolutionView"', 'href="#materiais"', 'id="libraryView"'], '/gestao': ['src="/gestao.js"', 'src="/painel.js"', 'src="/ofertas.js"', 'id="ofertas"', 'id="pedidos"', 'src="/pedidos.js"', 'id="imagens"', 'src="/imagens.js"', 'id="avaliacoes"', 'id="sidebar"', 'src="/gestao-academico.js"',
                        'src="/adm-base.js"', 'src="/adm-telas.js"', 'src="/adm-conteudo.js"', 'src="/adm-equipe.js"', 'id="telaVisao"', 'id="telaEquipe"', 'href="/gestao.css"',
                        'src="/planilha.js"', 'src="/adm-relatorios.js"', 'id="telaRelatorios"', 'data-route="relatorios"',
                        'src="/avaliacoes-ia-gestao.js"', 'data-panel="cursos/previa"', 'src="/emails-gestao.js"', 'data-panel="atendimento/emails"', 'src="/assinaturas-gestao.js"', 'data-panel="atendimento/assinaturas"', 'src="/automacoes-gestao.js"', 'data-panel="atendimento/automacoes"',
                        'data-panel="atendimento/recados"', 'data-panel="certificados/trilhas"', 'src="/evolucao-gestao.js"', 'data-panel="avaliacoes/evolucao"',
                        'src="/biblioteca-gestao.js"', 'data-panel="aulas/biblioteca"', 'src="/carrinhos-gestao.js"', 'data-panel="vendas/carrinhos"',
                        'src="/painel-comercial.js"', 'data-panel="vendas/painel"', 'src="/tutor-gestao.js"', 'data-panel="aulas/tutor"'],
             '/certificado': ['id="lookup"', 'src="/certificado.js"', 'id="result"', 'name="codigo"'],
             '/cursos': ['id="courses"', 'src="/catalogo-data.js"'], '/curso': ['id="course-root"', 'src="/nexo.js"', 'src="/capas.js"', 'id="investimento"'],
             '/cursos/excel-basico': ['id="course-root"', '"@type": "Course"', 'data-reviews="course"', 'data-cert-doc', 'class="trail-steps"'],
             '/sobre': ['href="/nexo.css"', 'mailto:suporteNeXo@outlook.com', 'sobre-proposito-1080.webp', 'sobre-missao-1080.webp', 'sobre-visao-1080.webp'], '/como-funciona': ['como-funciona-pessoa-960.webp'],
             '/avaliacoes': ['data-reviews="page"'], '/duvidas': ['<details>', 'mailto:suporteNeXo@outlook.com'], '/contato': ['mailto:suporteNeXo@outlook.com'],
             '/privacidade': ['LGPD', 'Lei nº 13.709/2018'], '/termos': ['Direito de arrependimento', 'Lei nº 8.078/1990'],
             '/entrar': ['id="login-form"', 'src="/conta.js"', 'id="code-step"', 'src="/sessao.js"'], '/cadastro': ['id="register-form"', 'id="code-step"'],
             '/confirmar-email': ['url=/entrar'], '/acesso-homologacao': ['url=/entrar'],
             '/checkout': ['id="step-id"', 'src="/checkout.js"', 'id="co-watch"', 'id="sum-items"'],
             '/descadastro': ['id="unsub"', 'src="/descadastro.js"', 'data-tipo="ofertas"'],
             '/combos': ['id="mod-3"', 'Melhor custo-benefício', 'src="/combos.js"', 'src="/carrinho.js"'],
             '/carrinho': ['id="cart-summary"', 'src="/combos.js"', 'id="cart-restore"']}
    # Páginas públicas: nenhum atalho administrativo e nenhuma menção ao ambiente de teste.
    # Páginas públicas também sem a prévia de avaliações criadas por IA (fora do site desde 19/12/2026).
    forbidden = [b'href="/gestao"', b'href="/admin"', b'Ambiente de homologa', b'curso livre', b'Cursos livres', b'Painel demonstrativo',
                 b'Convite descart', b'com convite', 'validação pedagógica'.encode(), b'Ver cat\xc3\xa1logo completo',
                 b'data-ia-reviews', b'/avaliacoes-ia.js']
    for route, markers in links.items():
        code, headers, data = http(SITE + route + '?qa=' + revision, {'Cache-Control': 'no-cache'})
        data = unversioned(data)
        require(code == 200 and all(m.encode() in data for m in markers), 'Página de QA divergente em ' + route)
        if route in WORKER_PAGES:
            # Estas páginas passam pelo _worker.js (apps/public/_routes.json): os cabeçalhos de segurança dos
            # arquivos estáticos precisam continuar presentes.
            require(headers.get('X-Frame-Options') == 'DENY' and headers.get('X-Content-Type-Options') == 'nosniff' and
                    (route in ('/aluno', '/gestao') or "frame-ancestors 'none'" in (headers.get('Content-Security-Policy') or '')),
                    'Página servida sem os cabeçalhos de segurança em ' + route)
        if route not in ('/gestao', '/aluno', '/confirmar-email', '/acesso-homologacao'):
            require(not any(f in data for f in forbidden), 'Página pública com atalho administrativo ou texto de teste em ' + route)
    code, _, _ = http(SITE + '/admin?qa=' + revision, {'Cache-Control': 'no-cache'})
    require(code == 404, 'O painel demonstrativo público deveria ter sido retirado (/admin)')
    # Links antigos da Área do Aluno (e-mails e favoritos) levam ao endereço novo, com a consulta preservada.
    code, headers, _ = http(SITE + '/student?qa=' + revision, {'Cache-Control': 'no-cache'})
    require(code == 301 and headers.get('Location') == '/aluno?qa=' + revision, 'O endereço antigo /student não leva a /aluno')
    print('Links HTTP 200 conferidos em', len(links), 'páginas, sem atalhos administrativos nas páginas públicas e /admin com 404')
    # Web Analytics (prioridade 20): o Pages acrescenta o script do Cloudflare Web Analytics às páginas e a CSP o permite.
    # Conferência informativa (o envio da medição é conferido depois, pela API de análise).
    code, headers, data = http(SITE + '/cursos?qa=' + revision, {'Cache-Control': 'no-cache'})
    beacon = b'static.cloudflareinsights.com/beacon.min.js' in data
    allowed = 'https://static.cloudflareinsights.com' in (headers.get('Content-Security-Policy') or '')
    print('Web Analytics:', 'script presente em /cursos' if beacon else 'script ainda ausente em /cursos', '·',
          'CSP permite o script' if allowed else 'CSP ainda bloqueia o script')
    verify_reviews(revision)
    verify_frozen_domain()


def domain_problem(revision):
    """None quando o domínio do site serve esta versão e separa os endereços como esperado; senão, a divergência
    observada (com o que o domínio respondeu). Começa com "Aviso" quando o domínio nem respondeu."""
    agent = {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0'}
    try:
        code, _, raw = http(PUBLIC_SITE + '/api/v1/health', dict(agent))
        live = json.loads(raw).get('revision') if code == 200 else None
    except (OSError, ValueError):
        code, live = 0, None
    if code != 200:
        return 'Aviso: o domínio do site não respondeu agora (HTTP ' + str(code) + '); nada foi conferido nele'
    try:
        if live != revision:
            return 'O domínio do site está servindo outra versão'
        # A API responde pela versão do Worker; o arquivo estático mostra qual publicação do Pages o domínio serve.
        code, _, data = http(PUBLIC_SITE + '/nexo.css?qa=' + revision, dict(agent))
        if code != 200 or data != Path('apps/public/nexo.css').read_bytes():
            return 'O domínio do site ainda serve os arquivos de outra publicação (HTTP ' + str(code) + ')'
        # Endereços da produção (prioridade 04): site, Área do Aluno e entrada no domínio; links antigos de /student
        # levam a /aluno; a Administração fica em admin.<domínio>.
        admin = PUBLIC_SITE.replace('://', '://admin.')
        expected = (('/aluno', 200, None), ('/student', 301, '/aluno'), ('/gestao', 302, admin + '/gestao'), ('/entrar', 200, None),
                    ('/cadastro', 200, None), ('/cursos', 200, None), ('/entrar?next=%2Fcheckout', 200, None))
        for route, want, target in expected:
            code, headers, _ = http(PUBLIC_SITE + route, dict(agent))
            if code != want or headers.get('Location') != target:
                return 'O domínio do site respondeu fora do esperado em ' + route.split('?')[0] + ' (HTTP ' + str(code) + \
                       (', destino ' + str(headers.get('Location')) if headers.get('Location') else '') + ')'
    except OSError:
        return 'Aviso: o domínio do site parou de responder durante a conferência'
    return None


VERSIONED = re.compile(rb'(?:src|href)="(/[A-Za-z0-9_./-]+\.(?:js|css))\?v=([0-9a-f]{10})"')


def unversioned(data):
    """HTML sem a versão de conteúdo dos estilos e scripts (?v=...), para comparar com os marcadores fixos."""
    return re.sub(rb'\?v=[0-9a-f]{10}"', b'"', data)


def verify_domain_assets():
    """Estilos e scripts que o domínio entrega para a página de um curso: cada endereço traz a versão do conteúdo
    (?v=) e o arquivo recebido pelo domínio precisa ter exatamente essa versão. Antes da versão no endereço, o cache
    da Cloudflare do domínio entregava nexo.css, nexo.js e catalogo-data.js da publicação anterior por horas."""
    agent = {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0'}
    code, _, html = http(PUBLIC_SITE + '/cursos/excel-basico', dict(agent))
    require(code == 200, 'O domínio não entregou /cursos/excel-basico (HTTP ' + str(code) + ')')
    refs = sorted(set(VERSIONED.findall(html)))
    require(len(refs) >= 6, 'A página do curso no domínio não traz a versão nos estilos e scripts')
    for path, version in refs:
        url = PUBLIC_SITE + path.decode() + '?v=' + version.decode()
        code, headers, data = http(url, dict(agent))
        require(code == 200 and hashlib.sha256(data).hexdigest()[:10] == version.decode(),
                'O domínio entregou ' + path.decode() + ' diferente da versão publicada (HTTP ' + str(code) + ', cache ' +
                str(headers.get('CF-Cache-Status')) + ')')
    return len(refs)


def verify_domain(revision):
    """Domínio do site de venda: precisa servir esta mesma publicação e levar a Área do Aluno, a Administração e a
    entrada sem compra ao endereço .pages.dev. A troca de publicação no domínio pode levar alguns segundos, por
    isso a conferência é repetida. Domínio fora do ar só gera aviso (DNS e certificado ficam fora desta
    publicação); resposta divergente reprova."""
    if not PUBLIC_SITE:
        return
    for attempt in range(18):
        problem = domain_problem(revision)
        if not problem:
            break
        if problem.startswith('Aviso'):
            print(problem)
            return
        if attempt < 17:
            time.sleep(5)
    else:
        raise RuntimeError(problem)
    # O endereço com www é levado ao principal por uma regra de redirecionamento da zona (fora do repositório).
    try:
        code, headers, _ = http(PUBLIC_SITE.replace('://', '://www.') + '/cursos?x=1', {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0'})
    except OSError:
        code, headers = 0, {}
    www = code in (301, 302, 308) and headers.get('Location') == PUBLIC_SITE + '/cursos?x=1'
    assets = verify_domain_assets()
    print('Domínio do site conferido: mesma publicação; site, Área do Aluno (/aluno) e entrada no domínio, Administração em admin.;',
          'www leva ao endereço principal' if www else 'AVISO: www não levou ao endereço principal (HTTP ' + str(code) + ')',
          '; estilos e scripts da página de curso com a versão desta publicação (' + str(assets) + ' arquivos)')


def domain_report():
    """Somente leitura: o que o domínio do site responde nas páginas que mudam de endereço (para diagnóstico)."""
    lines = []
    for url in [PUBLIC_SITE + r for r in WORKER_PAGES + ('/cursos', '/nexo.css')] + [PUBLIC_SITE.replace('://', '://www.') + '/cursos']:
        try:
            code, headers, data = http(url, {'Cache-Control': 'no-cache', 'User-Agent': 'NeXoCursos-QA/1.0'})
            same = ', arquivo ' + ('igual ao' if data == Path('apps/public/nexo.css').read_bytes() else 'diferente do') + ' repositório' if url.endswith('.css') else ''
            lines.append('Domínio ' + url.split('://')[1] + ': HTTP ' + str(code) + (', destino ' + str(headers.get('Location')) if headers.get('Location') else '') +
                         same + ', cache ' + str(headers.get('CF-Cache-Status') or 'sem indicação'))
        except OSError as problem:
            lines.append('Domínio ' + url.split('://')[1] + ': sem resposta (' + type(problem).__name__ + ')')
    return lines


def verify_reviews(revision):
    """Avaliações dos alunos: a vitrine só mostra avaliações reais aprovadas. Os perfis, retratos e relatos de teste
    saíram do site: nenhuma página carrega a prévia antiga e os arquivos de exemplo não respondem mais."""
    for route in ('/', '/cursos', '/avaliacoes', '/cursos/excel-basico'):
        code, _, data = http(SITE + route + '?qa=' + revision, {'Cache-Control': 'no-cache'})
        text = data.decode('utf-8', 'replace')
        require(code == 200 and 'exemplos.js' not in text and 'Avaliações de exemplo' not in text and 'gerados por IA' not in text,
                'Página ainda traz a prévia das avaliações de exemplo: ' + route)
    for route in ('/', '/avaliacoes', '/cursos/excel-basico'):
        code, _, data = http(SITE + route + '?qa=' + revision, {'Cache-Control': 'no-cache'})
        require(b'Avalia\xc3\xa7\xc3\xb5es dos alunos' in data and b'src="/avaliacoes.js"' in unversioned(data), 'Seção "Avaliações dos alunos" ausente em ' + route)
    for path in ('/exemplos.js', '/exemplos.css', '/exemplos/avaliacoes.json'):
        code, _, _ = http(SITE + path + '?qa=' + revision, {'Cache-Control': 'no-cache'})
        require(code == 404, 'Arquivo de exemplo ainda publicado: ' + path)
    public = api('reviews')
    require(isinstance(public.get('count'), int) and isinstance(public.get('items'), list) and len(public['items']) <= public['count'] and
            (public['average'] is None) == (not public['enough']), 'Avaliações públicas fora do formato esperado')
    require(all({'age', 'city', 'uf', 'photo'} <= set(item) for item in public['items']), 'Avaliações sem idade, cidade, estado e foto no formato da 0053')
    # Foto de avaliação: só a aprovada de avaliação aprovada; um identificador qualquer não responde.
    code, _, _ = http(SITE + '/api/v1/reviews/' + str(uuid.uuid4()) + '/foto', {'Cache-Control': 'no-cache'})
    require(code == 404, 'Rota de foto de avaliação respondendo sem avaliação aprovada')
    code, _, _ = http(SITE + '/avaliacoes-ia.js?qa=' + revision, {'Cache-Control': 'no-cache'})
    require(code == 404, 'O script da prévia de avaliações criadas por IA ainda está publicado')
    print('Avaliações dos alunos: ' + str(public['count']) + ' publicada(s) de alunos matriculados; arquivos de exemplo e prévia fora do site;',
          'foto só de avaliação aprovada')


def check_version(revision):
    for attempt in range(12):
        health = api('health')
        if health.get('revision') == revision and health.get('status') == 'ok':
            for asset in sorted(p.name for p in Path('apps/public').glob('*.js') if p.name != '_worker.js') + \
                         sorted(p.name for p in Path('apps/public').glob('*.css')) + \
                         sorted(str(p.relative_to('apps/public')) for p in Path('apps/public/assets').rglob('*') if p.suffix in ('.webp', '.svg')):
                status, _, data = http(SITE + '/' + asset + '?qa=' + revision, {'Cache-Control': 'no-cache'})
                if status != 200 or data != (Path('apps/public') / asset).read_bytes():
                    break
            else:
                print('Preview HTTPS, CSS, JS e imagens (cursos e capa de fundo) conferidos com o commit', revision)
                break
        if attempt < 11:
            time.sleep(5)
    else:
        raise RuntimeError('Preview ainda não corresponde à revisão esperada')
    verify_pages(revision)
    require(isinstance(api('courses').get('items'), list), 'Catálogo indisponível')
    api('admin/students', 401)
    print('health HTTP 200, courses HTTP 200, admin/students sem sessão HTTP 401')


def smoke(db_id):
    # Dados fictícios persistem como histórico. O acesso de QA é efêmero e não usa segredo institucional.
    admin_id = str(uuid.uuid4())
    qa_email = 'qa-' + admin_id + '@example.invalid'
    student_id = None
    try:
        query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'admin')", admin_id, qa_email)
        grant_staff(db_id, admin_id)
        admin = session_for(db_id, admin_id)
        require(api('me', cookie=admin)['role'] == 'admin', 'Perfil de QA inesperado')
        print('Admin efêmero com sessão da esteira')
        course = api('admin/courses', 201, {'title': 'QA de homologação ' + admin_id[:8]}, admin)
        require(course.get('status') == 'draft', 'O curso deveria ser rascunho')
        student_email = 'aluno-' + admin_id + '@example.invalid'
        student = api('admin/students', 201, {'email': student_email}, admin)
        candidate = str(uuid.UUID(student['id']))
        require(query(db_id, 'SELECT role FROM users WHERE id=? AND email=?', candidate, student_email) ==
                [{'role': 'student'}], 'Persistência de aluno não confirmada')
        student_id = candidate
        require(any(r['id'] == course['id'] for r in api('admin/courses', cookie=admin)['items']), 'Curso ausente')
        require(any(r['id'] == student_id for r in api('admin/students', cookie=admin)['items']), 'Aluno ausente')
        require(query(db_id, 'SELECT status FROM course_versions WHERE course_id=?', course['id']) ==
                [{'status': 'draft'}], 'Persistência de rascunho não confirmada')
        print('API → D1 → nova leitura por Pages: rascunho e aluno persistiram')
        api('admin/invites', 404, {'userId': student_id}, admin)
        pupil = session_for(db_id, student_id)
        require(api('admin/students/sessions', body={'userId': student_id}, cookie=admin)['revoked'] == 1, 'Revogação não confirmada')
        api('me', 401, cookie=pupil)
        pupil = session_for(db_id, student_id)
        require(api('me', cookie=pupil)['id'] == student_id, 'Aluno divergente')
        require(api('enrollments', cookie=pupil)['items'] == [], 'Matrícula sem pagamento')
        api('admin/finance', 403, cookie=pupil)
        require(api('qa/checkout', cookie=pupil)['mode'] == 'simulation', 'Pix da homologação deveria ser simulado')
        api('pix/orders', 400, {}, pupil)
        api('admin/pix/simulated', 403, cookie=pupil)
        require('items' in api('admin/pix/simulated', cookie=admin), 'Aprovação simulada da gestão indisponível')
        catalog = api('catalog')['items']
        require(len(catalog) == 10 and all(c['hours'] == LEVEL_HOURS.get(c.get('level')) and len(c['modules']) >= 1 for c in catalog),
                'Catálogo comercial incompleto ou fora da carga do nível (20, 40 ou 60 horas)')
        require(all(c['priceCents'] == 1990 for c in catalog), 'Preço aprovado ausente')
        combos = api('combos')
        require([t['priceCents'] for t in combos['tiers']] == [3490, 4490] and not combos['couponStack'] and len(combos['presets']) == 6,
                'Faixas de combo divergentes')
        require(api('session') == {'role': None}, 'Sessão anônima inesperada')
        api('admin/combos', 403, cookie=pupil)
        api('admin/sales', 403, cookie=pupil)
        require(len(api('admin/combos', cookie=admin)['presets']) == 6, 'Gestão de combos indisponível')
        require(len(api('admin/sales', cookie=admin)['modality']) == 3, 'Indicadores de vendas indisponíveis')
        require(api('catalog/' + catalog[0]['slug'])['slug'] == catalog[0]['slug'], 'Página comercial indisponível')
        api('admin/catalog', 403, cookie=pupil)
        require(len(api('admin/catalog', cookie=admin)['items']) == 10, 'Gestão de ofertas indisponível')
        print('Sem rota de convites, revogação de sessões, matrícula vazia e RBAC confirmados. Pix somente simulado. Catálogo com 10 cursos')
        filters = '?status=confirmed&provider=pix_test'
        require('totals' in api('admin/finance' + filters, cookie=admin), 'Indicador indisponível')
        api('admin/finance.csv' + filters, cookie=admin)
        check_profile_photo(pupil)
        check_reports(admin, pupil)
        for cookie in (pupil, admin):
            api('logout', body={}, cookie=cookie)
            api('me', 401, cookie=cookie)
        print('Resumo filtrado, CSV, saída e revogação de duas sessões confirmados')
    finally:
        for uid in [admin_id, student_id]:
            if not uid:
                continue
            query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)
        retire_staff(db_id, admin_id, qa_email)
        require(not query(db_id, "SELECT id FROM users WHERE id=? AND role='admin'", admin_id), 'Perfil de QA ativo')
        require(not query(db_id, 'SELECT 1 FROM team_members WHERE user_id=?', admin_id), 'Vínculo de QA com a equipe ativo')
        require(not query(db_id, 'SELECT 1 FROM sessions WHERE user_id IN (?,?) AND revoked_at IS NULL',
                          admin_id, student_id or admin_id), 'Sessões ainda ativas')
        print('Sessões de QA encerradas. Administrador temporário desativado. Histórico preservado')


def verify_upgrade(db_id):
    # Reaproveita as evidências anteriores sem criar sessões ou novos dados de QA.
    marker = query(db_id, """
        SELECT 1 AS ok FROM users a JOIN users s ON s.email='aluno-'||a.id||'@example.invalid'
        JOIN courses c ON c.title='QA de homologação '||substr(a.id,1,8)
        JOIN course_versions v ON v.course_id=c.id AND v.status='draft'
        WHERE a.email='qa-'||a.id||'@example.invalid' AND a.role='student' AND s.role='student'
        AND NOT EXISTS (SELECT 1 FROM sessions WHERE user_id IN (a.id,s.id) AND revoked_at IS NULL)
        LIMIT 1
    """)
    require(marker == [{'ok': 1}], 'Histórico da homologação anterior não confirmado')
    print('D1 preservou aluno e curso de QA. Acesso temporário continua encerrado')
    query(db_id, 'SELECT 1 FROM support_threads LIMIT 1')
    query(db_id, 'SELECT 1 FROM comm_schedule LIMIT 1')
    api('communications', 401)
    api('admin/communications', 401)
    api('support', 401)
    api('admin/contacts', 401)
    print('Atendimento e contatos sem sessão HTTP 401. Visão de chamados disponível no D1')
    api('certificates', 401)
    unknown = 'certificates/' + str(uuid.uuid4())
    api(unknown + '/pdf', 401)
    data = api(unknown + '/verify', 404)
    require(data.get('error') == 'Documento não encontrado', 'Rota de verificação ausente')
    require(not query(db_id, 'SELECT 1 FROM certificates UNION ALL SELECT 1 FROM certificate_keys LIMIT 1'),
            'Existem certificados ou chaves inesperados no preview')
    query(db_id, 'SELECT 1 FROM certificate_eligibility LIMIT 1')
    print('Consulta pública de UUID ausente HTTP 404, lista e PDF sem sessão HTTP 401. Sem chaves ou emissões')


def check_profile_photo(pupil):
    """Foto do perfil do aluno (migração 0053) com a sessão do aluno de QA: envio, leitura da própria foto e remoção;
    a avaliação sem idade válida é recusada antes de qualquer gravação. Nada fica guardado."""
    size = 2400
    image = b'RIFF' + (size - 8).to_bytes(4, 'little') + b'WEBP' + b'\x00' * (size - 12)
    saved = api('perfil/foto', body={'foto': base64.b64encode(image).decode()}, cookie=pupil)
    require(saved['photo'] and saved['photo']['v'] == hashlib.sha256(image).hexdigest()[:12] and saved['reviewsPending'] == 0, 'Foto do perfil não salva')
    code, headers, raw = http(SITE + '/api/v1/perfil/foto', {'Cookie': pupil, 'Cache-Control': 'no-cache'})
    require(code == 200 and headers.get('content-type') == 'image/webp' and raw == image and 'no-store' in (headers.get('cache-control') or ''),
            'Foto do perfil não devolvida ao próprio aluno')
    require(api('perfil/foto/remover', body={}, cookie=pupil) == {'photo': None, 'reviewsWithdrawn': 0}, 'Foto do perfil não removida')
    code, _, _ = http(SITE + '/api/v1/perfil/foto', {'Cookie': pupil, 'Cache-Control': 'no-cache'})
    require(code == 404, 'Foto do perfil ainda disponível depois de removida')
    refused = api('reviews', 400, {'curso': 'excel-basico', 'nota': 5, 'nome': 'Aluno QA', 'idade': 17, 'cidade': 'Blumenau', 'uf': 'SC', 'autorizo': True}, pupil)
    require(refused.get('field') == 'idade', 'Avaliação sem idade válida deveria ser recusada')
    print('Foto do perfil: envio, leitura pelo próprio aluno e remoção conferidos; avaliação sem idade válida recusada')


def check_reports(admin, student):
    """Central de Relatórios no banco publicado: catálogo completo e cada tabela respondendo (prévia e primeiro lote).
    Só leitura: nenhuma dessas chamadas grava registro, envia mensagem ou altera pedido."""
    api('admin/reports', 403, cookie=student)
    api('admin/reports/preview', 403, {'table': 'pedidos'}, student)
    central = api('admin/reports', cookie=admin)
    require(len(central['reports']) == 14 and len(central['tables']) == 21 and len(central['templates']) == 13,
            'Central de Relatórios incompleta')
    rows = 0
    for table in central['tables']:
        request = {'table': table, 'date': {'preset': 'tudo'}}
        try:
            preview = api('admin/reports/preview', body=request, cookie=admin)
            require(isinstance(preview.get('total'), int) and isinstance(preview.get('indicators'), list), 'Prévia de relatório indisponível')
            batch = api('admin/reports/rows', body={**request, 'asOf': preview['asOf'], 'limit': 5}, cookie=admin)
            require(isinstance(batch.get('rows'), list) and len(batch['rows']) <= 5, 'Leitura de relatório indisponível')
        except RuntimeError:
            print('Tabela da Central de Relatórios com falha no banco publicado:', table)
            raise
        rows += preview['total']
    print('Central de Relatórios: 14 relatórios e 21 tabelas com prévia e leitura no banco publicado (' + str(rows) +
          ' linhas no total); aluno sem acesso HTTP 403')


def verify_communications(db_id):
    """Checagem restrita a duas identidades efêmeras de QA, sem campanha, Pix ou publicação de curso."""
    staff, pupil = str(uuid.uuid4()), str(uuid.uuid4())
    staff_email = 'equipe-' + staff + '@example.invalid'
    pupil_email = 'caixa-' + pupil + '@example.invalid'

    def temporary_login(uid):
        return session_for(db_id, uid)

    try:
        query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'admin'),(?,?,'student')",
              staff, staff_email, pupil, pupil_email)
        grant_staff(db_id, staff)
        admin, student = temporary_login(staff), temporary_login(pupil)
        require(api('me', cookie=admin)['id'] == staff and api('me', cookie=student)['id'] == pupil,
                'Identidades temporárias divergentes')
        api('communications', 403, cookie=admin)
        api('admin/communications', 403, cookie=student)
        prefs = api('communications/preferences', cookie=student)
        require(prefs['revision'] == 0 and prefs['simulatedEmail'] == 0, 'Preferência inicial inválida')
        change = {'revision': 0, 'support': True, 'learning': False, 'simulatedEmail': False}
        saved = api('communications/preferences', body=change, cookie=student)
        require(saved['revision'] == 1 and saved['learning'] == 0 and saved['simulatedEmail'] == 0,
                'Alteração das preferências não persistiu')
        require(api('communications/preferences', cookie=student) == saved, 'Leitura de preferências divergente')
        require('metrics' in api('admin/communications', cookie=admin), 'Painel de comunicações indisponível')
        require('items' in api('admin/communications/contacts', cookie=admin), 'Contatos indisponíveis')
        print('Perfis isolados HTTP 403, aceite comercial desligado, preferências e painel confirmados')
        api('admin/overview', 403, cookie=student)
        api('admin/crm', 403, cookie=student)
        api('admin/queue', 403, cookie=student)
        before = api('admin/overview', cookie=admin)
        require('items' in api('admin/crm?segment=all', cookie=admin), 'Segmentos indisponíveis')
        api('admin/overview.csv', cookie=admin)
        require('items' in api('admin/communications/recover', cookie=admin), 'Fila de simulações ausente')
        print('Indicadores, CSV, CRM e consulta de expirações HTTP 200. Aluno sem acesso administrativo HTTP 403')
        check_reports(admin, student)
        opened = api('support', 201, {'requestId': str(uuid.uuid4()), 'subject': 'QA da central', 'category': 'access',
                                    'message': 'Conferência de aviso fictício.'}, student)
        path = 'support/' + str(uuid.UUID(opened['id']))
        route = 'admin/queue/' + opened['id']
        decision = {'requestId': str(uuid.uuid4()), 'previous': 0, 'high': True, 'revision': 1, 'hours': 12}
        api(route, 403, decision, student)
        result = api(route, 201, decision, admin)
        require(api(route, 200, decision, admin) == result, 'Triagem duplicada')
        thread = api(path, cookie=student)['thread']
        require(thread['category'] == 'access' and thread['high'] == 1 and thread['hours'] == 12
                and thread['protocol'].startswith('NX-'), 'Protocolo ou triagem divergente')
        require(query(db_id, 'SELECT COUNT(*) AS n FROM support_triage WHERE ticket_id=? AND agent_id=?',
                      opened['id'], staff) == [{'n': 1}], 'Triagem não confirmada no D1')
        require('items' in api('admin/queue?category=access&state=waiting_staff', cookie=admin), 'Fila ausente')
        require(api('admin/overview', cookie=admin)['waiting'] >= before['waiting'] + 1, 'Espera não contabilizada')
        print('D1 confirmou protocolo, categoria, prioridade e prazo. Triagem única em duas requisições')
        reply = {'action': 'reply', 'revision': 1, 'requestId': str(uuid.uuid4()), 'message': 'Resposta fictícia.'}
        api(path, 201, reply, admin)
        api(path, 200, reply, admin)
        inbox = api('communications?unread=1', cookie=student)
        require(inbox['unread'] == 1 and len(inbox['items']) == 1 and inbox['items'][0]['kind'] == 'support'
                and inbox['items'][0]['body'] == '', 'Aviso ausente, duplicado ou com conteúdo privado')
        seq = int(inbox['items'][0]['seq'])
        read_path = 'communications/read/' + str(seq)
        first = api(read_path, body={}, cookie=student)
        require(first == api(read_path, body={}, cookie=student), 'Comprovante de leitura divergente')
        require(api('communications', cookie=student)['unread'] == 0, 'Contagem de leitura divergente')
        require(query(db_id, 'SELECT COUNT(*) AS n FROM comm_reads WHERE event_id=? AND user_id=?',
                      seq, pupil) == [{'n': 1}], 'Leitura não confirmada pelo D1')
        api(path, 201, {'action': 'close', 'revision': 2, 'requestId': str(uuid.uuid4())}, student)
        require(api('admin/overview', cookie=admin)['resolved'] >= before['resolved'] + 1,
                'Resolução não contabilizada')
        print('Indicadores de espera e resolução validados antes e após o atendimento')
        require(not query(db_id, "SELECT 1 FROM comm_events WHERE user_id=? AND kind<>'support'", pupil),
                'Evento inesperado na caixa de QA')
        print('Pages → Worker → D1 confirmou aviso único, leitura idempotente e chamado encerrado sem envio externo')
        for cookie in [student, admin]:
            api('logout', body={}, cookie=cookie)
            api('me', 401, cookie=cookie)
    finally:
        retire_staff(db_id, staff, staff_email)
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id IN (?,?) AND revoked_at IS NULL',
              staff, pupil)
        require(not query(db_id, """SELECT 1 FROM users u WHERE u.id IN (?,?) AND
            (role='admin' OR EXISTS (SELECT 1 FROM sessions WHERE user_id=u.id AND revoked_at IS NULL))""", staff, pupil),
                'Acessos temporários pendentes')
        print('Sessões e privilégio da equipe de QA encerrados. Histórico preservado')


DEMO_TITLE = 'Curso demonstrativo de homologação'
PERSONAS = [('aluno.matriculado@homologacao.invalid', 0), ('aluno.andamento@homologacao.invalid', 1),
            ('aluno.concluido@homologacao.invalid', 2)]


def demo_plan():
    regular, recovery = [3] * 10, [2, 2, 2, 2, 2, 3, 3, 3, 3, 4]
    topics = ['Organização de dados', 'Fórmulas essenciais', 'Análise com tabelas', 'Projeto final aplicado']
    return {
        'language': 'pt-BR', 'level': 3, 'minLevel': 1, 'maxLevel': 5,
        'review': {'content': 'demo-homologacao', 'assessments': 'demo-homologacao', 'rights': 'conteudo-proprio-demonstrativo'},
        'activities': [{'id': 'm' + str(i + 1), 'title': 'Módulo ' + str(i + 1) + ': ' + t, 'minutes': 1200,
                        'justification': 'Conteúdo demonstrativo de homologação, sem valor pedagógico oficial',
                        'body': 'Material demonstrativo do módulo "' + t + '".\n\nEste texto existe apenas para avaliar a '
                                'navegação, o progresso e as avaliações da plataforma. Não é conteúdo final de curso.'}
                       for i, t in enumerate(topics)],
        'exams': [[{'id': str(n) + '-' + str(i), 'level': lvl, 'prompt': 'Questão ' + str(i + 1) + ' da avaliação demonstrativa',
                    'options': ['Alternativa A', 'Alternativa B'], 'correct': i % 2} for i, lvl in enumerate(levels)]
                  for n, levels in enumerate([regular, regular, regular, recovery, recovery])]
    }


COMBO_PERSONA = 'aluno.combo@homologacao.invalid'


BASE_PRICES = Path('infrastructure/cloudflare/precos-base-homologacao.json')
# Carga horária por nível (decisão de 19/12/2026): 20 h iniciante, 40 h intermediário e 60 h avançado.
LEVEL_HOURS = {'Iniciante': 20, 'Intermediário': 40, 'Avançado': 60}
BASE_MARK = 'Sorteio único de homologação'


def apply_base_prices(db_id, actor):
    """Preços-base do sorteio único (só homologação). Aplica uma vez; publicações seguintes não mudam nada,
    e uma referência alterada pela gestão (outro fundamento) é preservada."""
    data = json.loads(BASE_PRICES.read_text(encoding='utf8'))
    basis = BASE_MARK + ' (' + data['sorteado_em'] + '): preço-base de teste, sem validação comercial; não vale para produção.'
    changed = 0
    for slug, cents in data['cursos'].items():
        row = query(db_id, 'SELECT reference_cents,reference_basis,reference_validated FROM catalog_courses WHERE slug=?', slug)
        require(row, 'Curso do sorteio ausente no catálogo: ' + slug)
        current = row[0]
        if current['reference_cents'] == cents and (current['reference_basis'] or '').startswith(BASE_MARK):
            continue
        if current['reference_basis'] and not current['reference_basis'].startswith(BASE_MARK):
            print('Preço-base de', slug, 'definido pela gestão; sorteio não aplicado')
            continue
        query(db_id, 'UPDATE catalog_courses SET reference_cents=?, reference_basis=?, reference_validated=0 WHERE slug=?', cents, basis, slug)
        query(db_id, "INSERT INTO catalog_history(id,slug,action,snapshot_json,actor_id) VALUES (?,?,'publish',?,?)", str(uuid.uuid4()), slug,
              json.dumps({'referenceCents': cents, 'referenceBasis': basis, 'origem': 'sorteio único da homologação'}, ensure_ascii=False), actor)
        changed += 1
    live = {c['slug']: c for c in api('catalog')['items']}
    require(all(live[s].get('referenceCents') == v and live[s].get('referenceSavingsCents') == v - live[s]['finalCents'] for s, v in data['cursos'].items()),
            'Preço-base publicado diferente do sorteio')
    print('Preços-base do sorteio único:', changed, 'aplicado(s) agora;', len(data['cursos']), 'conferidos no catálogo publicado')


def seed_catalog(db_id, admin):
    # Homologação: cada curso do catálogo recebe uma versão identificada como "(homologação)", com plano
    # demonstrativo, para testar inscrição, combos e Pix simulado. Preços são os aprovados (migração 0021).
    for course in api('admin/catalog', cookie=admin)['items']:
        if course['versionLink'] and course['openFlag']:
            continue
        title = course['title'] + ' (homologação)'
        rows = query(db_id, 'SELECT v.id FROM course_versions v JOIN courses c ON c.id=v.course_id WHERE c.title=?', title)
        if rows:
            version = rows[0]['id']
        else:
            cid, version = str(uuid.uuid4()), str(uuid.uuid4())
            query(db_id, 'INSERT INTO courses(id,title) VALUES (?,?)', cid, title)
            query(db_id, "INSERT INTO course_versions(id,course_id,version,status) VALUES (?,?,1,'published')", version, cid)
        if not query(db_id, 'SELECT 1 FROM academic_plans WHERE version_id=?', version):
            api('admin/learning/plans', 201, {'versionId': version, 'plan': demo_plan()}, admin)
        api('admin/catalog/' + course['slug'], 200, {'versionId': version, 'open': True}, admin)
        api('admin/catalog/' + course['slug'] + '/publish', 200, {}, admin)
    live = api('catalog')['items']
    require(len(live) == 10 and all(c['open'] and c['finalCents'] == 1990 for c in live), 'Catálogo de homologação não abriu')
    combos = api('combos')
    require([t['priceCents'] for t in combos['tiers']] == [3490, 4490] and not combos['couponStack'] and len(combos['presets']) == 6,
            'Faixas de combo divergentes')
    require(api('session') == {'role': None}, 'Sessão anônima inesperada')
    require(len(api('admin/sales', cookie=admin)['modality']) == 3, 'Indicadores de vendas indisponíveis')
    print('Dez cursos abertos na homologação a R$ 19,90, com versões identificadas como homologação')
    # Persona fictícia que compra o Combo Excel Completo pelo Pix simulado, aprovado pela gestão.
    found = query(db_id, 'SELECT id FROM users WHERE email=?', COMBO_PERSONA)
    student = found[0]['id'] if found else api('admin/students', 201, {'email': COMBO_PERSONA}, admin)['id']
    pupil = session_for(db_id, student)
    owned = {e['version_id'] for e in api('enrollments', cookie=pupil)['items']}
    excel = [next(c['versionId'] for c in live if c['slug'] == s) for s in ('excel-basico', 'excel-intermediario', 'excel-avancado')]
    if not set(excel) <= owned:
        quote = api('pix/quote', body={'items': excel, 'preset': 'excel-completo'}, cookie=pupil)
        require(quote['amountCents'] == 4490 and quote['savingsCents'] == 1480, 'Preço do combo divergente')
        order = api('pix/orders', body={'items': excel, 'requestId': str(uuid.uuid4()), 'quote': quote['quote'], 'preset': 'excel-completo'}, cookie=pupil)
        require(api('admin/pix/simulated/' + order['orderId'] + '/approve', body={}, cookie=admin)['status'] == 'confirmed', 'Combo simulado não confirmado')
        owned = {e['version_id'] for e in api('enrollments', cookie=pupil)['items']}
    require(set(excel) <= owned, 'Matrículas do combo ausentes')
    api('logout', 200, {}, pupil)
    print('Persona de combo pronta: três matrículas de Excel em um único Pix simulado de R$ 44,90')


def seed_test_student(db_id, admin):
    """Aluno de teste do titular: conta sem senha (o titular cria a senha no cadastro, com o código do e-mail),
    três cursos comprados em um combo pelo Pix simulado e as primeiras aulas de um deles concluídas.
    Só prepara a conta enquanto ela não tem matrículas: o que o titular fizer depois não é refeito."""
    found = query(db_id, 'SELECT id FROM users WHERE email=?', TEST_STUDENT)
    student = found[0]['id'] if found else api('admin/students', 201, {'email': TEST_STUDENT}, admin)['id']
    require(query(db_id, "SELECT role FROM users WHERE id=?", student)[0]['role'] == 'student', 'Aluno de teste com perfil inesperado')
    pupil = session_for(db_id, student)
    try:
        if api('enrollments', cookie=pupil)['items']:
            print('Aluno de teste já preparado: matrículas e progresso preservados')
            return
        live = api('catalog')['items']
        wanted = [next(c['versionId'] for c in live if c['slug'] == s) for s in TEST_COURSES]
        quote = api('pix/quote', body={'items': wanted}, cookie=pupil)
        require(quote['amountCents'] == 4490, 'Preço do combo do aluno de teste divergente')
        order = api('pix/orders', body={'items': wanted, 'requestId': str(uuid.uuid4()), 'quote': quote['quote']}, cookie=pupil)
        require(api('admin/pix/simulated/' + order['orderId'] + '/approve', body={}, cookie=admin)['status'] == 'confirmed',
                'Compra simulada do aluno de teste não confirmada')
        require({e['version_id'] for e in api('enrollments', cookie=pupil)['items']} >= set(wanted), 'Matrículas do aluno de teste ausentes')
        # Primeiras aulas concluídas para a Área do Aluno abrir com um curso em andamento (falha aqui não reprova).
        done = 0
        for lesson in [l for m in content_key(TEST_COURSES[0])['modules'][:2] for l in m['lessons']][:3]:
            status, _, _ = http(SITE + '/api/v1/study/' + TEST_COURSES[0] + '/lesson', {'Origin': SITE, 'Cookie': pupil, 'Cache-Control': 'no-cache'},
                                {'lessonId': lesson, 'done': True}, 'POST')
            done += status == 200
        print('Aluno de teste pronto: três cursos em um combo pelo Pix simulado e', done, 'aula(s) concluída(s); a senha é criada pelo titular no cadastro')
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', student)


VERIFY_SLUG = 'verificacao-homologacao'
VERIFY_PERSONA = 'aluno.verificacao@homologacao.invalid'
VERIFY_NAME = 'Aluno Verificação Homologação'
# CPF de teste usado em ambientes de homologação (dígitos verificadores válidos); não identifica pessoa real.
VERIFY_CPF = '00000000191'


def content_key(slug):
    """Aulas e gabaritos do curso de verificação, lidos do próprio conteúdo versionado (mesma fonte do Worker)."""
    code = ("const {COURSES}=await import('./services/education/content/index.mjs');const c=COURSES['" + slug + "'];"
            "console.log(JSON.stringify({version:c.version,modules:c.modules.filter(m=>m.status==='developed').map(m=>({id:m.id,"
            "lessons:m.lessons.map(l=>l.id),quiz:m.quiz.map(q=>q.correct)})),exam:c.exam.map(q=>q.correct)}))")
    out = subprocess.run(['node', '--input-type=module', '-e', code], capture_output=True, text=True, check=True).stdout
    return json.loads(out)


def verify_learning(db_id):
    """Percurso completo no curso de verificação (só homologação), pela API publicada, com uma persona de teste:
    aulas, atividades, questionários, avaliação final, emissão do certificado, PDF do titular e verificação
    pública com CPF mascarado. A sessão é efêmera e revogada ao final; nada pessoal é impresso."""
    key = content_key(VERIFY_SLUG)
    track = query(db_id, 'SELECT course_id FROM learning_tracks WHERE slug=?', VERIFY_SLUG)
    if track:
        cid = track[0]['course_id']
    else:
        cid, version = str(uuid.uuid4()), str(uuid.uuid4())
        query(db_id, 'INSERT INTO courses(id,title) VALUES (?,?)', cid, 'Verificação da Plataforma NeXo (homologação)')
        query(db_id, "INSERT INTO course_versions(id,course_id,version,status) VALUES (?,?,1,'published')", version, cid)
        query(db_id, 'INSERT INTO learning_tracks(course_id,slug) VALUES (?,?)', cid, VERIFY_SLUG)
    version = query(db_id, 'SELECT id FROM course_versions WHERE course_id=? ORDER BY version LIMIT 1', cid)[0]['id']
    found = query(db_id, 'SELECT id FROM users WHERE email=?', VERIFY_PERSONA)
    uid = found[0]['id'] if found else str(uuid.uuid4())
    if not found:
        query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'student')", uid, VERIFY_PERSONA)
    if not query(db_id, 'SELECT 1 FROM account_credentials WHERE user_id=?', uid):
        # Senha aleatória descartada: a persona não entra pela interface, só pela sessão efêmera da esteira.
        salt = secrets.token_hex(16)
        query(db_id, 'INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,email_verified_at,terms_accepted_at) '
                     'VALUES (?,?,?,?,?,unixepoch(),unixepoch())', uid, VERIFY_NAME, pbkdf2(secrets.token_hex(24), salt), salt, PBKDF2_ITERATIONS)
    if not query(db_id, 'SELECT 1 FROM enrollments WHERE user_id=? AND version_id=?', uid, version):
        query(db_id, 'INSERT INTO enrollments(id,user_id,version_id) VALUES (?,?,?)', str(uuid.uuid4()), uid, version)
    cookie = session_for(db_id, uid, 600)
    try:
        cert = query(db_id, 'SELECT id,code FROM course_certificates WHERE user_id=? AND slug=? AND revoked_at IS NULL', uid, VERIFY_SLUG)
        if not cert:
            for m in key['modules']:
                for lesson in m['lessons']:
                    api('study/' + VERIFY_SLUG + '/lesson', 200, {'lessonId': lesson, 'done': True}, cookie)
                api('study/' + VERIFY_SLUG + '/activity', 200, {'moduleId': m['id']}, cookie)
                api('study/' + VERIFY_SLUG + '/quiz', 201, {'moduleId': m['id'], 'answers': m['quiz']}, cookie)
            profile = api('profile', 200, {'name': VERIFY_NAME, 'cpf': VERIFY_CPF}, cookie)
            require(profile['cpfMasked'] == '***.000.001-**', 'CPF do perfil não mascarado')
            exam = api('study/' + VERIFY_SLUG + '/exam', cookie=cookie)
            if exam['state'] == 'open':
                result = api('study/' + VERIFY_SLUG + '/exam', 201, {'answers': key['exam']}, cookie)
                require(result['passed'] and result['percent'] == 100 and result.get('certificate'), 'Avaliação final sem aprovação ou sem certificado')
            cert = query(db_id, 'SELECT id,code FROM course_certificates WHERE user_id=? AND slug=? AND revoked_at IS NULL', uid, VERIFY_SLUG)
        require(cert, 'Certificado de verificação não emitido')
        cid_, code = cert[0]['id'], cert[0]['code']
        public = api('certificates/' + cid_ + '/verify')
        require(public['status'] == 'valid' and public['cpf'] == '***.000.001-**' and public['code'] == code and 'pdf' not in json.dumps(public).lower(),
                'Verificação pública divergente')
        require(api('certificates/code/' + code)['id'] == cid_, 'Consulta pelo código divergente')
        status, _, page = http(SITE + '/certificado?id=' + cid_, {'Cache-Control': 'no-cache'})
        require(status == 200 and b'id="result"' in page, 'Página pública de verificação indisponível')
        status, response, pdf = http(SITE + '/api/v1/certificates/' + cid_ + '/pdf', {'Cookie': cookie, 'Cache-Control': 'no-cache'})
        stored = query(db_id, 'SELECT pdf_sha256 FROM course_certificates WHERE id=?', cid_)[0]['pdf_sha256']
        require(status == 200 and pdf[:5] == b'%PDF-' and hashlib.sha256(pdf).hexdigest() == stored, 'PDF do certificado divergente')
        status, _, _ = http(SITE + '/api/v1/certificates/' + cid_ + '/pdf', {'Cache-Control': 'no-cache'})
        require(status == 401, 'PDF do certificado exposto sem sessão')
        print('Percurso de verificação concluído: certificado', code, 'conferido na verificação pública (CPF mascarado, sem PDF) e no PDF do titular')
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)


def seed_demo(db_id):
    # Dados fictícios e identificados. A compra das personas passa pelo Pix simulado real da homologação.
    admin_id = str(uuid.uuid4())
    admin_email = 'seed-' + admin_id + '@example.invalid'
    query(db_id, "INSERT INTO users(id,email,role) VALUES (?,?,'admin')", admin_id, admin_email)
    try:
        grant_staff(db_id, admin_id)
        admin = session_for(db_id, admin_id, 600)
        rows = query(db_id, 'SELECT v.id FROM course_versions v JOIN courses c ON c.id=v.course_id WHERE c.title=?', DEMO_TITLE)
        if rows:
            version = rows[0]['id']
        else:
            course, version = str(uuid.uuid4()), str(uuid.uuid4())
            query(db_id, 'INSERT INTO courses(id,title) VALUES (?,?)', course, DEMO_TITLE)
            query(db_id, "INSERT INTO course_versions(id,course_id,version,status) VALUES (?,?,1,'published')", version, course)
        if not query(db_id, 'SELECT 1 FROM academic_plans WHERE version_id=?', version):
            api('admin/learning/plans', 201, {'versionId': version, 'plan': demo_plan()}, admin)
        api('admin/offers', 200, {'versionId': version, 'priceCents': 1990, 'discountCents': 0,
                                  'discountUntil': None, 'enabled': True}, admin)
        if not query(db_id, "SELECT 1 FROM coupons WHERE code='HOMOLOGA10'"):
            now = int(time.time())
            api('admin/coupons', 201, {'code': 'HOMOLOGA10', 'kind': 'percent', 'value': 10, 'versionId': None,
                                       'startsAt': now - 60, 'endsAt': now + 90 * 86400, 'maxUses': None, 'maxPerUser': 1}, admin)
        print('Curso demonstrativo publicado com plano, oferta de R$ 19,90 e cupom HOMOLOGA10')
        apply_base_prices(db_id, admin_id)
        for email, stage in PERSONAS:
            found = query(db_id, 'SELECT id FROM users WHERE email=?', email)
            student = found[0]['id'] if found else api('admin/students', 201, {'email': email}, admin)['id']
            pupil = session_for(db_id, student)
            enrolled = query(db_id, 'SELECT id FROM enrollments WHERE user_id=? AND version_id=?', student, version)
            if not enrolled:
                quote = api('pix/quote', body={'versionId': version}, cookie=pupil)
                order = api('pix/orders', body={'versionId': version, 'requestId': str(uuid.uuid4()), 'quote': quote['quote']}, cookie=pupil)
                # A aprovação do Pix simulado é exclusiva da gestão; o aluno só consulta o próprio pedido.
                require(api('admin/pix/simulated/' + order['orderId'] + '/approve', body={}, cookie=admin)['status'] == 'confirmed',
                        'Compra simulada não confirmada')
                require(api('pix/orders/' + order['orderId'] + '/sync', body={}, cookie=pupil)['status'] == 'confirmed',
                        'Consulta do aluno divergente')
            enrollment = next(e['id'] for e in api('enrollments', cookie=pupil)['items'] if e['version_id'] == version)
            # Retoma de onde parou: só valida o que ainda falta e só responde à avaliação ainda aberta.
            done = {r['activity_id'] for r in query(db_id, """SELECT k.activity_id FROM academic_credits k
                JOIN academic_cycles c ON c.id=k.cycle_id WHERE c.enrollment_id=?""", enrollment)}
            for module in (['m1'] if stage == 1 else ['m1', 'm2', 'm3', 'm4'] if stage == 2 else []):
                if module not in done:
                    api('admin/learning/credits', 201, {'enrollmentId': enrollment, 'cycle': 1, 'activityId': module,
                                                         'evidenceId': 'demo-' + enrollment[:8] + '-' + module}, admin)
            if stage == 2:
                exam = api('learning/' + enrollment, cookie=pupil).get('exam')
                if exam:
                    api('learning/' + enrollment, 201, {'cycleId': exam['cycleId'], 'ordinal': exam['ordinal'],
                                                        'answers': [i % 2 for i in range(10)]}, pupil)
            api('logout', 200, {}, pupil)
        print('Personas fictícias prontas: matriculada, em andamento e com curso concluído')
        seed_catalog(db_id, admin)
        seed_test_student(db_id, admin)
        # Amostras sintéticas de avaliações: tabela própria, só para a pré-visualização da gestão (nunca públicas).
        existing = query(db_id, 'SELECT count(*) AS n FROM review_samples')[0]['n']
        samples = api('admin/reviews/amostras', 200 if existing else 201, {}, admin)
        require(samples['total'] >= 10 * 35, 'Amostras sintéticas incompletas')
        public = api('reviews')
        require(public['count'] == query(db_id, "SELECT count(*) AS n FROM course_reviews WHERE status='approved'")[0]['n'],
                'Vitrine de avaliações divergente das avaliações reais aprovadas')
        print('Amostras sintéticas de avaliações isoladas:', samples['total'], '(fora da vitrine pública, que mostra', public['count'], 'reais)')
        seed_review_preview(db_id, admin)
        verify_commercial(db_id, admin)
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', admin_id)
        # O administrador temporário do preparo deixa de ser administrador (histórico preservado).
        retire_staff(db_id, admin_id, admin_email)


def verify_commercial(db_id, admin):
    """Painel comercial (prioridade 20): o aluno de teste e a persona de verificação ficam fora dos indicadores (as demais
    contas de teste usam endereços reservados, como .invalid); o painel responde com os dez indicadores definidos e o
    CSV sai com os mesmos indicadores. Só a situação de cada um vai para o registro (nenhum valor)."""
    query(db_id, "INSERT INTO analytics_exclusions(user_id, reason) SELECT id, 'conta de teste da homologação' FROM users WHERE email IN (?, ?) "
                 'ON CONFLICT(user_id) DO NOTHING', TEST_STUDENT, VERIFY_PERSONA)
    panel = api('admin/comercial', cookie=admin)
    items = panel['indicators']
    require(len(items) == 10 and all(i['source'] and i['formula'] and i['criteria'] for i in items), 'Painel comercial incompleto')
    code, _, raw = http(SITE + '/api/v1/admin/comercial.csv', {'Cookie': admin, 'Cache-Control': 'no-cache'})
    require(code == 200 and raw.startswith('\ufeffIndicador;Valor'.encode()) and all(i['title'].encode() in raw for i in items), 'CSV do painel comercial divergente')
    states = {}
    for i in items:
        states[i['status']] = states.get(i['status'], 0) + 1
    print('Painel comercial: 10 indicadores com fonte, fórmula e critérios; CSV com os mesmos indicadores; situação:',
          ', '.join(str(n) + ' ' + {'ok': 'com dados', 'sem_dados': 'sem dados', 'nao_aplicavel': 'não se aplica'}[k] for k, n in sorted(states.items())))


MATERIALS = Path('content/materiais')
PART = 40960


def material_sql(items, existing):
    """Instruções de carga dos materiais que ainda não estão no banco (chave do arquivo no manifesto). Partes de até
    40 KB (cada instrução fica abaixo do limite de 100 KB do D1). Nada que já exista é regravado: um material editado,
    substituído ou retirado pela equipe continua como a equipe deixou."""
    q = lambda v: 'NULL' if v is None else "'" + str(v).replace("'", "''") + "'"
    lines = []
    for it in items:
        if it['seedKey'] in existing:
            continue
        data = (MATERIALS / it['file']).read_bytes()
        require(len(data) == it['size'] and hashlib.sha256(data).hexdigest() == it['sha256'], 'Material divergente do manifesto: ' + it['file'])
        parts = [data[i:i + PART] for i in range(0, len(data), PART)]
        lines.append('INSERT INTO library_materials(id,slug,module_id,lesson_id,kind,title,description,status,version,seed_key) VALUES ('
                     + ','.join(q(v) for v in (it['id'], it['slug'], it['moduleId'], it['lessonId'], it['kind'], it['title'], it['description']))
                     + ",'publicado',1," + q(it['seedKey']) + ') ON CONFLICT DO NOTHING;')
        lines.append('INSERT INTO library_files(material_id,version,file_name,mime,size,sha256,parts,note) VALUES ('
                     + ','.join((q(it['id']), '1', q(it['fileName']), q(it['mime']), str(it['size']), q(it['sha256']), str(len(parts))))
                     + ",'Carga inicial da NeXo') ON CONFLICT DO NOTHING;")
        for n, part in enumerate(parts):
            lines.append('INSERT INTO library_parts(material_id,version,n,data) VALUES (' + q(it['id']) + ',1,' + str(n) + ",X'" + part.hex() + "') ON CONFLICT DO NOTHING;")
    return lines


def seed_materials(db_id):
    """Biblioteca de materiais (prioridade 13): carrega os arquivos do manifesto que faltam, confere tamanho, SHA-256 e
    partes no banco e baixa um material pela API como aluno matriculado; um aluno sem matrícula recebe 403."""
    manifest = json.loads((MATERIALS / 'manifesto.json').read_text('utf-8'))['items']
    existing = {r['seed_key'] for r in query(db_id, 'SELECT seed_key FROM library_materials WHERE seed_key IS NOT NULL')}
    lines = material_sql(manifest, existing)
    if lines:
        path = Path(os.environ.get('RUNNER_TEMP', '/tmp')) / 'materiais.sql'
        path.write_text('\n'.join(lines) + '\n', 'utf-8')
        try:
            run_cli('d1', 'execute', DATABASE, '--remote', '--file', str(path), '--yes')
        finally:
            path.unlink(missing_ok=True)
    rows = {r['k']: r for r in query(db_id, '''SELECT m.seed_key AS k, f.sha256 AS sha, f.size AS size, f.parts AS expected,
        (SELECT count(*) FROM library_parts p WHERE p.material_id=m.id AND p.version=1) AS parts
        FROM library_materials m JOIN library_files f ON f.material_id=m.id AND f.version=1 WHERE m.seed_key IS NOT NULL''')}
    for it in manifest:
        r = rows.get(it['seedKey'])
        require(r and r['sha'] == it['sha256'] and r['size'] == it['size'] and r['parts'] == r['expected'], 'Material incompleto no banco: ' + it['file'])
    print('Biblioteca de materiais conferida no banco:', len(manifest), 'arquivos de', len({i['slug'] for i in manifest}), 'cursos',
          '(carga nova de ' + str(len(manifest) - len(existing & {i['seedKey'] for i in manifest})) + ')' if lines else '(já carregada; nada regravado)')
    found = query(db_id, 'SELECT id FROM users WHERE email=?', TEST_STUDENT)
    persona = query(db_id, 'SELECT id FROM users WHERE email=?', VERIFY_PERSONA)
    if not found or not persona:
        print('Aviso: conta de teste ausente; download pela API não conferido')
        return
    pupil, outsider = session_for(db_id, found[0]['id']), session_for(db_id, persona[0]['id'])
    try:
        mine = api('biblioteca', cookie=pupil)['items']
        require(mine and {m['slug'] for m in mine} <= set(TEST_COURSES), 'Biblioteca do aluno de teste fora dos cursos matriculados')
        first = mine[0]
        code, headers, raw = http(SITE + first['url'], {'Cookie': pupil, 'Cache-Control': 'no-cache'})
        expected = next(i for i in manifest if i['id'] == first['id'])
        require(code == 200 and hashlib.sha256(raw).hexdigest() == expected['sha256'] and 'attachment' in headers.get('content-disposition', ''),
                'Download do material não confere com o arquivo publicado')
        code, _, _ = http(SITE + first['url'], {'Cookie': outsider, 'Cache-Control': 'no-cache'})
        require(code == 403, 'Aluno sem matrícula conseguiu baixar material exclusivo')
        code, _, _ = http(SITE + first['url'], {'Cache-Control': 'no-cache'})
        require(code == 401, 'Visitante sem sessão conseguiu acessar material exclusivo')
        print('Download conferido pela API: aluno matriculado recebe o mesmo arquivo (SHA-256);', len(mine), 'materiais visíveis para ele;',
              'aluno sem matrícula recebe 403 e visitante, 401')
    finally:
        for uid in (found[0]['id'], persona[0]['id']):
            query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)


def verify_cart(db_id):
    """Carrinho salvo na conta (prioridade 09), conferido no ambiente publicado: o aluno de teste salva dois cursos
    numa sessão e lê a mesma seleção em outra (outro dispositivo), com o registro no D1; link de retomada inválido é
    recusado; o lembrete por e-mail segue desligado (nenhuma mensagem sai) e a tela da gestão é negada ao aluno.
    No fim, o carrinho do aluno de teste volta a ser o que era."""
    found = query(db_id, 'SELECT id FROM users WHERE email=?', TEST_STUDENT)
    if not found:
        print('Aviso: aluno de teste ausente; carrinho salvo na conta não conferido')
        return
    uid = found[0]['id']
    first, second = session_for(db_id, uid), session_for(db_id, uid)
    try:
        before = api('carrinho', cookie=first)
        pick = [c['slug'] for c in api('catalog')['items'] if c['slug'] not in TEST_COURSES and c.get('open')][:2]
        require(len(pick) == 2, 'Catálogo sem cursos abertos para o carrinho')
        saved = api('carrinho', body={'items': pick, 'mode': 2}, cookie=first)
        require(saved['items'] == pick and saved['totalCents'] == 3490, 'Carrinho não foi salvo na conta com o valor do combo')
        other = api('carrinho', cookie=second)
        require(other['items'] == pick and other['owner'] == saved['owner'], 'Carrinho salvo não apareceu na outra sessão')
        row = query(db_id, 'SELECT items, state FROM carts WHERE user_id=?', uid)
        require(row and json.loads(row[0]['items']) == pick and row[0]['state'] == 'ativo', 'Carrinho sem registro no D1')
        api('carrinho/retomar', 404, {'token': secrets.token_hex(32)})
        api('carrinho/retomar', 400, {'token': 'invalido'})
        api('admin/carrinhos', 403, cookie=first)
        require(query(db_id, 'SELECT reminders FROM cart_settings WHERE id=1') == [{'reminders': 0}], 'Lembrete de carrinho deveria seguir desligado')
        api('carrinho', body={'items': before.get('items', []), 'mode': before.get('mode')}, cookie=second)
        print('Carrinho salvo na conta do aluno de teste e lido em outra sessão (D1 conferido); link de retomada inválido recusado (404/400);',
              'gestão de carrinhos negada ao aluno (403); lembrete por e-mail desligado (nenhuma mensagem enviada)')
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)


def verify_tutor(db_id):
    """NeXo Tutor (prioridade 12) no ambiente publicado: ligado nos cursos do aluno de teste, no modo de consulta ao
    conteúdo (sem modelo de linguagem e sem custo). Confere resposta com citação da aula, recusa de gabarito e acesso
    negado a curso sem matrícula. Nenhum texto de pergunta ou resposta vai para o registro."""
    found = query(db_id, 'SELECT id FROM users WHERE email=?', TEST_STUDENT)
    if not found:
        print('Aviso: aluno de teste ausente; NeXo Tutor não conferido')
        return
    for slug in TEST_COURSES:
        query(db_id, "INSERT INTO tutor_settings(slug, enabled, daily_limit, provider, updated_at) VALUES (?, 1, 30, 'conteudo', unixepoch()) "
                     'ON CONFLICT(slug) DO NOTHING', slug)
    uid = found[0]['id']
    pupil = session_for(db_id, uid)
    try:
        course = TEST_COURSES[0]
        status = api('tutor/' + course, cookie=pupil)
        require(status['enabled'] and status['provider'] == 'conteudo', 'Tutor deveria estar ligado no modo de consulta ao conteúdo')
        lesson = content_key(course)['modules'][1]['lessons'][0]
        answer = api('tutor', body={'slug': course, 'lessonId': lesson, 'mode': 'resumir'}, cookie=pupil)
        require(answer['outcome'] == 'respondido' and answer['citations'] and answer['citations'][0]['href'].endswith('/' + lesson), 'Resumo do Tutor sem citação da aula')
        refused = api('tutor', body={'slug': course, 'lessonId': lesson, 'mode': 'duvida', 'question': 'qual o gabarito da avaliação final?'}, cookie=pupil)
        require(refused['outcome'] == 'recusado', 'O Tutor deveria recusar o pedido de gabarito')
        other = next(c['slug'] for c in api('catalog')['items'] if c['slug'] not in TEST_COURSES)
        api('tutor', 403, {'slug': other, 'mode': 'resumir'}, pupil)
        print('NeXo Tutor no modo de consulta ao conteúdo (sem custo) nos', len(TEST_COURSES), 'cursos do aluno de teste: resumo com citação da aula,',
              'gabarito recusado e curso sem matrícula negado (403)')
    finally:
        query(db_id, 'UPDATE sessions SET revoked_at=unixepoch() WHERE user_id=? AND revoked_at IS NULL', uid)


JOURNEY_KEYS = ['boasvindas', 'retomar', 'incentivo', 'conclusao', 'avaliacao']


def verify_mail_automations(db_id):
    """Automação de e-mails (roteiro de 19/12/2026) no ambiente publicado, só em leitura: as cinco automações da
    jornada e o lembrete de carrinho aparecem na Administração com a situação de cada uma; os modelos novos existem; o
    histórico aceita o filtro de período e as situações novas; a lista de endereços bloqueados responde; e o retorno
    do provedor (POST /api/v1/mail/eventos, servidor a servidor) passa pelo site e é recusado sem assinatura (401) ou,
    sem o segredo configurado, responde 503. Nenhuma automação é ligada e nada é enviado aqui."""
    staff = query(db_id, "SELECT id FROM users WHERE email=? AND role='admin'", ADMIN_EMAIL)
    if not staff:
        print('Aviso: conta administrativa ausente; automações de e-mail não conferidas')
        return
    admin = session_for(db_id, staff[0]['id'])
    try:
        data = api('admin/mail/automacoes', cookie=admin)
        keys = [a['key'] for a in data['automations']]
        require(keys == JOURNEY_KEYS + ['carrinho'], 'Automações de e-mail divergentes')
        templates = [t['key'] for t in api('admin/mail/templates', cookie=admin)['templates']]
        require(templates[-5:] == JOURNEY_KEYS, 'Modelos das automações ausentes')
        api('admin/mail/registro?situacao=entregue&desde=2026-12-01&ate=2026-12-31', cookie=admin)
        blocked = api('admin/mail/bloqueios', cookie=admin)['blocked']
        on = [a['name'] for a in data['automations'] if a['active']]
        webhook = data['webhook']['configured']
    finally:
        end_session(db_id, admin)
    code, _, _ = http(SITE + '/api/v1/mail/eventos', {'Cache-Control': 'no-cache'}, {'type': 'email.delivered', 'data': {}}, 'POST')
    require(code == (401 if webhook else 503), 'Retorno do provedor de e-mail com resposta inesperada: HTTP ' + str(code))
    print('Automações de e-mail: cinco da jornada e o lembrete de carrinho; ligadas: ' + (', '.join(on) or 'nenhuma') +
          '; endereços bloqueados: ' + str(len(blocked)) + '; retorno do provedor ' + ('configurado (sem assinatura: 401)' if webhook else 'aguardando o segredo (503)'))


def verify_webbook_and_senders(db_id):
    """WebBook e assinaturas por setor (pedido de 19/12/2026) no ambiente publicado, só em leitura: o aluno de teste vê
    o livro dos seus cursos (6 capítulos, 17 seções e 23 figuras) e não vê o de curso sem matrícula; a equipe vê a
    situação dos dez livros, os sete remetentes (Atendimento ao aluno confirmado, que recebe as respostas) e a prévia do
    lembrete de carrinho assinada pelo Comercial. Nenhum parecer, remetente ou envio é feito aqui."""
    student = query(db_id, 'SELECT id FROM users WHERE email=?', TEST_STUDENT)
    staff = query(db_id, "SELECT id FROM users WHERE email=? AND role='admin'", ADMIN_EMAIL)
    if not student or not staff:
        print('Aviso: aluno de teste ou conta administrativa ausente; WebBook e assinaturas não conferidos')
        return
    pupil = session_for(db_id, student[0]['id'])
    try:
        books = api('webbook', cookie=pupil)
        mine = {b['slug']: b for b in books['items']}
        require(set(TEST_COURSES) <= set(mine) and all(mine[s]['chapters'] == 6 and mine[s]['sections'] == 17 and mine[s]['figures'] == 23 for s in TEST_COURSES),
                'WebBook do aluno de teste divergente')
        book = api('webbook/' + TEST_COURSES[0], cookie=pupil)
        figures = [x['figure']['svg'] for c in book['chapters'] for x in c['sections']] + [c['figure']['svg'] for c in book['chapters']]
        require(len(book['chapters']) == 6 and len(figures) == 23 and all(f.startswith('<svg xmlns=') and '<script' not in f for f in figures),
                'WebBook sem as figuras de cada aula e capítulo')
        other = next(c['slug'] for c in api('catalog')['items'] if c['slug'] not in mine)
        api('webbook/' + other, 404, cookie=pupil)
    finally:
        end_session(db_id, pupil)
    admin = session_for(db_id, staff[0]['id'])
    try:
        listing = api('admin/webbook', cookie=admin)['items']
        require(len(listing) == 10 and all(i['sections'] == 17 and i['figures'] == 23 for i in listing), 'Situação dos WebBooks divergente')
        senders = api('admin/mail/remetentes', cookie=admin)['profiles']
        keys = [p['key'] for p in senders]
        require(keys == ['atendimento', 'comercial', 'financeiro', 'suporte', 'contato', 'certificados', 'acesso'] and senders[0]['confirmed'],
                'Remetentes por setor divergentes')
        cart = api('admin/mail/previa', body={'key': 'carrinho'}, cookie=admin)
        require(cart['sender']['key'] == 'comercial' and 'Educação que conecta você ao futuro.' in cart['text'] and 'data:image/png;base64,' in cart['html']
                and cart['text'].index('NeXo Cursos\nConhecimento que transforma.') < cart['text'].index('Para cancelar a qualquer momento'),
                'Prévia do lembrete de carrinho sem a assinatura do Comercial antes do descadastro')
        states = {}
        for i in listing:
            states[i['state']] = states.get(i['state'], 0) + 1
        confirmed = [p['sector'] for p in senders if p['confirmed']]
        print('WebBook: livros do aluno de teste com 6 capítulos, 17 seções e 23 figuras; curso sem matrícula negado (404); situação dos dez livros:',
              ', '.join(f'{n} {k}' for k, n in sorted(states.items())) + '. Assinaturas: 7 remetentes, confirmados: ' + ', '.join(confirmed) +
              '; prévia do carrinho assinada pelo Comercial, antes do descadastro')
    finally:
        end_session(db_id, admin)


PREVIEW_DIR = Path('data/avaliacoes-ia')


def seed_review_preview(db_id, admin):
    """Prévia de avaliações criadas por IA (pedido do titular em 18/12/2026): importação única dos 120 registros de
    data/avaliacoes-ia (12 por curso, tabela própria, separada das avaliações reais), só para consulta na gestão.
    Desde 19/12/2026 a prévia não aparece em nenhuma página pública: cada curso tem uma única seção de avaliações,
    só com as reais. A esteira desliga a prévia que estiver ligada, confere que ela não pode ser ligada de novo e que
    a vitrine responde desligada, sem servir fotos."""
    data = json.loads((PREVIEW_DIR / 'avaliacoes.json').read_text(encoding='utf8'))
    courses = data['cursos']
    require(data.get('criadas_por_ia') is True and len(courses) == 10 and all(len(c['avaliacoes']) == 12 for c in courses),
            'Arquivo da prévia fora do formato (10 cursos, 12 avaliações por curso)')
    have = {r['source_id'] for r in query(db_id, 'SELECT source_id FROM review_previews')}
    created = 0
    for c in courses:
        items = c['avaliacoes']
        for start in range(0, 12, 4):
            batch = items[start:start + 4]
            payload = [{'id': r['id'], 'curso_slug': r['curso_slug'], 'posicao': r['posicao'], 'nome': r['nome'], 'idade': r['idade'],
                        'cidade': r['cidade'], 'uf': r['uf'], 'nota': r['nota'], 'comentario': r['comentario'],
                        'foto_base64': base64.b64encode((PREVIEW_DIR / r['foto']).read_bytes()).decode(), 'foto_sha256': r['foto_sha256']} for r in batch]
            new = sum(1 for r in batch if r['id'] not in have)
            result = api('admin/reviews/previa/importar', 201 if new else 200, {'itens': payload}, admin)
            require(result['created'] == new and not result['divergent'], 'Importação da prévia divergente em ' + c['slug'])
            created += result['created']
    counts = {r['slug']: r['n'] for r in query(db_id, 'SELECT slug, count(*) AS n FROM review_previews GROUP BY slug')}
    require(len(counts) == 10 and all(n == 12 for n in counts.values()), 'Prévia sem 12 avaliações em cada curso')
    state = api('admin/reviews/previa/ativar', 200, {'ativa': False}, admin)
    require(state['active'] is False and state['total'] == 120, 'Prévia não desligada')
    api('admin/reviews/previa/ativar', 410, {'ativa': True}, admin)
    for c in courses:
        r = api('reviews/previa?curso=' + c['slug'])
        require(r == {'active': False}, 'A vitrine ainda responde a prévia em ' + c['slug'])
    first = query(db_id, 'SELECT id FROM review_previews LIMIT 1')[0]['id']
    code, _, _ = http(SITE + '/api/v1/reviews/previa/foto/' + first, {'Cache-Control': 'no-cache'})
    require(code == 404, 'Foto da prévia ainda servida ao público')
    real = api('reviews')
    require(real['count'] == query(db_id, "SELECT count(*) AS n FROM course_reviews WHERE status='approved'")[0]['n'], 'Avaliações reais alteradas pela prévia')
    print('Prévia de avaliações criadas por IA: 120 registros guardados só para consulta na gestão (' + str(created) + ' importado(s) nesta publicação, sem duplicar);',
          'desligada, sem poder ser ligada de novo; vitrine desligada nos 10 cursos e fotos fora do ar; avaliações reais:', real['count'])


def main():
    mode = sys.argv[1]
    if mode == 'cost-report':
        print('\n'.join(cost_report()))
        # A mesma trava usada na publicação, executada sem publicar nada.
        cost_gate(dt.datetime.now(dt.timezone.utc))
        databases = [db for db in cloud('/d1/database?per_page=100') if db.get('name') == DATABASE]
        require(len(databases) == 1, 'Banco dedicado ausente ou ambíguo')
        db_id = str(uuid.UUID(databases[0]['uuid']))
        database_size_ok(db_id)
        # Capacidade do D1 para as imagens da gestão: parâmetro do tamanho máximo aceito pela migração 0023,
        # só em leitura (nada é gravado).
        size = query(db_id, 'SELECT length(?) AS n', 'A' * 410000)[0]['n']
        require(size == 410000, 'D1 não aceitou o tamanho máximo de imagem')
        print('D1 aceita parâmetros do tamanho máximo das imagens da gestão (410000 caracteres), sem gravar')
        return
    revision = os.environ['QA_REVISION']
    if mode == 'bootstrap':
        require(os.environ.get('GITHUB_REPOSITORY') == 'Doominguera/NeXoCursos' and re.fullmatch('[0-9a-f]{40}', revision),
                'Origem da atualização inválida')
        cost_gate(dt.datetime.now(dt.timezone.utc))
        bootstrap(revision)
        return
    db_id, applied = check_resources(revision)
    if mode == 'preflight':
        configure(db_id, revision)
    elif mode == 'access':
        require(applied == MIGRATIONS, 'Migrações incompletas')
        retire_invites(db_id)
        provision_admin(db_id)
        verify_access(db_id)
    elif mode == 'seed-demo':
        require(applied == MIGRATIONS, 'Migrações incompletas')
        seed_demo(db_id)
        verify_learning(db_id)
        seed_materials(db_id)
        verify_cart(db_id)
        verify_tutor(db_id)
        verify_webbook_and_senders(db_id)
        verify_mail_automations(db_id)
    elif mode in ('verify', 'verify-upgrade', 'verify-communications'):
        require(applied == MIGRATIONS, 'Migrações incompletas')
        require(not query(db_id, 'PRAGMA foreign_key_check'), 'Falha de integridade referencial')
        check_version(revision)
        if mode == 'verify':
            smoke(db_id)
        else:
            verify_upgrade(db_id)
            if mode == 'verify-communications':
                verify_communications(db_id)
                require(not query(db_id, 'PRAGMA foreign_key_check'), 'Integridade após teste não confirmada')
    else:
        raise RuntimeError('Modo inválido')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as problem:
        raise SystemExit(str(problem)) from None
    except Exception as problem:
        raise SystemExit('Interrupção de homologação: ' + type(problem).__name__) from None
