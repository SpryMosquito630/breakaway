"""Verified-player AI quota and idempotency in one Firestore transaction."""
from datetime import datetime, timezone, timedelta
import hashlib
import json
import uuid
from core import Rejected, bounded_result


class AccountLedger:
    def __init__(self, client, unlimited_analysis_user=None):
        self.client = client
        if unlimited_analysis_user and str(uuid.UUID(unlimited_analysis_user)) != unlimited_analysis_user:
            raise ValueError('Invalid server account exception.')
        self.unlimited_analysis_user = unlimited_analysis_user

    def owner(self, uid):
        return hashlib.sha256(uid.encode()).hexdigest()

    def assert_not_deleting(self, transaction, uid):
        if self.doc('deletions', self.owner(uid)).get(transaction=transaction).to_dict():
            raise Rejected(409, 'account_deleting', 'Account deletion is in progress. Return to Delete account to finish.')

    def doc(self, collection, key):
        return self.client.collection('account_ai_' + collection).document(key)

    def job(self, uid, operation):
        return self.doc('jobs', hashlib.sha256((uid + '\0' + operation).encode()).hexdigest())

    def cached(self, transaction, job, digest, now):
        old = job.get(transaction=transaction).to_dict()
        if not old:
            return None
        if old.get('digest') != digest:
            raise Rejected(409, 'request_conflict', 'Retry with the original request or start a new request.')
        if old.get('state') != 'completed':
            raise Rejected(409, 'request_pending', 'This request was already dispatched. Try again later.')
        result = self.doc('results', job.id).get(transaction=transaction).to_dict()
        if not result or result['expires_at'] <= now:
            raise Rejected(410, 'result_expired', 'This result expired. Start a new request.')
        return json.loads(result['result_json'])

    def lookup(self, uid, operation, digest):
        from google.cloud import firestore
        @firestore.transactional
        def read(transaction):
            self.assert_not_deleting(transaction, uid)
            return self.cached(transaction, self.job(uid, operation), digest, datetime.now(timezone.utc))
        return read(self.client.transaction())

    def reserve(self, uid, operation, digest, feature):
        from google.cloud import firestore
        if feature not in {'coach', 'analysis', 'pose'}:
            raise ValueError('Invalid account feature.')
        now = datetime.now(timezone.utc)
        day = now.strftime('%Y-%m-%d')
        owner = hashlib.sha256(uid.encode()).hexdigest()
        personal = self.doc('usage', day + '-' + owner)
        # Body tracking has a separate bounded compute envelope, never AI credits.
        global_doc = self.doc('usage', day + ('-pose-global' if feature == 'pose' else '-global'))
        job = self.job(uid, operation)
        @firestore.transactional
        def commit(transaction):
            self.assert_not_deleting(transaction, uid)
            cached = self.cached(transaction, job, digest, now)
            if cached is not None:
                return cached
            user = personal.get(transaction=transaction).to_dict() or {}
            shared = global_doc.get(transaction=transaction).to_dict() or {}
            limit = 10 if feature == 'coach' else 2
            exempt = feature == 'analysis' and uid == self.unlimited_analysis_user
            if (not exempt and user.get(feature, 0) >= limit) or shared.get('count', 0) >= 50:
                raise Rejected(429, 'ai_quota', 'Your daily AI allowance is used. Try again after the UTC reset.')
            transaction.set(job, {'owner_hash': owner, 'digest': digest, 'state': 'reserved', 'expires_at': now + timedelta(hours=48)})
            transaction.set(personal, {**user, 'owner_hash': owner, feature: user.get(feature, 0) + 1, 'expires_at': now + timedelta(days=7)})
            transaction.set(global_doc, {'count': shared.get('count', 0) + 1, 'expires_at': now + timedelta(days=7)})
            return None
        return commit(self.client.transaction())

    def usage(self, uid):
        from google.cloud import firestore
        now = datetime.now(timezone.utc)
        day = now.strftime('%Y-%m-%d')
        owner = hashlib.sha256(uid.encode()).hexdigest()
        @firestore.transactional
        def read(transaction):
            user = self.doc('usage', day + '-' + owner).get(transaction=transaction).to_dict() or {}
            shared = self.doc('usage', day + '-global').get(transaction=transaction).to_dict() or {}
            def allowance(feature, limit):
                used = user.get(feature, 0)
                return {'limit': limit, 'used': used, 'remaining': max(0, limit - used)}
            analysis = allowance('analysis', 2)
            if uid == self.unlimited_analysis_user:
                analysis.update(limit=None, remaining=None, unlimited=True)
            return {'scope': 'verified_account', 'resetAt': (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)).isoformat(),
                    'coach': allowance('coach', 10), 'analysis': analysis,
                    'sharedSafety': {'limit': 50, 'used': shared.get('count', 0), 'remaining': max(0, 50 - shared.get('count', 0))}}
        return read(self.client.transaction())

    def complete(self, uid, operation, value):
        from google.cloud import firestore
        now = datetime.now(timezone.utc)
        job = self.job(uid, operation)
        @firestore.transactional
        def commit(transaction):
            self.assert_not_deleting(transaction, uid)
            transaction.set(self.doc('results', job.id), {'owner_hash': self.owner(uid), 'result_json': bounded_result(value), 'expires_at': now + timedelta(hours=24)})
            transaction.update(job, {'state': 'completed'})
        commit(self.client.transaction())

    def receipt_key(self, token, operation):
        return hashlib.sha256((token + '\0' + operation).encode()).hexdigest()

    def deletion_receipt(self, token, operation):
        value = self.doc('deletion_receipts', self.receipt_key(token, operation)).get().to_dict()
        return value if value and value['expires_at'] > datetime.now(timezone.utc) else None

    def begin_deletion(self, uid, token, operation):
        # A fence is durable before any content removal. Transactions in reserve
        # and complete conflict with this write and cannot recreate deleted data.
        now = datetime.now(timezone.utc)
        batch = self.client.batch()
        batch.set(self.doc('deletions', self.owner(uid)), {'expires_at': now + timedelta(hours=48)})
        batch.set(self.doc('deletion_receipts', self.receipt_key(token, operation)), {'state': 'pending', 'uid': uid, 'expires_at': now + timedelta(hours=48)})
        batch.commit()

    def erase_account_data(self, uid):
        from google.cloud.firestore_v1.base_query import FieldFilter
        for collection in ('jobs', 'results', 'usage'):
            while True:
                docs = list(self.client.collection('account_ai_' + collection).where(filter=FieldFilter('owner_hash', '==', self.owner(uid))).limit(200).stream())
                if not docs:
                    break
                batch = self.client.batch()
                for doc in docs:
                    batch.delete(doc.reference)
                batch.commit()
        # Older usage has no owner field, but its key is independently derivable.
        batch = self.client.batch()
        now = datetime.now(timezone.utc)
        for offset in range(9):
            batch.delete(self.doc('usage', (now - timedelta(days=offset)).strftime('%Y-%m-%d') + '-' + self.owner(uid)))
        batch.commit()

    def finish_deletion(self, uid, token, operation):
        self.doc('deletion_receipts', self.receipt_key(token, operation)).set({'state': 'completed', 'expires_at': datetime.now(timezone.utc) + timedelta(hours=48)})
