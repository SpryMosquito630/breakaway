# Automatic server-paid Coach: client preparation

This prepares an **adult-only hosted pilot**. Public hosted chat stays disabled. This change activates no billing, creates no provider key, sends no inference, deploys no service and starts no native build. Built-in plans and drills remain available without online AI. Normal Coach chat now has no offline or on-device replacement answers; it preserves questions with setup, consent, sign-in or retry states. Firebase hosted Coach and private accountless development pairing retain their adult policy. The separate signed-in account service prepares declared parent consent for ages 13–17; see [Coach chat](coach-chat.md). Cost estimates and spending controls are described in [Coach launch costs](coach-launch-costs.md).

## Prepared behavior

### One-time local permission

Onboarding now uses one **Before you start** screen: local training safety and AI limitations, optional OpenAI sharing, optional saved-training scope, and an actual guardian declaration only for ages 13–17. There is no second permission popup after that screen. Under-13/unknown setup has no cloud Allow/unlock path. These choices alone make no auth, provider or backend request. A fresh declaration has an explicit version marker and may attach once to the signed-in account after a user sends a question; old pending teen grants cannot silently upgrade. The Firebase pilot still has its independent adult-only gate.

The separate AsyncStorage key `breakaway-coach-openai-permission-v1` contains version/provider/policy/age/decision/declarant, optional account binding, declaration-version markers and the saved-training choice. It is not part of AppData or training backup/export/import. Matching refusal is remembered without automatic nagging; an explicit **Use AI coach** or **Settings → OpenAI Coach permission** can reopen the choice. Existing users get the same popup before the first hosted OpenAI question. A matching adult approval reuses permission instead of showing a second identical disclosure. New onboarding choices default saved training off. The permission record retains that choice; a per-chat opt-out remains available. Older adult expanded-policy grants retain their earlier default. Teen sharing cannot exceed the current server guardian grant.

**Clear OpenAI Coach permission** withdraws locally before asynchronous storage work, cancels/fences active chat and older pending consent saves, and preserves training data. Every permission change increments a request fence, so withdraw/reallow cannot revive an old request. Actual saved-age transitions, including imports/reset/replay, discard previous-age permission so switching back cannot resurrect it; initial matching hydration and a newly chosen correct-age declaration are retained. Read/write failures fail closed. Popup save/read have bounded waits so onboarding still finishes with built-in guidance. If deletion fails, online access is blocked for the app session and Settings reports the persistence error; retry clearing after device storage becomes available.

A configured hosted Coach takes priority over laptop discovery. An eligible adult sends a question using a matching saved permission or approves the shared first-question popup. Firebase creates or restores an anonymous device identity only after permission. Players do not enter an API key or pair a laptop. Cloud failures do not silently discover the laptop or label offline answers as AI. Private local previews keep their existing separate provider-sharing disclosure.

Position, selected training focus and eligible catalog facts are shared. A selected focus is a preference, not a measured weakness. **Include saved training** stays off by default; approving it adds the effective current plan, up to eight factual practice records and twelve self-reported protocol tests. Bounded recent completed exchanges provide conversation context. Freeform notes, nickname, body measurements and videos are excluded from saved context; a player can still type private details in a question. AI does not invent skill scores or claim a plan changed; adding a drill requires an explicit action.

The disclosure names the actual provider and describes cloud processing. OpenAI normally retains safety logs for up to 30 days by default, or longer for legal or safety reasons. This is separate from Breakaway cached replies, which expire after 24 hours while scheduled deletion can take longer; the app cache period is not a promise about provider deletion. See [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data). Discovery understands OpenAI and Gemini source labels, but that does not authorize either provider. The prepared public backend selects a reviewed OpenAI model. The existing Gemini audience restriction is not resolved by pairing or by an adult checkbox.

## Conservative age policy

Public hosted AI permits only the existing saved `adult` age range. Unknown age, `under13` and `13to17` use built-in guidance. Those ages perform no hosted health request, Firebase authentication or question dispatch. Current age is rechecked after asynchronous identity work and before dispatch; losing eligibility cancels pending work, resets disclosure and fences late results. The server independently rejects missing/nonadult eligibility before quota/provider work.

Top-level `eligibility:{ageBand:"adult"}` is service metadata, outside provider training context. **The answer is self-declared, not verified age.** A modified client or inaccurate answer can circumvent this metadata gate. This is not age verification, parental authorization or a claim of legal compliance. It is our chosen conservative launch policy. Teen online support remains pending age-appropriate safety evaluation and review. The popup records a parent/guardian declaration only; that local record is not a server grant and does not verify identity or relationship. Under-13 support needs a separate approved provider/privacy/consent approach. Other features and private local preview transport retain their existing behavior.

## Limits and identity

The prepared limit is **up to ten dispatched Coach attempts per saved anonymous UID per UTC day**, separately from two AI video reviews, including uncertain/failed provider attempts. This is not ten guaranteed successful answers or a verified per-person limit. Reinstall, credential reset or another device can obtain another UID; peer/global request and money reservations still need to bound total service exposure. IPs may be shared or change. Client wording says “on this device.” Authenticated responses provide authoritative remaining counts and UTC reset time. Built-in training remains available when service budgets or quotas stop AI; saved replay viewing consumes no AI allowance.

Native refresh credentials use device-only SecureStore; web preview uses tab-scoped sessionStorage. ID tokens stay in memory. Refresh retains UID. Retry never silently rotates identity. **Reconnect Coach** appears only for typed identity/auth/persistence failures. It clears only that credential/chat, preserves training data and the composer question, then requires fresh Send/disclosure. Provider failures, quotas and timeouts do not offer identity rotation.

Each turn retains its exact body and UUID within its account/provider/sharing/age consent scope. Retries can retrieve cached results without another generation. New chat clears local transcript/retry snapshots. The complete 24 KB request budget includes eligibility metadata. Replies retain provider attribution and allowed-drill validation.

## Before activation

1. Approve the adult-only pilot, self-declared-age limitation, actual provider terms and privacy/retention wording. Do not describe this preparation as AI for all ages. Resolve teen/under-13 gaps separately.
2. Approve the owner-funded API organization, reviewed model/prices, initial budget and stop/escalation policy. ChatGPT or Codex allowances do not establish API credit availability. No billing activation, promotional-credit claim or organization linking is part of this preparation.
3. When separately authorized, provision a server-only provider credential. Firebase public client keys must be restricted to Authentication and Secure Token services. No provider/runtime secret belongs in `EXPO_PUBLIC_*` or app storage.
4. Keep client and backend readiness flags false during review. `eas.json` explicitly pins production `EXPO_PUBLIC_HOSTED_COACH_ENABLED=false`; future enablement needs a deliberate reviewed change. Media identity/App Check and private pairing stay independent.
5. Review durable UID/peer/global limits plus conservative daily/monthly provider-cost reservations. These bound the modeled provider envelope. Hosting, auth, database, build costs and price changes remain separate; billing alerts alone are not a hard stop.
6. Run client/backend contracts, primary TypeScript and staged-source checks. Health must identify hosted Firebase, a known provider, `chatEligibility:"adult-self-declared"`, `chatMinimumAge:18`, guest support and a positive `chatLimits.userDaily` no greater than ten. Missing policy/limits or unavailable chat fails closed without laptop fallback.
7. Only after separate approval, verify a bounded synthetic adult canary: disclosure, signup, one nonsensitive question, same-UID restore/refresh, identical UUID cached retry and quota/cost stops. Verify a real phone and unknown/minor profiles before release. This preparation performs no paid provider test; earlier Gemini proofs do not verify the new OpenAI path.

Public client configuration template, intentionally disabled:

```sh
EXPO_PUBLIC_HOSTED_COACH_ENABLED=false
EXPO_PUBLIC_HOSTED_COACH_URL=https://YOUR_REVIEWED_COACH_SERVICE
EXPO_PUBLIC_COACH_FIREBASE_API_KEY=YOUR_PUBLIC_AUTH_RESTRICTED_FIREBASE_KEY
EXPO_PUBLIC_COACH_FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT
```

A future configuration change requires Metro restart/reopen; none is performed here. Existing local preview and attested hosted video analysis are separate.

## Verification scope

Host/client contracts cover lazy singleflight auth, same-UID refresh, no silent UID replacement, dedicated recovery, cancellation/reset, provider/policy/limit discovery, no network/auth for nonadult ages, age changes during auth and consent-scoped retries. Memory contracts include eligibility in full request budgets. Saved-context contracts verify opt-in fields; local send-flow/media contracts protect private preview behavior. These tests do not establish live OpenAI readiness or physical-device behavior.

Firebase contract: [anonymous sign-in and refresh](https://firebase.google.com/docs/reference/rest/auth).
