# Hosted Coach and video analysis

This dedicated production API replaces laptop pairing with Firebase identity. It exposes a separate bounded `/chat` route and does not expose development food, pairing or invite routes. Provider credentials are supplied through a pinned Secret Manager version, never through Expo public variables. The runtime uses its Cloud Run service identity for Firebase Admin and Firestore.

**Current hosted Coach status: disabled; OpenAI setup prepared locally for cost review before billing or activation.** Canonical revision `breakaway-analysis-00006-h8w` remains paused with `HOSTED_CHAT_READY=false`; no cloud change, API-key creation, billing activation or OpenAI inference was performed for this preparation. The older Gemini implementation passed controlled technical tests but was disabled because [Gemini API Additional Terms](https://aistudio.google.com/docs/terms) restrict clients likely accessed by under-18s. Those historical tests are not OpenAI quality/latency evidence. Existing media runtime/settings remain unchanged.

The media deployment is **not ready for users** until Firebase registration, native App Attest configuration, privacy disclosure, a signed app build and device verification are complete. `HOSTED_AUTH_READY` defaults false. In that state health reports `available:false`, `authReady:false`, and both capabilities false; uploads return 503 before identity or processing. Do not turn this flag on merely to make a preview appear connected.

## Prepared automatic server-paid OpenAI Coach

The prepared hosted text path requires all of `HOSTED_CHAT_READY=true`, `CHAT_PROVIDER=openai`, `CHAT_OPENAI_MODEL=gpt-6-luna`, and a nonempty **server-only** `CHAT_OPENAI_API_KEY`. Missing or unreviewed provider/model/key settings fail closed. It never falls back to the existing Gemini media key or a general/local OpenAI key. Gemini media configuration remains independent. The existing live flag stays false; these new source changes have not been deployed.

Firebase ID tokens and UUIDv4 `X-Request-ID` remain mandatory. Native App Check uses the existing app allowlist; the separately reviewed `HOSTED_CHAT_ALLOW_UNATTESTED_GUESTS=true` policy allows verified Firebase anonymous identities without App Check for Expo Go. Bad supplied attestation always rejects. There is no laptop pairing, user-supplied provider key or public provider-credential endpoint. Anonymous media analysis continues to require App Check.

Prepared discovery adds `chatProvider:"openai"`, `chatEligibility:"adult-self-declared"`, `chatMinimumAge:18`, and `chatLimits.userDaily:10`. The client requires this policy metadata. `POST /chat` requires JSON `{message,context,history?,eligibility:{ageBand:"adult"}}` and returns `{reply,drillIds,source:"openai"}`. Unknown/missing age, `under13`, and `13to17` reject before quota reservation, cached-result return or provider dispatch. The client also blocks these ages before network/auth setup. This is a coarse self-declaration and **not verified age**; teenage access remains held until a genuine age-appropriate consent/safeguards flow is reviewed. Eligibility is excluded from the provider prompt.

Body bounds remain 24 KiB, current text 1,500 characters, existing context validation and up to six complete exchanges / 8,000 UTF-8 history bytes. Only user/assistant history is accepted. Suggestions must pass the existing allowed-drill validator and never execute plan actions. The hosted OpenAI prompt retains cautions against medical, diet, supplement, weight-loss and unsupported performance advice. Responses use the strict two-field JSON schema, `store:false`, `background:false`, no tools, `reasoning.effort:low`, and **1,800 maximum total output tokens including reasoning**. The adapter has no automatic retries; upstream read is 55 seconds, child process 60 seconds, provider read at most 256 KiB, validated result at most 20 KiB/reply 3,000 characters. OpenAI response quality and real latency have not been tested with a paid call.

### Daily Coach, AI review and shared budget policy

The per-UID ceiling is **ten provider-dispatched attempts per UTC day**. Successful replies count; failures, cancellation, unknown completion and potentially charged attempts conservatively keep their slot. Auth/age/body/config rejections before dispatch consume no slot. Exact completed UUID/payload retries return the cached reply without another provider call or charge reservation, even after ten. Conflicting payloads reject; uncertain operations never redispatch or refund. Anonymous UID rotation can evade a per-identity ceiling, so shared peer/global controls remain essential; this is not a verified-person allowance or a promise of ten successful replies.

One Firestore transaction reserves UID, peer, global daily calls/tokens, **daily microdollars and calendar-month microdollars** before dispatch. Defaults/prepared plan: UID10/day, peer60/day, global60 calls/day, 2,000,000 reserved tokens/day, **$1/day** and **$20/UTC calendar month**. These are proposed application envelopes, not approved spending and not provider-account billing caps. The peer bucket uses actual WSGI peer only, never forwarded headers; Cloud Run may present one shared proxy peer, so peer60 may itself be a service-wide cap. IPv6 peers share /64; only day-scoped hashes persist, never raw addresses. Explicit lower deployed per-UID settings remain preserved; configurations above ten fail closed. Malformed chat-only limits disable chat while media remains available.

Video AI reviews default to **2 per verified Firebase UID/UTC day**, separately from Coach. `USER_DAILY_LIMIT` supports1–2, `CHAT_USER_DAILY` supports1–10. These are service identities: anonymous sessions are not a verified-person or cross-device player account allowance. Pose has an independent `pose_daily` compute allowance (default2), stored in `analysis_pose_usage`; it does not consume AI review allowance. The original global media10/day ceiling still covers both modes. Saved replay viewing makes no worker request and consumes neither allowance. Deployment enables TTL for the additional pose collection.

The worker completes media/request preflight before a bounded readiness handshake. The parent atomically reserves Firestore quota, then permits the provider connection. Invalid decode/target/request failures before readiness never create an AI reservation; failure/cancellation after permission retains it. Completed matching retries reuse the existing24-hour result; jobs retain48-hour TTL. No provider retry occurs for unknown dispatch.

Authenticated success/error JSON adds authoritative `usage` with `scope:"firebase_uid"`, UTC `resetAt`, and available `coach`/`analysis` objects containing `{limit,used,remaining}`. `GET /usage?feature=coach` and `GET /usage?feature=analysis` use the same respective Firebase/App Check authentication as their operation, with no AI work. Public health exposes only configured policy; absent metadata never means unlimited allowance. Optional training context `catalogScope:"authored-only"` explains that custom/edited drill details were withheld.

The reviewed model allowlist currently contains only `gpt-6-luna`, at standard input $0.10/M and output $0.50/M ([official model/rates](https://developers.openai.com/api/docs/models/gpt-6-luna), reviewed November 24, 2026). The server counts the entire escaped JSON request body, schema and prompt plus 1,024 protocol tokens for at most 13 messages as a conservative input bound; input above **32,768** rejects before reservation/provider. No cache-price discount is assumed. Reservation in microdollars is `ceil((inputBound + 5 × 1800) / 10)`, and token reservation is `inputBound + 1800`. Prices/model changes require a fresh review; otherwise no generic model override is accepted.

The worst admitted prompt reserves **$0.004177**, permitting at most 239 such calls/day or 4,788/calendar month under the proposed shared envelopes, before other limits; the existing 60-call daily ceiling is stricter. Smaller requests reserve less based on actual encoded size; reservation is deliberately larger than likely tokenization and never refunded. Ten Coach questions per UID is a ceiling, not guaranteed shared capacity. See [launch-cost scenarios](../../docs/coach-launch-costs.md). These controls cover this chat adapter's model-token use at reviewed prices. They exclude video/media, hosting, builds, auth/database/network/storage, taxes, other API clients/keys and manual operator inference. They do not set a provider-side account spend limit.

### Persistence and disabled configuration plan

Replies expire 24 hours after completion; encrypted Firestore copies are removed by asynchronous TTL deletion, which may take longer. Request digest/status expires after 48 hours; daily hashed usage records after seven days. The global month aggregate stores only count/reserved microdollars and expires **next UTC month + seven days**, so deletion cannot reset the active month's budget. All use existing `chat_jobs`, `chat_results`, `chat_usage` collections and the deny-all client rules. Raw request files are temporary; prompts/replies/keys are not logged. Selected messages/context/history go to OpenAI only after future activation and disclosure; Firebase/Google Cloud handles anonymous identity and abuse-prevention metadata.

The following prints a **disabled, no-traffic plan only**; it does not configure a key, bill, build, deploy or infer. The shared media model value is the existing value and must remain unchanged:

```sh
python tools/hosted_analysis/deploy.py \
  --project breakaway-analysis-2026-1115 --model gemini-3.8-flash \
  --tag prepared-openai-coach --chat-disabled \
  --chat-provider openai --chat-openai-model gpt-6-luna \
  --chat-user-daily 10 --chat-ip-daily 60 --chat-global-daily 60 \
  --chat-global-tokens 2000000 --chat-daily-microusd 1000000 \
  --chat-monthly-microusd 20000000 --no-traffic --traffic-tag coach-prepared
```

Activation still requires explicit owner approval of costs/billing, a separately scoped OpenAI project/server key, a pinned server-secret version, a reviewed disclosure/adult eligibility setup, a canary deployment and one bounded paid quality/latency/idempotency evaluation before production activation. The source accepts a future pinned `--chat-openai-secret-version N` for `CHAT_OPENAI_API_KEY=breakaway-openai-coach-key:N`; no such secret/version was created or read here. `--chat-ready` requires explicit provider/model/pinned chat secret arguments; preparation uses `--chat-disabled`. Incremental updates preserve existing media environment, app allowlist, media quotas and Gemini secret version 2. No new native build is required for the prepared guest path.

### Verified November 24, 2026 rollout

Revision `breakaway-analysis-00005-yac` briefly served 100% of the existing canonical service after a zero-traffic tagged canary and passed the technical checks below. It was then superseded by chat-disabled revision `breakaway-analysis-00006-h8w` at 100% when the provider eligibility conflict was identified. The `automatic-coach` tag was removed; prior revisions remain available for operational rollback. The current flag-only hold preserves the tested image, media behavior, provider secret, identity, quotas and runtime resources. Cloud Build `f278793f-8124-41de-bf59-a0d99b18f7ec` staged exactly 20 allowlisted public files / 96.3 KiB and produced image digest `sha256:ade4de0b30cbec9fa9a6d958609d99c07648a2df1b751be13ff2dd07e8f3c6ef`. Existing media authentication, app allowlist, media quotas, model `gemini-3.8-flash`, pinned provider secret version 2, runtime identity and resource limits were compared against the old revision and preserved. Only six chat environment variables were added.

Verification passed 27 hosted boundary tests and 24 replay coaching/media-security/pairing/Gemini tests. Canonical health reports Firebase/Gemini chat with automatic guests and bounded history. Missing and invalid identity tokens return 401 on all three routes. The active Firestore client rules were independently verified to deny all direct client access, and all six media/chat TTL policies are ACTIVE.

A real isolated anonymous identity completed the actual client transport and reply validator in 41.880 seconds. After restoring and refreshing the same UID, an identical UUID/payload returned the same cached validated reply in 264 ms. Aggregate ledger verification found two reservations (one prior timed-out attempt retained as uncertain and one completed), one reply, and global count two; cached replay created no new reservation. The test identities were deleted. The earlier 20-second QA deadline was too short; the app uses its actual 70-second deadline. Generation latency remains variable, and server attempts retain their 55-second upstream / 60-second subprocess bounds. Bounded direct operator diagnostics also established that both the full JSON schema and urllib transport can produce successful responses. No provider/model/key change or new native build was used.

Historical media baseline rollback (requires an authorized operational decision; this is not the current chat-only hold):

```sh
gcloud run services update-traffic breakaway-analysis \
  --project=breakaway-analysis-2026-1115 --region=us-west1 \
  --to-revisions=breakaway-analysis-00004-l4b=100 --quiet
```

## User experience and authentication

Ordinary users select a video and receive analysis without a laptop, private invitation, pairing code, or provider key. A native Firebase anonymous session can be created silently, but its ID token must be accompanied by a verified Firebase App Check token for an explicitly allowlisted app ID. This requires a signed native build and registered App Attest app; Expo Go is not a production attestation substitute. Verified email accounts are also supported. Anonymous tokens without attestation, wrong-app tokens, expired/revoked identity tokens and unverified email accounts cannot dispatch work.

The client first checks HTTPS `/health` for `hosted:true`, `authentication:"firebase"` and `available:true` before sending credentials. `POST /shot-review` and `/pose` accept one multipart `video`, `Authorization: Bearer <Firebase ID token>`, and `X-Request-ID: <UUIDv4>`. Anonymous requests also require `X-Firebase-AppCheck`. `X-Include-Pose: 1` requests combined tracking with technique. Successful responses use the existing ShotTechnique/JointResult shapes. Videos are limited to 25 MiB and 30 seconds. The lower hosted upload limit leaves room beneath Cloud Run's HTTP/1 32 MiB request limit.

The client must preserve the same request ID per selected clip and operation across retries. Shot review and pose use different IDs. A completed retry returns the stored result rather than another provider call; conflicting bytes/mode/pose flag return 409. A running or uncertain request returns 409. The client must not automatically replace its ID to bypass a failure or quota. A fresh explicit review can receive a new ID after the prior operation is terminal. Expired result retrieval returns 410.

## Cost, persistence and retention

Firestore transactions atomically claim a request and increment UTC daily counters before dispatch. Default limits are two operations per identity per day and ten total operations per day, including pose. Counts are server-controlled. A timeout/crash/unknown completion never releases quota or silently redispatches work. At-most-once dispatch is scoped to the 48-hour idempotency retention window; request IDs must not be intentionally reused after that window. Completed result and completion state commit in one batch. Database outages fail closed. This initial synchronous service does not provide automatic crash recovery; uncertain requests remain blocked and consume their budget.

Raw videos exist only in an isolated temporary directory during processing and are removed afterward. Downscaled frames are sent to Google Gemini for technique review. Tracking runs inside the Google Cloud service. Completed results, including estimated joints, are retained server-side for at most 24 hours plus Firestore's asynchronous deletion delay; expired results are denied immediately at read time. Request digests/status tombstones expire after 48 hours and hashed daily usage records after seven days. TTL is configured on `expires_at` for `analysis_results`, `analysis_jobs`, and `analysis_usage`. Client access to these collections is denied by `firestore.rules`; only the runtime IAM identity accesses them.

Cloud Run uses minimum zero, maximum one instance, one CPU, 2 GiB, concurrency one, and a 120-second request timeout. Media work runs in a subprocess capped at 90 seconds. These are resource and operation limits, not a guaranteed currency spending cap: inbound traffic, builds, storage, database/auth operations and provider calls can incur charges. Configure owner billing alerts and provider quota as an additional guard. If an existing Gemini key is reused, its provider billing remains with its original project; only a separately provisioned project-restricted key isolates Gemini billing into the new project. Never retire or modify unrelated keys.

## Build and deploy

`deploy.py` defaults to a reviewable plan. It requires an explicit project ID and verifies the project is named `Breakaway Analysis` before applying. It never relies on the active gcloud project. The example is intentionally fail closed:

```sh
python tools/hosted_analysis/deploy.py \
  --project YOUR_BREAKAWAY_PROJECT --model YOUR_REVIEWED_GEMINI_MODEL
```

Add `--apply` only for the authorized target. Provision the regional Firestore database, dedicated `breakaway-analysis` runtime service account, Artifact Registry `analysis` repository, and Secret Manager separately. Runtime needs project `roles/datastore.user`, `roles/firebaseauth.viewer`, and secret-scoped `roles/secretmanager.secretAccessor`. The dedicated `breakaway-build` service account needs repository-scoped `roles/artifactregistry.writer` and bucket-scoped `roles/storage.objectAdmin` plus `roles/storage.legacyBucketReader` on the private regional `PROJECT-build` source/log bucket. The script sets that build identity and both source/log paths explicitly. Environment and secret flags update only explicitly requested values; existing settings remain in place. A fresh service without auth flags still defaults media readiness to false in the application. The frontend needs Firebase's public app configuration; it never receives the runtime or provider secret.

The build stages only an explicit list of source files into a new temporary directory, prints the exact manifest, and uploads that directory. It never submits the workspace. Ignored `work/`, `.env`, credentials, local videos, private invitations, duplicate files and user attachments are excluded by construction. The image downloads the checksum-verified public MediaPipe model at build time. `--auth-ready --app-id ... --secret-version N` is required to enable work after the release gates are verified; a pinned secret version avoids silently changing a running deployment's provider credential.

Before enabling users: deploy deny-all Firestore client rules; verify TTL policies; register Firebase iOS app/team/App Attest and Anonymous Auth; verify actual identity and App Check tokens from a signed physical device; update the app's privacy statement to disclose Google Cloud processing and temporary result retention; validate no-auth/wrong-app/quota/retry behavior against the deployed service; only then authorize one bounded public licensed fixture to verify the actual provider integration.

## Offline verification

```sh
python -m pip install -r tools/hosted_analysis/requirements.txt
python -m unittest discover -s tools/hosted_analysis -p 'test_*.py' -v
```

These tests mock Firebase and media providers and exercise the actual Firestore ledger adapter against a transactional fake, including parallel reservations, global quota, read-before-write ordering, cached replay, conflicts, expiry, authentication/attestation, database outage, upload size, temporary-file deletion and the strict staged build manifest. They make no provider calls. A real Firestore transaction integration and signed native device check remain deployment verification requirements.

Official references reviewed for this implementation: [Cloud Run request limits](https://cloud.google.com/run/quotas), [Cloud Run timeouts](https://cloud.google.com/run/docs/configuring/request-timeout), [Secret Manager integration](https://cloud.google.com/run/docs/configuring/services/secrets), [Firebase identity token verification](https://firebase.google.com/docs/auth/admin/verify-id-tokens), [App Check custom backend verification](https://firebase.google.com/docs/app-check/custom-resource-backend), [Firestore transactions](https://cloud.google.com/firestore/native/docs/manage-data/transactions), [Gemini server key handling](https://ai.google.dev/gemini-api/docs/api-key).
