"""OpenAI preparation tests: fake transports only, never inference or credentials."""
import io
import json
import os
import unittest
import urllib.error
from unittest.mock import patch
from chat import payload_value, token_reservation
from chat_provider import (respond, request_value, input_token_bound, configured,
                           reserved_cost, MAX_INPUT_TOKENS, MAX_OUTPUT_TOKENS, MAX_COST_MICROUSD)
from core import Rejected

ENV = {'CHAT_PROVIDER': 'openai', 'CHAT_OPENAI_MODEL': 'gpt-6-luna', 'CHAT_OPENAI_API_KEY': 'synthetic-server-only'}


class ProviderTests(unittest.TestCase):
    def setUp(self):
        self.environment = patch.dict(os.environ, ENV, clear=True)
        self.environment.start(); self.addCleanup(self.environment.stop)
        self.payload, _ = payload_value({'message': 'Help my first touch.', 'context': {'allowedDrillIds': ['wall-pass']},
            'history': [{'role': 'user', 'text': 'I am a midfielder.'}, {'role': 'assistant', 'text': 'What is your goal?'}],
            'eligibility': {'ageBand': 'adult'}})

    def response(self, value=None, status='completed', parts=None):
        return io.BytesIO(json.dumps({'status': status, 'output': [{'type': 'message', 'content': parts if parts is not None else [
            {'type': 'output_text', 'text': json.dumps(value or {'reply': 'Try a controlled wall pass.', 'drillIds': ['wall-pass']})}]}]}).encode())

    def test_explicit_responses_protocol_secret_isolation_and_bounded_output(self):
        captured = []
        def transport(request, timeout):
            captured.append(request)
            self.assertEqual(timeout, 55)
            self.assertEqual(request.full_url, 'https://api.openai.com/v1/responses')
            self.assertEqual(request.get_method(), 'POST')
            self.assertEqual(request.get_header('Authorization'), 'Bearer synthetic-server-only')
            body = json.loads(request.data)
            self.assertEqual(body['model'], 'gpt-6-luna')
            self.assertEqual(body['reasoning'], {'effort': 'low'})
            self.assertEqual(body['max_output_tokens'], 1800)
            self.assertFalse(body['store']); self.assertFalse(body['background'])
            self.assertEqual(body['service_tier'], 'default')
            self.assertEqual(body['text']['format']['type'], 'json_schema')
            self.assertTrue(body['text']['format']['strict'])
            self.assertNotIn('tools', body)
            self.assertEqual([row['role'] for row in body['input']], ['user', 'assistant', 'user'])
            self.assertNotIn('synthetic-server-only', request.data.decode())
            self.assertNotIn('eligibility', request.data.decode())
            return self.response()
        self.assertEqual(respond(self.payload, transport)['source'], 'openai')
        self.assertEqual(len(captured), 1)

    def test_key_model_and_provider_required_no_gemini_or_general_key_fallback(self):
        for replacement in ({'CHAT_OPENAI_API_KEY': ''}, {'CHAT_OPENAI_MODEL': 'unreviewed'}, {'CHAT_PROVIDER': 'gemini'}, {'CHAT_PROVIDER': ''}):
            with patch.dict(os.environ, {**replacement, 'GEMINI_API_KEY': 'other', 'GEMINI_MODEL': 'other', 'OPENAI_API_KEY': 'unscoped'}):
                self.assertFalse(configured())
                with patch('chat_provider.urllib.request.urlopen') as call:
                    with self.assertRaises(Rejected): respond(self.payload)
                    call.assert_not_called()

    def test_byte_budget_covers_escaped_wire_prompt_and_total_reasoning_output(self):
        wire = json.dumps(request_value(self.payload), ensure_ascii=True, allow_nan=False).encode()
        self.assertEqual(input_token_bound(self.payload), len(wire) + 1024)
        total = token_reservation(self.payload)
        self.assertEqual(total, len(wire) + 1024 + 1800)
        self.assertEqual(reserved_cost(total), (len(wire) + 1024 + 1800 * 5 + 9) // 10)
        self.assertEqual(MAX_COST_MICROUSD, 4177)
        self.assertEqual(reserved_cost(1800 + 10), 901)
        self.assertEqual(reserved_cost(1800 + 11), 902)
        self.assertEqual(reserved_cost(1800 + 19), 902)
        self.assertEqual(reserved_cost(1800 + 20), 902)
        self.assertLessEqual(input_token_bound(self.payload), MAX_INPUT_TOKENS)
        payload = dict(self.payload, context={'goal': '\U0001f600' * 6000, 'allowedDrillIds': []})
        with patch('chat_provider.urllib.request.urlopen') as call:
            with self.assertRaises(Rejected) as raised: respond(payload)
            self.assertEqual(raised.exception.code, 'chat_context_too_large')
            call.assert_not_called()

    def test_http_timeout_and_provider_body_are_sanitized_without_retry(self):
        for error in (TimeoutError('synthetic-private-data'), urllib.error.HTTPError('https://api.openai.com', 429, 'synthetic-private-data', {}, io.BytesIO(b'not-public'))):
            calls = []
            def transport(*_args, **_kwargs):
                calls.append(1); raise error
            with self.assertRaises(Rejected) as raised: respond(self.payload, transport)
            self.assertEqual(raised.exception.code, 'provider_unavailable')
            self.assertNotIn('synthetic-private-data', raised.exception.message)
            self.assertEqual(calls, [1])

    def test_refusal_incomplete_invalid_json_unknown_drill_and_size_fail_closed(self):
        variants = [
            (lambda: self.response(status='incomplete'), 'provider_incomplete'),
            (lambda: self.response(parts=[{'type': 'refusal', 'refusal': 'private refusal'}]), 'provider_refusal'),
            (lambda: io.BytesIO(b'not-json'), 'invalid_provider_output'),
            (lambda: self.response({'reply': 'Unsafe catalog choice.', 'drillIds': ['invented']}), 'invalid_provider_output'),
            (lambda: io.BytesIO(b'x' * (256 * 1024 + 1)), 'invalid_provider_output'),
        ]
        for response, code in variants:
            with self.assertRaises(Rejected) as raised: respond(self.payload, lambda *_args, **_kwargs: response())
            self.assertEqual(raised.exception.code, code)


if __name__ == '__main__': unittest.main()
