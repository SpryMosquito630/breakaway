"""Dedicated hosted API: Firebase identity, durable quota and bounded media workers."""
import json
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
from core import Limits, Rejected, identity, request_id, request_digest, safe_project

ROOT = Path(__file__).resolve().parents[2]
REPLAY = ROOT / 'tools/replay_analysis'
sys.path.insert(0, str(REPLAY))
from dispatch_gate import CachedResult, run_worker as run_gated_worker


def create_app(verify_user=None, verify_app=None, ledger=None, worker=None, limits=None, chat_ledger=None, chat_worker=None, chat_limits=None, account_ledger=None):
    from flask import Flask, jsonify, request, g
    from werkzeug.exceptions import RequestEntityTooLarge
    limits = limits or Limits(int(os.environ.get('USER_DAILY_LIMIT', '2')), int(os.environ.get('GLOBAL_DAILY_LIMIT', '10')))
    from chat import ChatLimits, MAX_BODY, available as chat_available, guest_allowed, chat_identity, peer_bucket, payload_value, checked_result, run_chat_worker, token_reservation
    from chat_provider import provider_name
    chat_policy_valid = True
    try:
        chat_limits = chat_limits or ChatLimits.environment()
    except (TypeError, ValueError):
        # Bad chat-only configuration must disable chat, not the media service.
        chat_policy_valid, chat_limits = False, ChatLimits()
    allowed_apps = frozenset(filter(None, os.environ.get('FIREBASE_ALLOWED_APP_IDS', '').split(',')))
    origins = frozenset(filter(None, os.environ.get('ALLOWED_WEB_ORIGINS', '').split(',')))
    app = Flask(__name__)
    app.config['MAX_CONTENT_LENGTH'] = limits.max_bytes + 65536
    # Werkzeug receives 64 KiB chunks and can retain a partial multipart boundary
    # between reads. A 64 KiB buffer cap therefore rejects ordinary binary videos
    # below max_bytes. Keep parsing memory bounded while allowing that overlap;
    # routes still reject all non-file form fields and enforce the file/body caps.
    app.config['MAX_FORM_MEMORY_SIZE'] = 128 * 1024
    app.config['MAX_FORM_PARTS'] = 4
    store = None
    if verify_user is None:
        import firebase_admin
        from firebase_admin import auth, app_check
        from google.cloud import firestore
        from ledger import FirestoreLedger, FirestoreChatLedger
        project = safe_project(os.environ.get('GOOGLE_CLOUD_PROJECT'))
        firebase_admin.initialize_app(options={'projectId': project})
        verify_user = lambda token: auth.verify_id_token(token, check_revoked=True)
        verify_app = app_check.verify_token
        store = firestore.Client(project=project)
        ledger = FirestoreLedger(store, limits)
        chat_ledger = FirestoreChatLedger(store, chat_limits)
        sys.path.insert(0, str(REPLAY))
        from coaching_worker import pose_available
        if not pose_available():
            raise RuntimeError('Verified pose model is required for this deployment.')
    worker = worker or run_worker
    chat_worker = chat_worker or run_chat_worker

    @app.after_request
    def response_headers(response):
        uid = getattr(g, 'quota_uid', None)
        if uid and response.is_json and 'usage' not in response.get_json():
            try:
                usage = {}
                if ledger: usage.update(ledger.usage(uid))
                if chat_ledger: usage.update(chat_ledger.usage(uid))
                response.set_data(json.dumps({**response.get_json(), 'usage': usage}, allow_nan=False))
            except Exception:
                # An unavailable quota store must not expose guessed counts.
                pass
        response.headers['Cache-Control'] = 'no-store'
        if request.headers.get('Origin') in origins:
            response.headers['Access-Control-Allow-Origin'] = request.headers['Origin']
            response.headers['Vary'] = 'Origin'
            response.headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type, X-Request-ID, X-Firebase-AppCheck, X-Include-Pose, X-Shot-Target, X-Shot-Review-Provider'
            response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
        return response

    @app.errorhandler(Rejected)
    def rejected(error):
        return jsonify(error={'code': error.code, 'message': error.message}), error.status

    @app.errorhandler(RequestEntityTooLarge)
    def too_large(_error):
        if request.path == '/chat':
            return rejected(Rejected(413, 'chat_too_large', 'Shorten this message or start a new conversation.'))
        return rejected(Rejected(413, 'upload_too_large', 'Choose a video smaller than 25 MB.'))

    @app.get('/health')
    def health():
        ready = os.environ.get('HOSTED_AUTH_READY') == 'true'
        review_ready = ready and bool(os.environ.get('GEMINI_API_KEY') and os.environ.get('GEMINI_MODEL'))
        return jsonify(targetSelectionAvailable=False, targetSelectionContractVersion=1, bodyRegionFeedbackAvailable=False, available=ready, hosted=True, authentication='firebase', authReady=ready, jointViewAvailable=ready,
                       shotReviewAvailable=review_ready, shotReviewProvider='gemini' if review_ready else None,
                       limits={'maxBytes': limits.max_bytes, 'maxSeconds': 30},
                       aiLimits={'coachDaily': chat_limits.user_daily, 'analysisDaily': limits.user_daily, 'resetTimezone': 'UTC', 'scope': 'firebase_uid'},
                       chatAvailable=chat_policy_valid and chat_available() and chat_ledger is not None, chatProvider=provider_name(), chatMemoryAvailable=True,
                       chatEligibility='adult-self-declared', chatMinimumAge=18,
                       chatGuestAllowed=guest_allowed(), chatAppCheckRequired=not guest_allowed(),
                       chatLimits={'maxBytes': MAX_BODY, 'maxMessageCharacters': 1500, 'maxHistoryExchanges': 6,
                                   'userDaily': chat_limits.user_daily, 'peerDaily': chat_limits.ip_daily,
                                   'dailyMicrousd': chat_limits.daily_microusd, 'monthlyMicrousd': chat_limits.monthly_microusd})

    @app.route('/chat', methods=['POST', 'OPTIONS'])
    def chat():
        if request.method == 'OPTIONS':
            return '', 204
        if not chat_policy_valid or not chat_available() or chat_ledger is None:
            raise Rejected(503, 'chat_unavailable', 'Online Coach is temporarily unavailable.')
        if request.headers.get('Origin') and request.headers['Origin'] not in origins:
            raise Rejected(403, 'origin_rejected', 'Open Breakaway to use Coach.')
        bearer = request.headers.get('Authorization', '')
        if not bearer.startswith('Bearer ') or not 1 <= len(bearer[7:]) <= 8192:
            raise Rejected(401, 'auth_required', 'Reconnect Coach and try again.')
        try:
            claims = verify_user(bearer[7:])
        except Exception:
            raise Rejected(401, 'auth_required', 'Your Coach session expired. Reconnect and try again.') from None
        attestation = None
        token = request.headers.get('X-Firebase-AppCheck')
        if token is not None:
            try:
                if not token or len(token) > 8192:
                    raise ValueError()
                attestation = verify_app(token)
            except Exception:
                raise Rejected(403, 'app_check_required', 'Reconnect Coach in the current app.') from None
        uid = chat_identity(claims, attestation, allowed_apps)
        g.quota_uid = uid
        operation = request_id(request.headers.get('X-Request-ID'))
        # Set before reading; Flask enforces this on chunked as well as declared bodies.
        request.max_content_length = MAX_BODY
        if request.content_length is not None and request.content_length > MAX_BODY:
            raise Rejected(413, 'chat_too_large', 'Shorten this message or start a new conversation.')
        if request.mimetype != 'application/json':
            raise Rejected(400, 'invalid_chat', 'Send a text Coach message.')
        try:
            value = request.get_json(silent=True)
        except RecursionError:
            raise Rejected(400, 'invalid_chat', 'Shorten this message or start a new conversation.') from None
        payload, digest = payload_value(value)
        try:
            existing = chat_ledger.lookup(uid, operation, digest)
        except Rejected:
            raise
        except Exception:
            raise Rejected(503, 'chat_unavailable', 'Coach is temporarily unavailable. Try again shortly.') from None
        if existing is not None:
            return jsonify(checked_result(existing['result'], payload))
        dispatched = False
        def reserve():
            nonlocal dispatched
            try:
                cached = chat_ledger.reserve(uid, operation, digest, peer_bucket(request.remote_addr), token_reservation(payload))
            except Rejected:
                raise
            except Exception:
                raise Rejected(503, 'chat_unavailable', 'Coach is temporarily unavailable. Try again shortly.') from None
            if cached is not None: raise CachedResult(cached['result'])
            dispatched = True
        try:
            result = checked_result(chat_worker(payload, chat_limits.worker_seconds, before_dispatch=reserve), payload)
            if not dispatched:
                raise Rejected(502, 'provider_error', 'Coach did not confirm AI dispatch.')
            chat_ledger.complete(uid, operation, result)
            return jsonify(result)
        except CachedResult as cached:
            return jsonify(checked_result(cached.value, payload))
        except BaseException as error:
            # A disconnect/cancellation/worker crash never refunds or frees dispatch.
            public = error if isinstance(error, Rejected) else Rejected(503, 'chat_unavailable', 'Coach could not finish this reply. Try again shortly.')
            try:
                if dispatched: chat_ledger.fail(uid, operation, public, uncertain=public.status >= 500)
            except Exception:
                pass
            if not isinstance(error, Exception):
                raise
            raise public from None

    @app.get('/usage')
    def usage():
        feature = request.args.get('feature', 'coach')
        if feature not in {'coach', 'analysis'}:
            raise Rejected(400, 'invalid_feature', 'Choose Coach or video analysis.')
        if request.headers.get('Origin') and request.headers['Origin'] not in origins:
            raise Rejected(403, 'origin_rejected', 'Open Breakaway to check AI usage.')
        if feature == 'coach' and (not chat_policy_valid or not chat_available() or chat_ledger is None):
            raise Rejected(503, 'chat_unavailable', 'Online Coach is temporarily unavailable.')
        if feature == 'analysis' and os.environ.get('HOSTED_AUTH_READY') != 'true':
            raise Rejected(503, 'service_unavailable', 'Video analysis is not available yet.')
        bearer = request.headers.get('Authorization', '')
        if not bearer.startswith('Bearer ') or not 1 <= len(bearer[7:]) <= 8192:
            raise Rejected(401, 'auth_required', 'Reconnect to check AI usage.')
        try:
            claims = verify_user(bearer[7:])
        except Exception:
            raise Rejected(401, 'auth_required', 'Your session expired. Reconnect and try again.') from None
        token, attestation = request.headers.get('X-Firebase-AppCheck'), None
        if token is not None or (feature == 'analysis' and claims.get('firebase', {}).get('sign_in_provider') == 'anonymous'):
            try:
                if not token or len(token) > 8192: raise ValueError()
                attestation = verify_app(token)
            except Exception:
                raise Rejected(403, 'app_check_required', 'Reconnect in the current app.') from None
        g.quota_uid = chat_identity(claims, attestation, allowed_apps) if feature == 'coach' else identity(claims, attestation, allowed_apps)
        try:
            value = {}
            if ledger: value.update(ledger.usage(g.quota_uid))
            if chat_ledger: value.update(chat_ledger.usage(g.quota_uid))
            return jsonify(usage=value)
        except Exception:
            raise Rejected(503, 'quota_unavailable', 'AI usage could not be verified. Try again later.') from None

    @app.route('/<mode>', methods=['POST', 'OPTIONS'])
    def analyze(mode):
        if mode not in {'pose', 'shot-review'}:
            raise Rejected(404, 'not_found', 'This analysis is not available.')
        if request.method == 'OPTIONS':
            return '', 204
        if os.environ.get('HOSTED_AUTH_READY') != 'true':
            raise Rejected(503, 'service_unavailable', 'Video analysis is not available yet. Try again later.')
        if request.headers.get('Origin') and request.headers['Origin'] not in origins:
            raise Rejected(403, 'origin_rejected', 'Open Breakaway to review your video.')
        bearer = request.headers.get('Authorization', '')
        if not bearer.startswith('Bearer ') or not 1 <= len(bearer[7:]) <= 8192:
            raise Rejected(401, 'auth_required', 'Sign in to review your video.')
        try:
            claims = verify_user(bearer[7:])
        except Exception:
            raise Rejected(401, 'auth_required', 'Your session expired. Sign in again.') from None
        app_claims = None
        if claims.get('firebase', {}).get('sign_in_provider') == 'anonymous':
            token = request.headers.get('X-Firebase-AppCheck', '')
            try:
                if not token or len(token) > 8192:
                    raise ValueError()
                app_claims = verify_app(token)
            except Exception:
                raise Rejected(403, 'app_check_required', 'Update Breakaway to continue video analysis.') from None
        uid = identity(claims, app_claims, allowed_apps)
        g.quota_uid = uid
        if mode == 'shot-review' and request.headers.get('X-Shot-Review-Provider') not in (None, 'gemini'):
            raise Rejected(409, 'provider_changed', 'The technique feedback provider changed. Review video sharing again before retrying.')
        operation = request_id(request.headers.get('X-Request-ID'))
        videos = request.files.getlist('video')
        if len(videos) != 1 or set(request.files) != {'video'} or request.form:
            raise Rejected(400, 'invalid_upload', 'Choose one video to review.')
        payload = videos[0].read(limits.max_bytes + 1)
        if not payload or len(payload) > limits.max_bytes:
            raise Rejected(413, 'upload_too_large', 'Choose a video smaller than 25 MB.')
        include_pose = mode == 'shot-review' and request.headers.get('X-Include-Pose') == '1'
        selection=None
        raw_target=request.headers.get('X-Shot-Target')
        if raw_target is not None:
            sys.path.insert(0,str(REPLAY))
            from target_tracking import validate_selection
            from coaching import CoachingError
            try:
                if len(raw_target)>1024: raise ValueError()
                selection=validate_selection(json.loads(raw_target),hashlib.sha256(payload).hexdigest())
            except (ValueError,CoachingError): raise Rejected(400,'invalid_target','The selection does not match this video.') from None
        digest = request_digest(mode, payload, include_pose, selection)
        try:
            existing = ledger.lookup(uid, operation, digest)
        except Rejected:
            raise
        except Exception:
            raise Rejected(503, 'service_unavailable', 'Video analysis is temporarily unavailable. Try again later.') from None
        def checked(result):
            if selection is not None:
                from target_tracking import validate_acknowledgement
                from coaching import CoachingError
                try: validate_acknowledgement(result,selection)
                except CoachingError: raise Rejected(422,'invalid_target_result','The result does not match the selected player.') from None
            return result
        if existing is not None:
            return jsonify(checked(existing['result']))
        dispatched = False
        def reserve():
            nonlocal dispatched
            try:
                cached = ledger.reserve(uid, operation, digest, kind='pose' if mode == 'pose' else 'analysis')
            except Rejected:
                raise
            except Exception:
                raise Rejected(503, 'service_unavailable', 'Video analysis is temporarily unavailable. Try again later.') from None
            if cached is not None: raise CachedResult(cached['result'])
            dispatched = True
        try:
            with tempfile.TemporaryDirectory(prefix='analysis-') as directory:
                path = Path(directory) / 'recording.upload'
                path.write_bytes(payload)
                del payload
                if mode == 'pose': reserve()
                kwargs = {'before_dispatch': reserve} if mode == 'shot-review' else {}
                if selection: kwargs['selection'] = selection
                result = worker(mode, path, include_pose, limits.worker_seconds, **kwargs)
            if not dispatched:
                raise Rejected(502, 'provider_error', 'Video analysis did not confirm dispatch.')
            checked(result)
            ledger.complete(uid, operation, result)
            return jsonify(result)
        except CachedResult as cached:
            return jsonify(checked(cached.value))
        except Rejected as error:
            try:
                if dispatched: ledger.fail(uid, operation, error, uncertain=error.status >= 500)
            except Exception:
                pass  # Durable reservation remains; never dispatch it again.
            raise
        except Exception:
            raise Rejected(503, 'service_unavailable', 'This review could not finish. Retry this request shortly.') from None

    from account_app import blueprint
    if account_ledger is None and store is not None:
        from account_ledger import AccountLedger
        account_ledger = AccountLedger(store, os.environ.get("ANALYSIS_UNLIMITED_USER_ID") or None)
    app.register_blueprint(blueprint(account_ledger), url_prefix="/account")
    return app


def run_worker(mode, path, include_pose, timeout, selection=None, before_dispatch=None):
    result = path.with_name('result.json')
    command = [sys.executable, str(Path(__file__).with_name('worker.py')), mode, str(path), str(result)]
    if selection is not None:
        target=path.with_name('target.json'); target.write_text(json.dumps(selection,allow_nan=False)); command.extend(['--target',str(target)])
    if include_pose:
        command.append('--include-pose')
    try:
        returncode = run_gated_worker(command, timeout, before_dispatch) if before_dispatch else subprocess.run(command, timeout=timeout, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode
    except subprocess.TimeoutExpired:
        raise Rejected(504, 'analysis_timeout', 'Video analysis took too long. Retry this request shortly.') from None
    if returncode or not result.exists() or result.stat().st_size > 700000:
        raise Rejected(422, 'analysis_failed', 'This video could not be analyzed. Try a clearer clip.')
    value = json.loads(result.read_text())
    if not value.get('ok'):
        error = value.get('error', {})
        code = error.get('code', 'analysis_failed')
        status = 503 if code in {'provider_unavailable', 'ai_unconfigured', 'joint_view_unavailable'} else 502 if code.startswith('provider_') or code == 'invalid_provider_output' else 422
        raise Rejected(status, code, error.get('message', 'Try another recording.'))
    return value['analysis']
