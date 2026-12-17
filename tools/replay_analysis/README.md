# Breakaway local video-analysis development service

### Player shot Joint View

For a ready local Python environment and verified models, run both the engine and
Expo with one command (preserve the port and LAN/tunnel mode of your preview):

```sh
npm run start:analysis -- --go --lan --port 8087
```

This launcher verifies the engine's live JSON health and pose capability, then
injects its current session token into Expo without printing it. It enables only
the local pose proxy and disables hosted analysis, hosted Coach, remote Coach and
developer routes. Server provider credentials are removed from the child process
environment; no coaching env file is read. A custom Python can be selected with
`BREAKAWAY_ANALYSIS_PYTHON=/absolute/path/to/python`. Otherwise it checks
`work/replay-service/.venv/bin/python` and the existing
`work/analysis-prototype/.venv313/bin/python` environment. Install both
`requirements.txt` and `requirements-joints.txt`, run `bootstrap.py` and
`bootstrap_pose.py` before first use. Dependencies/models are never installed or
downloaded automatically by the launcher.

Ctrl+C stops its Expo and any engine it started. An already healthy local engine
is reused and left running. Other Expo ports and services are untouched. If the
Mac changes Wi-Fi, reopen the fresh Expo address; the analysis URL follows the
current Metro host. An old runtime file alone is insufficient: a live ready
engine is required. Restart this command after restarting a reused engine, because
the session token rotates.

This mode returns estimated body joints only. Technique AI remains unavailable
and shot speed requires manual measurement. Saving and replaying a video do not
depend on the engine. `npm start` starts Expo without this analysis setup.

Verify launcher readiness and the restricted proxy with
`node --test tools/replay_analysis/test_start_analysis.cjs tools/replay_analysis/test_proxy.cjs`.

For a private **OpenAI Coach + technique feedback + body tracking** session, use
`npm run start:coach -- --go --lan --port 8087` after configuring the ignored
server-only OpenAI key/model and explicit paired-development flags. See
[Coach setup](../../docs/coach-chat.md#start-private-openai-coach-with-body-tracking).
The command does not replace an active analysis-only session. It requires a
coordinated stop of that session first, and keeps provider credentials out of
Expo. Gemini is excluded from this combined Breakaway launch path.

Technique feedback uses the same server-only `OPENAI_API_KEY` and `OPENAI_MODEL`
as Coach. The configured model must support image inputs and strict structured
outputs; the setup helper's `gpt-6-luna` supports both. The launcher requires live
OpenAI technique and pose capabilities before starting Expo. Missing credentials,
account verification, or explicit paired-development opt-ins leave AI unavailable;
the launcher never enables the legacy Gemini settings as a fallback.

`POST /shot-review` samples up to 40 JPEG frames locally at up to 5 fps, downsizes
them to at most 640 pixels on the longest edge, and sends only those still images
and timestamps to OpenAI's Responses API. It sends no audio, complete source
video, player profile, or Coach conversation. The request uses `store:false`, a
strict JSON schema, 3,500 output tokens, a 55-second HTTP timeout and the existing
90-second isolated media-worker deadline. There are no automatic provider retries
or provider fallbacks. Client cancellation stops waiting/uploading; a dispatched
bounded worker may finish before temporary-file cleanup. `store:false` is not a
claim of zero provider retention.

The same subjective rubric and server validation apply to OpenAI and legacy
Gemini results: visible body control, striking action and follow-through require
actual sampled timestamps. Missing phases or uncertain evidence withhold all
scores and the improvement rather than fabricating corrections. Results identify
their actual `source`. Health publishes `shotReviewProvider:"openai"|"gemini"|null`
alongside `shotReviewAvailable`; unavailable review always has a null provider.
New clients send the disclosed provider in `X-Shot-Review-Provider`; a mismatch
returns 409 `provider_changed` before reading the upload or reserving AI quota.
OpenAI requires the explicit `openai` header value, so older clients that disclosed
Gemini cannot silently upload to OpenAI. Legacy Gemini clients may omit the header.
The public session bearer alone never grants
paid AI access: verified account authentication or a separately paired private
phone is still required.

The OpenAI adapter follows the official [image-input guide](https://developers.openai.com/api/docs/guides/images-vision?api-mode=responses),
[structured-output guide](https://developers.openai.com/api/docs/guides/structured-outputs)
and [Responses reference](https://developers.openai.com/api/reference/resources/responses/methods/create).
Verify without live API requests using
`python -m unittest test_openai_shot_review test_shot_review test_target_tracking`
from this directory with the configured analysis interpreter. These are synthetic
media and mocked-provider contracts; they do not establish live model access or
coaching accuracy.

To enter an OpenAI key locally without putting it in a chat or shell history, run
`python3 tools/replay_analysis/setup-openai-coach.py` and open its printed
`http://127.0.0.1:…/setup` address **on this Mac**. The password form has no
external resources or provider requests. It updates only `OPENAI_API_KEY` and
`OPENAI_MODEL` in the ignored `work/replay-service/coach.env.local`, with file mode
`600`, preserving other provider and account-verification settings. It selects
[`gpt-6-luna`](https://developers.openai.com/api/docs/models/gpt-6-luna),
which supports Responses and structured output. The one-use setup server closes
after saving or 20 minutes. It does not start or restart Coach or Expo.
API usage is billed separately from ChatGPT; check the key's organization and
available credits in the [OpenAI quickstart](https://developers.openai.com/api/docs/quickstart).
The combined launcher accepts verified account authentication when configured;
otherwise its explicit development mode requires phone pairing.

The separate-process instructions below are useful when managing the engine
manually.

The player-facing shot screen can enable **only** local body-joint estimation with
`EXPO_PUBLIC_SHOT_POSE_ANALYSIS=true` while keeping
`EXPO_PUBLIC_DEVELOPER_FEATURES=false`. In this mode Metro exposes only
`/api/replay/health` and `/api/replay/pose`; other analysis routes return 404.
This does not enable OpenAI or expose the developer screens. Start the Python
service first, then restart Expo through `start-expo.cjs` so its session token
is injected without being printed:

```sh
EXPO_PUBLIC_SHOT_POSE_ANALYSIS=true EXPO_PUBLIC_DEVELOPER_FEATURES=false node tools/replay_analysis/start-expo.cjs --tunnel --port 8082
```

Preserve the current tunnel/port configuration when restarting an existing
session. `node --test tools/replay_analysis/test_proxy.cjs` checks this restricted
route boundary. Joint View estimates visible landmarks; it does not judge shot
technique or measure ball speed.

The app sends a selected recording only after **Analyze**. It is processed on this computer using the pinned official YOLOX Nano ONNX model. Ball tracking and Joint View do not send recordings to an AI API. The separately opted-in AI feedback action sends up to eight reduced-size frames to OpenAI only when explicitly configured. The phone reaches this computer through the existing Expo HTTPS development tunnel, so the upload necessarily travels through that tunnel provider. This is a development prototype, not production hosting or production authentication.

The service returns automatic **ball tracking only**: source dimensions/timestamps, normalized ball centers, optional marker radius, uncalibrated detector scores and normalized image movement. It does not infer body feints, cuts, technique advice, skill phases, physical speed or player ratings. Authored demo notes in the sample replay stay separate from a new recording's results.

## Start

Use Python3.13 and Node, from the repository root:

```sh
python3.13 -m venv work/replay-service/.venv
work/replay-service/.venv/bin/pip install --only-binary=:all: -r tools/replay_analysis/requirements.txt
work/replay-service/.venv/bin/python tools/replay_analysis/bootstrap.py
work/replay-service/.venv/bin/python tools/replay_analysis/server.py
```

In a second terminal:

```sh
node tools/replay_analysis/start-expo.cjs --tunnel --port 8081
```

`bootstrap.py` downloads the ONNX graph only from the official Megvii YOLOX release and verifies SHA256 `c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d`. Upstream Apache2.0 license is included. No executable pickle/PyTorch checkpoint is loaded. The detector follows upstream BGR416×416, top-left padding114 and0–255 preprocessing, objectness×COCO sports-ball(class32), threshold0.25, class NMS0.45. Model input uses the recording's original pixels; it does not follow a green ad overlay or reuse sample coordinates.

The server binds **127.0.0.1:8767 only**. Metro's `server.enhanceMiddleware` proxies only `/api/replay/health`, `/api/replay/analyze`, `/api/replay/chat`, `/api/replay/coach`, `/api/replay/pose` and `/api/replay/food` to that port, preserving its existing bundle middleware. No recording/result directory is served. The app derives the Metro host and can use the same HTTPS address as Expo Go, including on cellular. A Metro restart is required after first adding this config. `start-expo.cjs` reads ignored `work/replay-service/runtime.json` and sets `EXPO_PUBLIC_ANALYSIS_TOKEN` without printing it. Restart Expo after restarting the Python service, because a fresh service session rotates that token. Token/config/model/temp files are ignored by git under `work/`.

The session bearer is deliberately not production authentication: any public development app bundle can contain client configuration. Never expose this as an unrestricted public paid service. Bounds and serialization remain enforced independently of the token. No unrelated secret/environment file is read.

## API

`GET /api/replay/health` needs no token. It returns `{available:true,busy:false,processedOn:"local_computer",limits:{maxBytes:52428800,maxSeconds:30,sampleFps:15}}`. It never returns a token or filesystem path. An unavailable local service returns503/`available:false` through Metro.

`POST /api/replay/analyze` requires `Authorization: Bearer <current session token>`. Accept either multipart field **video** (one file) or a raw body with video/mp4,video/quicktime,video/x-m4v,video/webm,application/octet-stream. Filenames and declared MIME do not establish that it is a video: OpenCV must decode it. Multipart and chunked transfer are supported. Content-Length and actual incoming bytes are both bounded.

Success example:

```json
{
  "version": 1,
  "width": 1920,
  "height": 1080,
  "fps": 24,
  "sampleFps": 12,
  "duration": 7,
  "frames": [
    {"time":0,"x":0.464,"y":0.744,"radius":0.058,"trackId":1,"confidence":0.92},
    {"time":0.083333,"x":null,"y":null,"radius":null,"trackId":null,"confidence":null}
  ],
  "motion": [null,null],
  "status": "tracked",
  "model": "YOLOX Nano · COCO sports ball",
  "acceptedFrames": 82,
  "totalFrames": 84,
  "coordinateSpace": "normalized",
  "radiusUnit": "source_width",
  "semantics": "ball_tracking_only",
  "processedOn": "local_computer"
}
```

The abbreviated frame list illustrates the schema only. `fps` is source metadata; **do not index `frames` by source fps**. Seek by each returned source `time`. `sampleFps` is at most15 and may be12 for24fps input. Every sampled time has an entry; missing detections have explicit nulls. Radius is normalized to source width, not height. Returned width/height come from the decoded first frame, after explicitly enabling OpenCV's automatic orientation transform; subsequent dimensions must match. A track resets after a gap or a large image-space jump. No coordinates are interpolated.

`motion` aligns with frames. It is adjacent accepted normalized-image center displacement divided by the maximum displacement within this recording, with nulls across missing frames/new IDs. Camera movement is included. It is not physical speed. Detector confidence is not a calibrated correctness percentage. Coverage is not accuracy.

Statuses: `tracked` if at least3 sampled frames were accepted, `insufficient_tracking` for1–2, `no_ball_detected` for0. All are actual results, not fallback sample analysis. Errors use `{error:{code,message}}`:401 invalid session,409 busy,413 size,422 invalid/unsupported decoded video,504 analysis timeout; other upload errors400/408/411/415. Show `error.message` in the app.

## Bounds and recording cleanup

- Maximum50MiB entire HTTP body,30seconds (0.05s rounding tolerance),4096×2160 pixel count,240fps,7200 decoded source frames, at most15 sampled frames/s.
- One upload/analysis at a time. Another request gets409 immediately. Upload deadline30s, socket read timeout30s, worker wall timeout90s; the process is killed on timeout.
- Ball tracking decodes/releases one source frame at a time. Joint/AI review retains at most 150 reduced-size (longest side 640px) sampled frames in bounded worker memory. ONNX tensors and output samples are bounded. Multipart request parsing can use approximately a few body-sized memory copies (bounded by50MiB); this is not a hardened multi-tenant parser.
- Each authorized request uses a random temporary directory. Source bytes and result file are removed on success, invalid input, timeout or disconnected-response cleanup. No input video or coordinates are logged, and no uploaded original is returned by this server. The app retains its original local URI for replay.
- Normal shutdown removes the empty upload root and runtime session. An abrupt OS/process kill can prevent Python cleanup; inspect/remove orphaned `work/replay-service/uploads-*` before sharing or handing off the machine. These paths are never exposed through HTTP.

## Verify

Use an explicitly chosen public/consented local fixture; tests never discover recordings:

```sh
work/replay-service/.venv/bin/python tools/replay_analysis/test_service.py --fixture /absolute/path/to/clean-test.mp4 --model work/replay-service/yolox_nano.onnx
```

The suite exercises a real model+multipart upload, timed gap schema, invalid bytes, invalid multipart, auth, oversized request header, black/chunked video, busy rejection, unserved paths and temporary-file cleanup. A clean7s/24fps stock fixture yielded82/84 sampled accepted frames at12fps. This is one fixture's coverage, not general accuracy. The suite also generated a genuine90°MOV display-matrix fixture: raw1920×1080 became decoded1080×1920 after explicitly enabling orientation-auto. This verifies geometry handling on this backend, not all camera/device formats or portrait detector accuracy. Stream-size enforcement and worker-timeout paths also verify temporary cleanup.


## Training guide, optional AI feedback and experimental Joint View

`CoachAI` first offers **Local guide**, a deterministic device-only summary of the actual plan, saved practice and self-reported tests. It is not an AI response. **Send to AI** explicitly shares bounded message/context. `VideoFeedback` explicitly asks **Get AI feedback** before sending frames. Neither operation runs automatically after ball tracking or selection. AI text never changes OVR or test scores. Saved feedback stores text only on the device (20 notes max), not a permanent video copy. Timestamp buttons seek only observations from the currently selected clip; old notes are labeled as unlinked text.

AI is **unavailable by default**. Server-only environment variables `OPENAI_API_KEY` and `OPENAI_MODEL` are required; choose a model supporting Responses vision and strict structured outputs. There is no guessed/default model. Configure `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (or corresponding `EXPO_PUBLIC_` values on the server) for authenticated use. The client sends its signed-in session JWT in `X-User-Token` only for an explicit AI request; the server verifies it with Supabase `/auth/v1/user` before any provider request. Missing/expired JWTs are rejected. Auth configuration always takes precedence over development opt-in. The daily policy below enforces independent durable Coach/video allowances, with a shared safety guard. Without auth configuration, `ALLOW_DEV_AI=1` enables the private paired development path; all paired devices share its service quota. Do not expose unpaired development access on a public/shared deployment. Accountless text chat additionally requires `COACH_DEV_PAIRING=1` and a separately paired phone credential; see [private cellular pairing](../../docs/coach-chat.md#private-cellular-debug-pairing). The bundled session bearer alone cannot authorize accountless chat. No key belongs in any `EXPO_PUBLIC_*` variable. The session bearer is only development friction.

`GET /health` adds `aiAvailable` (provider/auth configuration) and `jointViewAvailable` (installed dependency + verified model). No secret is returned. Capability discovery stays available when an allowance is exhausted; only the server's authenticated usage response determines remaining allowance.

### Daily Coach and AI video policy (December 12, 2026)

**Selected per-player mode:** Coach and AI review use the same verified player account as Breakaway's social account connection. Set server `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` to that player-account project's public configuration, with `ALLOW_DEV_AI=0`, `COACH_DEV_PAIRING=0`, and `COACH_PREVIEW_INVITE_ENABLED=0`. This does not require or create a separate AI login. Confirm account authentication is healthy before activation; project startup or TLS/Auth outages must remain unavailable rather than switching to private pairing. Omit `AI_GLOBAL_DAILY_LIMIT` to retain account mode's existing50/day shared ceiling, or explicitly retain a lower approved ceiling.

Every paid request and usage lookup sends the player's access token in `X-User-Token`. The server performs an authoritative HTTPS `GET /auth/v1/user`; the returned user must have a valid canonical UUID, `is_anonymous:false` and a nonempty `email_confirmed_at`. It ignores caller-supplied user IDs and user-editable metadata. Phone, tablet, refreshed sessions and relaunches for the same account share the UUID's10 Coach/2 AI-review UTC-day counters; different verified accounts have separate counters. Existing preview-service usage is retained, not assigned to an arbitrary player. The shared safety counter also remains intact. Account mode never accepts an owner invite or phone-pair credential as a replacement for a missing/expired player token. Invalid/expired credentials return401; Auth outages return503 `auth_unavailable` before any AI debit or provider dispatch.

This uses the remote verification recommended by [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser), rather than treating locally stored session contents as authorization. The [Supabase changelog](https://supabase.com/changelog.md) and current session documentation were checked for this implementation; modern HTTPS verification remains enabled. Offline account tests use a synthetic Auth endpoint transport, mocked inference and temporary ledgers: `PYTHONDONTWRITEBYTECODE=1 work/analysis-prototype/.venv313/bin/python -m unittest discover -s tools/replay_analysis -p test_account_quota.py`.

The current policy supersedes the earlier shared five-attempt preview limit described above: **10 Coach messages and 2 AI video analyses per UTC day**, reserved independently immediately before a provider connection. Saved replay viewing and local pose tracking use no AI allowance. A video review with bundled pose or a pose fallback consumes one AI analysis. Legacy `/coach` video requests share the analysis allowance; unused legacy `/food` retains its five-attempt session guard and also consumes the shared overall safety guard.

Paired/invited private-preview devices share one `preview_service` subject, **not a verified player account**. When account authentication is configured, the server verifies the JWT and keys usage to its account UID (`verified_account`); missing or expired tokens never fall back to preview mode. No client-supplied user ID authorizes usage. Preview has a 12-dispatch shared daily safety cap; verified-account mode retains a 50-dispatch shared cap. Configure `COACH_USER_DAILY_LIMIT` (1–10), `ANALYSIS_USER_DAILY_LIMIT` (1–2), and optionally a lower `AI_GLOBAL_DAILY_LIMIT`; no setting may exceed the identity mode's reviewed overall ceiling.

For a server-owner account exception, set server-only `ANALYSIS_UNLIMITED_USER_ID` to exactly one canonical Supabase Auth UUID in the ignored coaching env file, then restart the analysis service through its normal launcher. Confirm the intended verified account before configuring it; never infer its UUID from a profile, metadata or caller-supplied ID. An empty/unset value preserves the standard policy; invalid values stop startup. The exception removes only that verified account's personal daily **analysis** cap. Other accounts and paired preview devices retain two analyses; Coach remains ten. Every dispatch still increments durable usage and the shared safety counter, which can stop even the exempt account (50/day in verified-account mode, or an explicitly configured lower cap). No authentication, consent, request, size, concurrency or provider safeguards change. The setting is loaded at startup; source changes alone do not activate it, and existing counters are never reset.

Authenticated usage for the exempt account reports `analysis:{limit:null,used:<count>,remaining:null,unlimited:true}`; the shared safety allowance stays numeric. Current clients show “Unlimited analyses” alongside the remaining shared allowance. Older clients safely ignore unsupported metadata. `/health` continues to advertise the ordinary default limits and never exposes the exception's account UUID. This exception applies to the main Supabase-authenticated replay service, not the separate Firebase hosted backend.

The main server stores counts and request tombstones in ignored `work/replay-service/ai-usage.sqlite3`, mode0600 with rollback journals. Counters survive restarts; the first activation of this new ledger is a policy cutover and does not rewrite legacy process counters. UTC calendar dates determine reset, independently of process startup. SQLite transactions serialize concurrent reservations. Do not delete/reset the owner ledger for testing: offline tests use temporary directories exclusively.

Paid routes require a UUIDv4 `X-Request-ID`. Retries reuse that ID and the original payload. A completed matching request returns its cached result for24hours without redispatch/debit; changed payloads conflict. Unknown/disconnected/failed work after reservation keeps its slot and can never dispatch again under the same ID. Auth, malformed context, decode, and target-association failures before provider readiness consume no AI slot. Parent/worker readiness and permission are bounded by the existing worker timeout. Cache bodies are cleared after expiration during bounded startup/reservation cleanup; request tombstones and old daily counters are kept for7days, covering the48-hour retry window. Cleanup is opportunistic, not a promise of immediate timed deletion.

Authenticated successes and errors add `usage: {scope,resetAt,coach:{limit,used,remaining},analysis:{limit,used,remaining},sharedSafety:{limit,used,remaining}}`; `GET /usage` returns the same metadata using the existing bearer plus pair/account headers. Unauthenticated or storage-unavailable responses do not invent remaining counts. Public health exposes only policy `aiLimits`, never usage for an unverified caller. The Metro proxy forwards these routes and `X-Request-ID` only when Coach or review features are enabled. Optional `context.catalogScope` accepts only `authored-only`, explicitly telling Coach that custom/edited drill details were withheld.

Offline verification: `PYTHONDONTWRITEBYTECODE=1 work/analysis-prototype/.venv313/bin/python -m unittest discover -s tools/replay_analysis -p test_ai_quota.py`; existing coaching, pairing, startup, and proxy suites also cover their integration boundaries. These tests make zero paid provider requests.

- `POST /chat`: JSON `{message,context}` where message is 1–1500 characters, context ≤16000 serialized characters, allowedDrillIds ≤100 strings. Returns `{reply,drillIds,source:"openai"}`. No conversation memory is sent automatically.
- `POST /coach`: multipart `video` plus `context` JSON. Worker decodes upright footage with the same source limits, samples up to eight JPEG frames ≤640px on the longest side, and calls Responses with timestamped `input_image` content. Returns `{summary,limitations,observations:[{timestampSeconds,observation,uncertainty,drillId}],source:"openai"}`. At most six observations; timestamps and drill IDs are validated. This is sparse visual feedback, not continuous action recognition. Instructions require uncertainty and no technical correction when evidence is insufficient. Audio is not sent.
- `POST /pose`: multipart `video`. Local MediaPipe Pose Landmarker lite returns source dimensions, sampled timestamps (≤5fps), 33 normalized estimated joints or nulls per sample, visibility gate fraction and explicit limitations. Joints outside frame or with visibility/presence below0.7 are null. The whole-body gate requires face, shoulders, hips, knees, ankles and feet on ≥70% of sampled frames. This is a visibility heuristic, not validated technique, rep counting or medical analysis. Overlay disappears over gaps.

All four added routes require the current development bearer; AI routes additionally require a verified account JWT when auth is configured and share the serialized request gate. Worker timeout90s; provider timeout55s; strict structured output token budget1800; `store:false`; refusals/incomplete/error/invalid outputs return errors instead of demo feedback. Server request directories and sampled images (memory only) are deleted/released after completion. `store:false` does not constitute a claim about provider retention policies.

Official implementation references: [Responses structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses), [vision image input](https://developers.openai.com/api/docs/guides/images-vision), [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/python). Pose model: official Google artifact `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task`, SHA256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`; Apache2.0 license in `POSE-MODEL-LICENSE.txt`. Optional dependency pinned in `requirements-joints.txt`; run `bootstrap_pose.py` to verify/download the model. Current default model path is ignored `work/analysis-prototype/pose_landmarker_lite.task`.

Verification: `python tools/replay_analysis/test_coaching.py` uses mocked Responses transport (zero paid requests) to check strict request shape, no-provider-call unconfigured state, refusal handling, bounds/drill allowlist, verified-auth success/expired-token/verification-timeout paths, per-user quota, actual local decoding and missing pose model; existing eight service tests still pass. Actual MediaPipe processed the explicit public full-body fixture Pexels13189490 (93 sampled frames from18.45s portrait720×1280); this proves the integration can return landmarks, **not coaching accuracy**. Live OpenAI/model/account behavior remains unverified until authorized server credentials are configured. Real-device camera/codec and overlay alignment still require device QA.


### Explicit AI meal-photo estimate

`POST /api/replay/food` accepts exactly one multipart **photo** field and optional **context** JSON `{portionGrams?:number}` (1–5000g). Entire request limit5MiB, JPEG/PNG only, source16MP maximum. The timeout-isolated worker reads image dimensions before decode, honors EXIF orientation, scales to640px longest side, and copies pixels into a new RGB JPEG with no EXIF before sending that image to OpenAI. Source bytes and temporary outputs are deleted at request end. This endpoint shares verified account authentication and total AI quota with chat/video; it cannot run by selection alone.

Returns `{name,calories,protein,carbs,fat,notes,source:"openai",approximate:true,editable:true}`. Calories are kcal and macros grams for the supplied/assumed photographed portion. Every numeric value can be null for insufficient evidence, and non-null values are bounded0–10000. Notes describe uncertainty, portion assumptions and hidden ingredients. No targets, diagnoses, allergy assurances or confidence percentages are returned. The UI must let the user edit and explicitly save a meal after review; the endpoint itself does not save food logs. Live estimates remain unverified without credentials. The typed client helper `estimateFoodPhoto` obtains only the signed-in user's session at explicit request time.

Eleven coaching contract tests now also verify image rotation/640px reduction/EXIF removal, null/invalid nutrient handling, a mocked strict image-provider response, authenticated quotas and missing credentials; no live provider requests are made.

Private paired-phone Coach testing uses the bounded `/pair` exchange described in [Coach setup](../../docs/coach-chat.md#private-cellular-debug-pairing). It does not enable video/food AI or other developer routes. Pairing is disabled by default and unavailable when account authentication is configured.

### Online Coach declared guardian gate (prepared database dependency)

`/chat` now requires `eligibility: {ageBand}`, `consentPolicyVersion: "openai-coach-saved-training-2026-12-v2"`, and an explicit boolean `includeSavedTraining`. Confirmed account users must first register the same sticky age band through the prepared consent RPCs. Teens additionally need an exact current `consentGrantId` from an explicit on-device parent/guardian declaration; the service never creates permission from `/chat` fields, local storage or editable Auth metadata. This is a declared guardian flow, not independent parent identity/relationship verification. Missing consent RPCs or status outages fail closed. Adult account users also need the prepared schema and age registration; old callers without these fields must update before using online Coach.

The server reads fresh account-bound status with the user's bearer and publishable key before cache lookup, immediately before quota reservation/provider dispatch, after the provider returns, and again before returning a cached reply. Redirects from the consent endpoint are rejected. Policy, actual saved context and requested sharing scope must agree; questions-only requests cannot contain `currentPlan`, `sessionHistory`, or `selfReportedTests`. Grant ID is part of the cache digest, preventing a new declaration from retrieving a response authorized under an old grant. Revoked in-flight replies are discarded and never completed into cache; a provider request already dispatched still consumes its quota. Revocation cannot retract bytes already dispatched to a provider, and the last permission check and network send are separate operations.

Private paired development and preview invites require an explicit adult age band and the same policy/sharing fields. They cannot authorize teens using a local declaration or an account grant without account authentication. Under-13 and unknown ages are denied. The existing daily limits remain ten Coach messages and two analyses per account/preview subject.

Offline checks use synthetic Auth/consent/provider transports, temporary quota stores and local HTTP servers only: `PYTHONDONTWRITEBYTECODE=1 work/analysis-prototype/.venv313/bin/python -m unittest discover -s tools/replay_analysis -p test_guardian_consent.py`. Tests cover scope denial, metadata/age-policy bypass attempts, missing deployment/outages, stale grant IDs, revocation before dispatch/after results/during cached return, and redirect rejection. Database preparation and deployment inventory are described in `supabase/README.md`.
