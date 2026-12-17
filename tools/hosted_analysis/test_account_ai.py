"""No network/provider calls: verified-account routes, consent, atomic quotas and replay."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import io
import json
import os
from pathlib import Path
import sys
import unittest
import uuid
from unittest.mock import patch
from flask import Flask, jsonify
from core import Rejected
from account_ledger import AccountLedger
from account_app import blueprint
from test_hosted import FakeFirestore, transactional
from coaching import CoachingError, verified_user
from guardian_consent import POLICY_VERSION

USER = '00000000-0000-4000-8000-000000000001'
OWNER = '00000000-0000-4000-8000-000000000002'
ENV = {'ACCOUNT_AI_READY': 'true', 'SUPABASE_URL': 'https://synthetic.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_synthetic', 'OPENAI_API_KEY': 'synthetic-not-a-key', 'OPENAI_MODEL': 'gpt-6-luna'}


class AccountTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, ENV)
        self.env.start(); self.addCleanup(self.env.stop)
        self.tx = patch('google.cloud.firestore.transactional', transactional)
        self.tx.start(); self.addCleanup(self.tx.stop)
        self.store = FakeFirestore()
        self.ledger = AccountLedger(self.store, OWNER)
        self.calls = []
        self.consent_calls = []
        self.denied = False
        self.deny_at = None
        def consent(value, context, token, account):
            self.consent_calls.append(token)
            if self.denied or len(self.consent_calls) == self.deny_at:
                raise CoachingError('consent_required', 'Review guardian permission.')
            return 'synthetic-grant'
        def verify(token):
            if token != 'verified':
                raise CoachingError('auth_required', 'Sign in.')
            return USER
        def worker(mode, source, directory, reserve, **kwargs):
            self.calls.append(mode)
            reserve()
            return {'reply': 'Try a controlled pass.', 'drillIds': [], 'source': 'openai'} if mode == 'chat' else {'summary': 'Synthetic media result', 'source': 'openai'}
        app = Flask(__name__)
        app.config['MAX_CONTENT_LENGTH'] = 25 * 1024 * 1024 + 65536
        @app.errorhandler(Rejected)
        def rejected(error):
            return jsonify(error={'code': error.code, 'message': error.message}), error.status
        app.register_blueprint(blueprint(self.ledger, verify, consent, worker), url_prefix='/account')
        self.client = app.test_client()
        self.message = {'message': 'How can I pass?', 'context': {'allowedDrillIds': []}, 'history': [], 'eligibility': {'ageBand': '13to17'}, 'consentPolicyVersion': POLICY_VERSION, 'includeSavedTraining': False, 'consentGrantId': 'synthetic-grant'}

    def headers(self, operation=None):
        return {'Authorization': 'Bearer verified', 'X-Request-ID': operation or str(uuid.uuid4())}

    def test_health_never_discloses_exception_or_secrets_and_fails_closed(self):
        value = self.client.get('/account/health').json
        self.assertEqual(value['authentication'], 'supabase_account')
        self.assertFalse(value['targetSelectionAvailable'])
        self.assertFalse(value['bodyRegionFeedbackAvailable'])
        self.assertEqual(value['targetSelectionContractVersion'], 1)
        self.assertEqual(value['aiLimits'], {'coachDaily': 10, 'analysisDaily': 2, 'sharedSafetyDaily': 50, 'scope': 'verified_account', 'resetTimezone': 'UTC'})
        self.assertNotIn(OWNER, json.dumps(value)); self.assertNotIn('synthetic-not-a-key', json.dumps(value))
        with patch.dict(os.environ, {'ACCOUNT_AI_READY': 'false'}):
            self.assertFalse(self.client.get('/account/health').json['available'])
            self.assertEqual(self.client.post('/account/chat', json=self.message, headers=self.headers()).status_code, 503)
        self.assertEqual(self.calls, [])

    def test_auth_rejected_before_body_consent_quota_or_worker(self):
        self.assertEqual(self.client.post('/account/chat', json=self.message).status_code, 401)
        self.assertEqual(self.client.post('/account/chat', json=self.message, headers={'Authorization': 'Bearer invalid'}).status_code, 401)
        self.assertEqual(self.store.data, {}); self.assertEqual(self.calls, []); self.assertEqual(self.consent_calls, [])

    def test_same_account_policy_and_shared_usage_without_inference(self):
        self.assertEqual(self.client.get('/account/usage').status_code, 401)
        value = self.client.get('/account/usage', headers=self.headers()).json['usage']
        self.assertEqual(value['scope'], 'verified_account'); self.assertEqual(value['analysis']['remaining'], 2)
        self.assertEqual(self.store.data, {}); self.assertEqual(self.calls, [])

    def test_guardian_checked_before_dispatch_after_reply_and_on_cached_replay(self):
        operation = str(uuid.uuid4())
        response = self.client.post('/account/chat', json=self.message, headers=self.headers(operation))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json['consentGrantId'], 'synthetic-grant')
        self.assertGreaterEqual(len(self.consent_calls), 3)
        self.assertEqual(response.json['usage']['coach']['used'], 1)
        self.denied = True
        self.assertEqual(self.client.post('/account/chat', json=self.message, headers=self.headers(operation)).status_code, 403)
        self.assertEqual(self.calls, ['chat'])

    def test_revocation_at_dispatch_spends_no_quota(self):
        self.deny_at = 2
        self.assertEqual(self.client.post('/account/chat', json=self.message, headers=self.headers()).status_code, 403)
        self.assertEqual(self.store.data, {})

    def test_revocation_after_dispatch_retains_reservation_and_withholds_reply(self):
        self.deny_at = 3
        response = self.client.post('/account/chat', json=self.message, headers=self.headers())
        self.assertEqual(response.status_code, 403)
        self.assertNotIn('reply', response.json)
        self.assertEqual(self.ledger.usage(USER)['coach']['used'], 1)
        self.assertFalse(any(key.startswith('account_ai_results/') for key in self.store.data))

    def test_idempotent_result_replay_does_not_spend_or_dispatch(self):
        operation = str(uuid.uuid4())
        first = self.client.post('/account/chat', json=self.message, headers=self.headers(operation))
        second = self.client.post('/account/chat', json=self.message, headers=self.headers(operation))
        self.assertEqual(first.status_code, 200); self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json['usage']['coach']['used'], 1); self.assertEqual(self.calls, ['chat'])
        changed = {**self.message, 'message': 'A different question'}
        self.assertEqual(self.client.post('/account/chat', json=changed, headers=self.headers(operation)).status_code, 409)

    def test_independent_account_allowances_and_owner_analysis_exception(self):
        for _ in range(10): self.ledger.reserve(USER, str(uuid.uuid4()), 'chat', 'coach')
        with self.assertRaises(Rejected): self.ledger.reserve(USER, str(uuid.uuid4()), 'chat', 'coach')
        for _ in range(2): self.ledger.reserve(USER, str(uuid.uuid4()), 'review', 'analysis')
        with self.assertRaises(Rejected): self.ledger.reserve(USER, str(uuid.uuid4()), 'review', 'analysis')
        for _ in range(3): self.ledger.reserve(OWNER, str(uuid.uuid4()), 'review', 'analysis')
        self.assertTrue(self.ledger.usage(OWNER)['analysis']['unlimited'])
        self.assertNotIn('unlimited', self.ledger.usage(USER)['analysis'])
        self.assertEqual(self.ledger.usage(USER)['sharedSafety']['used'], 15)

    def test_atomic_global_fifty_across_accounts_and_features(self):
        def claim(index):
            try:
                self.ledger.reserve(str(uuid.uuid4()), str(uuid.uuid4()), str(index), 'coach' if index % 2 else 'analysis')
                return True
            except Rejected: return False
        with ThreadPoolExecutor(max_workers=8) as pool:
            self.assertEqual(sum(pool.map(claim, range(70))), 50)
        with self.assertRaises(Rejected): self.ledger.reserve(OWNER, str(uuid.uuid4()), 'owner', 'analysis')

    def test_same_account_parallel_analysis_allowance_is_exactly_two(self):
        def claim(index):
            try:
                self.ledger.reserve(USER, str(uuid.uuid4()), str(index), 'analysis'); return True
            except Rejected: return False
        with ThreadPoolExecutor(max_workers=8) as pool:
            self.assertEqual(sum(pool.map(claim, range(12))), 2)

    def test_pose_never_spends_ai_review_credits(self):
        self.ledger.reserve(USER, str(uuid.uuid4()), 'pose', 'pose')
        usage = self.ledger.usage(USER)
        self.assertEqual(usage['analysis']['used'], 0); self.assertEqual(usage['sharedSafety']['used'], 0)

    def test_reserved_operation_never_reexecutes_and_expired_result_never_returns(self):
        operation = str(uuid.uuid4())
        self.ledger.reserve(USER, operation, 'digest', 'analysis')
        with self.assertRaises(Rejected): self.ledger.lookup(USER, operation, 'digest')
        self.ledger.complete(USER, operation, {'summary': 'Synthetic'})
        self.assertEqual(self.ledger.lookup(USER, operation, 'digest')['summary'], 'Synthetic')
        self.store.data['account_ai_results/' + self.ledger.job(USER, operation).id]['expires_at'] = datetime.now(timezone.utc) - timedelta(seconds=1)
        with self.assertRaises(Rejected) as result: self.ledger.lookup(USER, operation, 'digest')
        self.assertEqual(result.exception.status, 410)

    def test_wrong_provider_rejected_without_upload_or_reservation(self):
        response = self.client.post('/account/shot-review', data={'video': (io.BytesIO(b'synthetic'), 'clip.mp4')}, headers=self.headers())
        self.assertEqual(response.status_code, 409); self.assertEqual(self.calls, []); self.assertEqual(self.store.data, {})

    def test_native_account_api_rejects_browser_origin_and_pair_routes(self):
        self.assertEqual(self.client.get('/account/usage', headers={**self.headers(), 'Origin': 'https://arbitrary.example'}).status_code, 403)
        self.assertEqual(self.client.post('/account/pair', headers=self.headers()).status_code, 404)
        self.assertEqual(self.calls, [])

    def test_client_maximum_request_with_appended_teen_consent_fits_wire_cap(self):
        value = {**self.message, 'message': 'm' * 1500, 'context': {'plan': ''},
                 'history': [{'role': role, 'text': ('u' * 1500 if role == 'user' else 'é' * 1000)} for role in ['user', 'assistant', 'user', 'assistant']],
                 'consentGrantId': '00000000-0000-4000-8000-000000000003'}
        encode = lambda: json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()
        value['context']['plan'] = 'p' * (24001 - len(encode()))
        self.assertEqual(len(encode()), 24001)
        response = self.client.post('/account/chat', data=encode(), content_type='application/json', headers=self.headers())
        self.assertEqual(response.status_code, 200)
        before = len(self.calls)
        value['context']['plan'] += 'x' * 576
        self.assertEqual(len(encode()), 24577)
        self.assertEqual(self.client.post('/account/chat', data=encode(), content_type='application/json', headers=self.headers()).status_code, 413)
        self.assertEqual(len(self.calls), before)

    def test_auth_verifier_uses_server_user_response_and_rejects_anonymous_or_unconfirmed(self):
        class Response:
            def __init__(self, value): self.value = value
            def __enter__(self): return self
            def __exit__(self, *args): return False
            def read(self, bound): return json.dumps(self.value).encode()
        good = {'id': USER, 'is_anonymous': False, 'email_confirmed_at': '2026-01-01'}
        seen = []
        def transport(request, timeout):
            seen.append(request.full_url); return Response(good)
        self.assertEqual(verified_user('synthetic', transport), USER)
        self.assertEqual(seen, ['https://synthetic.supabase.co/auth/v1/user'])
        for change in ({'is_anonymous': True}, {'email_confirmed_at': None}):
            with self.assertRaises(CoachingError): verified_user('synthetic', lambda *args, **kwargs: Response({**good, **change}))


if __name__ == '__main__': unittest.main()
