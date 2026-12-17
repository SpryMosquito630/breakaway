"""Production multipart config with synthetic identity, quota and workers only."""
import hashlib
import io
import os
from pathlib import Path
import unittest
import uuid
from unittest.mock import patch

from app import create_app
from account_app import MAX_BYTES


class UploadTransportTests(unittest.TestCase):
    def setUp(self):
        self.reservations, self.received = [], []
        owner = self

        class Ledger:
            def usage(self, *args): return {}
            def lookup(self, *args): return None
            def reserve(self, *args, **kwargs): owner.reservations.append(args)
            def complete(self, *args): pass
            def fail(self, *args, **kwargs): pass

        def record(source):
            payload = Path(source).read_bytes()
            self.received.append((len(payload), hashlib.sha256(payload).hexdigest()))
            return {'source': 'openai', 'summary': 'Synthetic transport result'}

        def account_worker(mode, source, directory, reserve, **kwargs):
            reserve()
            return record(source)

        def firebase_worker(mode, source, include_pose, timeout, before_dispatch=None):
            if before_dispatch: before_dispatch()
            return record(source)

        for mocked in (patch.dict(os.environ, {'HOSTED_AUTH_READY': 'true'}, clear=True),
                       patch('account_app.ready', return_value=True),
                       patch('account_app.verified_user', return_value='synthetic-account'),
                       patch('account_app.run_account_worker', side_effect=account_worker)):
            mocked.start()
            self.addCleanup(mocked.stop)
        claims = {'uid': 'synthetic-user', 'email_verified': True, 'firebase': {'sign_in_provider': 'password'}}
        self.app = create_app(verify_user=lambda token: claims, verify_app=lambda token: {},
                              ledger=Ledger(), account_ledger=Ledger(), worker=firebase_worker)
        self.client = self.app.test_client()

    def multipart(self, size, extra=b''):
        boundary = b'breakaway-synthetic-boundary'
        prefix = (b'--' + boundary + b'\r\nContent-Disposition: form-data; name="video"; '
                  b'filename="clip.mp4"\r\nContent-Type: video/mp4\r\n\r\n')
        payload = bytearray(size)
        # Retain a partial CRLF/boundary at the end of a 64 KiB parser read.
        if size > 65536: payload[65535 - len(prefix)] = 13
        return (prefix + payload + b'\r\n--' + boundary + b'--\r\n' + extra,
                'multipart/form-data; boundary=' + boundary.decode(), hashlib.sha256(payload).hexdigest())

    def send(self, path, size, extra=b'', authenticated=True):
        body, content_type, digest = self.multipart(size, extra)
        headers = {'X-Request-ID': str(uuid.uuid4()), 'X-Shot-Review-Provider': 'openai' if path.startswith('/account/') else 'gemini'}
        if authenticated: headers['Authorization'] = 'Bearer synthetic-verified'
        return self.client.post(path, data=body, content_type=content_type, headers=headers), digest

    def test_partial_boundary_binary_reaches_worker_on_both_routes(self):
        for path in ('/shot-review', '/account/shot-review'):
            for size in (1, 65536, 256 * 1024):
                with self.subTest(path=path, size=size):
                    response, digest = self.send(path, size)
                    self.assertEqual(response.status_code, 200, response.json)
                    self.assertEqual(self.received[-1], (size, digest))
        self.assertEqual(len(self.reservations), 6)

    def test_binary_file_boundaries_and_request_overhead_on_both_routes(self):
        for path in ('/shot-review', '/account/shot-review'):
            for size in (MAX_BYTES - 1, MAX_BYTES, MAX_BYTES + 1):
                with self.subTest(path=path, size=size):
                    before = len(self.reservations)
                    response, digest = self.send(path, size)
                    self.assertEqual(response.status_code, 200 if size <= MAX_BYTES else 413, response.json)
                    if size <= MAX_BYTES: self.assertEqual(self.received[-1], (size, digest))
                    else: self.assertEqual(len(self.reservations), before)
            before = len(self.reservations)
            response, _ = self.send(path, MAX_BYTES, extra=b'x' * 65536)
            self.assertEqual(response.status_code, 413)
            self.assertEqual(len(self.reservations), before)

    def test_authentication_precedes_large_upload_parsing(self):
        for path in ('/shot-review', '/account/shot-review'):
            with self.subTest(path=path):
                response, _ = self.send(path, MAX_BYTES + 1, authenticated=False)
                self.assertEqual(response.status_code, 401)
        self.assertEqual(self.received, [])
        self.assertEqual(self.reservations, [])

    def test_non_file_fields_and_excess_parts_never_reach_worker(self):
        for path in ('/shot-review', '/account/shot-review'):
            for data in ({'video': (io.BytesIO(b'synthetic'), 'clip.mp4'), 'context': 'x' * 65537},
                         {'video': (io.BytesIO(b'synthetic'), 'clip.mp4'), 'context': 'x' * 131073},
                         {'field' + str(i): str(i) for i in range(5)}):
                with self.subTest(path=path, fields=list(data)):
                    response = self.client.post(path, data=data, content_type='multipart/form-data',
                                                headers={'Authorization': 'Bearer synthetic-verified',
                                                         'X-Request-ID': str(uuid.uuid4()),
                                                         'X-Shot-Review-Provider': 'openai' if path.startswith('/account/') else 'gemini'})
                    self.assertIn(response.status_code, (400, 413))
        self.assertEqual(self.received, [])
        self.assertEqual(self.reservations, [])


if __name__ == '__main__': unittest.main()
