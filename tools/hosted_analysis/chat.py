"""Independent hosted text-chat policy. Media authentication is never relaxed."""
from dataclasses import dataclass
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from core import Rejected
from chat_provider import MAX_TOTAL_TOKENS, MAX_OUTPUT_TOKENS, input_token_bound, configured

REPLAY = Path(__file__).resolve().parents[1] / 'replay_analysis'
MAX_BODY = 24576
# Maximum admitted reservation; normal requests reserve their actual encoded bound.
TOKEN_RESERVATION = MAX_TOTAL_TOKENS


def token_reservation(payload):
    return input_token_bound(payload) + MAX_OUTPUT_TOKENS


@dataclass(frozen=True)
class ChatLimits:
    user_daily: int = 10
    ip_daily: int = 60
    global_daily: int = 60
    global_tokens: int = 2000000
    daily_microusd: int = 1000000
    monthly_microusd: int = 20000000
    worker_seconds: int = 60

    def __post_init__(self):
        if not (1 <= self.user_daily <= 10 and 1 <= self.ip_daily <= 100
                and 1 <= self.global_daily <= 200 and TOKEN_RESERVATION <= self.global_tokens <= 10000000
                and 1 <= self.daily_microusd <= 1000000 and 1 <= self.monthly_microusd <= 20000000
                and 1 <= self.worker_seconds <= 60):
            raise ValueError('Chat limits exceed reviewed bounds.')

    @classmethod
    def environment(cls):
        values = {name: int(os.environ.get('CHAT_' + name.upper(), default))
                      for name, default in [('user_daily', 10), ('ip_daily', 60), ('global_daily', 60),
                                            ('global_tokens', 2000000), ('daily_microusd', 1000000), ('monthly_microusd', 20000000)]}
        # Explicit deployment overrides remain authoritative within reviewed bounds.
        return cls(**values)


def available():
    return os.environ.get('HOSTED_CHAT_READY') == 'true' and configured()


def guest_allowed():
    return os.environ.get('HOSTED_CHAT_ALLOW_UNATTESTED_GUESTS') == 'true'


def chat_identity(claims, app_claims, allowed_apps):
    uid = claims.get('uid') or claims.get('sub')
    if not isinstance(uid, str) or not 1 <= len(uid) <= 128:
        raise Rejected(401, 'auth_required', 'Reconnect Coach and try again.')
    if app_claims is not None:
        if app_claims.get('app_id') not in allowed_apps:
            raise Rejected(403, 'app_check_required', 'Reconnect Coach in the current app.')
    elif not guest_allowed() or claims.get('firebase', {}).get('sign_in_provider') != 'anonymous':
        raise Rejected(403, 'app_check_required', 'Coach needs a verified app session.')
    return uid


def peer_bucket(remote_addr):
    """Only the actual WSGI peer; never trust a caller's forwarded IP headers.

    Cloud Run may present a shared proxy peer. This intentionally gives those
    callers a shared conservative quota, rather than accepting spoofable headers.
    """
    try:
        address = ipaddress.ip_address(remote_addr)
        # IPv6 privacy-address rotation must not create an unlimited quota.
        return str(ipaddress.ip_network(str(address) + '/64', strict=False)) if address.version == 6 else str(address)
    except (ValueError, TypeError):
        return 'shared-unverified-peer'


def payload_value(value):
    sys.path.insert(0, str(REPLAY))
    from coaching import CoachingError, context_value, history_value
    try:
        if not isinstance(value, dict) or set(value) - {'message', 'context', 'history', 'eligibility'}:
            raise ValueError()
        eligibility = value.get('eligibility')
        if not isinstance(eligibility, dict) or set(eligibility) != {'ageBand'} or eligibility.get('ageBand') not in {'adult', '13to17', 'under13'}:
            raise Rejected(403, 'chat_age_required', 'Set your age range before using online Coach.')
        if eligibility['ageBand'] != 'adult':
            raise Rejected(403, 'chat_age_ineligible', 'Online Coach is available only for adults in this setup.')
        message = value.get('message')
        if not isinstance(message, str) or not message.strip() or len(message) > 1500:
            raise ValueError()
        context = context_value(value.get('context', {}))
        history = history_value(value.get('history', []))
        normalized = {'message': message.strip(), 'context': context, 'history': history, 'eligibility': {'ageBand': 'adult'}}
        encoded = json.dumps(normalized, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False).encode()
        if len(encoded) > MAX_BODY:
            raise ValueError()
    except (ValueError, TypeError, UnicodeError, RecursionError, CoachingError):
        raise Rejected(400, 'invalid_chat', 'Shorten this message or start a new conversation.') from None
    return normalized, hashlib.sha256(b'chat-openai-v2\0' + encoded).hexdigest()


def checked_result(value, payload):
    sys.path.insert(0, str(REPLAY))
    from coaching import validate_result, CoachingError
    try:
        if not isinstance(value, dict) or value.get('source') != 'openai':
            raise ValueError()
        return validate_result(value, payload['context'].get('allowedDrillIds', []), source='openai')
    except (CoachingError, ValueError, TypeError):
        raise Rejected(502, 'invalid_provider_output', 'Coach could not finish this reply. Try a shorter question.') from None


def run_chat_worker(payload, timeout, before_dispatch=None):
    with tempfile.TemporaryDirectory(prefix='coach-') as directory:
        incoming, outgoing = Path(directory) / 'request.json', Path(directory) / 'result.json'
        incoming.write_text(json.dumps(payload, allow_nan=False))
        try:
            command = [sys.executable, str(Path(__file__).with_name('chat_worker.py')), str(incoming), str(outgoing)]
            if before_dispatch:
                from dispatch_gate import run_worker
                returncode = run_worker(command, timeout, before_dispatch)
            else:
                returncode = subprocess.run(command, timeout=timeout, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode
        except subprocess.TimeoutExpired:
            raise Rejected(504, 'chat_timeout', 'Coach took too long to reply. Try again shortly.') from None
        if returncode or not outgoing.exists() or outgoing.stat().st_size > 20000:
            raise Rejected(502, 'provider_error', 'Coach could not finish this reply. Try again shortly.')
        try:
            value = json.loads(outgoing.read_text())
        except (ValueError, OSError):
            raise Rejected(502, 'invalid_provider_output', 'Coach could not finish this reply.') from None
        if not value.get('ok'):
            # Never relay arbitrary provider error contents into public responses.
            code = value.get('code')
            if code not in {'provider_unavailable', 'provider_refusal', 'provider_incomplete', 'invalid_provider_output'}:
                code = 'provider_error'
            raise Rejected(503 if code == 'provider_unavailable' else 502, code, 'Coach could not finish this reply. Try again shortly.')
        return checked_result(value.get('result'), payload)
