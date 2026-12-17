"""Optional secure player-account API. Existing Firebase routes stay independent."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from core import Rejected, request_id
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'replay_analysis'))
from coaching import CoachingError, auth_config, verified_user, context_value, history_value, validate_result
from guardian_consent import authorize_chat, open_no_redirect, POLICY_VERSION
from dispatch_gate import CachedResult, run_worker as gated_worker

MAX_BYTES = 25 * 1024 * 1024


def ready():
    return os.environ.get('ACCOUNT_AI_READY') == 'true' and bool(auth_config()) and bool(os.environ.get('OPENAI_API_KEY', '').strip()) and os.environ.get('OPENAI_MODEL') == 'gpt-6-luna'


def run_account_worker(mode, source, directory, reserve, selection=None, include_pose=False):
    result = Path(directory) / 'result.json'
    command = [sys.executable, str(Path(__file__).with_name('account_worker.py')), mode, str(source), str(result)]
    if selection:
        target = Path(directory) / 'target.json'
        target.write_text(json.dumps(selection, allow_nan=False))
        command += ['--target', str(target)]
    if include_pose:
        command += ['--include-pose']
    try:
        if mode == 'pose':
            reserve()
            code = subprocess.run(command, timeout=90, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode
        else:
            code = gated_worker(command, 90, reserve)
    except subprocess.TimeoutExpired:
        raise Rejected(504, 'analysis_timeout', 'This request took too long. Retry the same request.') from None
    if code or not result.exists() or result.stat().st_size > 700000:
        raise Rejected(502, 'invalid_provider_output', 'This request could not be completed.')
    value = json.loads(result.read_text())
    if value.get('ok') is not True:
        raise Rejected(502, value.get('code', 'analysis_failed'), 'This request could not be completed. Retry the same request.')
    return value['result']


def blueprint(ledger, verify=None, consent=None, worker=None):
    from flask import Blueprint, jsonify, request, g
    api = Blueprint('account_ai', __name__)
    verify = verify or (lambda token: verified_user(token, transport=open_no_redirect))
    consent = consent or authorize_chat
    worker = worker or run_account_worker

    @api.errorhandler(CoachingError)
    def coaching_error(error):
        status = 401 if error.code == 'auth_required' else 403 if error.code in {'age_restricted', 'consent_required', 'consent_scope'} else 400 if error.code.startswith('invalid_') else 503
        return jsonify(error={'code': error.code, 'message': error.message}), status

    @api.after_request
    def usage_header(response):
        uid = getattr(g, 'account_ai_uid', None)
        if uid and response.is_json and ledger:
            try:
                response.set_data(json.dumps({**response.get_json(), 'usage': ledger.usage(uid)}, allow_nan=False))
            except Exception:
                pass
        response.headers['Cache-Control'] = 'no-store'
        return response

    from account_deletion import DeletionService, configured as deletion_configured
    deletion = DeletionService(ledger) if ledger is not None else None

    @api.post('/delete')
    def delete_account():
        request.max_content_length = 8192
        if deletion is None:
            raise Rejected(503, 'deletion_unavailable', 'Account deletion is temporarily unavailable.')
        token = request.headers.get('Authorization', '')
        if request.headers.get('Origin'):
            raise Rejected(403, 'origin_rejected', 'Use the Breakaway app to delete your account.')
        if not token.startswith('Bearer ') or not 1 <= len(token[7:]) <= 8192:
            raise Rejected(401, 'auth_required', 'Sign in before deleting your account.')
        try:
            return jsonify(deletion.delete(token[7:], request_id(request.headers.get('X-Request-ID')), request.get_json(silent=True)))
        except (Rejected, CoachingError):
            raise
        except Exception:
            raise Rejected(503, 'deletion_unavailable', 'Deletion could not finish. Keep this screen open and retry.') from None

    @api.before_request
    def authenticate():
        if request.endpoint == 'account_ai.delete_account' or request.path.endswith('/health'):
            return
        # Native account API never accepts a development bearer, anonymous UID or pairing.
        if not ready() or ledger is None:
            raise Rejected(503, 'service_unavailable', 'Online AI is not ready.')
        if request.headers.get('Origin'):
            raise Rejected(403, 'origin_rejected', 'Use the Breakaway app for online AI.')
        bearer = request.headers.get('Authorization', '')
        if not bearer.startswith('Bearer ') or not 1 <= len(bearer[7:]) <= 8192:
            raise Rejected(401, 'auth_required', 'Sign in to use online AI.')
        g.account_ai_token = bearer[7:]
        g.account_ai_uid = verify(g.account_ai_token)

    from target_tracking import capabilities as target_capabilities

    @api.get('/health')
    def health():
        enabled = ready() and ledger is not None
        return jsonify(available=enabled, hosted=True, authentication='supabase_account', accountApiVersion=1, accountDeletionAvailable=deletion_configured(),
                       aiAvailable=enabled, chatAvailable=enabled, shotReviewAvailable=enabled, jointViewAvailable=enabled,
                       chatProvider='openai', shotReviewProvider='openai', chatAuthentication='account', chatMemoryAvailable=True,
                       chatConsentPolicyVersion=POLICY_VERSION, chatGuardianConsent='declared-parent-account-v1',
                       chatDevAllowed=False, chatPairRequired=False, **target_capabilities(),
                       limits={'maxBytes': MAX_BYTES, 'maxSeconds': 30},
                       aiLimits={'coachDaily': 10, 'analysisDaily': 2, 'sharedSafetyDaily': 50, 'scope': 'verified_account', 'resetTimezone': 'UTC'})

    @api.get('/usage')
    def usage():
        return jsonify(usage=ledger.usage(g.account_ai_uid))

    @api.post('/<mode>')
    def operation(mode):
        if mode not in {'chat', 'shot-review', 'pose'}:
            raise Rejected(404, 'not_found', 'This operation is unavailable.')
        uid, token = g.account_ai_uid, g.account_ai_token
        operation_id = request_id(request.headers.get('X-Request-ID'))
        selection = None
        include_pose = False
        authorize = lambda: None
        if mode == 'chat':
            request.max_content_length = 24576
            value = request.get_json(silent=True)
            allowed = {'message', 'context', 'history', 'eligibility', 'consentPolicyVersion', 'includeSavedTraining', 'consentGrantId'}
            if not isinstance(value, dict) or set(value) - allowed:
                raise Rejected(400, 'invalid_chat', 'Send a valid Coach question.')
            message = value.get('message')
            if not isinstance(message, str) or not 1 <= len(message.strip()) <= 1500:
                raise Rejected(400, 'invalid_chat', 'Use 1–1500 characters.')
            context = context_value(value.get('context', {}))
            history = history_value(value.get('history', []))
            def authorize():
                return consent(value, context, token, True)
            grant = authorize()
            payload = {'message': message.strip(), 'context': context, 'history': history}
            digest_input = {'mode': mode, 'payload': payload, 'eligibility': value.get('eligibility'), 'policy': value.get('consentPolicyVersion'), 'saved': value.get('includeSavedTraining'), 'grant': grant}
        else:
            if mode == 'shot-review' and request.headers.get('X-Shot-Review-Provider') != 'openai':
                raise Rejected(409, 'provider_changed', 'Review OpenAI video sharing before retrying.')
            request.max_content_length = MAX_BYTES + 65536
            files = request.files.getlist('video')
            if len(files) != 1 or set(request.files) != {'video'} or request.form:
                raise Rejected(400, 'invalid_upload', 'Choose one video.')
            payload = files[0].read(MAX_BYTES + 1)
            if not payload or len(payload) > MAX_BYTES:
                raise Rejected(413, 'upload_too_large', 'Choose a video smaller than 25 MB.')
            raw_target = request.headers.get('X-Shot-Target')
            if raw_target is not None:
                from target_tracking import validate_selection
                try:
                    if len(raw_target) > 1024: raise ValueError()
                    selection = validate_selection(json.loads(raw_target), hashlib.sha256(payload).hexdigest())
                except (ValueError, TypeError, CoachingError):
                    raise Rejected(400, 'invalid_target', 'Select the player again.') from None
            include_pose = mode == 'shot-review' and request.headers.get('X-Include-Pose') == '1'
            digest_input = {'mode': mode, 'video': hashlib.sha256(payload).hexdigest(), 'target': selection, 'pose': include_pose, 'provider': 'openai' if mode == 'shot-review' else None}
        digest = hashlib.sha256(json.dumps(digest_input, sort_keys=True, allow_nan=False).encode()).hexdigest()
        def checked(result):
            if verify(token) != uid:
                raise Rejected(401, "auth_required", "Your signed-in account changed.")
            authorize()
            if mode == 'chat':
                if not isinstance(result, dict) or result.get('source') != 'openai':
                    raise Rejected(502, 'provider_changed', 'The Coach provider changed.')
                return {**validate_result(result, payload['context'].get('allowedDrillIds', [])), 'consentGrantId': authorize()}
            if mode == "shot-review" and (not isinstance(result, dict) or result.get("source") != "openai"):
                raise Rejected(502, "provider_changed", "The analysis provider changed.")
            if selection:
                from target_tracking import validate_acknowledgement
                validate_acknowledgement(result, selection)
            return result
        try:
            cached = ledger.lookup(uid, operation_id, digest)
            if cached is not None:
                return jsonify(checked(cached))
            dispatched = False
            def reserve():
                nonlocal dispatched
                if verify(token) != uid:
                    raise Rejected(401, "auth_required", "Your signed-in account changed.")
                authorize()
                cached = ledger.reserve(uid, operation_id, digest, 'coach' if mode == 'chat' else 'analysis' if mode == 'shot-review' else 'pose')
                if cached is not None:
                    raise CachedResult(cached)
                dispatched = True
            with tempfile.TemporaryDirectory(prefix='account-ai-') as directory:
                source = Path(directory) / ('request.json' if mode == 'chat' else 'recording.upload')
                source.write_text(json.dumps(payload, allow_nan=False)) if mode == 'chat' else source.write_bytes(payload)
                result = worker(mode, source, directory, reserve, selection=selection, include_pose=include_pose)
            if not dispatched:
                raise Rejected(502, 'provider_error', 'AI dispatch could not be verified.')
            result = checked(result)
            ledger.complete(uid, operation_id, result)
            return jsonify(result)
        except CachedResult as cached:
            return jsonify(checked(cached.value))
        except (Rejected, CoachingError):
            raise
        except Exception:
            # Reservations remain durable after timeout, storage failure or disconnect.
            raise Rejected(503, 'service_unavailable', 'Online AI could not complete this request.') from None

    return api
