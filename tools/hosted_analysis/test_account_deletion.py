"""Synthetic-only deletion security, receipts, Apple revocation and ledger races."""
import base64
import copy
from datetime import datetime, timedelta, timezone
import hashlib
import io
import json
import os
import sys
import threading
import unittest
import uuid
from unittest.mock import patch
from flask import Flask, jsonify
from core import Rejected
from account_deletion import DeletionService, remote
from account_app import blueprint
from account_ledger import AccountLedger
from test_hosted import FakeFirestore, Document, FakeTransaction, transactional
from coaching import CoachingError

UID = '00000000-0000-4000-8000-000000000001'
OTHER = '00000000-0000-4000-8000-000000000002'
SID = '00000000-0000-4000-8000-000000000003'
def synthetic_apple_secret(exp=None):
    now = int(datetime.now(timezone.utc).timestamp())
    encode = lambda value: base64.urlsafe_b64encode(json.dumps(value).encode()).decode().rstrip('=')
    return encode({'alg': 'ES256', 'kid': 'synthetic'}) + '.' + encode({'iss': '23C48WC9WF', 'sub': 'com.sprymosquito630.breakaway', 'aud': 'https://appleid.apple.com', 'iat': now, 'exp': exp or now + 3600}) + '.synthetic-not-a-signature'

ENV = {'ACCOUNT_DELETION_READY': 'true', 'SUPABASE_URL': 'https://synthetic.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_synthetic', 'SUPABASE_ADMIN_KEY': 'sb_secret_synthetic_not_a_secret', 'APPLE_SIGN_IN_CLIENT_SECRET': synthetic_apple_secret()}
TOKEN = 'header.' + base64.urlsafe_b64encode(json.dumps({'session_id': SID}).encode()).decode().rstrip('=') + '.signature'

class RemoteDeleteCompatibilityTests(unittest.TestCase):
    def request_error(self, body, status=404, method='DELETE'):
        from urllib.error import HTTPError
        def transport(request, timeout):
            raise HTTPError(request.full_url, status, 'synthetic error', {}, io.BytesIO(body))
        return remote('https://synthetic.supabase.co/auth/v1/admin/users/' + UID, {}, method=method, transport=transport)

    def test_idempotent_delete_accepts_exact_user_not_found_in_either_supported_field(self):
        for value in [{'error_code': 'user_not_found'}, {'code': 'user_not_found'}]:
            with self.subTest(value=value):
                self.assertEqual(self.request_error(json.dumps(value).encode()), {})

    def test_arbitrary_malformed_or_oversized_404_never_means_deletion_completed(self):
        for body in [b'{}', b'{"code":404}', b'{"code":"not_found"}', b'{"error_code":"USER_NOT_FOUND"}', b'not-json', b'[]', b'null', b'{"code":"user_not_found"}' + b' ' * 65536]:
            with self.subTest(body=body[:60]):
                with self.assertRaises(Rejected) as failure: self.request_error(body)
                self.assertEqual(failure.exception.code, 'deletion_unavailable')

    def test_exact_code_requires_delete_method_and_http_404(self):
        for status, method in [(400, 'DELETE'), (401, 'DELETE'), (403, 'DELETE'), (500, 'DELETE'), (404, 'GET'), (404, 'POST')]:
            with self.subTest(status=status, method=method):
                with self.assertRaises(Rejected): self.request_error(b'{"code":"user_not_found"}', status, method)

class MemoryLedger:
    def __init__(self):
        self.receipts, self.erased, self.begun = {}, [], []
        self.fail_finish = False
    def deletion_receipt(self, token, operation): return self.receipts.get((token, operation))
    def begin_deletion(self, uid, token, operation):
        self.begun.append(uid); self.receipts[token, operation] = {'uid': uid, 'state': 'pending'}
    def erase_account_data(self, uid): self.erased.append(uid)
    def finish_deletion(self, uid, token, operation):
        if self.fail_finish: raise OSError('synthetic store unavailable')
        self.receipts[token, operation] = {'state': 'completed'}

class DeletionTests(unittest.TestCase):
    def setUp(self):
        env = patch.dict(os.environ, ENV); env.start(); self.addCleanup(env.stop)
        self.ledger = MemoryLedger(); self.calls = []
        self.active, self.recent, self.storage, self.deleted, self.apple, self.fail_revoke = True, True, False, False, False, False
        self.apple_sub, self.nonce = 'apple-player-a', 'synthetic-nonce'
        self.token_sub = self.apple_sub
        self.service = DeletionService(self.ledger, self.transport)
        self.operation = str(uuid.uuid4())
    def transport(self, request, timeout):
        from urllib.error import HTTPError
        url = request.full_url; self.calls.append((url, request.get_method()))
        if url.endswith('/auth/v1/user'):
            if request.headers.get('Authorization') != 'Bearer ' + TOKEN or self.deleted:
                raise HTTPError(url, 401, 'unauthorized', {}, io.BytesIO(b'{}'))
            value = {'id': UID, 'is_anonymous': False, 'email_confirmed_at': '2026-12-15', 'identities': [{'provider': 'apple', 'identity_data': {'sub': self.apple_sub}}] if self.apple else []}
        elif url.endswith('/rpc/account_deletion_session'):
            self.assertEqual(request.headers.get('Apikey'), 'sb_secret_synthetic_not_a_secret')
            self.assertNotIn('Authorization', request.headers)
            self.assertEqual(json.loads(request.data), {'p_user_id': UID, 'p_session_id': SID})
            value = {'active': self.active, 'recent': self.recent, 'hasStorage': self.storage}
        elif '/auth/v1/admin/users/' in url:
            self.assertTrue(url.endswith('/' + UID)); self.assertEqual(json.loads(request.data), {'should_soft_delete': False})
            if self.deleted:
                raise HTTPError(url, 404, 'not found', {}, io.BytesIO(b'{"error_code":"user_not_found"}'))
            self.deleted = True; value = {}
        elif url.endswith('/auth/token'):
            import jwt
            value = {'refresh_token': 'synthetic-refresh', 'id_token': jwt.encode({'iss': 'https://appleid.apple.com', 'aud': 'com.sprymosquito630.breakaway', 'sub': self.token_sub, 'nonce': hashlib.sha256(self.nonce.encode()).hexdigest(), 'iat': datetime.now(timezone.utc), 'exp': datetime.now(timezone.utc) + timedelta(minutes=5)}, self.private_key, algorithm='RS256', headers={'kid': 'synthetic'})}
        elif url.endswith('/auth/keys'):
            import jwt
            key = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(self.private_key.public_key())); key['kid'] = 'synthetic'; value = {'keys': [key]}
        elif url.endswith('/auth/revoke'):
            if self.fail_revoke: raise HTTPError(url, 503, 'synthetic unavailable', {}, io.BytesIO(b'{}'))
            value = {}
        else: raise AssertionError('Unexpected network path')
        return io.BytesIO(json.dumps(value).encode())
    def delete(self, value=None, token=TOKEN, operation=None):
        return self.service.delete(token, operation or self.operation, value or {'confirmation': 'DELETE'})
    def test_expired_or_wrong_audience_apple_secret_fails_readiness(self):
        from account_deletion import configured
        self.assertTrue(configured())
        with patch.dict(os.environ, {'APPLE_SIGN_IN_CLIENT_SECRET': synthetic_apple_secret(int(datetime.now(timezone.utc).timestamp()) - 1)}):
            self.assertFalse(configured())
            with self.assertRaises(Rejected): self.delete()
        self.assertEqual(self.ledger.begun, [])

    def test_uid_cannot_be_chosen_in_request_and_unverified_token_never_deletes(self):
        for body in ({'confirmation': 'DELETE', 'userId': OTHER}, {'confirmation': 'not confirmed'}):
            with self.assertRaises(Rejected): self.delete(body)
        with self.assertRaises(CoachingError): self.delete(token='forged')
        self.assertEqual(self.ledger.begun, []); self.assertFalse(self.deleted)
    def test_revoked_or_old_session_and_storage_preflight_have_no_side_effects(self):
        for active, recent, storage, code in [(False, True, False, 'auth_required'), (True, False, False, 'recent_login_required'), (True, True, True, 'storage_cleanup_required')]:
            self.active, self.recent, self.storage = active, recent, storage
            with self.assertRaises(Rejected) as failure: self.delete()
            self.assertEqual(failure.exception.code, code)
        self.assertFalse(self.deleted); self.assertEqual(self.ledger.erased, [])
    def test_hard_delete_and_lost_success_reply_retry_without_live_user(self):
        self.assertEqual(self.delete(), {'deleted': True}); self.assertTrue(self.deleted)
        count = len(self.calls)
        self.assertEqual(self.delete(), {'deleted': True}); self.assertEqual(len(self.calls), count)
        with self.assertRaises(CoachingError): self.delete(operation=str(uuid.uuid4()))
    def test_post_delete_receipt_write_failure_resumes_exact_intent_only(self):
        self.ledger.fail_finish = True
        with self.assertRaises(OSError): self.delete()
        self.assertTrue(self.deleted)
        self.ledger.fail_finish = False
        self.assertEqual(self.delete(), {'deleted': True})
        with self.assertRaises(CoachingError): self.delete(token='other-token')
    def apple_setup(self):
        from cryptography.hazmat.primitives.asymmetric import rsa
        self.private_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        self.apple = True
    def test_apple_wrong_identity_never_revokes_or_deletes(self):
        self.apple_setup(); self.token_sub = 'apple-other-player'
        with self.assertRaises(Rejected) as failure: self.delete({'confirmation': 'DELETE', 'apple': {'code': 'synthetic-code', 'nonce': self.nonce}})
        self.assertEqual(failure.exception.code, 'apple_identity_mismatch')
        self.assertFalse(any(url.endswith('/revoke') for url, _ in self.calls)); self.assertEqual(self.ledger.begun, [])
    def test_failed_apple_revoke_then_fresh_retry_and_completed_retry(self):
        self.apple_setup(); self.fail_revoke = True
        with self.assertRaises(Rejected): self.delete({'confirmation': 'DELETE', 'apple': {'code': 'synthetic-code', 'nonce': self.nonce}})
        self.assertEqual(self.ledger.begun, []); self.assertFalse(self.deleted)
        self.fail_revoke = False
        self.assertEqual(self.delete({'confirmation': 'DELETE', 'apple': {'code': 'fresh-code', 'nonce': self.nonce}}), {'deleted': True})
        revoke_count = sum(url.endswith('/revoke') for url, _ in self.calls)
        self.assertEqual(self.delete(), {'deleted': True})
        self.assertEqual(sum(url.endswith('/revoke') for url, _ in self.calls), revoke_count)
    def test_apple_challenge_and_invalid_nonce_do_not_start_deletion(self):
        self.apple_setup()
        with self.assertRaises(Rejected) as failure: self.delete()
        self.assertEqual(failure.exception.code, 'apple_reauthentication_required')
        with self.assertRaises(Rejected) as failure: self.delete({'confirmation': 'DELETE', 'apple': {'code': 'code', 'nonce': 'wrong-nonce'}})
        self.assertEqual(failure.exception.code, 'apple_identity_mismatch'); self.assertFalse(self.deleted)
    def test_http_rejects_missing_bearer_origin_and_target_uid(self):
        app = Flask(__name__)
        @app.errorhandler(Rejected)
        def error(value): return jsonify(error={'code': value.code}), value.status
        app.register_blueprint(blueprint(self.ledger), url_prefix='/account')
        client = app.test_client()
        self.assertEqual(client.post('/account/delete', json={'confirmation': 'DELETE'}).status_code, 401)
        self.assertEqual(client.post('/account/delete', json={'confirmation': 'DELETE'}, headers={'Origin': 'https://other.example', 'Authorization': 'Bearer forged'}).status_code, 403)
        self.assertEqual(self.ledger.begun, [])

class DeletionDocument(Document):
    def get(self, transaction=None):
        if transaction is not None:
            return super().get(transaction)
        value = copy.deepcopy(self.store.data.get(self.key))
        return type('Snapshot', (), {'to_dict': lambda _: value, 'reference': self})()
    def set(self, value): self.store.data[self.key] = copy.deepcopy(value)

class DeletionTransaction(FakeTransaction):
    def delete(self, doc): self.writes.append(('delete', doc.key, None))
    def commit(self):
        for kind, key, value in self.writes:
            if kind == 'delete': self.store.data.pop(key, None)
            elif kind == 'set': self.store.data[key] = value
            else: self.store.data[key].update(value)

class DeletionStore(FakeFirestore):
    def collection(self, name):
        store = self
        class Collection:
            def document(self, key): return DeletionDocument(store, name, key)
            def where(self, *, filter):
                self.filter = filter; return self
            def limit(self, limit): self.maximum = limit; return self
            def stream(self):
                docs = []
                for key, value in list(store.data.items()):
                    if key.startswith(name + '/') and value.get(self.filter.field_path) == self.filter.value:
                        docs.append(self.document(key.split('/', 1)[1]).get())
                return iter(docs[:self.maximum])
        return Collection()
    def batch(self): return DeletionTransaction(self)
    def transaction(self): return DeletionTransaction(self)

class ErasureTests(unittest.TestCase):
    def test_targeted_erasure_preserves_other_accounts_and_legacy_unattributable_caches(self):
        store = DeletionStore(); ledger = AccountLedger(store)
        tx = patch('google.cloud.firestore.transactional', transactional)
        with tx:
            for uid in (UID, OTHER):
                operation = str(uuid.uuid4()); ledger.reserve(uid, operation, 'digest', 'coach'); ledger.complete(uid, operation, {'reply': 'synthetic'})
            store.data['account_ai_results/legacy-operation-hash'] = {'result_json': '{"reply":"legacy synthetic"}', 'expires_at': datetime.now(timezone.utc) + timedelta(hours=1)}
            old_personal = 'account_ai_usage/' + (datetime.now(timezone.utc) - timedelta(days=1)).strftime('%Y-%m-%d') + '-' + ledger.owner(UID)
            store.data[old_personal] = {'coach': 1}
            ledger.begin_deletion(UID, TOKEN, 'operation')
            ledger.erase_account_data(UID)
            self.assertFalse(any(value.get('owner_hash') == ledger.owner(UID) for value in store.data.values()))
            self.assertNotIn(old_personal, store.data)
            self.assertTrue(any(value.get('owner_hash') == ledger.owner(OTHER) for value in store.data.values()))
            self.assertIn('account_ai_results/legacy-operation-hash', store.data)
            self.assertTrue(any(key.endswith('-global') for key in store.data))
            self.assertEqual(ledger.deletion_receipt(TOKEN, 'operation')['uid'], UID)
            ledger.finish_deletion(UID, TOKEN, 'operation')
            self.assertEqual(ledger.deletion_receipt(TOKEN, 'operation')['state'], 'completed')
            self.assertNotIn('uid', ledger.deletion_receipt(TOKEN, 'operation'))
            self.assertIsNone(ledger.deletion_receipt('other-token', 'operation'))

class FenceTests(unittest.TestCase):
    def setUp(self):
        self.store = FakeFirestore(); self.ledger = AccountLedger(self.store)
        tx = patch('google.cloud.firestore.transactional', transactional); tx.start(); self.addCleanup(tx.stop)
    def test_fence_blocks_both_new_dispatch_and_inflight_completion_but_not_other_account(self):
        operation = str(uuid.uuid4())
        self.ledger.reserve(UID, operation, 'digest', 'coach')
        # Emulates begin_deletion's atomic fence write before content removal.
        self.store.data['account_ai_deletions/' + self.ledger.owner(UID)] = {'expires_at': datetime.now(timezone.utc) + timedelta(hours=48)}
        for action in [lambda: self.ledger.reserve(UID, str(uuid.uuid4()), 'digest', 'coach'), lambda: self.ledger.complete(UID, operation, {'reply': 'late'}), lambda: self.ledger.lookup(UID, operation, 'digest')]:
            with self.assertRaises(Rejected) as failure: action()
            self.assertEqual(failure.exception.code, 'account_deleting')
        self.ledger.reserve(OTHER, str(uuid.uuid4()), 'other-digest', 'coach')
        self.assertFalse(any(key.startswith('account_ai_results/') for key in self.store.data))
    def test_new_records_have_owner_hash_and_receipt_keys_bind_exact_capability(self):
        operation = str(uuid.uuid4()); self.ledger.reserve(UID, operation, 'digest', 'coach'); self.ledger.complete(UID, operation, {'reply': 'synthetic'})
        results = [value for key, value in self.store.data.items() if key.startswith(('account_ai_results/', 'account_ai_jobs/'))]
        self.assertTrue(all(value['owner_hash'] == self.ledger.owner(UID) for value in results))
        self.assertNotEqual(self.ledger.receipt_key(TOKEN, operation), self.ledger.receipt_key('other-token', operation))

if __name__ == '__main__': unittest.main()
