## Continuation batches — November 17 working branch

- Genuine offline program ZIP exports passed real download/cancel/retry and 57 extracted-player checks with no external requests. Native JavaScript compiles; phone sharing still needs hardware verification.
- Paired replay/report archives passed browser roundtrip and corruption/conflict/cancellation/quota rollback checks; native staged/streamed adapters have meaningful fake-filesystem tests. Training JSON import now includes an actual phone picker.
- Coach exchange supports explicit progress-file scopes and real coach session export/import/preview/Apply/Undo. Browser checks confirm a changed persisted plan and restoration without changing history. This is local file exchange, not linked guardian accounts.
- Recent valid manual tests now offer eligible practice links with explicit Add/Undo. Browser checks verify unchanged time/history/tests and successful persistent Undo.
- Staff content authoring is separate CLI tooling with validation, revision snapshots, preview and hashed review bundles. Root reviewed narrow preview and hardened draft writes with sibling-file replacement; no app catalog is changed.
- Seeded player/body-region work is implemented behind a closed backend capability pending broader real footage validation. Public Spanish presentation is available as a labeled preview, with stable persisted data/timers and documented exclusions. Default-off local operational measurement is complete.

Final continuation gate: all 535 tests, TypeScript and formatting pass using tools/qa/canonical-check.py. This verifies a disposable canonical source copy excluding untouched sync duplicates; raw workspace checks still encounter the known duplicate test/photo artifacts. Independent browser checks passed training32, media11, notebook/report8, exchange9 and adaptive Add/Undo. All36 visual captures passed semantic checks and manual review; the accepted continuation baseline passes its strict hash gate while the original baseline stays unchanged. iOS JavaScript compiles; native hardware/release checks remain. See docs/overnight-batch-ledger.json for all30 item statuses and remaining scope. See the ledger for remaining limits; no native build, upload, deployment or paid provider call was performed.

# Breakaway release scope

## Current working branch: overnight batches

This section describes the local preview changes, not a deployed release. The complete 30-idea status is recorded in [overnight-batch-ledger.json](overnight-batch-ledger.json), including partial and blocked work. The historical release notes below predate these batches.

Implemented and reviewed in coherent batches: five four-week programs over the existing 30 drills, distinct drill stages, today-only setup, match-week moves, ordered playlists with time allocation, safe autosaved replay reports and searchable metadata, genuine timestamp navigation, manual clip comparison, curated practice options, original video/provenance exports, explicit Coach saved-context sharing, notebook, period results/reports, training backup and previous-save recovery, offline availability, and default-off local aggregate diagnostics. The main preview keeps four tabs; Drills lives inside Train. No account/guardian relationship, staff publishing CMS, automatic player targeting, calibrated biomechanics, full translation or removable remote media package manager is represented as shipped.

Independent review fixed queued-save/restore data loss, inaccessible previous copies, nested unknown-field portability, notebook session-link reassignment/orphan links, partial-recap and zero-touch summary errors, comparison pause status and partial native-player construction cleanup. Source changes preserve existing recovery fences, clock accounting, manual-plan precedence and strict video/pose matching.

Verification: 438 TypeScript tests, complete TypeScript checking and project formatting pass in a canonical temporary copy containing intended source/assets and excluding untouched untracked `* 2.*` sync copies. Ordinary workspace checking still encounters those preexisting duplicate test/asset files; they were not deleted or silently modified. The flow evidence includes 32 practice/assessment browser checks, eight notebook/report checks, 36 reviewed visual cases at 320/390/768 in dark/light, 11 media/keyboard/large-data checks, mocked Coach/provider contracts, actual downloaded video hash equality and report/recovery file round trips, and ten offline compatibility fixtures. Reusable checks live in `tools/qa`; visual comparison never auto-promotes goldens. Browser native-confirmation behavior was also manually exercised; the repeatable notebook script stubs its answer to continue through the flow.

Film coverage remains 19 of 30 drill IDs using 16 distinct core-action videos, with 11 honest gaps. Additional source research found no new accurate, rights-cleared acceptable take. The production briefs and evidence remain in `docs/drill-filming-gaps.md` and `docs/drill-video-gap-search-2026-11-16.md`; online partial references are not counted as offline demonstrations. No catalog inflation was used to conceal this dependency.

Native device accessibility, Dynamic Type, locks/background, provider accuracy, native sharing/PDF behavior and performance remain physical-device release gates. `simctl` is unavailable here. English/Spanish work is a typed limited presentation catalog, not full product localization. Local diagnostics collect only opted-in daily allowlisted counts; nothing uploads automatically. Training backup excludes live sessions, replay bytes, accounts and private onboarding notes; replay provenance exports are not importable paired-video archives.

No paid AI requests, native builds, TestFlight uploads, deployments or git pushes were performed.


The shipping app is an account-free soccer practice tool: Train, Drills, Progress, Analyze, Coach and optional local reminders. Analyze supports account-free local shot replay and optional 13+ consented MediaPipe body tracking; pose results are temporary, no technique ratings/speed are generated, and the current analysis service is developer-hosted (see docs/shot-analysis.md).

## Shipping

- Coach has a dedicated tab with a clearly labeled offline catalog guide and real drill recommendations. Live AI is prepared behind a separate Coach flag, but needs provider credentials, authenticated account UI/session and protected chat-route hosting before activation; see docs/coach-chat.md.
- Free-app onboarding uses the shorter ten-screen flow. The two illustrated comparison interludes (bottom-up bars and a drawn training journey) are retained but inactive: only their entries in `flowSteps` are removed. Their render cases, component, manual Continue and reduced-motion animations remain available for later. Position still leads directly to player inspiration; height/weight remain explicit.

- Constraint-aware plans, visible session drills, custom drills/playlists, practice history and six self-reported test scores.
- Per-minute drill pacing scaled to the frozen block length; revised difficulty set/reset constraints.
- All 30 starter drills have distinct photographic references. 19 of 30 drills have rights-cleared in-app filmed core-action examples that loop after Play; remaining public online references stay separate and do not count as in-app footage. Eleven filming gaps remain; authored guides and written steps stay available. Media unmounts before the timer. See docs/drill-media-verification.md.
- Foreground timer audio plays through iOS silent mode. Background practice is an explicit, default-off option; it reconciles wall-clock time and requests a local end notification, rather than claiming a background JavaScript service. It never advances to another drill automatically.
- One week of finite local reminders, excluding practiced dates; refreshed on relevant changes and foregrounding. Delivery follows device settings.
- Raw-save recovery backup before any repaired save can be written. Read/backup failures gate training/onboarding and block writes; Retry reads again. Isolated invalid active sessions are dropped while validated progress survives.
- Neutral unanswered age-range question. Age range stays local; unknown/under-13 users cannot access the experimental connected client. Local training remains available to every age range.

## Developer experiments, disabled by default

`EXPO_PUBLIC_DEVELOPER_FEATURES=true` enables experimental replay, AI, athlete notebooks, coach/team tools, accounts, community and membership. Restart Metro with a cleared cache after changing this build flag. Metro excludes the developer screen graph when disabled; these are not shipping product promises. Backend proxy routes are off by default too.

Leaderboards are disabled. No client writes practice points or opts into standings. The desired SQL schema revokes client score writes; policy tests cover those denials. No schema was deployed to a hosted project. Age screening is not identity verification, parental consent or a claim of legal compliance. Public community remains blocked from release pending a suitable youth-safety, moderation and privacy design.

The replay sample video is no longer bundled. Developer builds may provide a matching licensed HTTPS source URL; personal clips must never inherit authored sample annotations. The Train hero uses the genuine Kevin De Bruyne action photograph through the centralized `src/data/train-hero.ts` asset record, with source/license provenance in `assets/train-hero` and `assets/README.md`.

## Release dependencies

19 drill IDs have offline core-action video examples, with explicit limits and source/creator/license/change attribution. Eleven remaining filming takes are specified in docs/drill-filming-gaps.md. Public online references retain their own rights and playback restrictions. Online embedding requires verified provider child-directed status; all current online entries remain unknown and external-only. Revised stages and authored guides remain original illustrative content, not coach-reviewed. Further filming, provider verification and qualified coach review remain external work; no review, seamless loop boundary or full-sequence accuracy is fabricated.

Physical-device tests remain required for silent-switch audio, lock/app-switch clock reconciliation, notification timing/cancellation, force-quit/relaunch, permission revocation and native media/share behavior. Native exports and pure clock tests do not prove OS delivery. Supabase/OpenAI/store services remain unconfigured.

## Development checks

Work on a branch, keep functional changes separate from repository-wide formatting, and use a pull request. GitHub Actions runs TypeScript, tests and Prettier checks. Generated work/exports are excluded from TypeScript. Verification results for this branch are recorded in docs/release-hardening.md.
