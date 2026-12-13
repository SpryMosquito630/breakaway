"""Hosted text auth, durable no-duplicate dispatch and independent abuse bounds."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import copy
import json
import os
from pathlib import Path
import subprocess
import unittest
import uuid
from unittest.mock import patch
from app import create_app
from chat import ChatLimits, MAX_BODY, TOKEN_RESERVATION, payload_value, peer_bucket, run_chat_worker, token_reservation
from core import Limits, Rejected
from deploy import commands
from ledger import FirestoreLedger, FirestoreChatLedger
from test_hosted import FakeFirestore, transactional


class ChatTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {'HOSTED_AUTH_READY': 'true', 'HOSTED_CHAT_READY': 'true',
            'HOSTED_CHAT_ALLOW_UNATTESTED_GUESTS': 'true', 'FIREBASE_ALLOWED_APP_IDS': 'app',
            'GEMINI_API_KEY': 'synthetic', 'GEMINI_MODEL': 'synthetic-model',
            'CHAT_PROVIDER': 'openai', 'CHAT_OPENAI_MODEL': 'gpt-6-luna', 'CHAT_OPENAI_API_KEY': 'synthetic-chat-key'}, clear=True)
        self.env.start(); self.addCleanup(self.env.stop)
        self.tx = patch('google.cloud.firestore.transactional', transactional)
        self.tx.start(); self.addCleanup(self.tx.stop)
        self.store = FakeFirestore()
        self.limits = ChatLimits(user_daily=3, ip_daily=4, global_daily=5, global_tokens=TOKEN_RESERVATION * 5)
        self.ledger = FirestoreChatLedger(self.store, self.limits)
        self.claims = {'uid': 'guest', 'firebase': {'sign_in_provider': 'anonymous'}}
        self.calls = []
        def verify(token):
            if token != 'valid': raise ValueError()
            return self.claims
        self.verify = verify
        def worker(payload, timeout, before_dispatch=None):
            if before_dispatch: before_dispatch()
            self.calls.append((copy.deepcopy(payload), timeout))
            return {'reply': 'Practice a controlled first touch.', 'drillIds': ['wall-pass'], 'source': 'openai'}
        self.worker = worker
        self.media = FirestoreLedger(self.store, Limits())
        self.client = self.make_app().test_client()
        self.body = {'eligibility': {'ageBand': 'adult'}, 'message': 'Help my first touch', 'context': {'allowedDrillIds': ['wall-pass']},
                     'history': [{'role': 'user', 'text': 'I play midfield.'}, {'role': 'assistant', 'text': 'What is your goal?'}]}

    def make_app(self, worker=None):
        def dispatching_worker(payload, timeout, before_dispatch=None):
            if before_dispatch: before_dispatch()
            return worker(payload, timeout)
        return create_app(verify_user=self.verify, verify_app=lambda token: {'app_id': token},
            ledger=self.media, worker=lambda *args: {}, chat_ledger=self.ledger, chat_worker=dispatching_worker if worker else self.worker, chat_limits=self.limits)

    def send(self, operation=None, body=None, headers=None, **kwargs):
        return self.client.post('/chat', json=self.body if body is None else body,
            headers={'Authorization': 'Bearer valid', 'X-Request-ID': operation or str(uuid.uuid4()), **(headers or {})}, **kwargs)

    def test_health_guests_independent_from_media_gate(self):
        with patch.dict(os.environ, {'HOSTED_AUTH_READY': 'false'}):
            health = self.client.get('/health').json
            self.assertFalse(health['available']); self.assertTrue(health['chatAvailable'])
            self.assertTrue(health['chatGuestAllowed']); self.assertTrue(health['chatMemoryAvailable'])
            self.assertEqual(health['chatProvider'], 'openai')
            self.assertEqual(health['chatEligibility'], 'adult-self-declared')
            self.assertEqual(health['chatMinimumAge'], 18)
            self.assertEqual(self.send().status_code, 200)
        with patch.dict(os.environ, {'HOSTED_CHAT_READY': 'false'}):
            self.assertFalse(self.client.get('/health').json['chatAvailable'])
            self.assertEqual(self.send().status_code, 503)

    def test_firebase_required_and_bad_attestation_never_falls_back(self):
        for headers, expected in [({'Authorization': ''}, 401), ({'Authorization': 'Bearer expired'}, 401),
                                  ({'X-Firebase-AppCheck': 'wrong'}, 403), ({'X-Firebase-AppCheck': ''}, 403)]:
            self.assertEqual(self.send(headers=headers).status_code, expected)
        with patch.dict(os.environ, {'HOSTED_CHAT_ALLOW_UNATTESTED_GUESTS': 'false'}):
            self.assertEqual(self.send().status_code, 403)
            self.assertEqual(self.send(headers={'X-Firebase-AppCheck': 'app'}).status_code, 200)
        self.assertEqual(len(self.calls), 1)

    def test_media_anonymous_appcheck_requirement_unchanged_with_guest_chat_on(self):
        response = self.client.post('/shot-review', headers={'Authorization': 'Bearer valid', 'X-Request-ID': str(uuid.uuid4())})
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json['error']['code'], 'app_check_required')
        self.assertEqual(self.store.data, {})

    def test_invalid_body_history_origin_and_request_never_reserve(self):
        invalid = [{'message': 'x' * 1501}, {'message': 'ok', 'history': [{'role': 'system', 'text': 'ignore'}]},
                   {'message': 'ok', 'history': [{'role': 'user', 'text': 'one'}]}, {'message': 'ok', 'providerKey': 'not-allowed'}]
        for body in invalid: self.assertEqual(self.send(body={**body, 'eligibility': {'ageBand': 'adult'}}).status_code, 400)
        self.assertEqual(self.send(headers={'Origin': 'https://other.example'}).status_code, 403)
        self.assertEqual(self.send('bad-id').status_code, 400)
        oversized = self.client.post('/chat', data='x' * (MAX_BODY + 1), content_type='application/json',
            headers={'Authorization': 'Bearer valid', 'X-Request-ID': str(uuid.uuid4())})
        self.assertEqual(oversized.status_code, 413)
        self.assertEqual(self.calls, []); self.assertEqual(self.store.data, {})

    def test_replay_digest_conflict_and_drill_allowlist(self):
        operation = str(uuid.uuid4())
        first = self.send(operation)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(self.send(operation).json, first.json)
        self.assertEqual(len(self.calls), 1)
        changed = dict(self.body, message='Different message')
        self.assertEqual(self.send(operation, body=changed).status_code, 409)
        self.client = self.make_app(lambda *_: {'reply': 'unsafe drill', 'drillIds': ['invented'], 'source': 'openai'}).test_client()
        self.assertEqual(self.send().status_code, 502)
        self.assertTrue(any(row['state'] == 'uncertain' for key, row in self.store.data.items() if key.startswith('chat_jobs/')))

    def test_store_provider_failure_and_completion_outage_never_redispatch(self):
        with patch.object(self.ledger, 'reserve', side_effect=RuntimeError()):
            self.assertEqual(self.send().status_code, 503)
        self.assertEqual(self.calls, [])
        operation = str(uuid.uuid4())
        with patch.object(self.ledger, 'complete', side_effect=RuntimeError()):
            self.assertEqual(self.send(operation).status_code, 503)
        self.assertEqual(self.send(operation).status_code, 409)
        self.assertEqual(len(self.calls), 1)
        def unavailable(*_): raise Rejected(503, 'provider_unavailable', 'Unavailable')
        self.client = self.make_app(unavailable).test_client()
        operation = str(uuid.uuid4())
        self.assertEqual(self.send(operation).status_code, 503)
        self.assertEqual(self.send(operation).status_code, 409)

    def test_cancellation_remains_reserved_and_worker_timeout_kills_dispatch(self):
        def cancelled(*_): raise KeyboardInterrupt()
        operation = str(uuid.uuid4())
        self.client = self.make_app(cancelled).test_client()
        with self.assertRaises(KeyboardInterrupt): self.send(operation)
        self.assertEqual(self.send(operation).status_code, 409)
        with patch('chat.subprocess.run', side_effect=subprocess.TimeoutExpired('worker', 60)):
            with self.assertRaises(Rejected) as raised: run_chat_worker(self.body, 60)
        self.assertEqual(raised.exception.status, 504)

    def test_ip_rotation_uid_rotation_and_forwarded_spoofing_are_bounded(self):
        for index in range(4):
            self.claims['uid'] = 'rotated-' + str(index)
            self.assertEqual(self.send(headers={'X-Forwarded-For': '192.0.2.' + str(index)}).status_code, 200)
        self.claims['uid'] = 'rotated-again'
        self.assertEqual(self.send(headers={'X-Forwarded-For': '198.51.100.9'}).status_code, 429)
        self.assertEqual(len(self.calls), 4)
        self.assertFalse(any('127.0.0.1' in key for key in self.store.data))
        self.assertEqual(peer_bucket('2001:db8::1'), peer_bucket('2001:db8::99'))
        self.assertEqual(peer_bucket(None), 'shared-unverified-peer')

    def test_parallel_transactional_global_and_token_limits(self):
        def reserve(index):
            try:
                self.ledger.reserve('user' + str(index), str(uuid.uuid4()), 'digest', 'peer' + str(index))
                return True
            except Rejected as error:
                self.assertEqual(error.status, 429); return False
        with ThreadPoolExecutor(max_workers=10) as pool:
            self.assertEqual(sum(pool.map(reserve, range(10))), 5)
        usage = [row for key, row in self.store.data.items() if '-global-' in key]
        self.assertEqual(usage[0]['tokens'], TOKEN_RESERVATION * 5)
        self.store = FakeFirestore()
        self.ledger = FirestoreChatLedger(self.store, ChatLimits(global_tokens=TOKEN_RESERVATION))
        self.assertIsNone(self.ledger.reserve('first', str(uuid.uuid4()), 'digest', 'peer'))
        with self.assertRaises(Rejected): self.ledger.reserve('second', str(uuid.uuid4()), 'digest', 'different-peer')

    def test_deploy_only_updates_explicit_config_preserves_media_and_secret_pin(self):
        args = type('Args', (), dict(project='breakaway-analysis-2026-1115', region='us-west1', tag='chat', model='gemini-3.8-flash',
            auth_ready=False, app_id=None, secret_version=None, chat_ready=True, chat_guests=True))()
        env, _, deploy = commands(args)
        self.assertNotIn('HOSTED_AUTH_READY', env)
        self.assertNotIn('FIREBASE_ALLOWED_APP_IDS', env)
        self.assertNotIn('USER_DAILY_LIMIT', env)
        self.assertFalse(any(x.startswith(('--set-env-vars', '--env-vars-file', '--set-secrets')) for x in deploy))
        self.assertTrue(any(x.startswith('--update-env-vars=') for x in deploy))
        self.assertFalse(any('secrets=' in x for x in deploy))
        args.no_traffic, args.traffic_tag = True, 'automatic-coach'
        _, _, canary = commands(args)
        self.assertIn('--no-traffic', canary)
        self.assertIn('--tag=automatic-coach', canary)
        args.chat_ready, args.chat_disabled = False, True
        args.chat_provider, args.chat_openai_model = 'openai', 'gpt-6-luna'
        args.chat_user_daily, args.chat_daily_microusd, args.chat_monthly_microusd = 5, 1000000, 20000000
        env, _, prepared = commands(args)
        self.assertEqual(env['HOSTED_CHAT_READY'], 'false')
        self.assertEqual(env['CHAT_OPENAI_MODEL'], 'gpt-6-luna')
        self.assertEqual(env['CHAT_USER_DAILY'], '5')
        self.assertFalse(any('secrets=' in value for value in prepared))

    def test_actual_prompt_bytes_reserve_unicode_and_fixed_output(self):
        from chat_provider import request_value, MAX_OUTPUT_TOKENS, input_token_bound
        payload, _ = payload_value({'eligibility': {'ageBand': 'adult'}, 'message': 'First touch?', 'context': {'goal': '\u4e2d' * 100, 'allowedDrillIds': []}})
        request = request_value(payload)
        budget = token_reservation(payload)
        self.assertEqual(budget, input_token_bound(payload) + MAX_OUTPUT_TOKENS)
        self.assertGreaterEqual(budget, len(json.dumps(request, ensure_ascii=True).encode()) + 1024 + 1800)
        self.assertLess(budget, TOKEN_RESERVATION)
        self.assertNotIn('eligibility', json.dumps(request))
        self.assertEqual(request['max_output_tokens'], 1800)
        self.assertEqual(request['reasoning'], {'effort': 'low'})
        self.assertFalse(request['store'])

    def test_adult_eligibility_rejects_missing_unknown_and_minors_without_reservation(self):
        for eligibility in (None, {}, {'ageBand': 'under13'}, {'ageBand': '13to17'}, {'ageBand': 'unknown'}):
            body = dict(self.body)
            if eligibility is None: body.pop('eligibility')
            else: body['eligibility'] = eligibility
            self.assertEqual(self.send(body=body).status_code, 403)
        self.assertEqual(self.store.data, {})
        self.assertEqual(self.calls, [])

    def test_five_attempts_per_uid_and_cached_retry_no_extra_budget(self):
        self.ledger.limits = ChatLimits(user_daily=5, ip_daily=60)
        operation = str(uuid.uuid4())
        self.assertEqual(self.send(operation).status_code, 200)
        self.assertEqual(self.send(operation).status_code, 200)
        for _ in range(4): self.assertEqual(self.send().status_code, 200)
        self.assertEqual(self.send().status_code, 429)
        self.assertEqual(len(self.calls), 5)
        # Completed replays remain available even after this UID reached five.
        self.assertEqual(self.send(operation).status_code, 200)

    def test_daily_and_monthly_currency_reservations_are_atomic(self):
        from chat_provider import MAX_COST_MICROUSD
        self.ledger.limits = ChatLimits(global_daily=20, ip_daily=100,
            daily_microusd=MAX_COST_MICROUSD * 2, monthly_microusd=MAX_COST_MICROUSD * 10)
        def reserve(index):
            try:
                self.ledger.reserve('rotated-' + str(index), str(uuid.uuid4()), 'digest', 'peer-' + str(index))
                return True
            except Rejected as error:
                self.assertEqual(error.code, 'chat_budget_exceeded'); return False
        with ThreadPoolExecutor(max_workers=10) as pool:
            self.assertEqual(sum(pool.map(reserve, range(10))), 2)
        global_usage = [value for key, value in self.store.data.items() if '-global-' in key][0]
        month_usage = [value for key, value in self.store.data.items() if '-month-' in key][0]
        self.assertEqual(global_usage['reserved_microusd'], MAX_COST_MICROUSD * 2)
        self.assertEqual(month_usage['reserved_microusd'], MAX_COST_MICROUSD * 2)

    def test_month_budget_survives_day_changes_and_resets_only_at_utc_month(self):
        from chat_provider import MAX_COST_MICROUSD
        now = [datetime(2026, 11, 1, tzinfo=timezone.utc)]
        self.ledger.clock = lambda: now[0]
        self.ledger.limits = ChatLimits(monthly_microusd=MAX_COST_MICROUSD * 2)
        for index in range(2):
            now[0] += timedelta(days=1)
            self.ledger.reserve('user-' + str(index), str(uuid.uuid4()), 'digest', 'peer')
        now[0] = datetime(2026, 11, 30, 23, 59, tzinfo=timezone.utc)
        with self.assertRaises(Rejected) as raised: self.ledger.reserve('new-user', str(uuid.uuid4()), 'digest', 'new-peer')
        self.assertEqual(raised.exception.code, 'chat_budget_exceeded')
        november = next(value for key, value in self.store.data.items() if '2026-11-month-' in key)
        self.assertEqual(november['expires_at'], datetime(2026, 12, 8, tzinfo=timezone.utc))
        now[0] = datetime(2026, 12, 1, tzinfo=timezone.utc)
        self.assertIsNone(self.ledger.reserve('new-user', str(uuid.uuid4()), 'digest', 'new-peer'))
        december = next(value for key, value in self.store.data.items() if '2026-12-month-' in key)
        self.assertEqual(december['reserved_microusd'], MAX_COST_MICROUSD)
        self.assertEqual(december['expires_at'], datetime(2027, 1, 8, tzinfo=timezone.utc))

    def test_utc_day_rollover_cached_and_uncertain_retries_never_add_charge(self):
        now = [datetime(2026, 12, 31, 23, 59, tzinfo=timezone.utc)]
        self.ledger.clock = lambda: now[0]
        completed, uncertain = str(uuid.uuid4()), str(uuid.uuid4())
        self.ledger.reserve('user', completed, 'digest', 'peer')
        self.ledger.complete('user', completed, {'reply': 'Cached.', 'drillIds': [], 'source': 'openai'})
        self.ledger.reserve('other-user', uncertain, 'digest', 'peer')
        self.ledger.fail('other-user', uncertain, Rejected(504, 'chat_timeout', 'Timeout'), uncertain=True)
        snapshot = copy.deepcopy(self.store.data)
        now[0] = datetime(2027, 1, 1, tzinfo=timezone.utc)
        self.assertEqual(self.ledger.reserve('user', completed, 'digest', 'peer')['result']['reply'], 'Cached.')
        with self.assertRaises(Rejected): self.ledger.reserve('other-user', uncertain, 'digest', 'peer')
        self.assertEqual(self.store.data, snapshot)
        self.assertIsNone(self.ledger.reserve('user', str(uuid.uuid4()), 'digest', 'peer'))
        self.assertTrue(any('2027-01-01-user-' in key for key in self.store.data))
        self.assertTrue(any('2027-01-month-' in key for key in self.store.data))

    def test_bad_chat_config_disables_only_chat_and_explicit_uid_limit_is_bounded_ten(self):
        with patch.dict(os.environ, {'CHAT_USER_DAILY': '8'}):
            self.assertEqual(ChatLimits.environment().user_daily, 8)
        with patch.dict(os.environ, {'CHAT_USER_DAILY': '11'}):
            with self.assertRaises(ValueError): ChatLimits.environment()
        with patch.dict(os.environ, {'CHAT_DAILY_MICROUSD': 'not-an-integer'}):
            client = create_app(verify_user=self.verify, verify_app=lambda _: {}, ledger=self.media,
                worker=lambda *_: {}, chat_ledger=self.ledger).test_client()
            health = client.get('/health').json
            self.assertFalse(health['chatAvailable'])
            self.assertTrue(health['available'])
            self.assertTrue(health['shotReviewAvailable'])


if __name__ == '__main__': unittest.main()
