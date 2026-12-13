"""Pairing boundary tests. No provider requests, keys, or paid calls."""
import http.client
import json
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
import uuid
from unittest.mock import patch

import coaching
from pairing import DevPairing, PairingError
from server import Service, GATE

ENV = {'GEMINI_API_KEY': 'test', 'GEMINI_MODEL': 'test-model', 'ALLOW_DEV_AI': '1', 'COACH_DEV_PAIRING': '1'}


def dispatched_reply(*args, before_dispatch=None, **kwargs):
    if before_dispatch:
        before_dispatch()
    return {'reply': 'Practice gently.', 'drillIds': [], 'source': 'gemini'}


class PairingTests(unittest.TestCase):
    def test_code_single_use_failure_budget_and_expiry(self):
        now = [100.0]
        pair = DevPairing(lambda: now[0])
        code = pair.code
        for _ in range(5):
            with self.assertRaises(PairingError): pair.exchange('invalid')
        with self.assertRaises(PairingError): pair.exchange(code)
        pair = DevPairing(lambda: now[0])
        code = pair.code
        now[0] += 600
        with self.assertRaises(PairingError): pair.exchange(code)
        pair = DevPairing(lambda: now[0])
        code = pair.code
        result = pair.exchange(code)
        self.assertTrue(pair.verify(result['pairToken']))
        self.assertFalse(pair.verify('wrong'))
        with self.assertRaises(PairingError): pair.exchange(code)
        now[0] += 7200
        self.assertFalse(pair.verify(result['pairToken']))

    def test_owner_file_private_and_consumed(self):
        with tempfile.TemporaryDirectory() as tmp:
            pair = DevPairing()
            path = Path(tmp)/'pair.json'
            pair.write_owner_code(path)
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertEqual(json.loads(path.read_text())['code'], pair.code)
            pair.exchange(pair.code)
            self.assertFalse(path.exists())

    def run_service(self, env, action):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, env, clear=True), patch.object(coaching, 'AI_ATTEMPTS', 0), patch.object(coaching, 'USER_ATTEMPTS', {}):
            service = Service(('127.0.0.1', 0), 'bundle-session', Path(tmp)/'model', tmp)
            thread = threading.Thread(target=service.serve_forever, daemon=True)
            thread.start()
            def request(path, value=None, headers=None):
                if path == '/chat' and isinstance(value, dict): value = {'eligibility': {'ageBand': 'adult'}, 'consentPolicyVersion': 'openai-coach-saved-training-2026-12-v2', 'includeSavedTraining': False, **value}
                connection = http.client.HTTPConnection('127.0.0.1', service.server_port, timeout=5)
                connection.request('GET' if value is None else 'POST', path, None if value is None else json.dumps(value), {'Authorization': 'Bearer bundle-session', 'Content-Type': 'application/json', 'X-Request-ID': str(uuid.uuid4()), **(headers or {})})
                response = connection.getresponse()
                result = response.status, json.loads(response.read())
                connection.close()
                deadline = time.monotonic() + 2
                while GATE.locked() and time.monotonic() < deadline:
                    time.sleep(.005)
                return result
            try: action(service, request)
            finally: service.shutdown(); service.server_close(); thread.join()

    def test_http_pairing_enforced_before_provider_and_quota(self):
        def action(service, request):
            question = {'message': 'First touch practice?', 'context': {'allowedDrillIds': []}}
            dispatched = []
            def reply(*args, **kwargs):
                value = dispatched_reply(*args, **kwargs)
                dispatched.append(True)
                return value
            with patch('server.coach_respond', side_effect=reply) as provider:
                health = request('/health')[1]
                self.assertTrue(health['chatPairRequired'])
                self.assertEqual(health['chatAuthentication'], 'paired_development')
                self.assertNotIn(service.pairing.code, json.dumps(health))
                for headers in ({}, {'X-Coach-Pair': 'bad-token'}):
                    status, body = request('/chat', question, headers)
                    self.assertEqual(status, 401)
                    self.assertEqual(body['error']['code'], 'pair_required')
                self.assertEqual(coaching.AI_ATTEMPTS, 0)
                provider.assert_not_called()
                self.assertEqual(request('/pair', {'code': service.pairing.code}, {'Authorization': ''})[0], 401)
                code = service.pairing.code
                self.assertEqual(request('/pair', {'code': 'invalid'})[0], 401)
                status, pair = request('/pair', {'code': code})
                self.assertEqual(status, 200)
                self.assertEqual(request('/pair', {'code': code})[0], 401)
                headers = {'X-Coach-Pair': pair['pairToken']}
                expiry = service.pairing.session_expires
                service.pairing.session_expires = 0
                self.assertEqual(request('/chat', question, headers)[0], 401)
                self.assertEqual(coaching.AI_ATTEMPTS, 0)
                provider.assert_not_called()
                service.pairing.session_expires = expiry
                for _ in range(10): self.assertEqual(request('/chat', question, headers)[0], 200)
                self.assertEqual(request('/chat', question, headers)[0], 429)
                self.assertEqual(provider.call_count, 11)
                self.assertEqual(len(dispatched), 10)
                self.assertEqual(coaching.AI_ATTEMPTS, 0)
                usage = request('/usage', headers=headers)[1]['usage']
                self.assertEqual(usage['scope'], 'preview_service')
                self.assertEqual(usage['coach'], {'limit': 10, 'used': 10, 'remaining': 0})
        self.run_service(ENV, action)

    def test_disabled_pairing_and_authenticated_precedence(self):
        def disabled(service, request):
            self.assertFalse(request('/health')[1]['chatAvailable'])
            self.assertIsNone(request('/health')[1]['chatAuthentication'])
            self.assertEqual(request('/pair', {'code': '12345678'})[0], 404)
            self.assertEqual(request('/chat', {'message': 'Test?', 'context': {}})[0], 401)
            self.assertEqual(coaching.AI_ATTEMPTS, 0)
        self.run_service({**ENV, 'COACH_DEV_PAIRING': '0'}, disabled)
        def authenticated(service, request):
            self.assertIsNone(service.pairing)
            health = request('/health')[1]
            self.assertFalse(health['chatPairRequired'])
            self.assertFalse(health['chatDevAllowed'])
            self.assertEqual(health['chatAuthentication'], 'account')
            self.assertEqual(request('/pair', {'code': '12345678'})[0], 404)
            question = {'message': 'Test?', 'context': {}}
            status, value = request('/chat', question, {'X-Coach-Pair': 'irrelevant'})
            self.assertEqual(status, 401)
            self.assertEqual(value['error']['code'], 'auth_required')
            with patch('guardian_consent.consent_status', return_value={'ageBand': 'adult', 'policyVersion': 'openai-coach-saved-training-2026-12-v2', 'basicAllowed': True, 'savedTrainingAllowed': True}), patch('server.verified_user', return_value='verified-user'), patch('server.coach_respond', side_effect=dispatched_reply):
                self.assertEqual(request('/chat', question, {'X-User-Token': 'valid-user-jwt'})[0], 200)
            self.assertEqual(coaching.AI_ATTEMPTS, 0)
        self.run_service({**ENV, 'SUPABASE_URL': 'https://example.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_test'}, authenticated)

    def test_legacy_paid_routes_require_private_pairing_before_reading_upload(self):
        def action(service, request):
            with patch('server.extract_video') as decode, patch('server.subprocess.run') as worker:
                for route in ('/coach', '/food'):
                    for headers in ({}, {'X-Coach-Pair': 'bad-token'}):
                        status, body = request(route, {}, headers)
                        self.assertEqual(status, 401)
                        self.assertEqual(body['error']['code'], 'pair_required')
                self.assertEqual(coaching.AI_ATTEMPTS, 0)
                decode.assert_not_called()
                worker.assert_not_called()
        self.run_service({**ENV, 'OPENAI_API_KEY': 'test', 'OPENAI_MODEL': 'test-model'}, action)


if __name__ == '__main__': unittest.main()
