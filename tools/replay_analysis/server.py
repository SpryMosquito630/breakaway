#!/usr/bin/env python3
"""Local-only dev video service. Never serves files or retains uploaded recordings."""
import argparse, email.policy, hashlib, hmac, json, os, secrets, socket, sqlite3, subprocess, sys, tempfile, threading, time
from email.parser import BytesParser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from detector import MODEL_SHA256
from coaching import CoachingError, configured, chat_configured, chat_provider, auth_config, context_value, history_value, authorize_attempt, respond as coach_respond
from coaching_worker import pose_available
from target_tracking import capabilities, validate_selection, source_hash, validate_acknowledgement
from food_image import food_context, MAX_PHOTO_BYTES
from shot_review import available as shot_review_available
from pairing import DevPairing, PairingError, PreviewInvite
from ai_quota import DailyQuota, DailyLimits, QuotaError, operation_id
from dispatch_gate import CachedResult, run_worker as run_gated_worker
from coaching import verified_user
from guardian_consent import authorize_chat, POLICY_VERSION as CONSENT_POLICY_VERSION

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = ROOT / 'work/replay-service'
MAX_BYTES = 50 * 1024 * 1024
UPLOAD_SECONDS = 30
ANALYSIS_SECONDS = 90
GATE = threading.Lock()

class ClientError(Exception):
    def __init__(self, status, code, message):
        self.status, self.code, self.message = status, code, message

def extract_video(body, content_type, destination):
    mime = content_type.split(';', 1)[0].strip().lower()
    if mime == 'multipart/form-data':
        parsed = BytesParser(policy=email.policy.default).parsebytes(
            b'Content-Type: ' + content_type.encode('ascii', errors='strict') + b'\r\nMIME-Version: 1.0\r\n\r\n' + body)
        if not parsed.is_multipart():
            raise ClientError(400, 'invalid_upload', 'The video upload was incomplete.')
        videos = [part for part in parsed.iter_parts() if part.get_param('name', header='content-disposition') == 'video']
        if len(videos) != 1:
            raise ClientError(400, 'invalid_upload', 'Upload one video in the video field.')
        payload = videos[0].get_payload(decode=True)
        if not isinstance(payload, bytes):
            raise ClientError(400, 'invalid_upload', 'The video upload was incomplete.')
    elif mime in {'video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm', 'application/octet-stream'}:
        payload = body
    else:
        raise ClientError(415, 'unsupported_type', 'Upload an MP4, MOV, or supported video file.')
    if not payload or len(payload) > MAX_BYTES:
        raise ClientError(413, 'upload_too_large', 'Choose a video smaller than 50 MB.')
    destination.write_bytes(payload)

class Service(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 8
    def __init__(self, address, token, model, temp_root, quota_path=None):
        self.token, self.model, self.temp_root = token, model, temp_root
        self.pairing = DevPairing() if os.environ.get('COACH_DEV_PAIRING') == '1' and os.environ.get('ALLOW_DEV_AI') == '1' and not auth_config() else None
        self.preview_invite = PreviewInvite.load(RUNTIME / 'coach-preview-grant.json') if self.pairing and os.environ.get('COACH_PREVIEW_INVITE_ENABLED') == '1' else None
        self.quota = DailyQuota(quota_path or Path(temp_root) / 'ai-usage.sqlite3', DailyLimits.environment(50 if auth_config() else 12))
        super().__init__(address, Handler)

class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def _cors(self):
        # No cookies or credentials; bearer value is explicitly supplied by the dev app.
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-User-Token, X-Coach-Pair, X-Request-ID, X-Include-Pose, X-Shot-Target, X-Shot-Review-Provider')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Cache-Control', 'no-store')
    def respond(self, status, value):
        if getattr(self, 'quota_subject', None) and isinstance(value, dict) and 'usage' not in value:
            try:
                value = {**value, 'usage': self.server.quota.usage(self.quota_subject, self.quota_scope)}
            except (sqlite3.Error, OSError):
                pass  # An unavailable store never becomes a guessed allowance.
        payload = json.dumps(value, allow_nan=False).encode()
        self.send_response(status); self._cors()
        self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(payload)))
        self.send_header('Connection', 'close'); self.end_headers(); self.wfile.write(payload); self.close_connection = True
    def error(self, status, code, message):
        self.respond(status, {'error': {'code': code, 'message': message}})
    def do_OPTIONS(self):
        self.respond(200, {'ok': True})
    def do_GET(self):
        if self.path == '/usage':
            try:
                self.verify_quota_identity()
                return self.respond(200, {'usage': self.server.quota.usage(self.quota_subject, self.quota_scope)})
            except (ClientError, QuotaError, CoachingError) as error:
                return self.error(getattr(error, 'status', 401 if error.code == 'auth_required' else 503), error.code, error.message)
            except sqlite3.Error:
                return self.error(503, 'quota_unavailable', 'AI usage could not be verified. Try again later.')
        if self.path != '/health':
            return self.error(404, 'not_found', 'This endpoint does not exist.')
        chat_available = chat_configured() and (bool(auth_config()) or self.server.pairing is not None)
        shot_available = shot_review_available() and (bool(auth_config()) or self.server.pairing is not None)
        self.respond(200, {**capabilities(), 'available': True, 'busy': GATE.locked(), 'aiAvailable': configured(), 'chatAvailable': chat_available, 'chatAuthentication': 'account' if chat_available and auth_config() else 'paired_development' if chat_available and self.server.pairing else None, 'chatMemoryAvailable': True, 'chatConsentPolicyVersion': CONSENT_POLICY_VERSION if auth_config() else None, 'chatGuardianConsent': 'declared-parent-account-v1' if auth_config() else None, 'chatInviteAvailable': bool(self.server.preview_invite and self.server.preview_invite.available), 'chatProvider': chat_provider(), 'chatDevAllowed': chat_available and not bool(auth_config()), 'chatPairRequired': chat_available and not bool(auth_config()), 'jointViewAvailable': pose_available(), 'shotReviewAvailable': shot_available, 'shotReviewProvider': chat_provider() if shot_available else None, 'processedOn': 'local_computer',
                           'limits': {'maxBytes': MAX_BYTES, 'maxSeconds': 30, 'sampleFps': 15},
                           'aiLimits': {'coachDaily': self.server.quota.limits.coach, 'analysisDaily': self.server.quota.limits.analysis,
                                        'sharedDaily': self.server.quota.limits.global_daily, 'resetTimezone': 'UTC',
                                        'scope': 'verified_account' if auth_config() else 'preview_service'},
                           'authentication': 'dev_session_token'})
    def verify_quota_identity(self):
        supplied = self.headers.get('Authorization', '')
        if not hmac.compare_digest(supplied.encode(), ('Bearer ' + self.server.token).encode()):
            raise ClientError(401, 'unauthorized', 'Reconnect to this computer before analyzing.')
        if auth_config():
            self.quota_subject = 'account:' + verified_user(self.headers.get('X-User-Token', ''))
            self.quota_scope = 'verified_account'
        else:
            credential = self.headers.get('X-Coach-Pair', '')
            if not (os.environ.get('ALLOW_DEV_AI') == '1' and
                    ((self.server.pairing and self.server.pairing.verify(credential)) or
                     (self.server.preview_invite and self.server.preview_invite.verify(credential)))):
                raise ClientError(401, 'pair_required', 'Pair your phone before sending to AI.')
            # All paired/invited preview devices share this server-owned subject.
            self.quota_subject, self.quota_scope = 'preview-service', 'preview_service'

    def quota_operation(self, kind, digest):
        operation = operation_id(self.headers.get('X-Request-ID'))
        quota, subject = self.server.quota, self.quota_subject
        cached = quota.lookup(subject, kind, operation, digest)
        if cached is not None:
            raise CachedResult(cached)
        def reserve():
            value = quota.reserve(subject, kind, operation, digest)
            if value is not None:
                raise CachedResult(value)
            reserve.dispatched = True
        reserve.dispatched = False
        return operation, reserve
    def read_body(self):
        max_bytes = min(MAX_BYTES, MAX_PHOTO_BYTES) if self.path == '/food' else MAX_BYTES
        if self.path == '/pair': max_bytes = 512
        if self.path == '/chat': max_bytes = 24000
        self.connection.settimeout(UPLOAD_SECONDS)
        start, chunks, size = time.monotonic(), [], 0
        transfer = self.headers.get('Transfer-Encoding', '').lower()
        if transfer and transfer != 'chunked':
            raise ClientError(400, 'invalid_upload', 'Unsupported upload encoding.')
        if transfer == 'chunked':
            while True:
                line = self.rfile.readline(128)
                try:
                    count = int(line.split(b';', 1)[0].strip(), 16)
                except ValueError:
                    raise ClientError(400, 'invalid_upload', 'The upload could not be read.')
                if count < 0 or count > max_bytes or size + count > max_bytes:
                    raise ClientError(413, 'upload_too_large', 'Choose a photo smaller than 5 MB.' if self.path == '/food' else 'Choose a video smaller than 50 MB.')
                if count == 0:
                    break
                part = self.rfile.read(count)
                if len(part) != count or self.rfile.read(2) != b'\r\n':
                    raise ClientError(400, 'invalid_upload', 'The video upload was incomplete.')
                chunks.append(part); size += len(part)
                if time.monotonic() - start > UPLOAD_SECONDS:
                    raise ClientError(408, 'upload_timeout', 'The upload took too long. Try a shorter video.')
        else:
            try:
                length = int(self.headers.get('Content-Length', '-1'))
            except ValueError:
                length = -1
            if length < 1:
                raise ClientError(411, 'length_required', 'A video upload is required.')
            if length > max_bytes:
                raise ClientError(413, 'upload_too_large', 'Choose a photo smaller than 5 MB.' if self.path == '/food' else 'Choose a video smaller than 50 MB.')
            while size < length:
                part = self.rfile.read(min(1024 * 1024, length - size))
                if not part:
                    raise ClientError(400, 'invalid_upload', 'The video upload was incomplete.')
                chunks.append(part); size += len(part)
                if time.monotonic() - start > UPLOAD_SECONDS:
                    raise ClientError(408, 'upload_timeout', 'The upload took too long. Try a shorter video.')
        return b''.join(chunks)
    def do_POST(self):
        if self.path not in {'/analyze', '/chat', '/coach', '/pose', '/food', '/pair', '/shot-review'}:
            return self.error(404, 'not_found', 'This endpoint does not exist.')
        supplied = self.headers.get('Authorization', '')
        if not hmac.compare_digest(supplied.encode('utf-8'), ('Bearer ' + self.server.token).encode('utf-8')):
            return self.error(401, 'unauthorized', 'Reconnect to this computer before analyzing.')
        if self.path == '/pair' and (auth_config() or self.server.pairing is None):
            return self.error(404, 'not_found', 'Phone pairing is not enabled.')
        # The development bundle bearer is public configuration. A separately
        # paired phone credential is required before reading a dev chat or quota.
        if self.path in {'/chat', '/shot-review', '/coach', '/food'} and not auth_config() and chat_provider() and os.environ.get('ALLOW_DEV_AI') == '1':
            credential = self.headers.get('X-Coach-Pair', '')
            if not ((self.server.pairing and self.server.pairing.verify(credential)) or (self.server.preview_invite and self.server.preview_invite.verify(credential))):
                return self.error(401, 'pair_required', 'Pair your phone before sending to AI. If pairing expired, ask for a fresh code from the computer.')
        if self.path == '/shot-review':
            expected_provider = self.headers.get('X-Shot-Review-Provider')
            provider = chat_provider()
            # Legacy clients disclosed Gemini and sent no provider header. They
            # must never silently send their frames to the new OpenAI adapter.
            if (provider == 'openai' or expected_provider is not None) and expected_provider != provider:
                return self.error(409, 'provider_changed', 'The technique feedback provider changed. Review video sharing again before retrying.')
        if not GATE.acquire(blocking=False):
            return self.error(409, 'busy', 'Another video is being analyzed. Try again shortly.')
        try:
            body = self.read_body()
            if self.path == '/pair':
                try:
                    value = json.loads(body)
                    code = value.get('code') if isinstance(value, dict) else None
                except (ValueError, TypeError):
                    code = None
                try:
                    self.respond(200, self.server.pairing.exchange(code))
                except PairingError as error:
                    self.error(401, 'pair_rejected', str(error))
                return
            if self.path == '/chat':
                if not chat_configured():
                    raise ClientError(503, 'ai_unconfigured', 'AI needs server credentials and account verification or a private paired session.')
                if len(body) > 24000: raise ClientError(413, 'context_too_large', 'Keep the message and context shorter.')
                try: request = json.loads(body)
                except ValueError: raise ClientError(400, 'invalid_request', 'Send a valid message.')
                if not isinstance(request, dict): raise ClientError(400, 'invalid_request', 'Send a valid message.')
                message = request.get('message')
                if not isinstance(message, str) or not 1 <= len(message.strip()) <= 1500: raise ClientError(400, 'invalid_message', 'Use a message of 1–1500 characters.')
                context = context_value(request.get('context', {}))
                history = history_value(request.get('history', []))
                self.verify_quota_identity()
                def check_consent():
                    return authorize_chat(request, context, self.headers.get('X-User-Token', ''), bool(auth_config()))
                grant = check_consent()
                digest = hashlib.sha256(json.dumps({'provider': chat_provider(), 'message': message, 'context': context, 'history': history, 'consentPolicyVersion': request.get('consentPolicyVersion'), 'includeSavedTraining': request.get('includeSavedTraining'), 'consentGrantId': grant}, sort_keys=True, allow_nan=False).encode()).hexdigest()
                operation, reserve_quota = self.quota_operation('coach', digest)
                def reserve():
                    check_consent()
                    reserve_quota()
                    reserve.dispatched = reserve_quota.dispatched
                reserve.dispatched = False
                value = coach_respond([{'type': 'input_text', 'text': message}], context, history=history, before_dispatch=reserve)
                if not reserve.dispatched:
                    raise ClientError(502, 'provider_error', 'Coach did not confirm AI dispatch.')
                check_consent()
                value = {**value, 'consentGrantId': grant}
                self.server.quota.complete(self.quota_subject, 'coach', operation, value)
                self.respond(200, value)
                return
            if self.path in {'/coach','/food'} and not configured():
                raise ClientError(503, 'ai_unconfigured', 'AI needs a server-side API key and explicitly selected model.')
            if self.path == '/shot-review' and not shot_review_available():
                raise ClientError(503, 'ai_unconfigured', 'Shot review needs server credentials and an explicitly selected vision-capable model.')
            if self.path == '/pose' and not pose_available():
                raise ClientError(503, 'joint_view_unavailable', 'Joint View needs its verified model and dependency on the analysis computer.')
            with tempfile.TemporaryDirectory(prefix='request-', dir=self.server.temp_root) as temp:
                temp = Path(temp); video, result = temp / 'recording.upload', temp / 'result.json'
                context = {}
                if self.path in {'/coach','/food'}:
                    content_type = self.headers.get('Content-Type', '')
                    parsed = BytesParser(policy=email.policy.default).parsebytes(b'Content-Type: ' + content_type.encode('ascii') + b'\r\nMIME-Version: 1.0\r\n\r\n' + body)
                    fields = [part for part in parsed.iter_parts() if part.get_param('name', header='content-disposition') == 'context'] if parsed.is_multipart() else []
                    if len(fields) > 1 or (self.path == '/coach' and len(fields) != 1): raise ClientError(400, 'invalid_context', 'Include one context field.')
                    raw_context = fields[0].get_payload(decode=True) if fields else b'{}'
                    if len(raw_context) > 16000: raise ClientError(413, 'context_too_large', 'Training context is too large.')
                    context = food_context(json.loads(raw_context)) if self.path == '/food' else context_value(json.loads(raw_context))
                if self.path == '/food':
                    photos = [part for part in parsed.iter_parts() if part.get_param('name', header='content-disposition') == 'photo'] if parsed.is_multipart() else []
                    if len(photos) != 1: raise ClientError(400, 'invalid_photo', 'Upload one photo in the photo field.')
                    photo = photos[0].get_payload(decode=True)
                    if not isinstance(photo,bytes) or not photo or len(photo)>MAX_PHOTO_BYTES: raise ClientError(413, 'invalid_photo', 'Choose a photo smaller than 5 MB.')
                    video.write_bytes(photo)
                else: extract_video(body, self.headers.get('Content-Type', ''), video)
                target_raw=self.headers.get('X-Shot-Target')
                target_path=None; selection=None
                if target_raw is not None:
                    if self.path not in {'/pose','/shot-review'} or len(target_raw)>1024: raise ClientError(400,'invalid_target','Invalid target selection.')
                    try: selection=validate_selection(json.loads(target_raw),source_hash(video))
                    except (ValueError,CoachingError): raise ClientError(400,'invalid_target','The selection does not match this video.')
                    target_path=temp/'target.json'; target_path.write_text(json.dumps(selection,allow_nan=False))
                del body
                kind = 'analysis' if self.path in {'/coach', '/shot-review'} else 'legacy'
                if self.path in {'/coach', '/shot-review', '/food'}:
                    self.verify_quota_identity()
                    digest = hashlib.sha256(self.path.encode() + b'\0' + (chat_provider() or '').encode() + b'\0' + video.read_bytes() + b'\0' + json.dumps(context, sort_keys=True).encode() + b'\0' + (target_raw or '').encode() + b'\0' + str(self.headers.get('X-Include-Pose') == '1').encode()).hexdigest()
                    operation, reserve = self.quota_operation(kind, digest)
                try:
                    # Legacy food still has its conservative original session guard.
                    if self.path == '/food': authorize_attempt(self.headers.get('X-User-Token', ''))
                    if self.path in {'/coach', '/pose','/food', '/shot-review'}:
                        context_path = temp / 'context.json'; context_path.write_text(json.dumps(context))
                        command = [sys.executable, str(Path(__file__).with_name('coaching_worker.py')), self.path[1:], str(video), str(result), '--context', str(context_path)]
                    else:
                        command = [sys.executable, str(Path(__file__).with_name('worker.py')), str(video), str(result), '--model', str(self.server.model)]
                    if target_path: command.extend(['--target',str(target_path)])
                    if self.path == '/shot-review' and self.headers.get('X-Include-Pose') == '1': command.append('--include-pose')
                    if self.path in {'/coach', '/food', '/shot-review'}:
                        returncode = run_gated_worker(command, ANALYSIS_SECONDS, reserve)
                    else:
                        returncode = subprocess.run(command, timeout=ANALYSIS_SECONDS, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False).returncode
                except subprocess.TimeoutExpired:
                    raise ClientError(504, 'analysis_timeout', 'Analysis took too long. Try a shorter clip.')
                if returncode or not result.exists() or result.stat().st_size > 2 * 1024 * 1024:
                    raise ClientError(422, 'analysis_failed', 'This recording could not be analyzed. Try another clip.')
                response = json.loads(result.read_text())
                if not response.get('ok'):
                    self.respond(422, {'error': response['error']})
                else:
                    value = validate_acknowledgement(response['analysis'],selection)
                    if self.path in {'/coach', '/food', '/shot-review'}:
                        if not reserve.dispatched:
                            raise ClientError(502, 'provider_error', 'Video analysis did not confirm AI dispatch.')
                        self.server.quota.complete(self.quota_subject, kind, operation, value)
                    self.respond(200, value)
        except CachedResult as cached:
            if self.path == '/chat':
                try: check_consent()
                except CoachingError as error:
                    self.error(503 if error.code == 'consent_unavailable' else 403, error.code, error.message)
                    return
            self.respond(200, cached.value)
        except QuotaError as error:
            self.error(error.status, error.code, error.message)
        except sqlite3.Error:
            self.error(503, 'quota_unavailable', 'AI usage could not be verified. Try again later.')
        except CoachingError as error:
            self.error(403 if error.code in {'age_restricted', 'consent_required', 'consent_scope'} else 503 if error.code == 'consent_unavailable' else 400 if error.code in {'invalid_history', 'invalid_context'} else 401 if error.code == 'auth_required' else 429 if error.code == 'ai_quota' else 503 if error.code in {'ai_unconfigured','auth_unconfigured','auth_unavailable'} else 502, error.code, error.message)
        except ClientError as error:
            self.error(error.status, error.code, error.message)
        except (TimeoutError, socket.timeout):
            self.error(408, 'upload_timeout', 'The upload took too long. Try a shorter video.')
        except (ConnectionError, BrokenPipeError):
            pass
        except Exception:
            self.error(400, 'invalid_upload', 'The video upload could not be processed.')
        finally:
            GATE.release()
    def log_message(self, fmt, *args):
        # Status only. No filenames, tokens, coordinates or source-video bytes in logs.
        print(f'analysis-service {self.command} {args[1] if len(args) > 1 else "request"}', flush=True)

def main():
    p = argparse.ArgumentParser(); p.add_argument('--port', type=int, default=8767)
    p.add_argument('--model', type=Path, default=RUNTIME / 'yolox_nano.onnx'); args = p.parse_args()
    if not args.model.exists() or hashlib.sha256(args.model.read_bytes()).hexdigest() != MODEL_SHA256:
        raise SystemExit('Model missing or checksum mismatch. Run tools/replay_analysis/bootstrap.py first.')
    RUNTIME.mkdir(parents=True, exist_ok=True)
    token = secrets.token_urlsafe(32)
    runtime = RUNTIME / 'runtime.json'
    with tempfile.TemporaryDirectory(prefix='uploads-', dir=RUNTIME) as temp:
        # Bind before publishing a session so a second instance cannot replace
        # the active server's token when this port is already occupied.
        server = Service(('127.0.0.1', args.port), token, args.model.resolve(), temp, quota_path=RUNTIME / 'ai-usage.sqlite3')
        if server.pairing: server.pairing.write_owner_code(RUNTIME / 'coach-pairing.json')
        fd = os.open(runtime, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, 'w') as config:
            json.dump({'token': token, 'port': args.port, 'startedAt': time.time()}, config)
        os.chmod(runtime, 0o600)
        print(f'Local analysis ready at 127.0.0.1:{args.port}; session config saved in ignored work/replay-service/runtime.json (token hidden).', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            server.server_close()
            if runtime.exists():
                try:
                    if json.loads(runtime.read_text()).get('token') == token:
                        runtime.unlink()
                except (ValueError, OSError):
                    pass

if __name__ == '__main__': main()
