"""Publicação autorizada no domínio comercial (producao.py): só a versão muda no Worker; qualquer diferença do esperado
para antes de mexer em algo; as páginas do domínio precisam trazer a versão nova; a esteira fixa a mesma versão em
todos os lugares e roda uma vez, depois da publicação da homologação."""
import json
import os
import re
import unittest
from pathlib import Path
from unittest.mock import patch
import producao
import staging

DB = 'f497a28b-a70a-4494-866e-e7aac9d5f906'
TARGET = '46f00c97ab23a258cfb4b5ef58c6c0cd2a8f6974'
ROOT = Path(__file__).resolve().parents[2]


def current(**changes):
    """Configuração do Worker do domínio como a API da Cloudflare a devolve hoje (19/12/2026)."""
    texts = {'MAIL_FROM': 'acesso@nexocursos.net.br', 'MAIL_MODE': 'simulated', 'NEXO_ADMIN_EMAIL': 'nexocursos@outlook.com',
             'NEXO_ENV': 'homologacao', 'PIX_MODE': 'simulated', 'QA_REVISION': '2d229a9677e4810a4811195e189ef33c06a058fb'}
    texts.update({k: v for k, v in changes.items() if k not in ('extra', 'db', 'sender')})
    bindings = [{'type': 'd1', 'name': 'DB', 'id': changes.get('db', DB)},
                {'type': 'send_email', 'name': 'EMAIL', 'allowed_sender_addresses': [changes.get('sender', 'acesso@nexocursos.net.br')]}]
    bindings += [{'type': 'plain_text', 'name': k, 'text': v} for k, v in texts.items()]
    if changes.get('extra'):
        bindings.append({'type': 'secret_text', 'name': changes['extra']})
    return bindings


class ConfigTests(unittest.TestCase):
    def test_only_the_version_changes(self):
        config = producao.build_config(current(), DB, TARGET)
        self.assertEqual(config['name'], 'nexo-cursos-homologacao-api')
        self.assertEqual(config['vars'], {'QA_REVISION': TARGET, 'NEXO_ENV': 'homologacao', 'PIX_MODE': 'simulated', 'MAIL_MODE': 'simulated',
                                          'MAIL_FROM': 'acesso@nexocursos.net.br', 'NEXO_ADMIN_EMAIL': 'nexocursos@outlook.com'})
        self.assertEqual(config['triggers'], {'crons': []}, 'nenhuma rotina agendada (nenhum envio automático)')
        self.assertEqual(config['d1_databases'][0]['database_id'], DB)
        self.assertEqual(config['d1_databases'][0]['database_name'], 'nexo-cursos-homologacao-db')
        self.assertEqual(config['send_email'], [{'name': 'EMAIL', 'allowed_sender_addresses': ['acesso@nexocursos.net.br']}])
        self.assertFalse(config['workers_dev'] or config['preview_urls'] or config['observability']['enabled'])

    def test_any_difference_stops_before_touching_anything(self):
        for changes, message in (({'PIX_MODE': 'efi'}, 'Pix'), ({'MAIL_MODE': 'cloudflare'}, 'e-mail'), ({'NEXO_ENV': 'production'}, 'Ambiente'),
                                 ({'extra': 'EFI_CLIENT_SECRET'}, 'configuração diferente'), ({'db': '0' * 8 + DB[8:]}, 'outro banco'),
                                 ({'sender': 'outro@nexocursos.net.br'}, 'Remetente')):
            with self.subTest(changes=changes), self.assertRaisesRegex(RuntimeError, message):
                producao.build_config(current(**changes), DB, TARGET)

    def test_pages_must_show_the_new_version(self):
        aluno = b'<script src="/questoes.js?v=0123456789" defer></script><script src="/loja.js?v=0123456789"></script>' \
                b'<script src="/avisos.js?v=abcdefabcd"></script><script src="/ava-imagens.js?v=abcdefabcd"></script>' \
                b'<section id="loja"></section><section id="compras"></section><aside id="homeTip"></aside>' \
                b'<script src="/perfil-foto.js?v=abcdefabcd" defer></script><div id="photoField"></div>' \
                b'<input id="reviewWithPhoto"><select id="reviewUf"></select>'
        self.assertTrue(producao.page_ok('/aluno', aluno))
        self.assertFalse(producao.page_ok('/aluno', aluno.replace(b'questoes', b'quest')), 'página da versão anterior reprova')
        home = ('<section class="section soft" id="avaliacoes-home" aria-labelledby="rev-titulo" hidden>Avaliações dos alunos</section>'
                '<script src="/avaliacoes.js?v=0123456789"></script>').encode()
        self.assertTrue(producao.page_ok('/', home))
        # Página inicial da versão anterior (seção de avaliações sempre visível, mesmo vazia) reprova.
        self.assertFalse(producao.page_ok('/', home.replace(b' hidden>', b'>')))

    def test_revision_and_origin(self):
        env = {'PROD_REVISION': TARGET, 'GITHUB_REPOSITORY': 'Doominguera/NeXoCursos', 'GITHUB_REF': 'refs/heads/dev/qa-invites-revocation'}
        with patch.dict(os.environ, env, clear=False):
            self.assertEqual(producao.revision(), TARGET)
        for bad in ({'PROD_REVISION': 'main'}, {'GITHUB_REF': 'refs/heads/outra'}, {'GITHUB_REPOSITORY': 'outro/repo'}):
            with patch.dict(os.environ, {**env, **bad}, clear=False), self.assertRaises(RuntimeError):
                producao.revision()


class PipelineTests(unittest.TestCase):
    def test_workflow_pins_the_validated_version_once(self):
        text = (ROOT / '.github/workflows/producao.yml').read_text(encoding='utf8')
        revision = re.search(r'PROD_REVISION: ([0-9a-f]{40})', text).group(1)
        hml = re.search(r'HML_PUBLICATION: ([0-9a-f]{40})', text).group(1)
        self.assertEqual(revision, TARGET)
        self.assertIn("github.event.before == '" + hml + "' && github.run_attempt == 1", text)
        self.assertIn("paths: ['.github/workflows/producao.yml']", text)
        # A versão publicada no domínio é a que a esteira da homologação passa a conferir.
        self.assertEqual(staging.FROZEN_REVISION, revision)
        # Sem DNS, segredos ou rotina: a esteira só aplica migrações, publica o Worker e o Pages do domínio e confere.
        for forbidden in ('dns_records', 'secret put', 'EFI_', 'RESEND', 'crons', '--branch=production'):
            self.assertNotIn(forbidden, text)
        self.assertIn('--project-name=nexo-cursos-homologacao --branch=homologacao', text)


if __name__ == '__main__':
    unittest.main()
