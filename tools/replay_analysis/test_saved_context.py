"""Saved-training provider contract. No credentials or paid requests."""
import io
import json
import os
import unittest
from unittest.mock import patch
import coaching

CONTEXT = {'allowedDrillIds': ['sole'], 'plan': [{'id': 'sole', 'name': 'Sole rolls', 'cue': 'Roll gently.'}], 'currentPlan': [{'id': 'sole'}], 'sessionHistory': [{'date': '2026-11-02', 'seconds': 300, 'done': 1, 'total': 3, 'completed': True}], 'selfReportedTests': [{'date': '2026-11-03', 'skill': 'passing', 'value': 7, 'title': '20-pass gate test', 'measure': 'count'}]}

class SavedContextTests(unittest.TestCase):
    def test_allowlist_keeps_current_plan_and_excludes_private_notes(self):
        self.assertEqual(coaching.context_value({**CONTEXT, 'journal': 'private', 'onboardingAnswers': 'private'}), CONTEXT)

    def test_both_mocked_providers_receive_only_shared_facts_with_grounding_instructions(self):
        for provider in ('openai', 'gemini'):
            def transport(request, timeout):
                payload = json.loads(request.data)
                if provider == 'gemini':
                    instructions = payload['systemInstruction']['parts'][0]['text']
                    text = payload['contents'][-1]['parts'][0]['text']
                    result = {'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': json.dumps({'reply': 'You saved 300 seconds of activity.', 'drillIds': []})}]}}]}
                else:
                    instructions = payload['instructions']
                    text = payload['input'][-1]['content'][0]['text']
                    self.assertFalse(payload['store'])
                    result = {'status': 'completed', 'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': json.dumps({'reply': 'You saved 300 seconds of activity.', 'drillIds': []})}]}]}
                self.assertIn('currentPlan is the actual effective plan', instructions)
                self.assertIn('Missing saved fields were not shared', instructions)
                self.assertIn('not video measurements', instructions)
                self.assertEqual(json.loads(text.split(': ', 1)[1]), CONTEXT)
                return io.BytesIO(json.dumps(result).encode())
            env = {'ALLOW_DEV_AI': '1', ('GEMINI_API_KEY' if provider == 'gemini' else 'OPENAI_API_KEY'): 'test', ('GEMINI_MODEL' if provider == 'gemini' else 'OPENAI_MODEL'): 'test-model'}
            with self.subTest(provider=provider), patch.dict(os.environ, env, clear=True):
                result = coaching.respond([{'type': 'input_text', 'text': 'Review my practice.'}], coaching.context_value(CONTEXT), transport=transport)
                self.assertEqual(result['source'], provider)
