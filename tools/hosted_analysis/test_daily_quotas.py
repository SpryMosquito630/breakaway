"""Offline 10/2 policy integration using synthetic identity and transactional fixtures."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import io
import uuid
import unittest

from app import create_app
from chat import ChatLimits
from core import Limits, Rejected
import test_chat as fixtures


class DailyPolicyTests(unittest.TestCase):
    setUp = fixtures.ChatTests.setUp
    make_app = fixtures.ChatTests.make_app
    send = fixtures.ChatTests.send

    def test_defaults_are_ten_and_two_without_increasing_shared_budget(self):
        self.assertEqual((ChatLimits().user_daily, Limits().user_daily), (10, 2))
        self.assertEqual((ChatLimits().global_daily, Limits().global_daily), (60, 10))
        self.assertEqual((ChatLimits().daily_microusd, ChatLimits().monthly_microusd), (1000000, 20000000))
        with self.assertRaises(ValueError): Limits(user_daily=3)

    def test_parallel_per_uid_tenth_eleventh_and_second_third(self):
        self.ledger.limits = ChatLimits()
        def reserve(kind):
            try:
                if kind == 'coach':
                    self.ledger.reserve('same-uid', str(uuid.uuid4()), 'digest', 'peer')
                else:
                    self.media.reserve('same-uid', str(uuid.uuid4()), 'digest')
                return True
            except Rejected as error:
                self.assertEqual(error.status, 429)
                return False
        with ThreadPoolExecutor(max_workers=12) as pool:
            self.assertEqual(sum(pool.map(reserve, ['coach'] * 16)), 10)
            self.assertEqual(sum(pool.map(reserve, ['analysis'] * 8)), 2)
        self.assertEqual(self.ledger.usage('same-uid')['coach']['remaining'], 0)
        self.assertEqual(self.media.usage('same-uid')['analysis']['remaining'], 0)

    def test_pose_and_replay_do_not_spend_ai_review_allowance(self):
        for _ in range(2): self.media.reserve('uid', str(uuid.uuid4()), 'pose-digest', kind='pose')
        self.assertEqual(self.media.usage('uid')['analysis']['remaining'], 2)
        operation = str(uuid.uuid4())
        self.media.reserve('uid', operation, 'review-digest')
        self.media.complete('uid', operation, {'summary': 'Cached review'})
        self.assertEqual(self.media.reserve('uid', operation, 'review-digest')['result']['summary'], 'Cached review')
        self.assertEqual(self.media.usage('uid')['analysis']['remaining'], 1)
        self.media.reserve('uid', str(uuid.uuid4()), 'second-review')
        with self.assertRaises(Rejected): self.media.reserve('uid', str(uuid.uuid4()), 'third-review')
        global_usage = self.store.data['analysis_usage/' + datetime.now(timezone.utc).strftime('%Y-%m-%d') + '-global']
        self.assertEqual(global_usage['count'], 4)

    def test_media_preflight_failure_has_no_reservation_or_ai_charge(self):
        calls = []
        def invalid_media(*args, before_dispatch=None, **kwargs):
            calls.append('preflight')
            raise Rejected(422, 'invalid_video', 'This file could not be decoded.')
        client = create_app(verify_user=lambda _: {'uid': 'verified', 'email_verified': True},
                            verify_app=lambda _: None, ledger=self.media, worker=invalid_media).test_client()
        response = client.post('/shot-review', data={'video': (io.BytesIO(b'invalid-media'), 'clip.mp4')},
                               headers={'Authorization': 'Bearer valid', 'X-Request-ID': str(uuid.uuid4())})
        self.assertEqual(response.status_code, 422)
        self.assertEqual(calls, ['preflight'])
        self.assertEqual(self.store.data, {})
        self.assertEqual(response.json['usage']['analysis']['used'], 0)

    def test_usage_endpoint_requires_same_verified_identity_and_no_dispatch(self):
        before = dict(self.store.data)
        self.assertEqual(self.client.get('/usage').status_code, 401)
        response = self.client.get('/usage', headers={'Authorization': 'Bearer valid'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json['usage']['scope'], 'firebase_uid')
        self.assertEqual(response.json['usage']['analysis']['remaining'], 2)
        self.assertIn('resetAt', response.json['usage'])
        self.assertEqual(self.store.data, before)
        self.assertEqual(self.calls, [])
        # Media metadata follows media App Check requirements for anonymous UIDs.
        self.assertEqual(self.client.get('/usage?feature=analysis', headers={'Authorization': 'Bearer valid'}).status_code, 403)
        self.assertEqual(self.client.get('/usage?feature=analysis', headers={'Authorization': 'Bearer valid', 'X-Firebase-AppCheck': 'app'}).status_code, 200)


if __name__ == '__main__': unittest.main()
