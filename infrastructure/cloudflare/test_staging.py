import datetime as dt
import os
import unittest
from unittest.mock import patch
import staging


class GuardTests(unittest.TestCase):
    def test_plan_and_deadline(self):
        date = dt.datetime(2026, 12, 16, tzinfo=dt.timezone.utc)
        self.assertTrue(staging.free_plan([], date))
        self.assertFalse(staging.free_plan([], date + dt.timedelta(days=1)))
        free = {'rate_plan': {'id': 'workers_free'}}
        self.assertTrue(staging.free_plan([free], date))
        self.assertFalse(staging.free_plan([free, {'rate_plan': {'id': 'workers_paid'}}], date))
        self.assertFalse(staging.free_plan([{}], date))

    def check(self, production=False, wrong_database=False, bad_history=False):
        database = str(staging.uuid.uuid4())
        bindings = [{'type': 'd1', 'name': 'DB', 'id': 'wrong' if wrong_database else database}]
        project = {'production_branch': 'production-reserved', 'deployment_configs': {
            'preview': {'services': {'NEXO_API': {'service': staging.WORKER}}},
            'production': {'services': {'NEXO_API': {'service': staging.WORKER}}} if production else {}
        }}
        calls = [[{'rate_plan': {'id': 'workers-free'}}], [{'name': staging.DATABASE, 'uuid': database}],
                 {'bindings': bindings}, {'enabled': False, 'previews_enabled': False}, project]
        history = [{'name': staging.MIGRATIONS[1 if bad_history else 0]}]
        with patch.dict(os.environ, GITHUB_REPOSITORY='Doominguera/NeXoCursos',
                        GITHUB_REF='refs/heads/dev/qa-invites-revocation'), \
                patch('builtins.print'), patch.object(staging, 'cloud', side_effect=calls), \
                patch.object(staging, 'query', return_value=history):
            staging.check_resources('a' * 40)

    def test_isolation(self):
        self.check()
        with self.assertRaisesRegex(RuntimeError, 'Produção'):
            self.check(production=True)
        with self.assertRaisesRegex(RuntimeError, 'Binding D1'):
            self.check(wrong_database=True)

    def test_history(self):
        with self.assertRaisesRegex(RuntimeError, 'Histórico D1'):
            self.check(bad_history=True)


if __name__ == '__main__':
    unittest.main()
