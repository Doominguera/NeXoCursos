import datetime as dt
import os
import sqlite3
import unittest
from unittest.mock import patch
import staging


class GuardTests(unittest.TestCase):
    def test_cost_proof(self):
        now = dt.datetime(2026, 12, 18, tzinfo=dt.timezone.utc)
        free = {'rate_plan': {'id': 'workers_free'}}
        self.assertTrue(staging.plans_ok([], [], now))
        self.assertTrue(staging.plans_ok([free], [], now))
        self.assertFalse(staging.plans_ok([free, {'rate_plan': {'id': 'workers_paid'}}], [], now))
        self.assertFalse(staging.plans_ok([{}], [], now))
        self.assertFalse(staging.plans_ok(None, [], now))
        self.assertFalse(staging.plans_ok([], None, now))
        recent = {'amount': 5, 'occurred_at': '2026-12-01T10:00:00Z'}
        old = {'amount': 5, 'occurred_at': '2026-09-01T10:00:00Z'}
        self.assertFalse(staging.plans_ok([], [recent], now))
        self.assertTrue(staging.plans_ok([], [old, {'amount': 0, 'occurred_at': '2026-12-17T00:00:00Z'}], now))
        self.assertFalse(staging.plans_ok([], [{'amount': 5, 'occurred_at': 'ontem'}], now))

    def test_only_the_plan_authorized_by_the_owner_is_accepted(self):
        now = dt.datetime(2026, 12, 18, tzinfo=dt.timezone.utc)
        zone = {'rate_plan': {'id': 'free'}, 'price': 0}
        plan = {'rate_plan': {'id': 'observability_paid'}, 'price': 5}
        recent = lambda amount: {'amount': amount, 'occurred_at': '2026-12-10T10:00:00Z'}
        # Plano gratuito do domínio e o plano Observability autorizado em 18/12/2026.
        self.assertTrue(staging.plans_ok([zone, plan], [], now))
        self.assertTrue(staging.plans_ok([zone, {'rate_plan': {'id': 'observability_paid'}}], [], now))
        # Só o valor fixo do plano pode aparecer no histórico: excedente ou outra cobrança bloqueia.
        self.assertTrue(staging.plans_ok([zone, plan], [recent(5)], now))
        self.assertFalse(staging.plans_ok([zone, plan], [recent(5.26)], now))
        self.assertFalse(staging.plans_ok([zone, {'rate_plan': {'id': 'observability_paid'}}], [recent(0.25)], now))
        self.assertFalse(staging.plans_ok([zone], [recent(5)], now))
        # Plano gratuito com preço, plano pago de domínio, plano desconhecido ou preço ilegível continuam bloqueando.
        self.assertFalse(staging.plans_ok([{'rate_plan': {'id': 'free'}, 'price': 20}], [], now))
        self.assertFalse(staging.plans_ok([zone, {'rate_plan': {'id': 'pro'}, 'price': 25}], [], now))
        self.assertFalse(staging.plans_ok([plan, {'rate_plan': {'id': 'workers_paid'}, 'price': 5}], [], now))
        self.assertFalse(staging.plans_ok([{'rate_plan': {'id': 'observability_paid'}, 'price': 'cinco'}], [], now))

    def test_observability_plan_requires_worker_logs_off(self):
        scripts = (200, True, [{'id': 'api'}])
        def run(settings):
            with patch.object(staging, 'probe', side_effect=[scripts, settings]):
                return staging.observability_idle()
        self.assertEqual(run((200, True, {'logpush': False})), 1)
        self.assertEqual(run((200, True, {'observability': {'enabled': False}, 'logpush': False})), 1)
        for active in ({'observability': {'enabled': True}}, {'observability': {'enabled': False, 'logs': {'enabled': True}}},
                       {'observability': {'traces': {'enabled': True}}}, {'logpush': True}):
            with self.assertRaisesRegex(RuntimeError, 'Registros'):
                run((200, True, active))
        with self.assertRaisesRegex(RuntimeError, 'não legível'):
            run((403, False, None))
        with patch.object(staging, 'probe', return_value=(403, False, None)):
            with self.assertRaisesRegex(RuntimeError, 'Workers não legíveis'):
                staging.observability_idle()

    def test_cost_gate_blocks_when_unreadable_or_near_limits(self):
        now = dt.datetime(2026, 12, 18, tzinfo=dt.timezone.utc)
        idle = [(200, True, [{'id': 'api'}]), (200, True, {'logpush': False})]
        def run(answers, usage=None):
            with patch.object(staging, 'probe', side_effect=answers), patch.object(staging, 'usage_today', return_value=usage), \
                    patch('builtins.print'):
                staging.cost_gate(now)
        run([(200, True, []), (200, True, []), *idle], {'workers_requests': 654, 'd1_rows_read': 17195, 'd1_rows_written': 1316})
        run([(200, True, []), (200, True, []), *idle], None)
        run([(200, True, [{'rate_plan': {'id': 'free'}}, {'rate_plan': {'id': 'observability_paid'}}]), (200, True, []), *idle], None)
        with self.assertRaisesRegex(RuntimeError, 'Assinaturas não legíveis'):
            run([(403, False, None), (200, True, [])])
        with self.assertRaisesRegex(RuntimeError, 'Histórico de cobrança não legível'):
            run([(200, True, []), (404, False, None)])
        with self.assertRaisesRegex(RuntimeError, 'Assinatura paga'):
            run([(200, True, [{'rate_plan': {'id': 'workers_paid'}}]), (200, True, [])])
        with self.assertRaisesRegex(RuntimeError, 'Registros'):
            run([(200, True, [{'rate_plan': {'id': 'observability_paid'}}]), (200, True, []),
                 (200, True, [{'id': 'api'}]), (200, True, {'observability': {'enabled': True}})])
        with self.assertRaisesRegex(RuntimeError, 'acima de 90%'):
            run([(200, True, []), (200, True, []), *idle], {'workers_requests': 95000, 'd1_rows_read': 0, 'd1_rows_written': 0})
        with patch.object(staging, 'probe', return_value=(200, True, {'file_size': 480 * 1048576})), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, 'D1 acima'):
                staging.database_size_ok('x')

    def check(self, production=False, wrong_database=False, bad_history=False):
        database = str(staging.uuid.uuid4())
        bindings = [{'type': 'd1', 'name': 'DB', 'id': 'wrong' if wrong_database else database}]
        project = {'production_branch': 'production-reserved', 'deployment_configs': {
            'preview': {'services': {'NEXO_API': {'service': staging.WORKER}}},
            'production': {'services': {'NEXO_API': {'service': staging.WORKER}}} if production else {}
        }}
        calls = [[{'name': staging.DATABASE, 'uuid': database}],
                 {'bindings': bindings}, {'enabled': False, 'previews_enabled': False}, project]
        history = [{'name': staging.MIGRATIONS[1 if bad_history else 0]}]
        with patch.dict(os.environ, GITHUB_REPOSITORY='Doominguera/NeXoCursos',
                        GITHUB_REF='refs/heads/dev/qa-invites-revocation'), \
                patch('builtins.print'), patch.object(staging, 'cloud', side_effect=calls), \
                patch.object(staging, 'cost_gate'), patch.object(staging, 'database_size_ok'), \
                patch.object(staging, 'private_worker') as private, \
                patch.object(staging, 'query', return_value=history):
            staging.check_resources('a' * 40)
            private.assert_called_once_with()

    def test_isolation(self):
        self.check()
        with self.assertRaisesRegex(RuntimeError, 'Produção'):
            self.check(production=True)
        with self.assertRaisesRegex(RuntimeError, 'Binding D1'):
            self.check(wrong_database=True)

    def test_private_worker_blocks_zone_routes_and_custom_domains(self):
        zones = (200, True, [{'id': 'z1', 'name': 'nexocursos.net.br'}])
        out = []
        show = lambda *a: out.append(' '.join(map(str, a)))
        # Zona sem rotas e sem domínio de Worker: segue, informando o que foi conferido.
        with patch.object(staging, 'probe', side_effect=[zones, (200, True, []), (200, True, [])]), patch('builtins.print', side_effect=show):
            staging.private_worker()
        self.assertIn('conferido: rotas de nexocursos.net.br, domínios próprios de Workers', out[-1])
        # Rota de outro Worker não interessa; rota para o Worker da API reprova e diz qual é.
        other = (200, True, [{'pattern': 'exemplo.net/*', 'script': 'outro-worker'}])
        with patch.object(staging, 'probe', side_effect=[zones, other, (200, True, [])]), patch('builtins.print'):
            staging.private_worker()
        exposed = (200, True, [{'pattern': 'nexocursos.net.br/*', 'script': staging.WORKER}])
        with patch.object(staging, 'probe', side_effect=[zones, exposed, (200, True, [])]), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, r'exposto por rota de zona \(nexocursos\.net\.br/\*\)'):
                staging.private_worker()
        domain = (200, True, [{'hostname': 'api.nexocursos.net.br', 'service': staging.WORKER}])
        with patch.object(staging, 'probe', side_effect=[zones, (200, True, []), domain]), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, 'exposto por domínio próprio'):
                staging.private_worker()
        # Credencial sem leitura de zonas, rotas ou domínios: não bloqueia, mas deixa registrado que não conferiu.
        out.clear()
        with patch.object(staging, 'probe', side_effect=[(403, False, None), (403, False, None)]), patch('builtins.print', side_effect=show):
            staging.private_worker()
        self.assertIn('rotas não legíveis', out[-1])

    def test_history(self):
        with self.assertRaisesRegex(RuntimeError, 'Histórico D1'):
            self.check(bad_history=True)

    def test_read_only_upgrade_requires_old_records_and_expired_access(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        for migration in staging.MIGRATIONS:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))
        admin = str(staging.uuid.uuid4())
        db.execute("INSERT INTO users VALUES (?,?,'student'),('pupil',?,'student')",
                   (admin, 'qa-' + admin + '@example.invalid', 'aluno-' + admin + '@example.invalid'))
        db.execute("INSERT INTO courses VALUES ('test',?)", ('QA de homologação ' + admin[:8],))
        db.execute("INSERT INTO course_versions VALUES ('v1','test',1,'draft')")
        db.execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,'pupil',unixepoch()+60)", ('a' * 64,))

        def local_query(_, sql):
            return [dict(row) for row in db.execute(sql)]

        with patch.object(staging, 'query', side_effect=local_query), patch('builtins.print'), \
                patch.object(staging, 'api', return_value={'error': 'Documento não encontrado'}) as api:
            with self.assertRaisesRegex(RuntimeError, 'Histórico'):
                staging.verify_upgrade('local')
            api.assert_not_called()
            db.execute("UPDATE sessions SET revoked_at=unixepoch()")
            db.execute("PRAGMA query_only=ON")
            staging.verify_upgrade('local')
            self.assertEqual([c.args[1] for c in api.call_args_list], [401, 401, 401, 401, 401, 401, 404])

    def test_site_links_require_the_correct_page(self):
        secure = {'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'; frame-ancestors 'none'"}

        def local_site(url, headers, sent=secure):
            path = url.split('?')[0][len(staging.SITE):] or '/'
            if path == '/student':
                return 301, {'Location': '/aluno?' + url.split('?')[1]}, b''
            asset = staging.Path('apps/public') / (('index' if path == '/' else path[1:]) + '.html')
            return (200, dict(sent), asset.read_bytes()) if asset.exists() else (404, {}, b'')

        with patch.object(staging, 'http', side_effect=local_site) as fetch, patch('builtins.print'), patch.object(staging, 'verify_reviews') as examples, \
                patch.object(staging, 'verify_frozen_domain') as domain:
            staging.verify_pages('a' * 40)
            # 22 páginas, o endereço antigo /student, /admin (404) e a conferência informativa do Web Analytics em /cursos.
            self.assertEqual(fetch.call_count, 25)
            examples.assert_called_once_with('a' * 40)
            domain.assert_called_once_with()
        with patch.object(staging, 'http', return_value=(200, {}, local_site(staging.SITE, {})[2])), patch.object(staging, 'verify_reviews'), \
                patch.object(staging, 'verify_frozen_domain'):
            with self.assertRaisesRegex(RuntimeError, 'Página'):
                staging.verify_pages('b' * 40)
        # Página entregue pelo _worker.js sem os cabeçalhos de segurança reprova a publicação.
        bare = lambda url, headers: local_site(url, headers, {} if '/entrar?' in url else secure)
        with patch.object(staging, 'http', side_effect=bare), patch('builtins.print'), patch.object(staging, 'verify_reviews'), patch.object(staging, 'verify_frozen_domain'):
            with self.assertRaisesRegex(RuntimeError, 'cabeçalhos de segurança em /entrar'):
                staging.verify_pages('f' * 40)
        # Um atalho administrativo em página pública reprova a publicação.
        def leaked(url, headers):
            code, h, data = local_site(url, headers)
            return code, h, data.replace(b'href="/aluno"', b'href="/aluno"><a href="/gestao"', 1) if '/cursos?' in url else data
        with patch.object(staging, 'http', side_effect=leaked), patch('builtins.print'), patch.object(staging, 'verify_reviews'), patch.object(staging, 'verify_frozen_domain'):
            with self.assertRaisesRegex(RuntimeError, 'atalho administrativo'):
                staging.verify_pages('c' * 40)

    def test_frozen_domain_must_keep_the_frozen_revision(self):
        out = []
        answer = lambda rev, code=200: (lambda url, headers: (code, {}, staging.json.dumps({'revision': rev}).encode()))
        with patch.object(staging, 'http', side_effect=answer(staging.FROZEN_REVISION)), patch('builtins.print', side_effect=lambda *a: out.append(' '.join(map(str, a)))):
            staging.verify_frozen_domain()
        self.assertIn('Domínio comercial intocado', out[-1])
        with patch.object(staging, 'http', side_effect=answer('e' * 40)), self.assertRaisesRegex(RuntimeError, 'deixou de servir a publicação congelada'):
            staging.verify_frozen_domain()
        with patch.object(staging, 'http', side_effect=answer(None, 503)), patch('builtins.print', side_effect=lambda *a: out.append(' '.join(map(str, a)))):
            staging.verify_frozen_domain()
        self.assertIn('Aviso: o domínio comercial não respondeu', out[-1])

    def test_bootstrap_copies_frozen_database_once_and_never_writes_to_it(self):
        new_id, old_id = '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222'
        state = {'tables': 0, 'missing': None, 'scripts': [], 'services': {}}
        calls = []

        def cloud(path, data=None, method=None):
            calls.append((path, method, data))
            if path.startswith('/d1/database'):
                return [{'name': staging.DATABASE, 'uuid': new_id}, {'name': staging.FROZEN_DATABASE, 'uuid': old_id}, {'name': 'outro', 'uuid': new_id}]
            if path == '/workers/scripts':
                return [{'id': s} for s in state['scripts']]
            if path == '/pages/projects/' + staging.PROJECT and data is None:
                return {'deployment_configs': {'preview': {'services': state['services']}}}
            return {}

        def query(db, sql, *params):
            if 'sqlite_master' in sql:
                return [{'n': state['tables']}]
            if 'pragma_table_info' in sql:
                return [{'name': 'id', 'pk': 1}, {'name': 'texto', 'pk': 0}]
            rows = [{'id': 'a'}, {'id': 'b'}]
            return rows[:1] if db == new_id and state['missing'] and state['missing'] in sql else rows

        cli = []
        with patch.object(staging, 'cloud', side_effect=cloud), patch.object(staging, 'query', side_effect=query), \
                patch.object(staging, 'run_cli', side_effect=lambda *a: cli.append(a)), patch.object(staging, 'configure') as configure, patch('builtins.print'):
            staging.bootstrap('a' * 40)
            self.assertEqual([c[:2] for c in cli], [('d1', 'export'), ('d1', 'execute'), ('deploy', '--config')])
            self.assertEqual(cli[0][2], staging.FROZEN_DATABASE)
            self.assertEqual(cli[1][2], staging.DATABASE)
            configure.assert_called_once_with(new_id, 'a' * 40)
            patch_call = [c for c in calls if c[1] == 'PATCH']
            self.assertEqual(patch_call[0][2]['deployment_configs']['preview']['services']['NEXO_API']['service'], staging.WORKER)
            # Nada é escrito nos recursos congelados.
            self.assertFalse([c for c in calls if c[1] or c[2]] and any(staging.FROZEN_PROJECT in c[0] for c in calls if c[1] or c[2]))
            # Segunda publicação: banco, Worker e ligação já existem; só confere os identificadores.
            cli.clear(); calls.clear(); configure.reset_mock()
            state.update(tables=83, scripts=[staging.WORKER], services={'NEXO_API': {'service': staging.WORKER}})
            staging.bootstrap('b' * 40)
            self.assertEqual(cli, [])
            configure.assert_not_called()
            self.assertFalse([c for c in calls if c[1] == 'PATCH'])
            # Identificador da publicação congelada ausente na cópia reprova.
            state['missing'] = 'certificates'
            with self.assertRaisesRegex(RuntimeError, 'ausentes na homologação independente: certificates'):
                staging.bootstrap('c' * 40)

    def test_reviews_showcase_has_only_real_reviews_and_no_example_files(self):
        def local_site(url, headers):
            path = url.split('?')[0][len(staging.SITE):] or '/'
            name = ('index' if path == '/' else path[1:])
            asset = staging.Path('apps/public') / (name if '.' in name else name + '.html')
            return (200, {}, asset.read_bytes()) if asset.exists() else (404, {}, b'')

        empty = {'count': 0, 'written': 0, 'average': None, 'distribution': [], 'minimum': 5, 'enough': False, 'items': []}

        def run(public=empty, site=local_site):
            with patch.object(staging, 'api', return_value=public), patch.object(staging, 'http', side_effect=site), patch('builtins.print'):
                staging.verify_reviews('a' * 40)
        run()
        run({**empty, 'count': 2, 'items': [{'id': 'x', 'age': 34, 'city': 'Blumenau', 'uf': 'SC', 'photo': None}]})
        # Avaliação sem os campos da migração 0053 (idade, cidade, estado e foto) reprova a publicação.
        with self.assertRaisesRegex(RuntimeError, 'formato da 0053'):
            run({**empty, 'count': 2, 'items': [{'id': 'x'}]})
        # A rota de foto respondendo sem avaliação aprovada, ou o script da prévia ainda publicado, reprova.
        with self.assertRaisesRegex(RuntimeError, 'Rota de foto'):
            run(site=lambda url, headers: (200, {}, b'') if '/api/v1/reviews/' in url and url.split('?')[0].endswith('/foto') else local_site(url, headers))
        with self.assertRaisesRegex(RuntimeError, 'script da prévia'):
            run(site=lambda url, headers: (200, {}, b'') if '/avaliacoes-ia.js' in url else local_site(url, headers))
        # Página que ainda carrega a prévia antiga reprova a publicação.
        def old_script(url, headers):
            code, h, data = local_site(url, headers)
            return code, h, data.replace(b'</body>', b'<script src="/exemplos.js"></script></body>') if url.split('?')[0].endswith('/avaliacoes') else data
        with self.assertRaisesRegex(RuntimeError, 'prévia das avaliações de exemplo'):
            run(site=old_script)
        # Arquivo de exemplo ainda publicado reprova a publicação.
        with self.assertRaisesRegex(RuntimeError, 'Arquivo de exemplo ainda publicado'):
            run(site=lambda url, headers: (200, {}, b'{}') if '/exemplos/avaliacoes.json' in url else local_site(url, headers))
        # Média publicada sem o mínimo de avaliações (ou mais relatos do que avaliações) reprova a publicação.
        with self.assertRaisesRegex(RuntimeError, 'fora do formato esperado'):
            run({**empty, 'count': 2, 'average': 5.0, 'items': []})
        with self.assertRaisesRegex(RuntimeError, 'fora do formato esperado'):
            run({**empty, 'count': 1, 'items': [{'id': 'x'}, {'id': 'y'}]})

    def test_site_domain_must_serve_this_version_with_production_addresses(self):
        rev = 'd' * 40
        css = staging.Path('apps/public/nexo.css').read_bytes()
        admin = staging.PUBLIC_SITE.replace('://', '://admin.')

        def site(version=rev, gestao=None, code=200, www=301, shop=200, stale=0):
            state = {'stale': stale}

            def answer(url, headers):
                if url.endswith('/api/v1/health'):
                    return code, {}, staging.json.dumps({'revision': version}).encode()
                if '://www.' in url:
                    return www, {'Location': url.replace('://www.', '://')}, b''
                route = url[len(staging.PUBLIC_SITE):]
                if '?v=' in route:
                    # Estilos e scripts com a versão de conteúdo no endereço: o domínio entrega o arquivo publicado.
                    return 200, {'CF-Cache-Status': 'MISS'}, staging.Path('apps/public' + route.split('?')[0]).read_bytes()
                if route.startswith('/nexo.css'):
                    return 200, {}, css
                if route == '/cursos/excel-basico':
                    return shop, {}, staging.Path('apps/public/cursos/excel-basico.html').read_bytes()
                if route == '/aluno' and state['stale'] > 0:
                    # A publicação anterior ainda responde no domínio: o endereço novo ainda não existe.
                    state['stale'] -= 1
                    return 404, {}, b''
                if route == '/student':
                    return 301, {'Location': '/aluno'}, b''
                if route == '/gestao':
                    return 302, {'Location': gestao or admin + '/gestao'}, b''
                return shop, {}, b'pagina'
            return answer
        out = []
        show = lambda *a: out.append(' '.join(map(str, a)))
        with patch.object(staging, 'http', side_effect=site()) as fetch, patch('builtins.print', side_effect=show), patch.object(staging.time, 'sleep') as sleep:
            staging.verify_domain(rev)
            sleep.assert_not_called()
        self.assertIn('mesma publicação', out[-1])
        self.assertIn('Administração em admin.', out[-1])
        self.assertIn('www leva ao endereço principal', out[-1])
        self.assertRegex(out[-1], r'estilos e scripts da página de curso com a versão desta publicação \(\d+ arquivos\)')
        self.assertEqual([c.args[0][len(staging.PUBLIC_SITE):] for c in fetch.call_args_list[1:9]],
                         ['/nexo.css?qa=' + rev, '/aluno', '/student', '/gestao', '/entrar', '/cadastro', '/cursos', '/entrar?next=%2Fcheckout'])
        # Cache do domínio entregando o estilo da publicação anterior no endereço versionado: reprova.
        stale_css = lambda url, headers: (200, {'CF-Cache-Status': 'HIT'}, b'/* anterior */') if '/nexo.css?v=' in url else site()(url, headers)
        with patch.object(staging, 'http', side_effect=stale_css), patch('builtins.print'), patch.object(staging.time, 'sleep'), \
                self.assertRaisesRegex(RuntimeError, r'entregou /nexo\.css diferente da versão publicada \(HTTP 200, cache HIT\)'):
            staging.verify_domain(rev)
        # A troca de publicação no domínio pode atrasar alguns segundos: a conferência repete antes de reprovar.
        with patch.object(staging, 'http', side_effect=site(stale=2)), patch('builtins.print', side_effect=show), patch.object(staging.time, 'sleep') as sleep:
            staging.verify_domain(rev)
            self.assertEqual(sleep.call_count, 2)
        with patch.object(staging, 'http', side_effect=site(stale=10 ** 6)), patch.object(staging.time, 'sleep') as sleep, \
                self.assertRaisesRegex(RuntimeError, r'fora do esperado em /aluno \(HTTP 404\)'):
            staging.verify_domain(rev)
        self.assertEqual(sleep.call_count, 17)
        for broken, message in ((site(version='e' * 40), 'outra versão'), (site(gestao=staging.SITE + '/gestao'), 'destino ' + staging.SITE + '/gestao'),
                                (site(shop=302), 'fora do esperado em /aluno')):
            with patch.object(staging, 'http', side_effect=broken), patch.object(staging.time, 'sleep'), self.assertRaisesRegex(RuntimeError, message):
                staging.verify_domain(rev)
        with patch.object(staging, 'http', side_effect=lambda url, headers: (200, {}, b'outro') if 'nexo.css' in url else site()(url, headers)), \
                patch.object(staging.time, 'sleep'), self.assertRaisesRegex(RuntimeError, 'arquivos de outra publicação'):
            staging.verify_domain(rev)
        # www fora da regra só gera aviso; domínio fora do ar ou barrado também (DNS e certificado ficam fora desta publicação).
        out.clear()
        with patch.object(staging, 'http', side_effect=site(www=200)), patch('builtins.print', side_effect=show):
            staging.verify_domain(rev)
        self.assertIn('AVISO: www', out[-1])
        for broken in (site(code=403), OSError('sem resolução')):
            out.clear()
            with patch.object(staging, 'http', side_effect=broken), patch('builtins.print', side_effect=show), patch.object(staging.time, 'sleep') as sleep:
                staging.verify_domain(rev)
                sleep.assert_not_called()
            self.assertTrue(out[-1].startswith('Aviso:'))
        # Relatório somente leitura: uma linha por endereço, sem falhar quando o domínio não responde.
        with patch.object(staging, 'http', side_effect=site()):
            report = staging.domain_report()
        self.assertEqual(len(report), 7)
        self.assertIn('HTTP 200', report[0])
        self.assertIn('HTTP 302, destino ' + admin + '/gestao', report[1])
        self.assertIn('arquivo igual ao repositório', report[5])
        with patch.object(staging, 'http', side_effect=OSError('x')):
            self.assertTrue(all('sem resposta' in line for line in staging.domain_report()))

    def test_mail_domain_is_checked_when_readable_and_kept_when_not(self):
        zone = {'id': 'z1', 'name': staging.MAIL_DOMAIN, 'status': 'active'}
        sub = {'tag': 't1', 'name': staging.MAIL_DOMAIN, 'enabled': True}
        cases = [
            ('credencial não lê a zona', [(200, True, [])], staging.MAIL_DOMAIN),
            ('credencial sem permissão', [(403, False, None)], staging.MAIL_DOMAIN),
            ('zona pendente', [(200, True, [{**zone, 'status': 'pending'}])], None),
            ('Email Sending não legível', [(200, True, [zone]), (403, False, None)], staging.MAIL_DOMAIN),
            ('domínio sem envio', [(200, True, [zone]), (200, True, [])], None),
            ('envio desligado', [(200, True, [zone]), (200, True, [{**sub, 'enabled': False}])], None),
            ('DNS incompleto', [(200, True, [zone]), (200, True, [sub]), (200, True, {'status': 'misconfigured'})], None),
            ('DNS não legível', [(200, True, [zone]), (200, True, [sub]), (403, False, None)], staging.MAIL_DOMAIN),
            ('tudo conferido', [(200, True, [zone]), (200, True, [sub]), (200, True, {'status': 'ready'})], staging.MAIL_DOMAIN),
        ]
        for label, answers, expected in cases:
            with self.subTest(label), patch.object(staging, 'probe', side_effect=answers) as probe, patch('builtins.print'):
                self.assertEqual(staging.sending_domain(), expected)
                self.assertEqual(probe.call_count, len(answers))
        with patch.object(staging, 'MAIL_DOMAIN', None), patch.object(staging, 'probe', side_effect=AssertionError('sem leitura')), patch('builtins.print'):
            self.assertIsNone(staging.sending_domain())
        # Com domínio, o Worker recebe o remetente e o binding de envio restrito a esse remetente; sem domínio, nenhum dos dois.
        for domain in (staging.MAIL_DOMAIN, None):
            with patch.object(staging, 'sending_domain', return_value=domain), patch.object(staging, 'verified_destinations', return_value=[staging.ADMIN_EMAIL]), \
                    patch('builtins.print'), patch.object(staging.Path, 'write_text') as write:
                staging.configure('00000000-0000-0000-0000-000000000000', 'a' * 40)
            config = staging.json.loads(write.call_args.args[0])
            self.assertEqual(config.get('send_email'), [{'name': 'EMAIL', 'allowed_sender_addresses': ['acesso@' + domain]}] if domain else None)
            self.assertEqual(config['vars'].get('MAIL_FROM'), 'acesso@' + domain if domain else None)
            self.assertEqual(config['observability'], {'enabled': False})

    def test_mail_outcome_fails_when_the_worker_is_bound_and_the_refusal_is_not_about_the_recipient(self):
        bound = {'bindings': [{'name': 'DB'}, {'name': 'EMAIL'}]}
        restricted = staging.json.dumps({'code': 'mail_restricted'}).encode()
        generic = staging.json.dumps({'code': 'mail_unavailable'}).encode()
        self.assertEqual(staging.mail_outcome('db', 202, b'{}'), 'código enviado')
        with patch.object(staging, 'cloud', return_value={'bindings': [{'name': 'DB'}]}), patch.object(staging, 'query', side_effect=AssertionError('sem consulta')):
            self.assertIn('sem envio configurado', staging.mail_outcome('db', 503, generic))
        with patch.object(staging, 'cloud', return_value=bound), patch.object(staging, 'query', return_value=[{'error_code': 'E_RECIPIENT_PLAN_RESTRICTED'}]):
            self.assertIn('não ser destinatário verificado', staging.mail_outcome('db', 503, restricted))
        # Outro erro do provedor ligado ao destinatário também prova que o Worker alcançou o envio.
        with patch.object(staging, 'cloud', return_value=bound), patch.object(staging, 'query', return_value=[{'error_code': 'E_RECIPIENT_NOT_ALLOWED'}]):
            self.assertIn('envio ligado no Worker', staging.mail_outcome('db', 503, generic))
        for last in ([{'error_code': 'E_SENDER_NOT_VERIFIED'}], [{'error_code': None}], []):
            with patch.object(staging, 'cloud', return_value=bound), patch.object(staging, 'query', return_value=last):
                with self.assertRaisesRegex(RuntimeError, 'motivo que não é o destinatário'):
                    staging.mail_outcome('db', 503, generic)

    def test_test_student_is_prepared_once_and_never_receives_a_password(self):
        self.assertEqual(staging.TEST_STUDENT, 'nexocursos+aluno@outlook.com')
        live = [{'slug': s, 'versionId': 'v-' + s} for s in staging.TEST_COURSES] + [{'slug': 'excel-avancado', 'versionId': 'v-x'}]
        state = {'enrollments': [], 'sql': [], 'calls': [], 'lessons': []}

        def query(db, sql, *params):
            state['sql'].append(sql)
            if sql.startswith('SELECT id FROM users'):
                return []
            if sql.startswith('SELECT role'):
                return [{'role': 'student'}]
            return []

        def api(path, status=200, body=None, cookie=None, method=None):
            state['calls'].append((path, body))
            if path == 'admin/students':
                return {'id': 'aluno'}
            if path == 'enrollments':
                return {'items': [{'version_id': v} for v in state['enrollments']]}
            if path == 'catalog':
                return {'items': live}
            if path == 'pix/quote':
                return {'amountCents': 4490, 'quote': 'q'}
            if path == 'pix/orders':
                return {'orderId': 'o1'}
            if path == 'admin/pix/simulated/o1/approve':
                state['enrollments'] = list(body is not None and [c['versionId'] for c in live[:3]])
                return {'status': 'confirmed'}
            raise AssertionError(path)

        def http(url, headers, body=None, method=None):
            state['lessons'].append((url, body))
            return 200, {}, b'{}'
        key = {'modules': [{'id': 'm0', 'lessons': ['m0-l1', 'm0-l2']}, {'id': 'm1', 'lessons': ['m1-l1', 'm1-l2', 'm1-l3']}]}
        out = []
        patches = dict(query=query, api=api, http=http)
        with patch.object(staging, 'query', side_effect=query), patch.object(staging, 'api', side_effect=api), patch.object(staging, 'http', side_effect=http), \
                patch.object(staging, 'content_key', return_value=key), patch.object(staging, 'session_for', return_value='__Host-nexo=x'), \
                patch('builtins.print', side_effect=lambda *a: out.append(' '.join(map(str, a)))):
            staging.seed_test_student('db', 'admin')
            self.assertEqual([c for c in state['calls'] if c[0] == 'admin/students'], [('admin/students', {'email': staging.TEST_STUDENT})])
            self.assertEqual(next(b for p_, b in state['calls'] if p_ == 'pix/quote'), {'items': ['v-' + s for s in staging.TEST_COURSES]})
            self.assertEqual([b['lessonId'] for _, b in state['lessons']], ['m0-l1', 'm0-l2', 'm1-l1'])
            self.assertTrue(all(u.startswith(staging.SITE + '/api/v1/study/excel-basico/lesson') for u, _ in state['lessons']))
            self.assertIn('a senha é criada pelo titular', out[-1])
            # Segunda execução: a conta já tem matrículas, então nada é comprado nem marcado de novo.
            before = (len(state['calls']), len(state['lessons']))
            staging.seed_test_student('db', 'admin')
            self.assertEqual([c[0] for c in state['calls'][before[0]:]], ['admin/students', 'enrollments'])
            self.assertEqual(len(state['lessons']), before[1])
        text = ' '.join(state['sql'] + out)
        self.assertNotIn('account_credentials', text, 'a esteira nunca grava senha para o aluno de teste')
        self.assertNotIn('outlook', ' '.join(out), 'o endereço não aparece nos registros públicos')
        self.assertTrue(state['sql'][-1].startswith('UPDATE sessions SET revoked_at'), 'a sessão efêmera é sempre revogada')

    def test_upgrade_preserves_existing_tickets_and_audited_registration(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        for migration in staging.MIGRATIONS[:15]:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))
        db.execute("INSERT INTO users VALUES ('old','old@example.invalid','student'),('u','u@example.invalid','student')")
        db.execute("INSERT INTO audit_events(id,action,entity_id,created_at) VALUES ('e','student.create','old','2024-01-01 00:00:00')")
        db.execute("""INSERT INTO support_events(id,ticket_id,revision,actor_id,author,request_id,action,subject,message)
                      VALUES ('item','item',1,'old','student','request','open','Teste','Histórico')""")
        db.executescript((staging.Path('database/migrations') / staging.MIGRATIONS[15]).read_text(encoding='utf8'))
        self.assertEqual(db.execute('SELECT protocol,category,high,due_at FROM service_queue').fetchall(),
                         [('NX-000001', 'general', 0, None)])
        self.assertEqual(db.execute('SELECT user_id,registered_at FROM crm_students ORDER BY user_id').fetchall(),
                         [('old', 1704067200), ('u', None)])
        self.assertEqual(db.execute('PRAGMA foreign_key_check').fetchall(), [])

    def test_communication_login_failure_closes_sessions_and_admin(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        for migration in staging.MIGRATIONS:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))

        def local_query(_, sql, *args):
            return db.execute(sql, args).fetchall()

        with patch.object(staging, 'query', side_effect=local_query), patch('builtins.print'), \
                patch.object(staging, 'api', side_effect=RuntimeError('interrupção após convite')):
            with self.assertRaisesRegex(RuntimeError, 'interrupção após convite'):
                staging.verify_communications('local')
        self.assertEqual(db.execute("SELECT count(*) FROM users WHERE role='student'").fetchone()[0], 2)
        self.assertEqual(db.execute('SELECT count(*) FROM sessions WHERE revoked_at IS NULL').fetchone()[0], 0)
        self.assertEqual(db.execute('SELECT count(*) FROM login_invites').fetchone()[0], 0, 'nenhum convite criado')
        self.assertEqual(db.execute('SELECT count(*) FROM comm_events').fetchone()[0], 0)
        self.assertEqual(db.execute('SELECT count(*) FROM team_members').fetchone()[0], 0, 'conta temporária fora da equipe')

    def migrated(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        for migration in staging.MIGRATIONS:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))
        return db, (lambda _, sql, *args: [dict(r) for r in db.execute(sql, args).fetchall()])

    def test_admin_provisioning_uses_only_the_secret_and_never_resets(self):
        db, local_query = self.migrated()
        out = []
        def run(env):
            with patch.dict(os.environ, env, clear=False), patch.object(staging, 'query', side_effect=local_query), \
                    patch('builtins.print', side_effect=lambda *a: out.append(' '.join(map(str, a)))):
                staging.provision_admin('local')
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop('NEXO_HML_ADMIN_INITIAL_PASSWORD', None)
            run({})
        self.assertIn('Configuração pendente: segredo NEXO_HML_ADMIN_INITIAL_PASSWORD ausente', out[-1])
        self.assertEqual(db.execute('SELECT count(*) FROM users').fetchone()[0], 0)
        run({'NEXO_HML_ADMIN_INITIAL_PASSWORD': 'curta'})
        self.assertIn('não atende à política', out[-1])
        secret = 'Inicial2026segura'
        run({'NEXO_HML_ADMIN_INITIAL_PASSWORD': secret})
        row = db.execute("SELECT u.role,c.password_hash,c.salt,c.iterations FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE u.email='nexocursos@outlook.com'").fetchone()
        self.assertEqual(row['role'], 'admin')
        self.assertEqual(row['password_hash'], staging.pbkdf2(secret, row['salt']))
        self.assertEqual(row['iterations'], 100000)
        self.assertTrue(all(secret not in line for line in out), 'a senha nunca aparece no registro')
        run({'NEXO_HML_ADMIN_INITIAL_PASSWORD': 'OutraSenha2027x'})
        self.assertIn('senha preservada', out[-1])
        self.assertEqual(db.execute('SELECT password_hash FROM account_credentials').fetchone()[0], row['password_hash'])
        self.assertEqual(db.execute("SELECT count(*) FROM audit_events WHERE action='admin.provision'").fetchone()[0], 1)
        self.assertEqual([r[0] for r in db.execute('SELECT role_id FROM team_members')], ['administrador'])

    def test_admin_profile_is_kept_and_only_restored_without_active_administrator(self):
        db, local_query = self.migrated()
        db.execute("INSERT INTO users VALUES ('inst','nexocursos@outlook.com','admin'), ('outra','outra@example.invalid','admin')")
        db.execute("INSERT INTO account_credentials(user_id,display_name,password_hash,salt,iterations,terms_accepted_at) VALUES ('inst','Equipe',?,?,100000,1)", ('a' * 64, 'b' * 32))
        db.execute("INSERT INTO team_members(user_id,role_id) VALUES ('outra','administrador'), ('inst','atendimento')")
        def run():
            with patch.dict(os.environ, {'NEXO_HML_ADMIN_INITIAL_PASSWORD': 'Inicial2026segura'}), \
                    patch.object(staging, 'query', side_effect=local_query), patch('builtins.print'):
                staging.provision_admin('local')
        run()
        self.assertEqual(db.execute("SELECT role_id FROM team_members WHERE user_id='inst'").fetchone()[0], 'atendimento',
                         'o perfil definido pela equipe é mantido na publicação')
        # A última conta com perfil Administrador não sai da equipe enquanto ativa; desativada, deixa de contar.
        with self.assertRaisesRegex(sqlite3.IntegrityError, 'ultimo administrador'):
            db.execute("DELETE FROM team_members WHERE user_id='outra'")
        staging_query = local_query
        with patch.object(staging, 'query', side_effect=staging_query):
            staging.retire_staff('local', 'outra', 'outra@example.invalid')
        self.assertEqual(db.execute("SELECT count(*) FROM team_members WHERE user_id='outra'").fetchone()[0], 0)
        run()
        self.assertEqual(db.execute("SELECT role_id FROM team_members WHERE user_id='inst'").fetchone()[0], 'administrador',
                         'sem administrador ativo, a conta institucional recupera o perfil')

    def test_admin_email_used_by_student_is_never_promoted(self):
        db, local_query = self.migrated()
        db.execute("INSERT INTO users VALUES ('x','nexocursos@outlook.com','student')")
        with patch.dict(os.environ, {'NEXO_HML_ADMIN_INITIAL_PASSWORD': 'Inicial2026segura'}), \
                patch.object(staging, 'query', side_effect=local_query), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, 'perfil de aluno'):
                staging.provision_admin('local')
        self.assertEqual(db.execute("SELECT role FROM users WHERE id='x'").fetchone()[0], 'student')

    def test_pending_invites_are_retired_and_history_kept(self):
        db, local_query = self.migrated()
        db.execute("INSERT INTO users VALUES ('s','s@example.invalid','student')")
        db.execute("INSERT INTO login_invites VALUES (?, 's', unixepoch()+600, NULL), (?, 's', unixepoch()-600, unixepoch())", ('a' * 64, 'b' * 64))
        with patch.object(staging, 'query', side_effect=local_query), patch('builtins.print'):
            staging.retire_invites('local')
        self.assertEqual(db.execute('SELECT count(*) FROM login_invites').fetchone()[0], 2)
        self.assertEqual(db.execute('SELECT count(*) FROM login_invites WHERE used_at IS NULL').fetchone()[0], 0)


class BasePriceTests(unittest.TestCase):
    def test_single_draw_rules(self):
        # O sorteio original continua registrado como foi feito; os valores aplicados vêm dele (teste abaixo).
        data = staging.json.loads(staging.BASE_PRICES.read_text(encoding='utf8'))
        values = list(data['sorteio'].values())
        allowed = [17990, 18990, 19990, 20990, 21990, 22990, 23990, 24990]
        self.assertEqual(len(values), 10)
        self.assertEqual(set(values), set(allowed), 'os 8 valores aparecem antes de qualquer repetição')
        repeated = [v for v in allowed if values.count(v) > 1]
        self.assertEqual(len(repeated), 2, 'duas repetições, em valores distintos')
        self.assertTrue(all(values.count(v) == 2 for v in repeated))
        self.assertTrue(all(16000 <= v - data['preco_final_centavos'] <= 23000 for v in values), 'economia entre R$ 160 e R$ 230')

    def test_applied_prices_follow_the_level_order(self):
        """Decisão de 19/12/2026: o preço-base de um iniciante não passa o de intermediários e avançados, nem o de um
        intermediário passa o de um avançado. O que passa baixa até o menor preço-base do nível seguinte; nada sobe."""
        data = staging.json.loads(staging.BASE_PRICES.read_text(encoding='utf8'))
        draw, applied, levels = data['sorteio'], data['cursos'], data['ajuste_por_nivel']['niveis']
        self.assertEqual(set(draw), set(applied))
        self.assertEqual(set(levels), set(applied))
        self.assertEqual(set(levels.values()), set(staging.LEVEL_HOURS))
        top = min(v for s, v in draw.items() if levels[s] == 'Avançado')
        expected = {s: min(v, top) if levels[s] == 'Intermediário' else v for s, v in draw.items()}
        middle = min(v for s, v in expected.items() if levels[s] == 'Intermediário')
        expected = {s: min(v, middle, top) if levels[s] == 'Iniciante' else v for s, v in expected.items()}
        self.assertEqual(applied, expected)
        self.assertTrue(all(applied[s] <= draw[s] for s in draw), 'nenhum preço-base sobe')
        by = lambda level: [v for s, v in applied.items() if levels[s] == level]
        self.assertLessEqual(max(by('Iniciante')), min(by('Intermediário') + by('Avançado')))
        self.assertLessEqual(max(by('Intermediário')), min(by('Avançado')))
        self.assertEqual(sum(1 for v in applied.values() if v <= 20000), 6, 'até R$ 200,00 de preço-base: seis cursos')
        self.assertTrue(all(16000 <= v - data['preco_final_centavos'] <= 23000 for v in applied.values()))

    def test_apply_is_idempotent_and_respects_management(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        for migration in staging.MIGRATIONS:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))
        db.execute("INSERT INTO users VALUES ('adm','adm@example.invalid','admin')")
        db.execute("UPDATE catalog_courses SET reference_basis='Venda real em 2025 pelo site oficial' WHERE slug='excel-basico'")
        local = lambda _, sql, *args: [dict(r) for r in db.execute(sql, args).fetchall()]
        data = staging.json.loads(staging.BASE_PRICES.read_text(encoding='utf8'))
        def catalog(_):
            rows = db.execute('SELECT slug,reference_cents FROM catalog_courses').fetchall()
            return {'items': [{'slug': r['slug'], 'finalCents': 1990, 'referenceCents': r['reference_cents'],
                               'referenceSavingsCents': r['reference_cents'] - 1990} for r in rows]}
        with patch.object(staging, 'query', side_effect=local), patch.object(staging, 'api', side_effect=catalog), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, 'diferente do sorteio'):
                staging.apply_base_prices('local', 'adm')
            db.execute("UPDATE catalog_courses SET reference_basis=NULL WHERE slug='excel-basico'")
            staging.apply_base_prices('local', 'adm')
            staging.apply_base_prices('local', 'adm')
        stored = {r['slug']: r['reference_cents'] for r in db.execute('SELECT slug,reference_cents FROM catalog_courses')}
        self.assertEqual(stored, data['cursos'])
        self.assertEqual(db.execute("SELECT count(*) FROM catalog_history").fetchone()[0], 10, 'uma única aplicação por curso')


class LearningJourneyTests(unittest.TestCase):
    def test_content_key_reads_the_versioned_course(self):
        key = staging.content_key(staging.VERIFY_SLUG)
        self.assertEqual(len(key['exam']), 10)
        self.assertTrue(all(0 <= a < 4 for a in key['exam']))
        self.assertEqual([m['id'] for m in key['modules']], ['m0', 'm1'])

    def test_journey_runs_once_closes_the_session_and_never_prints_the_cpf(self):
        db = sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        for migration in staging.MIGRATIONS:
            db.executescript((staging.Path('database/migrations') / migration).read_text(encoding='utf8'))
        local = lambda _, sql, *args: [dict(r) for r in db.execute(sql, args).fetchall()]
        key = staging.content_key(staging.VERIFY_SLUG)
        calls, out = [], []
        pdf = b'%PDF-1.7 ' + b'x' * 1200
        def api(path, status=200, body=None, cookie=None, method=None):
            calls.append((path, body))
            if path == 'profile':
                return {'cpfMasked': '***.000.001-**'}
            if path.endswith('/exam') and body is None:
                return {'state': 'open'}
            if path.endswith('/exam'):
                self.assertEqual(body['answers'], key['exam'])
                uid = db.execute('SELECT id FROM users WHERE email=?', (staging.VERIFY_PERSONA,)).fetchone()[0]
                db.execute("INSERT INTO student_profiles(user_id,cpf) VALUES (?, '00000000191')", (uid,))
                db.execute("INSERT INTO exam_attempts(id,user_id,slug,content_version,answers_json,correct,percent,pass_percent,passed) VALUES ('a',?,?,1,?,10,100,70,1)",
                           (uid, staging.VERIFY_SLUG, staging.json.dumps(key['exam'])))
                db.execute("INSERT INTO course_certificates(id,code,user_id,slug,attempt_id,content_version,course_title,student_name,cpf_masked,hours,grade_tenths,completed_at,pdf,pdf_sha256) "
                           "VALUES ('11111111-1111-4111-8111-111111111111','NX-AAAA-BBBB',?,?,'a',1,'Verificação','Aluno Verificação Homologação','***.000.001-**',2,100,unixepoch(),?,?)",
                           (uid, staging.VERIFY_SLUG, pdf, staging.hashlib.sha256(pdf).hexdigest()))
                return {'passed': True, 'percent': 100, 'certificate': {'id': '11111111-1111-4111-8111-111111111111'}}
            if path.startswith('certificates/code/'):
                return {'id': '11111111-1111-4111-8111-111111111111'}
            if path.startswith('certificates/'):
                return {'status': 'valid', 'cpf': '***.000.001-**', 'code': 'NX-AAAA-BBBB'}
            return {'ok': True}
        def http(url, headers, body=None, method=None):
            if url.endswith('/pdf'):
                return (200, {}, pdf) if 'Cookie' in headers else (401, {}, b'')
            return 200, {}, b'<article id="result">'
        with patch.object(staging, 'query', side_effect=local), patch.object(staging, 'api', side_effect=api), \
                patch.object(staging, 'http', side_effect=http), patch('builtins.print', side_effect=lambda *a: out.append(' '.join(map(str, a)))):
            staging.verify_learning('local')
            first = len(calls)
            staging.verify_learning('local')
        lessons = sum(len(m['lessons']) for m in key['modules'])
        self.assertEqual(first, lessons + 2 * len(key['modules']) + 1 + 2 + 2, 'aulas, atividades e questionários, perfil, avaliação (consulta e envio) e verificação (identificador e código)')
        self.assertEqual(len(calls) - first, 2, 'segunda publicação só confere o certificado existente')
        self.assertEqual(db.execute('SELECT count(*) FROM users WHERE email=?', (staging.VERIFY_PERSONA,)).fetchone()[0], 1)
        self.assertEqual(db.execute('SELECT count(*) FROM enrollments').fetchone()[0], 1)
        self.assertEqual(db.execute('SELECT count(*) FROM learning_tracks').fetchone()[0], 1)
        self.assertEqual(db.execute('SELECT count(*) FROM sessions WHERE revoked_at IS NULL').fetchone()[0], 0, 'sessões efêmeras revogadas')
        self.assertTrue(all('00000000191' not in line and '000.000.001-91' not in line for line in out), 'CPF nunca impresso')



class WebbookSendersTests(unittest.TestCase):
    """Conferência só de leitura do WebBook e das assinaturas na homologação publicada (19/12/2026)."""

    def responses(self, figure='<svg xmlns="http://www.w3.org/2000/svg"></svg>'):
        section = {'figure': {'svg': figure}}
        chapter = {'figure': {'svg': figure}, 'sections': [section] * 3}
        chapters = [dict(chapter, sections=[section] * 2)] + [chapter] * 5
        books = {'items': [{'slug': s, 'chapters': 6, 'sections': 17, 'figures': 23} for s in staging.TEST_COURSES], 'preview': True}
        cart = {'sender': {'key': 'comercial'}, 'html': '<img src="data:image/png;base64,AAAA">',
                'text': 'Olá.\n\nNeXo Cursos\nConhecimento que transforma. Educação que conecta você ao futuro.\n\nVocê recebe...\nPara cancelar a qualquer momento: x'}
        senders = {'profiles': [{'key': k, 'sector': k, 'confirmed': k == 'atendimento'} for k in
                                ('atendimento', 'comercial', 'financeiro', 'suporte', 'contato', 'certificados', 'acesso')]}
        def api(path, status=200, body=None, cookie=None, method=None):
            return {'webbook': books, 'webbook/' + staging.TEST_COURSES[0]: {'chapters': chapters},
                    'catalog': {'items': [{'slug': s} for s in staging.TEST_COURSES] + [{'slug': 'excel-avancado'}]},
                    'webbook/excel-avancado': None, 'admin/webbook': {'items': [{'sections': 17, 'figures': 23, 'state': 'pendente'}] * 10},
                    'admin/mail/remetentes': senders, 'admin/mail/previa': cart}[path]
        return api

    def test_read_only_check_and_own_sessions(self):
        calls = []
        local = lambda _, sql, *args: calls.append(sql) or ([{'id': 'u'}] if sql.startswith('SELECT') else [])
        with patch.object(staging, 'query', side_effect=local), patch.object(staging, 'api', side_effect=self.responses()), patch('builtins.print') as out:
            staging.verify_webbook_and_senders('local')
        self.assertIn('23 figuras', out.call_args[0][0])
        revoked = [c for c in calls if c.startswith('UPDATE sessions')]
        self.assertEqual(len(revoked), 2)
        self.assertTrue(all('token_hash=?' in c for c in revoked), 'só as sessões criadas pela esteira são revogadas')
        self.assertFalse(any(c.startswith(('INSERT INTO webbook', 'UPDATE mail_senders', 'INSERT INTO mail_senders')) for c in calls), 'nada é alterado')

    def test_missing_figures_fail(self):
        local = lambda _, sql, *args: [{'id': 'u'}] if sql.startswith('SELECT') else []
        with patch.object(staging, 'query', side_effect=local), patch.object(staging, 'api', side_effect=self.responses(figure='<img>')), patch('builtins.print'):
            with self.assertRaisesRegex(RuntimeError, 'WebBook sem as figuras'):
                staging.verify_webbook_and_senders('local')


class MailAutomationsTests(unittest.TestCase):
    """Conferência só de leitura das automações de e-mail e do retorno do provedor (19/12/2026)."""

    def responses(self, webhook=False, keys=None):
        keys = keys or staging.JOURNEY_KEYS + ['carrinho']
        data = {'automations': [{'key': k, 'name': k, 'active': False} for k in keys], 'webhook': {'configured': webhook}}
        templates = {'templates': [{'key': k} for k in ['cadastro', 'codigo', 'senha', 'pagamento', 'liberacao', 'certificado', 'recado', 'oferta', 'carrinho'] + staging.JOURNEY_KEYS]}
        def api(path, status=200, body=None, cookie=None, method=None):
            self.assertIsNone(body, 'só leituras na Administração')
            return {'admin/mail/automacoes': data, 'admin/mail/templates': templates, 'admin/mail/bloqueios': {'blocked': []}}.get(path.split('?')[0], {'messages': []})
        return api

    def run_check(self, webhook, code):
        calls, posts = [], []
        local = lambda _, sql, *args: calls.append(sql) or ([{'id': 'u'}] if sql.startswith('SELECT') else [])
        http = lambda url, headers, body=None, method=None: posts.append((url, dict(headers), body, method)) or (code, {}, b'{}')
        with patch.object(staging, 'query', side_effect=local), patch.object(staging, 'api', side_effect=self.responses(webhook)), \
                patch.object(staging, 'http', side_effect=http), patch('builtins.print') as out:
            staging.verify_mail_automations('local')
        return calls, posts, out.call_args[0][0]

    def test_read_only_and_webhook_without_secret(self):
        calls, posts, text = self.run_check(False, 503)
        self.assertIn('ligadas: nenhuma', text)
        self.assertIn('aguardando o segredo (503)', text)
        self.assertEqual(len(posts), 1)
        url, headers, _, method = posts[0]
        self.assertTrue(url.endswith('/api/v1/mail/eventos') and method == 'POST')
        self.assertNotIn('Origin', headers, 'chamada servidor a servidor, como a do provedor')
        self.assertFalse(any(c.startswith(('UPDATE mail_', 'INSERT INTO mail_')) for c in calls), 'nada é alterado')
        self.assertEqual(len([c for c in calls if c.startswith('UPDATE sessions')]), 1)

    def test_configured_webhook_must_refuse_unsigned_event(self):
        self.assertIn('configurado (sem assinatura: 401)', self.run_check(True, 401)[2])
        with self.assertRaisesRegex(RuntimeError, 'Retorno do provedor de e-mail'):
            self.run_check(True, 200)


if __name__ == '__main__':
    unittest.main()
