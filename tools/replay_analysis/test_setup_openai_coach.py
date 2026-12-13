"""Local setup security and atomic merge checks, using synthetic strings only."""
import contextlib
import http.client
import importlib.util
import io
import json
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('setup_openai_coach', Path(__file__).with_name('setup-openai-coach.py'))
setup = importlib.util.module_from_spec(spec)
spec.loader.exec_module(setup)
SYNTHETIC = 'sk-' + 'synthetic_test_value_' * 3


class SettingsTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name).resolve() / 'coach.env.local'

    def test_preserves_existing_provider_and_account_settings_exactly_and_secures_permissions(self):
        original = '# private settings\nGEMINI_API_KEY=existing-synthetic\nGEMINI_MODEL=existing-model\nSUPABASE_URL=https://account.invalid\nSUPABASE_PUBLISHABLE_KEY=public-test\nCOACH_DEV_PAIRING=1\nCOACH_PREVIEW_INVITE_ENABLED=1\n'
        self.path.write_text(original)
        self.path.chmod(0o644)
        setup.save_settings(self.path, SYNTHETIC)
        content = self.path.read_text()
        self.assertTrue(content.startswith(original))
        self.assertEqual(content.count('OPENAI_API_KEY='), 1)
        self.assertEqual(content.count('OPENAI_MODEL='), 1)
        self.assertNotIn('EXPO_PUBLIC_', content)
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)

    def test_replaces_old_openai_fields_and_duplicate_fields_only(self):
        self.path.write_text('OPENAI_API_KEY=old-synthetic\nOPENAI_API_KEY=duplicate\nOPENAI_MODEL=old-model\n# keep exactly')
        setup.save_settings(self.path, SYNTHETIC)
        content = self.path.read_text()
        self.assertEqual(content.count('OPENAI_API_KEY='), 1)
        self.assertEqual(content.count('OPENAI_MODEL='), 1)
        self.assertIn('# keep exactly\n', content)
        self.assertNotIn('old-synthetic', content)

    def test_refuses_newlines_non_strings_and_symlinks_without_changing_file(self):
        self.path.write_text('GEMINI_MODEL=keep\n')
        for value in ['not-a-key', SYNTHETIC + '\nEXPO_PUBLIC_API_KEY=bad', None, 42]:
            with self.assertRaises(ValueError):
                setup.save_settings(self.path, value)
            self.assertEqual(self.path.read_text(), 'GEMINI_MODEL=keep\n')
        link = self.path.with_name('link.env')
        link.symlink_to(self.path)
        with self.assertRaises(ValueError):
            setup.save_settings(link, SYNTHETIC)

    def test_failed_atomic_replace_keeps_existing_file_and_removes_temporary(self):
        self.path.write_text('GEMINI_MODEL=keep\n')
        with patch.object(setup.os, 'replace', side_effect=OSError('synthetic failure')):
            with self.assertRaises(OSError):
                setup.save_settings(self.path, SYNTHETIC)
        self.assertEqual(self.path.read_text(), 'GEMINI_MODEL=keep\n')
        self.assertEqual(list(self.path.parent.glob('.coach-setup-*')), [])


class BrowserBoundaryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name).resolve() / 'coach.env.local'
        self.server = setup.SetupServer(self.path)
        self.worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.worker.start()
        self.addCleanup(self.close)

    def close(self):
        self.server.shutdown()
        self.worker.join(timeout=2)
        self.server.server_close()

    def request(self, method='POST', path='/save', headers=None, body=None):
        connection = http.client.HTTPConnection('127.0.0.1', self.server.server_port, timeout=2)
        defaults = {'Origin': self.server.origin, 'Content-Type': 'application/json', 'X-CSRF-Token': self.server.csrf}
        defaults.update(headers or {})
        raw = json.dumps({'apiKey': SYNTHETIC}) if body is None else body
        connection.request(method, path, body=raw if method == 'POST' else None, headers=defaults)
        result = connection.getresponse()
        payload = result.read().decode()
        response = (result.status, dict(result.getheaders()), payload)
        connection.close()
        return response

    def test_loopback_only_page_has_no_external_resources_and_secret_is_never_returned(self):
        self.assertEqual(self.server.server_address[0], '127.0.0.1')
        status, headers, page = self.request('GET', '/setup')
        self.assertEqual(status, 200)
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertIn("frame-ancestors 'none'", headers['Content-Security-Policy'])
        self.assertIn('type="password"', page)
        self.assertIn("'X-CSRF-Token':", page)
        self.assertIn(self.server.csrf, page)
        self.assertIn("field.value=''", page)
        self.assertIn('form.remove()', page)
        self.assertNotIn('https://', page)
        self.assertNotIn(SYNTHETIC, page)

    def test_rejects_cross_origin_dns_rebinding_bad_csrf_and_other_routes(self):
        for headers in [
            {'Origin': 'https://external.invalid'}, {'Origin': ''},
            {'Host': 'external.invalid'}, {'Host': 'localhost:' + str(self.server.server_port)},
            {'X-CSRF-Token': 'wrong'}, {'Content-Type': 'text/plain'},
            {'Transfer-Encoding': 'chunked'},
        ]:
            self.assertEqual(self.request(headers=headers)[0], 403)
        self.assertEqual(self.request(path='/save?key=forbidden')[0], 403)
        self.assertEqual(self.request('GET', '/setup?key=forbidden')[0], 404)
        self.assertFalse(self.path.exists())

    def test_rejects_oversized_and_unexpected_fields_and_does_not_echo_credentials(self):
        self.assertEqual(self.request(body='x' * (setup.MAX_BODY + 1))[0], 413)
        self.assertEqual(self.request(body=json.dumps({'apiKey': SYNTHETIC, 'EXPO_PUBLIC_API_KEY': SYNTHETIC}))[0], 400)
        status, _headers, body = self.request(body=json.dumps({'apiKey': SYNTHETIC + '\n'}))
        self.assertEqual(status, 400)
        self.assertNotIn(SYNTHETIC, body)
        self.assertFalse(self.path.exists())

    def test_valid_one_use_save_is_silent_and_replay_cannot_replace_credentials(self):
        output = io.StringIO()
        with contextlib.redirect_stderr(output), contextlib.redirect_stdout(output):
            status, _headers, payload = self.request()
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(payload), {'saved': True})
            self.assertTrue(self.server.saved)
            self.assertEqual(self.request()[0], 403)
            self.assertEqual(self.request('GET', '/setup')[0], 403)
        self.assertEqual(output.getvalue(), '')
        self.assertNotIn(SYNTHETIC, payload)
        self.assertIn('OPENAI_MODEL=' + setup.DEFAULT_MODEL, self.path.read_text())

    def test_expired_setup_cannot_write(self):
        self.server.expires = time.monotonic() - 1
        self.assertEqual(self.request()[0], 403)
        self.assertFalse(self.path.exists())


class LifecycleTests(unittest.TestCase):
    def test_main_closes_after_one_successful_request_and_reports_no_credentials(self):
        class OneUse:
            saved = False
            origin = 'http://127.0.0.1:12345'
            expires = time.monotonic() + 60
            calls = 0
            closed = False
            def __enter__(self): return self
            def __exit__(self, *_args): self.closed = True
            def handle_request(self):
                self.calls += 1
                self.saved = True
        instance, output = OneUse(), io.StringIO()
        with patch.object(setup, 'SetupServer', return_value=instance), patch.object(setup.subprocess, 'run', return_value=SimpleNamespace(returncode=0)), patch('sys.argv', ['setup-openai-coach.py']), contextlib.redirect_stdout(output):
            setup.main()
        self.assertEqual(instance.calls, 1)
        self.assertTrue(instance.closed)
        self.assertIn('setup closed', output.getvalue())
        self.assertNotIn(SYNTHETIC, output.getvalue())


if __name__ == '__main__':
    unittest.main()
