"""Per-player AI quotas: mocked authoritative Auth and provider, temporary ledgers only."""
from datetime import datetime, timedelta, timezone
import http.client
import io
import json
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
import urllib.error
import uuid
from unittest.mock import patch

import coaching
from pairing import prepare_preview_invite
from server import Service, GATE

PLAYER_A = 'a1234567-1234-4234-9234-123456789abc'
PLAYER_B = 'b1234567-1234-4234-9234-123456789abc'
ENV = {'OPENAI_API_KEY': 'synthetic-provider', 'OPENAI_MODEL': 'synthetic-model',
       'SUPABASE_URL': 'https://synthetic-project.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_synthetic',
       # Deliberately present: account authentication must still take precedence.
       'ALLOW_DEV_AI': '1', 'COACH_DEV_PAIRING': '1', 'COACH_PREVIEW_INVITE_ENABLED': '1'}


def player(uid=PLAYER_A, **changes):
    return {'id': uid, 'is_anonymous': False, 'email_confirmed_at': '2026-12-12T00:00:00Z', **changes}


class VerifiedPlayerResponseTests(unittest.TestCase):
    def test_authoritative_get_user_normalizes_uuid_without_trusting_metadata(self):
        captured = []
        def auth(request, timeout):
            captured.append(request)
            self.assertEqual(timeout, 10)
            return io.BytesIO(json.dumps(player(PLAYER_A.upper(), user_metadata={'id': PLAYER_B})).encode())
        with patch.dict(os.environ, ENV, clear=True):
            self.assertEqual(coaching.verified_user('synthetic-token', auth), PLAYER_A)
        self.assertEqual(captured[0].full_url, ENV['SUPABASE_URL'] + '/auth/v1/user')
        self.assertEqual(captured[0].get_method(), 'GET')
        self.assertEqual(captured[0].get_header('Authorization'), 'Bearer synthetic-token')
        self.assertEqual(captured[0].get_header('Apikey'), ENV['SUPABASE_PUBLISHABLE_KEY'])

    def test_anonymous_unconfirmed_and_malformed_users_are_not_player_identities(self):
        invalid = [None, [], {}, player('-' * 36), player('a' * 36), player(123),
                   player(is_anonymous=True), player(is_anonymous=None), player(email_confirmed_at=None),
                   player(email_confirmed_at=''), player(email_confirmed_at=False),
                   {'id': PLAYER_A, 'user_metadata': {'email_verified': True, 'is_anonymous': False}}]
        with patch.dict(os.environ, ENV, clear=True):
            for value in invalid:
                with self.subTest(value=value), self.assertRaises(coaching.CoachingError) as error:
                    coaching.verified_user('synthetic-token', lambda *args, **kwargs: io.BytesIO(json.dumps(value).encode()))
                self.assertIn(error.exception.code, {'auth_required', 'auth_unavailable'})


class AccountQuotaEndpointTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.root = Path(self.directory.name)
        self.env = patch.dict(os.environ, ENV, clear=True)
        self.env.start(); self.addCleanup(self.env.stop)
        self.runtime = patch('server.RUNTIME', self.root)
        self.runtime.start(); self.addCleanup(self.runtime.stop)
        self.invite = prepare_preview_invite(self.root / 'owner.json', self.root / 'coach-preview-grant.json')
        self.auth_calls, self.dispatches = [], []
        self.remote = patch('urllib.request.urlopen', side_effect=self.auth)
        self.remote.start(); self.addCleanup(self.remote.stop)
        self.consent_remote = patch('guardian_consent.open_no_redirect', side_effect=self.auth)
        self.consent_remote.start(); self.addCleanup(self.consent_remote.stop)
        self.provider = patch('server.coach_respond', side_effect=self.reply)
        self.provider.start(); self.addCleanup(self.provider.stop)
        self.worker = patch('server.run_gated_worker', side_effect=self.video_worker)
        self.worker.start(); self.addCleanup(self.worker.stop)
        self.now = datetime.now(timezone.utc).replace(hour=23, minute=59, second=0, microsecond=0)
        self.service = None
        self.addCleanup(self.stop)
        self.start()

    def auth(self, request, timeout):
        if request.full_url.endswith('/rpc/coach_consent_status'):
            return io.BytesIO(json.dumps({'ageBand': 'adult', 'policyVersion': 'openai-coach-saved-training-2026-12-v2', 'basicAllowed': True, 'savedTrainingAllowed': True}).encode())
        self.assertEqual(request.full_url, ENV['SUPABASE_URL'] + '/auth/v1/user')
        self.auth_calls.append(request.get_header('Authorization'))
        token = request.get_header('Authorization')
        users = {'Bearer a-phone': player(), 'Bearer a-tablet': player(PLAYER_A.upper()),
                 'Bearer a-refreshed': player(), 'Bearer b-phone': player(PLAYER_B),
                 'Bearer anonymous': player(is_anonymous=True), 'Bearer unconfirmed': player(email_confirmed_at=None)}
        if token not in users:
            raise urllib.error.HTTPError(request.full_url, 401, 'synthetic expired token', {}, io.BytesIO())
        return io.BytesIO(json.dumps(users[token]).encode())

    def reply(self, *args, before_dispatch=None, **kwargs):
        before_dispatch()
        self.dispatches.append('coach')
        return {'reply': 'Synthetic account-scoped reply.', 'drillIds': [], 'source': 'openai'}

    def video_worker(self, command, timeout, reserve):
        reserve()
        self.dispatches.append('analysis')
        Path(command[4]).write_text(json.dumps({'ok': True, 'analysis': {'source': 'openai', 'summary': 'Synthetic review'}}))
        return 0

    def start(self):
        self.service = Service(('127.0.0.1', 0), 'synthetic-service', self.root / 'model', self.root,
                               quota_path=self.root / 'ai-usage.sqlite3')
        self.service.quota.clock = lambda: self.now
        self.thread = threading.Thread(target=self.service.serve_forever, daemon=True)
        self.thread.start()

    def stop(self):
        if self.service:
            self.service.shutdown(); self.service.server_close(); self.thread.join()
            self.service = None

    def request(self, path='/chat', token='a-phone', operation=None, body=None, headers=None):
        if body is None and path == '/chat': body = {'message': 'Synthetic practice question.', 'context': {}}
        if path == '/chat' and isinstance(body, dict): body = {'eligibility': {'ageBand': 'adult'}, 'consentPolicyVersion': 'openai-coach-saved-training-2026-12-v2', 'includeSavedTraining': False, **body}
        if body is None and path == '/shot-review': body = b'synthetic reviewed video'
        connection = http.client.HTTPConnection('127.0.0.1', self.service.server_port, timeout=5)
        request_headers = {'Authorization': 'Bearer synthetic-service', 'X-Request-ID': operation or str(uuid.uuid4()),
                           'Content-Type': 'application/json' if isinstance(body, dict) else 'application/octet-stream',
                           'X-Shot-Review-Provider': 'openai', **(headers or {})}
        if token is not None: request_headers['X-User-Token'] = token
        connection.request('GET' if body is None else 'POST', path, json.dumps(body) if isinstance(body, dict) else body, request_headers)
        response = connection.getresponse()
        value = response.status, json.loads(response.read())
        connection.close()
        deadline = time.monotonic() + 2
        while GATE.locked() and time.monotonic() < deadline: time.sleep(.001)
        return value

    def test_two_players_have_independent_ten_two_allowances_across_devices_and_restart(self):
        operation = str(uuid.uuid4())
        self.assertEqual(self.request(operation=operation)[0], 200)
        self.assertEqual(self.request(token='a-tablet', operation=operation)[0], 200)
        self.assertEqual(len(self.dispatches), 1)
        for index in range(9): self.assertEqual(self.request(token='a-phone' if index % 2 else 'a-tablet')[0], 200)
        self.assertEqual(self.request(token='a-refreshed')[0], 429)
        # A caller-supplied ID cannot transfer an exhausted account's usage to B.
        self.assertEqual(self.request(body={'message': 'Spoof', 'context': {}, 'userId': PLAYER_B}, headers={'X-User-ID': PLAYER_B})[0], 429)
        self.assertEqual(self.request('/usage', token='b-phone')[1]['usage']['coach']['remaining'], 10)
        self.assertEqual(self.request(token='b-phone', operation=operation)[0], 200)
        for _ in range(9): self.assertEqual(self.request(token='b-phone')[0], 200)
        for token in ('a-phone', 'a-tablet', 'b-phone', 'b-phone'):
            self.assertEqual(self.request('/shot-review', token=token)[0], 200)
        self.assertEqual(self.request('/shot-review', token='a-refreshed')[0], 429)
        self.assertEqual(self.request('/shot-review', token='b-phone')[0], 429)
        self.stop(); self.start()
        for token in ('a-refreshed', 'b-phone'):
            usage = self.request('/usage', token=token)[1]['usage']
            self.assertEqual(usage['scope'], 'verified_account')
            self.assertEqual((usage['coach']['remaining'], usage['analysis']['remaining']), (0, 0))
            self.assertEqual(usage['sharedSafety'], {'limit': 50, 'used': 24, 'remaining': 26})
        self.assertEqual(self.request(token='a-refreshed', operation=operation)[0], 200)
        self.assertEqual(len(self.dispatches), 24)
        self.now += timedelta(minutes=2)
        usage = self.request('/usage', token='a-refreshed')[1]['usage']
        self.assertEqual((usage['coach']['remaining'], usage['analysis']['remaining']), (10, 2))

    def test_account_mode_never_falls_back_to_pair_invite_or_supplied_id(self):
        self.assertIsNone(self.service.pairing)
        self.assertIsNone(self.service.preview_invite)
        health = self.request('/health', token=None)[1]
        self.assertEqual(health['chatAuthentication'], 'account')
        self.assertEqual(health['aiLimits']['scope'], 'verified_account')
        self.assertFalse(health['chatPairRequired']); self.assertFalse(health['chatInviteAvailable'])
        self.assertEqual(self.request('/pair', token=None, body={'code': '12345678'})[0], 404)
        for token in (None, 'expired', 'forged', 'anonymous', 'unconfirmed'):
            for path in ('/chat', '/shot-review', '/usage'):
                status, value = self.request(path, token=token, headers={'X-Coach-Pair': self.invite['token'], 'X-User-ID': PLAYER_B})
                self.assertEqual(status, 401)
                self.assertEqual(value['error']['code'], 'auth_required')
        self.assertEqual(self.dispatches, [])
        self.assertEqual(self.request('/usage')[1]['usage']['sharedSafety']['used'], 0)

    def test_owner_only_analysis_exemption_follows_verified_uuid_across_devices_and_restart(self):
        self.stop()
        os.environ['ANALYSIS_UNLIMITED_USER_ID'] = PLAYER_A
        self.start()
        for token in ('a-phone', 'a-tablet', 'a-refreshed'):
            self.assertEqual(self.request('/shot-review', token=token)[0], 200)
        owner_usage = self.request('/usage')[1]['usage']
        self.assertEqual(owner_usage['analysis'], {'limit': None, 'remaining': None, 'used': 3, 'unlimited': True})
        self.assertEqual(owner_usage['coach']['limit'], 10)
        for _ in range(2): self.assertEqual(self.request('/shot-review', token='b-phone')[0], 200)
        status, value = self.request('/shot-review', token='b-phone', headers={'X-User-ID': PLAYER_A})
        self.assertEqual(status, 429)
        self.assertEqual(value['error']['code'], 'ai_quota')
        self.assertEqual(value['usage']['analysis']['limit'], 2)
        for token in (None, 'expired', 'forged', 'anonymous', 'unconfirmed'):
            self.assertEqual(self.request('/shot-review', token=token, headers={'X-User-ID': PLAYER_A})[0], 401)
        self.stop(); self.start()
        usage = self.request('/usage', token='a-tablet')[1]['usage']
        self.assertEqual(usage['analysis']['used'], 3)
        self.assertTrue(usage['analysis']['unlimited'])
        self.assertEqual(usage['sharedSafety'], {'limit': 50, 'remaining': 45, 'used': 5})

    def test_expired_token_cannot_retrieve_another_players_or_its_own_cached_reply(self):
        operation = str(uuid.uuid4())
        self.assertEqual(self.request(operation=operation)[0], 200)
        self.assertEqual(self.request(token='expired', operation=operation)[0], 401)
        self.assertEqual(len(self.dispatches), 1)
        # B cannot read A's cache: its first use dispatches and debits B independently.
        self.assertEqual(self.request(token='b-phone', operation=operation)[0], 200)
        self.assertEqual(len(self.dispatches), 2)
        self.assertEqual(self.request('/usage', token='b-phone')[1]['usage']['coach']['used'], 1)

    def test_auth_service_outage_never_falls_back_or_charges_quota(self):
        for path in ('/chat', '/shot-review', '/usage'):
            with patch('urllib.request.urlopen', side_effect=urllib.error.HTTPError(
                    ENV['SUPABASE_URL'] + '/auth/v1/user', 526, 'synthetic upstream TLS error', {}, io.BytesIO())):
                status, value = self.request(path, headers={'X-Coach-Pair': self.invite['token']})
                self.assertEqual(status, 503)
                self.assertEqual(value['error']['code'], 'auth_unavailable')
        self.assertEqual(self.dispatches, [])
        self.assertEqual(self.request('/usage')[1]['usage']['sharedSafety']['used'], 0)


if __name__ == '__main__': unittest.main()
