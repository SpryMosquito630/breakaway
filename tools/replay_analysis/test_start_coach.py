"""Startup credential boundaries. No provider requests or real credentials."""
import importlib.util
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('start_coach', Path(__file__).with_name('start-coach.py'))
launcher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(launcher)


class CoachStartupTests(unittest.TestCase):
    def env_file(self, text):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path = Path(folder.name) / 'coach.env.local'
        path.write_text(text)
        return path

    def test_openai_only_is_supported_without_gemini(self):
        values = launcher.load_settings(self.env_file('OPENAI_API_KEY="synthetic"\nOPENAI_MODEL=explicit-test-model\n'))
        launcher.validate_provider(values)
        launcher.validate_provider(values, 'openai')

    def test_combined_breakaway_mode_refuses_gemini_only(self):
        values = {'GEMINI_API_KEY': 'synthetic', 'GEMINI_MODEL': 'test-model'}
        launcher.validate_provider(values)
        with self.assertRaisesRegex(SystemExit, 'OPENAI_API_KEY and OPENAI_MODEL'):
            launcher.validate_provider(values, 'openai')
        with self.assertRaises(SystemExit):
            launcher.validate_provider({'OPENAI_API_KEY': 'synthetic'}, 'openai')

    def test_daily_quota_settings_are_server_only_allowlisted_literals(self):
        values = launcher.load_settings(self.env_file('COACH_USER_DAILY_LIMIT=10\nANALYSIS_USER_DAILY_LIMIT=2\nAI_GLOBAL_DAILY_LIMIT=12\n'))
        self.assertEqual(values, {'COACH_USER_DAILY_LIMIT': '10', 'ANALYSIS_USER_DAILY_LIMIT': '2', 'AI_GLOBAL_DAILY_LIMIT': '12'})
        owner = 'a1234567-1234-4234-9234-123456789abc'
        self.assertEqual(launcher.load_settings(self.env_file('ANALYSIS_UNLIMITED_USER_ID=' + owner)),
                         {'ANALYSIS_UNLIMITED_USER_ID': owner})

    def test_explicit_openai_mode_removes_gemini_before_server_dispatch(self):
        path = self.env_file('OPENAI_API_KEY=synthetic\nOPENAI_MODEL=test-model\nGEMINI_API_KEY=other-synthetic\nGEMINI_MODEL=other-model\n')
        with patch.dict(os.environ, {'GEMINI_API_KEY': 'inherited-synthetic', 'SUPABASE_URL': 'https://account.invalid'}, clear=True), patch('sys.argv', ['start-coach.py', '--env-file', str(path), '--provider', 'openai', '--port', '9999']), patch.object(launcher.runpy, 'run_path') as server:
            launcher.main()
            self.assertNotIn('GEMINI_API_KEY', os.environ)
            self.assertNotIn('GEMINI_MODEL', os.environ)
            self.assertEqual(os.environ['OPENAI_API_KEY'], 'synthetic')
            self.assertEqual(os.environ['SUPABASE_URL'], 'https://account.invalid')
            self.assertEqual(__import__('sys').argv[-2:], ['--port', '9999'])
            server.assert_called_once()

    def test_loader_is_allowlisted_and_literal_and_missing_file_is_actionable(self):
        literal = '$(touch /never-run)'
        values = launcher.load_settings(self.env_file('OPENAI_API_KEY="' + literal + '"\n# comment\nCOACH_PREVIEW_INVITE_ENABLED=1\n'))
        self.assertEqual(values['OPENAI_API_KEY'], literal)
        self.assertEqual(values['COACH_PREVIEW_INVITE_ENABLED'], '1')
        for content in ['EXPO_PUBLIC_OPENAI_API_KEY=synthetic', 'MALFORMED']:
            with self.assertRaises(SystemExit):
                launcher.load_settings(self.env_file(content))
        with self.assertRaisesRegex(SystemExit, 'coach.env.example'):
            launcher.load_settings(Path('/missing/coach.env.local'))


if __name__ == '__main__':
    unittest.main()
