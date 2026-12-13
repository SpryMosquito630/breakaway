"""Server-only Firestore reservations. Quota and dispatch claims commit atomically."""
from datetime import datetime, timezone, timedelta
import hashlib
from core import reservation, bounded_result


class FirestoreLedger:
    def __init__(self, client, limits):
        self.client, self.limits = client, limits

    def job(self, uid, operation):
        key = hashlib.sha256((uid + '\0' + operation).encode()).hexdigest()
        return self.client.collection('analysis_jobs').document(key)

    def lookup(self, uid, operation, digest):
        from google.cloud import firestore
        now = datetime.now(timezone.utc)
        job = self.job(uid, operation)
        @firestore.transactional
        def read(transaction):
            old = job.get(transaction=transaction).to_dict()
            if old and old.get('state') == 'completed':
                stored = self.client.collection('analysis_results').document(job.id).get(transaction=transaction).to_dict()
                if stored and stored['expires_at'] > now:
                    old['result_json'] = stored['result_json']
            return reservation(old, 0, 0, digest, self.limits)
        return read(self.client.transaction())

    def usage(self, uid):
        from google.cloud import firestore
        now = datetime.now(timezone.utc)
        day, key = now.strftime('%Y-%m-%d'), hashlib.sha256(uid.encode()).hexdigest()
        @firestore.transactional
        def read(transaction):
            row = self.client.collection('analysis_usage').document(day + '-user-' + key).get(transaction=transaction).to_dict() or {}
            used = row.get('count', 0)
            return {'scope': 'firebase_uid', 'resetAt': (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)).isoformat(),
                    'analysis': {'limit': self.limits.user_daily, 'used': used, 'remaining': max(0, self.limits.user_daily - used)}}
        return read(self.client.transaction())

    def reserve(self, uid, operation, digest, kind='analysis'):
        from google.cloud import firestore
        now = datetime.now(timezone.utc)
        day = now.strftime('%Y-%m-%d')
        user_key = hashlib.sha256(uid.encode()).hexdigest()
        job = self.job(uid, operation)
        if kind not in ('analysis', 'pose'):
            raise ValueError('Unknown media operation.')
        # Pose has its own compute allowance; the original global media ceiling
        # still protects all media work, without spending an AI review credit.
        user = self.client.collection('analysis_usage' if kind == 'analysis' else 'analysis_pose_usage').document(day + '-user-' + user_key)
        global_usage = self.client.collection('analysis_usage').document(day + '-global')

        @firestore.transactional
        def commit(transaction):
            old = job.get(transaction=transaction).to_dict()
            if old and old.get('state') == 'completed':
                stored = self.client.collection('analysis_results').document(job.id).get(transaction=transaction).to_dict()
                # TTL deletion is asynchronous, so also enforce expiration on read.
                if stored and stored['expires_at'] > now:
                    old['result_json'] = stored['result_json']
            user_count = (user.get(transaction=transaction).to_dict() or {}).get('count', 0)
            global_count = (global_usage.get(transaction=transaction).to_dict() or {}).get('count', 0)
            if kind == 'pose':
                # Separate compute counter; apply its explicit ceiling directly.
                if not old and user_count >= self.limits.pose_daily:
                    from core import Rejected
                    raise Rejected(429, 'pose_compute_quota', 'Body tracking has reached its daily compute limit. Try again tomorrow.')
                cached = reservation(old, 0, global_count, digest, self.limits)
            else:
                cached = reservation(old, user_count, global_count, digest, self.limits)
            if cached is not None:
                return cached
            transaction.set(job, {'digest': digest, 'state': 'reserved', 'created_at': firestore.SERVER_TIMESTAMP, 'expires_at': now + timedelta(hours=48)})
            transaction.set(user, {'count': user_count + 1, 'expires_at': now + timedelta(days=7)})
            transaction.set(global_usage, {'count': global_count + 1, 'expires_at': now + timedelta(days=7)})
            return None
        return commit(self.client.transaction())

    def complete(self, uid, operation, value):
        payload = bounded_result(value)
        job = self.job(uid, operation)
        batch = self.client.batch()
        batch.set(self.client.collection('analysis_results').document(job.id), {
            'result_json': payload, 'expires_at': datetime.now(timezone.utc) + timedelta(hours=24),
        })
        batch.update(job, {'state': 'completed'})
        batch.commit()

    def fail(self, uid, operation, error, uncertain=False):
        self.job(uid, operation).update({
            'state': 'uncertain' if uncertain else 'failed',
            'failure': {'status': error.status, 'code': error.code, 'message': error.message},
        })


class FirestoreChatLedger:
    """Separate chat counters; rotating anonymous UIDs cannot bypass global/IP caps."""
    def __init__(self, client, limits, clock=None):
        self.client, self.limits = client, limits
        self.clock = clock or (lambda: datetime.now(timezone.utc))

    def job(self, uid, operation):
        key = hashlib.sha256((uid + '\0' + operation).encode()).hexdigest()
        return self.client.collection('chat_jobs').document(key)

    def lookup(self, uid, operation, digest):
        from google.cloud import firestore
        from core import Rejected
        import json
        now, job = self.clock().astimezone(timezone.utc), self.job(uid, operation)
        @firestore.transactional
        def read(transaction):
            old = job.get(transaction=transaction).to_dict()
            if not old: return None
            if old.get('digest') != digest:
                raise Rejected(409, 'request_conflict', 'This request belongs to another Coach message.')
            if old.get('state') == 'completed':
                stored = self.client.collection('chat_results').document(job.id).get(transaction=transaction).to_dict()
                if not stored or stored['expires_at'] <= now:
                    raise Rejected(410, 'result_expired', 'This Coach reply has expired.')
                return {'result': json.loads(stored['result_json'])}
            if old.get('state') == 'failed':
                error = old['failure']
                raise Rejected(error['status'], error['code'], error['message'])
            raise Rejected(409, 'request_in_progress', 'Coach is still processing this message. Try again shortly.')
        return read(self.client.transaction())

    def usage(self, uid):
        from google.cloud import firestore
        now = self.clock().astimezone(timezone.utc)
        day = now.strftime('%Y-%m-%d')
        key = hashlib.sha256((day + '\0' + uid).encode()).hexdigest()
        @firestore.transactional
        def read(transaction):
            row = self.client.collection('chat_usage').document(day + '-user-' + key).get(transaction=transaction).to_dict() or {}
            used = row.get('count', 0)
            return {'scope': 'firebase_uid', 'resetAt': (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)).isoformat(),
                    'coach': {'limit': self.limits.user_daily, 'used': used, 'remaining': max(0, self.limits.user_daily - used)}}
        return read(self.client.transaction())

    def reserve(self, uid, operation, digest, peer, tokens_reserved=None):
        from google.cloud import firestore
        from chat import TOKEN_RESERVATION
        from core import Rejected
        from chat_provider import reserved_cost
        tokens_reserved = TOKEN_RESERVATION if tokens_reserved is None else tokens_reserved
        cost = reserved_cost(tokens_reserved)
        now = self.clock().astimezone(timezone.utc)
        day = now.strftime('%Y-%m-%d')
        month = now.strftime('%Y-%m')
        next_month = datetime(now.year + (now.month == 12), now.month % 12 + 1, 1, tzinfo=timezone.utc)
        job = self.job(uid, operation)
        def usage(kind, value, period=day):
            key = hashlib.sha256((period + '\0' + value).encode()).hexdigest()
            return self.client.collection('chat_usage').document(period + '-' + kind + '-' + key)
        user, ip, total = usage('user', uid), usage('peer', peer), usage('global', 'all')
        month_total = usage('month', 'all', month)

        @firestore.transactional
        def commit(transaction):
            old = job.get(transaction=transaction).to_dict()
            if old:
                if old.get('digest') != digest:
                    raise Rejected(409, 'request_conflict', 'This request belongs to another Coach message.')
                if old.get('state') == 'completed':
                    stored = self.client.collection('chat_results').document(job.id).get(transaction=transaction).to_dict()
                    if not stored or stored['expires_at'] <= now:
                        raise Rejected(410, 'result_expired', 'This Coach reply has expired.')
                    import json
                    return {'result': json.loads(stored['result_json'])}
                if old.get('state') == 'failed':
                    error = old['failure']
                    raise Rejected(error['status'], error['code'], error['message'])
                raise Rejected(409, 'request_in_progress', 'Coach is still processing this message. Try again shortly.')
            user_count = (user.get(transaction=transaction).to_dict() or {}).get('count', 0)
            ip_count = (ip.get(transaction=transaction).to_dict() or {}).get('count', 0)
            global_value = total.get(transaction=transaction).to_dict() or {}
            month_value = month_total.get(transaction=transaction).to_dict() or {}
            global_count, tokens = global_value.get('count', 0), global_value.get('tokens', 0)
            if (user_count >= self.limits.user_daily or ip_count >= self.limits.ip_daily
                    or global_count >= self.limits.global_daily or tokens + tokens_reserved > self.limits.global_tokens):
                raise Rejected(429, 'chat_quota_exceeded', 'Coach has reached its daily limit. Try again tomorrow.')
            if (global_value.get('reserved_microusd', 0) + cost > self.limits.daily_microusd
                    or month_value.get('reserved_microusd', 0) + cost > self.limits.monthly_microusd):
                raise Rejected(429, 'chat_budget_exceeded', 'Online Coach has reached its shared budget limit. Try again later.')
            expiry = now + timedelta(days=7)
            transaction.set(job, {'digest': digest, 'state': 'reserved', 'created_at': firestore.SERVER_TIMESTAMP,
                                  'tokens_reserved': tokens_reserved, 'reserved_microusd': cost,
                                  'expires_at': now + timedelta(hours=48)})
            transaction.set(user, {'count': user_count + 1, 'expires_at': expiry})
            transaction.set(ip, {'count': ip_count + 1, 'expires_at': expiry})
            transaction.set(total, {'count': global_count + 1, 'tokens': tokens + tokens_reserved,
                                    'reserved_microusd': global_value.get('reserved_microusd', 0) + cost, 'expires_at': expiry})
            transaction.set(month_total, {'count': month_value.get('count', 0) + 1,
                                          'reserved_microusd': month_value.get('reserved_microusd', 0) + cost,
                                          'expires_at': next_month + timedelta(days=7)})
        return commit(self.client.transaction())

    def complete(self, uid, operation, value):
        from core import Rejected
        payload = bounded_result(value)
        if len(payload.encode()) > 20000:
            raise Rejected(502, 'invalid_provider_output', 'Coach could not finish this reply.')
        job = self.job(uid, operation)
        batch = self.client.batch()
        batch.set(self.client.collection('chat_results').document(job.id), {
            'result_json': payload, 'expires_at': self.clock().astimezone(timezone.utc) + timedelta(hours=24)})
        batch.update(job, {'state': 'completed'})
        batch.commit()

    def fail(self, uid, operation, error, uncertain=False):
        self.job(uid, operation).update({
            'state': 'uncertain' if uncertain else 'failed',
            'failure': {'status': error.status, 'code': error.code, 'message': error.message}})
