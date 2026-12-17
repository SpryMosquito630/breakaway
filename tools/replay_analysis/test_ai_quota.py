"""Offline daily policy tests. Every database and runtime lives in a temp directory."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import http.client
import json
import os
from pathlib import Path
import subprocess
import sqlite3
import sys
import tempfile
import threading
import time
import unittest
import uuid
from unittest.mock import Mock, patch

from ai_quota import DailyQuota, DailyLimits, QuotaError
from dispatch_gate import CachedResult, READY, PERMIT, run_worker


class DailyQuotaTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.path = Path(self.temp.name) / 'usage.sqlite3'
        self.now = [datetime(2026, 12, 31, 23, 59, tzinfo=timezone.utc)]
        self.quota = DailyQuota(self.path, clock=lambda: self.now[0])

    def reserve(self, kind='coach', subject='preview', operation=None, digest='digest'):
        return self.quota.reserve(subject, kind, operation or str(uuid.uuid4()), digest)

    def test_concurrent_tenth_eleventh_and_second_third_are_independent(self):
        def attempt(kind):
            try: self.reserve(kind); return True
            except QuotaError as error:
                self.assertEqual(error.status, 429)
                return False
        with ThreadPoolExecutor(max_workers=12) as pool:
            self.assertEqual(sum(pool.map(attempt, ['coach'] * 15)), 10)
            self.assertEqual(sum(pool.map(attempt, ['analysis'] * 8)), 2)
        usage = self.quota.usage('preview', 'preview_service')
        self.assertEqual((usage['coach']['used'], usage['analysis']['used']), (10, 2))
        self.assertEqual(usage['sharedSafety']['used'], 12)
        self.assertEqual(usage['resetAt'], '2027-01-01T00:00:00+00:00')
        self.assertEqual(usage['scope'], 'preview_service')

    def test_restart_rollover_cache_conflict_unknown_and_account_isolation(self):
        completed, unknown = str(uuid.uuid4()), str(uuid.uuid4())
        self.reserve(operation=completed)
        self.quota.complete('preview', 'coach', completed, {'reply': 'cached'})
        self.reserve('analysis', operation=unknown)
        self.quota = DailyQuota(self.path, clock=lambda: self.now[0])
        self.assertEqual(self.quota.usage('preview', 'preview_service')['coach']['used'], 1)
        self.assertEqual(self.reserve(operation=completed), {'reply': 'cached'})
        for operation, digest in ((completed, 'changed'), (unknown, 'digest')):
            with self.assertRaises(QuotaError): self.reserve('coach' if operation == completed else 'analysis', operation=operation, digest=digest)
        # Same UUID belonging to another verified identity is an independent job.
        self.reserve(subject='verified-other', operation=completed)
        self.now[0] += timedelta(minutes=2)
        self.assertEqual(self.quota.usage('preview', 'preview_service')['analysis']['remaining'], 2)
        self.assertEqual(self.reserve(operation=completed), {'reply': 'cached'})
        with self.assertRaises(QuotaError): self.reserve('analysis', operation=unknown)
        self.reserve('analysis')

    def test_expired_bodies_pruned_tombstones_retained_and_database_private(self):
        operation = str(uuid.uuid4())
        self.reserve(operation=operation)
        self.quota.complete('preview', 'coach', operation, {'reply': 'private cached response'})
        os.chmod(self.path, 0o644)
        self.now[0] += timedelta(hours=25)
        self.quota = DailyQuota(self.path, clock=lambda: self.now[0])
        self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        with self.quota.connect() as db:
            self.assertIsNone(db.execute('SELECT result FROM jobs').fetchone()[0])
            self.assertEqual(db.execute('PRAGMA journal_mode').fetchone()[0], 'delete')
        with self.assertRaises(QuotaError) as expired: self.reserve(operation=operation)
        self.assertEqual(expired.exception.status, 410)
        self.now[0] += timedelta(days=7)
        self.quota = DailyQuota(self.path, clock=lambda: self.now[0])
        with self.quota.connect() as db:
            self.assertEqual(db.execute('SELECT count(*) FROM jobs').fetchone()[0], 0)

    def test_invalid_ids_and_policy_cannot_expand_reviewed_caps(self):
        with self.assertRaises(QuotaError): self.reserve(operation='client-chosen-invalid')
        with self.assertRaises(ValueError): DailyLimits(analysis=3)
        with self.assertRaises(ValueError): DailyLimits(coach=11)
        with patch.dict(os.environ, {'AI_GLOBAL_DAILY_LIMIT': '13'}, clear=True):
            with self.assertRaises(ValueError): DailyLimits.environment()
        self.assertEqual(self.quota.usage('preview', 'preview_service')['sharedSafety']['used'], 0)

    def test_owner_analysis_exemption_preserves_coach_other_accounts_and_shared_cap(self):
        owner = 'a1234567-1234-4234-9234-123456789abc'
        self.quota = DailyQuota(self.path, DailyLimits(global_daily=50, analysis_unlimited_user_id=owner), clock=lambda: self.now[0])
        for _ in range(3): self.reserve('analysis', 'account:' + owner)
        usage = self.quota.usage('account:' + owner, 'verified_account')
        self.assertEqual(usage['analysis'], {'limit': None, 'used': 3, 'remaining': None, 'unlimited': True})
        for subject in ('preview-service', 'account:b1234567-1234-4234-9234-123456789abc', owner):
            for _ in range(2): self.reserve('analysis', subject)
            with self.assertRaises(QuotaError) as denied: self.reserve('analysis', subject)
            self.assertEqual(denied.exception.code, 'ai_quota')
            self.assertEqual(self.quota.usage(subject, 'verified_account')['analysis']['limit'], 2)
        for _ in range(10): self.reserve('coach', 'account:' + owner)
        with self.assertRaises(QuotaError) as denied: self.reserve('coach', 'account:' + owner)
        self.assertEqual(denied.exception.code, 'ai_quota')
        for _ in range(31): self.reserve('analysis', 'account:' + owner)
        with self.assertRaises(QuotaError) as denied: self.reserve('analysis', 'account:' + owner)
        self.assertEqual(denied.exception.code, 'ai_global_quota')
        self.assertEqual(self.quota.usage('account:' + owner, 'verified_account')['sharedSafety']['remaining'], 0)
        # Removing an exemption restores the ordinary limit without resetting usage.
        self.quota = DailyQuota(self.path, DailyLimits(global_daily=50), clock=lambda: self.now[0])
        with self.assertRaises(QuotaError) as denied: self.reserve('analysis', 'account:' + owner)
        self.assertEqual(denied.exception.code, 'ai_quota')

    def test_owner_configuration_requires_one_canonical_uuid(self):
        owner = 'a1234567-1234-4234-9234-123456789abc'
        with patch.dict(os.environ, {'ANALYSIS_UNLIMITED_USER_ID': owner}, clear=True):
            self.assertEqual(DailyLimits.environment().analysis_unlimited_user_id, owner)
        for invalid in ('all', '*', owner.upper(), owner + ',other', 'owner@example.invalid', 123):
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                DailyLimits(analysis_unlimited_user_id=invalid)


class DispatchGateTests(unittest.TestCase):
    def command(self, script): return [sys.executable, '-c', script]

    def test_preflight_failure_never_reserves_and_permit_precedes_work(self):
        reserve = Mock()
        self.assertEqual(run_worker(self.command('raise SystemExit(2)'), 2, reserve), 2)
        reserve.assert_not_called()
        script = f'import sys; print({READY!r},flush=True); assert sys.stdin.readline().strip()=={PERMIT!r}'
        self.assertEqual(run_worker(self.command(script), 2, reserve), 0)
        reserve.assert_called_once()

    def test_partial_protocol_and_no_ready_time_out_within_deadline(self):
        for script in ('import time; time.sleep(10)', 'import sys,time; sys.stdout.write("partial"); sys.stdout.flush(); time.sleep(10)'):
            reserve = Mock()
            start = time.monotonic()
            with self.assertRaises(subprocess.TimeoutExpired): run_worker(self.command(script), .15, reserve)
            self.assertLess(time.monotonic() - start, 2)
            reserve.assert_not_called()

    def test_denied_cancelled_and_cached_reservations_never_permit_child(self):
        script = f'import sys; print({READY!r},flush=True); assert sys.stdin.readline().strip()=={PERMIT!r}; raise SystemExit(99)'
        for error in (QuotaError(429, 'ai_quota', 'Limit'), KeyboardInterrupt(), CachedResult({'reply': 'cached'})):
            with self.assertRaises(type(error)):
                run_worker(self.command(script), 2, Mock(side_effect=error))


class LocalQuotaEndpointTests(unittest.TestCase):
    def test_auth_retries_unknown_dispatch_and_malformed_media(self):
        from coaching import CoachingError
        from server import Service, GATE
        env = {'OPENAI_API_KEY': 'synthetic', 'OPENAI_MODEL': 'synthetic-model', 'ALLOW_DEV_AI': '1', 'COACH_DEV_PAIRING': '1'}
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, env, clear=True):
            service = Service(('127.0.0.1', 0), 'synthetic-service', Path(directory) / 'model', directory)
            thread = threading.Thread(target=service.serve_forever, daemon=True)
            thread.start()
            pair = service.pairing.exchange(service.pairing.code)['pairToken']
            def request(path, body=None, operation=None, headers=None):
                if path == '/chat' and isinstance(body, dict): body = {'eligibility': {'ageBand': 'adult'}, 'consentPolicyVersion': 'openai-coach-saved-training-2026-12-v2', 'includeSavedTraining': False, **body}
                conn = http.client.HTTPConnection('127.0.0.1', service.server_port, timeout=10)
                payload = json.dumps(body) if isinstance(body, dict) else body
                conn.request('GET' if body is None else 'POST', path, payload,
                             {'Authorization': 'Bearer synthetic-service', 'X-Coach-Pair': pair,
                              'X-Request-ID': operation or str(uuid.uuid4()), 'Content-Type': 'application/json', **(headers or {})})
                response = conn.getresponse()
                result = response.status, json.loads(response.read())
                conn.close()
                deadline = time.monotonic() + 2
                while GATE.locked() and time.monotonic() < deadline: time.sleep(.001)
                return result
            try:
                self.assertEqual(request('/usage', headers={'X-Coach-Pair': 'invalid'})[0], 401)
                self.assertEqual(request('/usage')[1]['usage']['coach']['remaining'], 10)
                with patch.object(service.quota, 'usage', side_effect=sqlite3.OperationalError('synthetic outage')):
                    self.assertEqual(request('/usage')[0], 503)
                calls = []
                def provider(*args, before_dispatch=None, **kwargs):
                    before_dispatch(); calls.append(1)
                    return {'reply': 'Practice gently.', 'drillIds': [], 'source': 'openai'}
                operation = str(uuid.uuid4())
                body = {'message': 'Help my touch.', 'context': {'catalogScope': 'authored-only'}}
                with patch('server.coach_respond', side_effect=provider):
                    first = request('/chat', body, operation)
                    self.assertEqual(first[0], 200)
                    self.assertEqual(first[1]['usage']['coach']['remaining'], 9)
                    self.assertEqual(request('/chat', body, operation)[0], 200)
                    self.assertEqual(request('/chat', {**body, 'message': 'Changed'}, operation)[0], 409)
                    self.assertEqual(len(calls), 1)
                    with patch.object(service.quota, 'reserve', side_effect=sqlite3.OperationalError('synthetic outage')):
                        self.assertEqual(request('/chat', body)[0], 503)
                    self.assertEqual(len(calls), 1)
                def unknown(*args, before_dispatch=None, **kwargs):
                    before_dispatch()
                    raise CoachingError('provider_unavailable', 'Unavailable')
                operation = str(uuid.uuid4())
                with patch('server.coach_respond', side_effect=unknown) as provider:
                    self.assertEqual(request('/chat', body, operation)[0], 502)
                    self.assertEqual(request('/chat', body, operation)[0], 409)
                    self.assertEqual(provider.call_count, 1)
                self.assertEqual(request('/chat', {'message': 'x', 'context': {'catalogScope': 'invented'}})[0], 400)
                status, value = request('/shot-review', b'not a video', headers={'Content-Type': 'application/octet-stream', 'X-Shot-Review-Provider': 'openai'})
                self.assertEqual(status, 422)
                self.assertEqual(value['usage']['analysis']['used'], 0)
                usage = request('/usage')[1]['usage']
                self.assertEqual((usage['coach']['used'], usage['analysis']['used']), (2, 0))
            finally:
                service.shutdown(); service.server_close(); thread.join()


if __name__ == '__main__': unittest.main()
