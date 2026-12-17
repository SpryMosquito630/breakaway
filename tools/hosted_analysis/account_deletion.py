"""User-initiated deletion. Privileged capability is server-only and disabled by default."""
import base64
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import sys
import urllib.parse
import urllib.request
import urllib.error
import uuid
from core import Rejected
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'replay_analysis'))
from coaching import auth_config, verified_user
from guardian_consent import open_no_redirect


def apple_secret_valid():
    # This is a readiness/rotation check, not cryptographic validation of client
    # input. The signed server-configured secret is verified by Apple at exchange.
    try:
        token = os.environ.get('APPLE_SIGN_IN_CLIENT_SECRET', '')
        header, payload, signature = token.split('.')
        decode = lambda part: json.loads(base64.urlsafe_b64decode(part + '=' * (-len(part) % 4)))
        header, claims = decode(header), decode(payload)
        now = datetime.now(timezone.utc).timestamp()
        client = os.environ.get('APPLE_SIGN_IN_CLIENT_ID', 'com.sprymosquito630.breakaway')
        return bool(signature and header.get('alg') == 'ES256' and header.get('kid') and
                    claims['iss'] == '23C48WC9WF' and claims['sub'] == client and
                    claims['aud'] == 'https://appleid.apple.com' and
                    claims['iat'] <= now + 30 and claims['exp'] > now + 60 and
                    0 < claims['exp'] - claims['iat'] <= 15777000)
    except (ValueError, TypeError, KeyError):
        return False


def configured():
    return os.environ.get('ACCOUNT_DELETION_READY') == 'true' and bool(auth_config()) and bool(os.environ.get('SUPABASE_ADMIN_KEY')) and apple_secret_valid()


def remote(url, headers, body=None, method=None, transport=open_no_redirect):
    request = urllib.request.Request(url, data=body, headers=headers, method=method)
    try:
        with transport(request, timeout=10) as response:
            raw = response.read(65537)
        if len(raw) > 65536:
            raise ValueError()
        return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as error:
        try:
            raw = error.read(65537)
            value = json.loads(raw) if len(raw) <= 65536 else None
            absent = (error.code == 404 and method == 'DELETE' and isinstance(value, dict)
                      and (value.get('error_code') == 'user_not_found' or value.get('code') == 'user_not_found'))
        except Exception:
            absent = False
        error.close()
        if absent:
            return {}
        raise Rejected(503, 'deletion_unavailable', 'Account deletion could not finish. Keep this screen open and retry.') from None
    except Exception:
        raise Rejected(503, 'deletion_unavailable', 'Account deletion could not finish. Keep this screen open and retry.') from None


class DeletionService:
    def __init__(self, ledger, transport=open_no_redirect):
        self.ledger, self.transport = ledger, transport

    def admin(self, path, body=None, method='POST'):
        url, public_key = auth_config()
        key = os.environ['SUPABASE_ADMIN_KEY']
        headers = {'apikey': key, 'Content-Type': 'application/json'}
        # Modern secret keys are opaque gateway credentials, not bearer JWTs.
        # Legacy service_role keys require both headers. Never attach a player JWT.
        if not key.startswith('sb_secret_'):
            headers['Authorization'] = 'Bearer ' + key
        return remote(url + path, headers,
                      json.dumps(body).encode() if body is not None else None, method, self.transport)

    def identity(self, token):
        # Remote Auth verifies the JWT before any claim is used. RPC independently
        # correlates this exact session to this UID, preventing stale/revoked JWT use.
        uid = verified_user(token, transport=self.transport)
        try:
            part = token.split('.')[1]
            claims = json.loads(base64.urlsafe_b64decode(part + '=' * (-len(part) % 4)))
            sid = str(uuid.UUID(claims['session_id']))
        except Exception:
            raise Rejected(401, 'auth_required', 'Sign in again before deleting your account.') from None
        check = self.admin('/rest/v1/rpc/account_deletion_session', {'p_user_id': uid, 'p_session_id': sid})
        if not isinstance(check, dict) or check.get('active') is not True:
            raise Rejected(401, 'auth_required', 'Sign in again before deleting your account.')
        if check.get('recent') is not True:
            raise Rejected(409, 'recent_login_required', 'Sign out, sign in again, then return here to delete your account.')
        if check.get('hasStorage') is not False:
            raise Rejected(409, 'storage_cleanup_required', 'Account deletion needs storage cleanup. Contact support before retrying; no account data has been removed.')
        url, key = auth_config()
        user = remote(url + '/auth/v1/user', {'apikey': key, 'Authorization': 'Bearer ' + token}, transport=self.transport)
        if user.get('id') != uid:
            raise Rejected(401, 'auth_required', 'Your account changed. Sign in again.')
        return uid, user

    def revoke_apple(self, user, proof):
        apple = [identity for identity in user.get('identities', []) if identity.get('provider') == 'apple']
        if not apple:
            if proof is not None:
                raise Rejected(400, 'invalid_deletion', 'This account does not use Apple sign-in.')
            return
        if not isinstance(proof, dict) or set(proof) != {'code', 'nonce'} or any(not isinstance(proof[k], str) or not 1 <= len(proof[k]) <= 4096 for k in proof):
            raise Rejected(409, 'apple_reauthentication_required', 'Confirm your Apple sign-in to revoke its authorization.')
        client = os.environ.get('APPLE_SIGN_IN_CLIENT_ID', 'com.sprymosquito630.breakaway')
        common = {'client_id': client, 'client_secret': os.environ['APPLE_SIGN_IN_CLIENT_SECRET']}
        def apple_request(path, body):
            return remote('https://appleid.apple.com/auth/' + path, {'Content-Type': 'application/x-www-form-urlencoded'}, urllib.parse.urlencode({**common, **body}).encode(), 'POST', self.transport)
        value = apple_request('token', {'code': proof['code'], 'grant_type': 'authorization_code'})
        try:
            import jwt
            keys = remote('https://appleid.apple.com/auth/keys', {}, transport=self.transport)
            header = jwt.get_unverified_header(value['id_token'])
            key = next(key for key in keys['keys'] if key['kid'] == header['kid'] and key.get('kty') == 'RSA')
            claims = jwt.decode(value['id_token'], jwt.algorithms.RSAAlgorithm.from_jwk(json.dumps(key)), algorithms=['RS256'], audience=client, issuer='https://appleid.apple.com', options={'require': ['exp', 'iat', 'sub', 'nonce']})
            subjects = {identity.get('identity_data', {}).get('sub') for identity in apple}
            if claims['sub'] not in subjects or claims['nonce'] != hashlib.sha256(proof['nonce'].encode()).hexdigest():
                raise ValueError()
            refresh = value['refresh_token']
            if not isinstance(refresh, str) or not refresh:
                raise ValueError()
        except Exception:
            raise Rejected(403, 'apple_identity_mismatch', 'Apple sign-in did not match this account. Try again with the same Apple account.') from None
        # Tokens stay only in this request; a failed revoke never marks deletion done.
        apple_request('revoke', {'token': refresh, 'token_type_hint': 'refresh_token'})

    def delete(self, token, operation, value):
        if not configured():
            raise Rejected(503, 'deletion_unavailable', 'Account deletion is temporarily unavailable. Try again later.')
        if not isinstance(value, dict) or set(value) - {'confirmation', 'apple'} or value.get('confirmation') != 'DELETE':
            raise Rejected(400, 'invalid_deletion', 'Confirm that you want to permanently delete this account.')
        receipt = self.ledger.deletion_receipt(token, operation)
        if receipt and receipt.get('state') == 'completed':
            return {'deleted': True}
        if receipt:
            # Exact bearer+operation capability was verified when this short-lived
            # pending receipt was created. Allows retry after hard-delete/lost reply.
            uid = receipt['uid']
        else:
            uid, user = self.identity(token)
            self.revoke_apple(user, value.get('apple'))
            self.ledger.begin_deletion(uid, token, operation)
        self.ledger.erase_account_data(uid)
        # Hard delete; all installed FK cascades remove social/consent/backups.
        # Failure is retryable and leaves the account fenced against new AI writes.
        self.admin('/auth/v1/admin/users/' + uid, {'should_soft_delete': False}, 'DELETE')
        self.ledger.finish_deletion(uid, token, operation)
        return {'deleted': True}
