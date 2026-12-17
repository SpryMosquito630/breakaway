"""Durable, server-owned daily AI allowances. No uploaded media or credentials."""
from dataclasses import dataclass
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import uuid


class QuotaError(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message
        super().__init__(message)


def operation_id(value):
    try:
        parsed = uuid.UUID(value)
        if parsed.version != 4 or str(parsed) != value.lower():
            raise ValueError()
        return str(parsed)
    except (ValueError, TypeError, AttributeError):
        raise QuotaError(400, 'invalid_request_id', 'Send this request again from the current app.') from None


@dataclass(frozen=True)
class DailyLimits:
    coach: int = 10
    analysis: int = 2
    # A shared preview safety guard can stop work before a personal allowance.
    # Raising it is an explicit server-owner policy decision.
    global_daily: int = 12
    # Server-only exception for one remotely verified account, never preview devices.
    analysis_unlimited_user_id: str | None = None

    def __post_init__(self):
        if not (1 <= self.coach <= 10 and 1 <= self.analysis <= 2 and 1 <= self.global_daily <= 50):
            raise ValueError('AI limits exceed reviewed bounds.')
        if self.analysis_unlimited_user_id is not None:
            try:
                if str(uuid.UUID(self.analysis_unlimited_user_id)) != self.analysis_unlimited_user_id:
                    raise ValueError()
            except (ValueError, TypeError, AttributeError):
                raise ValueError('ANALYSIS_UNLIMITED_USER_ID must be one canonical account UUID.') from None

    @classmethod
    def environment(cls, global_default=12):
        value = cls(analysis_unlimited_user_id=os.environ.get('ANALYSIS_UNLIMITED_USER_ID') or None,
                    **{name: int(os.environ.get(key, default)) for name, key, default in (
            ('coach', 'COACH_USER_DAILY_LIMIT', 10), ('analysis', 'ANALYSIS_USER_DAILY_LIMIT', 2),
            ('global_daily', 'AI_GLOBAL_DAILY_LIMIT', global_default))})
        if value.global_daily > global_default:
            raise ValueError('The shared AI safety limit exceeds this identity mode.')
        return value

    def personal_limit(self, subject, kind):
        if kind == 'analysis' and self.analysis_unlimited_user_id is not None and subject == 'account:' + self.analysis_unlimited_user_id:
            return None
        return getattr(self, kind)


class DailyQuota:
    def __init__(self, path, limits=None, clock=None):
        self.path = Path(path)
        self.limits = limits or DailyLimits.environment()
        self.clock = clock or (lambda: datetime.now(timezone.utc))
        self.path.parent.mkdir(parents=True, exist_ok=True)
        # Create privately, including before SQLite opens a newly configured path.
        fd = os.open(self.path, os.O_CREAT | os.O_RDWR, 0o600)
        os.close(fd)
        os.chmod(self.path, 0o600)
        with self.connect() as db:
            db.executescript('''
                CREATE TABLE IF NOT EXISTS usage(day TEXT, subject TEXT, kind TEXT, count INTEGER NOT NULL,
                    PRIMARY KEY(day, subject, kind));
                CREATE TABLE IF NOT EXISTS jobs(subject TEXT, kind TEXT, operation TEXT, digest TEXT NOT NULL,
                    state TEXT NOT NULL, result TEXT, expires_at TEXT, created_at TEXT, PRIMARY KEY(subject, kind, operation));
            ''')
            if 'created_at' not in {row[1] for row in db.execute('PRAGMA table_info(jobs)')}:
                db.execute('ALTER TABLE jobs ADD COLUMN created_at TEXT')
            db.execute('UPDATE jobs SET created_at=? WHERE created_at IS NULL', (self.now().isoformat(),))
            self.prune(db)

    @contextmanager
    def connect(self):
        db = sqlite3.connect(str(self.path), timeout=10)
        try:
            db.execute('PRAGMA busy_timeout=10000')
            # Rollback journals inherit private database permissions; do not enable WAL.
            db.execute('PRAGMA journal_mode=DELETE')
            with db:
                yield db
        finally:
            db.close()

    def prune(self, db):
        now = self.now()
        # Bounded work per startup/reservation. Expired result bodies are removed,
        # while tombstones outlive both UTC rollover and the 48h retry window.
        db.execute('UPDATE jobs SET result=NULL WHERE rowid IN (SELECT rowid FROM jobs WHERE result IS NOT NULL AND expires_at<=? LIMIT 100)', (now.isoformat(),))
        db.execute('DELETE FROM jobs WHERE rowid IN (SELECT rowid FROM jobs WHERE created_at<? LIMIT 100)', ((now - timedelta(days=7)).isoformat(),))
        db.execute('DELETE FROM usage WHERE rowid IN (SELECT rowid FROM usage WHERE day<? LIMIT 100)', ((now - timedelta(days=7)).strftime('%Y-%m-%d'),))

    def now(self):
        return self.clock().astimezone(timezone.utc)

    @staticmethod
    def subject(value):
        return hashlib.sha256(value.encode()).hexdigest()

    def _existing(self, db, subject, kind, operation, digest):
        old = db.execute('SELECT digest,state,result,expires_at FROM jobs WHERE subject=? AND kind=? AND operation=?',
                         (subject, kind, operation)).fetchone()
        if not old:
            return None
        if old[0] != digest:
            raise QuotaError(409, 'request_conflict', 'This request already belongs to another message or video.')
        if old[1] == 'completed':
            if not old[2] or not old[3] or old[3] <= self.now().isoformat():
                raise QuotaError(410, 'result_expired', 'This reply has expired. Start a new request if needed.')
            return json.loads(old[2])
        raise QuotaError(409, 'request_in_progress', 'This request was already dispatched. It cannot be sent to AI again.')

    def lookup(self, subject, kind, operation, digest):
        with self.connect() as db:
            return self._existing(db, self.subject(subject), kind, operation, digest)

    def reserve(self, subject, kind, operation, digest):
        if kind not in ('coach', 'analysis', 'legacy'):
            raise ValueError('Unknown AI allowance.')
        operation = operation_id(operation)
        key, day = self.subject(subject), self.now().strftime('%Y-%m-%d')
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            self.prune(db)
            cached = self._existing(db, key, kind, operation, digest)
            if cached is not None:
                return cached
            def count(owner, feature):
                row = db.execute('SELECT count FROM usage WHERE day=? AND subject=? AND kind=?', (day, owner, feature)).fetchone()
                return row[0] if row else 0
            personal_limit = None if kind == 'legacy' else self.limits.personal_limit(subject, kind)
            if personal_limit is not None and count(key, kind) >= personal_limit:
                raise QuotaError(429, 'ai_quota', 'Your daily ' + ('Coach message' if kind == 'coach' else 'AI video analysis') + ' limit has been reached. Try again after the UTC reset.')
            if count('global', 'all') >= self.limits.global_daily:
                raise QuotaError(429, 'ai_global_quota', 'The shared AI safety limit has been reached. Try again after the UTC reset.')
            db.execute('INSERT INTO jobs(subject,kind,operation,digest,state,created_at) VALUES(?,?,?,?,?,?)', (key, kind, operation, digest, 'dispatched', self.now().isoformat()))
            for owner, feature in ((key, kind), ('global', 'all')):
                db.execute('INSERT INTO usage VALUES(?,?,?,1) ON CONFLICT(day,subject,kind) DO UPDATE SET count=count+1', (day, owner, feature))
        return None

    def complete(self, subject, kind, operation, value):
        encoded = json.dumps(value, allow_nan=False, separators=(',', ':'))
        if len(encoded.encode()) > 2 * 1024 * 1024:
            raise ValueError('AI result is too large.')
        with self.connect() as db:
            db.execute('UPDATE jobs SET state=?,result=?,expires_at=? WHERE subject=? AND kind=? AND operation=? AND state=?',
                       ('completed', encoded, (self.now() + timedelta(hours=24)).isoformat(), self.subject(subject), kind, operation, 'dispatched'))

    def usage(self, subject, scope):
        now, key = self.now(), self.subject(subject)
        day = now.strftime('%Y-%m-%d')
        with self.connect() as db:
            rows = dict(db.execute('SELECT kind,count FROM usage WHERE day=? AND subject=?', (day, key)))
            total = db.execute('SELECT count FROM usage WHERE day=? AND subject=? AND kind=?', (day, 'global', 'all')).fetchone()
        value = {'scope': scope, 'resetAt': (now.replace(hour=0, minute=0, second=0, microsecond=0) + timedelta(days=1)).isoformat()}
        for kind in ('coach', 'analysis'):
            used, limit = rows.get(kind, 0), self.limits.personal_limit(subject, kind)
            value[kind] = ({'limit': None, 'used': used, 'remaining': None, 'unlimited': True} if limit is None
                           else {'limit': limit, 'used': used, 'remaining': max(0, limit - used)})
        value['sharedSafety'] = {'limit': self.limits.global_daily, 'used': total[0] if total else 0,
                                 'remaining': max(0, self.limits.global_daily - (total[0] if total else 0))}
        return value
