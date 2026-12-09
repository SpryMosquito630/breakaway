# English / Spanish presentation preview

November 17, 2026. Settings → Language offers **English** and **Español (vista previa)**. English remains the default. Spanish is explicitly a preview: qualified Spanish editorial review and physical-device text/accessibility checks have not been completed. Do not infer an App Store language-support certification from this implementation.

## Scope and data boundaries

The explicit presentation paths cover the twelve current onboarding scenes; Train/Drills and the manual/weekly plan; all 30 authored drills and 90 stages; five four-week programs; practice, recap, timers and movement/video guidance; Analyze and Coach controls; Progress, assessments, history, milestones/challenges/seasons; preferences, notebook, reports, backup, coach exchange, offline export controls and local diagnostics.

These are typed, explicitly selected presentation catalogs and render-only projections. There is no patched Text component, global string interception, device-language detection, translation service or new dependency. `docs/localization-inventory.json` is the initial extraction candidate inventory, not a completion percentage. The read-only `tools/i18n/inventory.cjs` can regenerate candidates; conditional/template/imported strings require manual review.

Persisted focus/position/day/equipment values, drill/program/protocol IDs, storage keys, dates, measurements, scores, timing, curriculum and request payloads retain their canonical values. The separate `breakaway-language-v1` store holds only `{version: 1, locale: "en" | "es"}` and participates in the existing Reset all data registry. Unknown preference versions/locales default to English without modifying training.

Player names, private notes, custom drill names/cues/steps/tips, playlist names, imported sender/session labels and AI/provider replies stay verbatim. Built-in drill projections compare the ID, revision, selected stage and exact authored field before translating. Unknown, edited or stale content stays original. Original third-party source titles, credits, licenses and change records remain original; app-authored video viewing guidance and controls are localized. Photo-registry alternative descriptions (including the Train hero and library photos) still retain their original English metadata; complete screen-reader localization is not claimed.

Developer-disabled tools and unreachable legacy onboarding branches are outside this public preview. Program ZIPs remain the existing English authored standalone package, explicitly disclosed in their Spanish in-app export controls. Progress reports exported from Spanish UI are Spanish; JSON backups/exchange files preserve the portable canonical schema and original user content. OS/share-sheet and external provider error details may retain their original language.

## Hydration, retry and live practice

The locale provider gates the first app mount until its preference read settles. A committed-ready latch keeps the same app/providers/navigation mounted during later read retries, including `ready: false` after a failed read. Language controls expose disabled/loading and error/retry states. Failed writes retain the shared store's visible retry semantics.

An explicit language change does not change navigation keys, active session IDs, drill snapshots, work/rest arithmetic, test protocols or the practice clock. Native reminder presentation includes language in its freshness signature; the owned notification IDs, dates and stored reminder preferences stay unchanged. Practice alert deduplication includes the presentation locale while retaining the exact original block deadline; it cancels/replaces the same owned alert without requesting permission. Permission requests remain attached to the existing explicit opt-in controls. Native delivery itself has not been verified on physical hardware.

## Verification evidence

Focused tests cover catalog/placeholder parity, adversarial interpolation, plural and decimal/date/unit formatting, strict locale restoration, independent-key/reset behavior, all 30 drills/90 stages, all self-checks and movement captions, pacing/partial-round parity, program curriculum, protocol scoring, private/custom content preservation, Spanish report exports and notification language refresh/deadline invariants. Existing recovery, movement, background-practice and reminder tests also pass. The coordinator records the final canonical full-suite, formatting and iOS JavaScript compile results separately; untouched sync-duplicate `* 2.*` files are not rewritten.

Actual isolated browser proof in `output/playwright/localization/`:

- Completed all twelve Spanish onboarding scenes at 320 pixels. Stored profile remained `Ball control`, `Midfielder`, `New to training`, `Mon`, `Small space`, `adult`; saved answers retained `CM`, `Kevin De Bruyne`, `Less than 1 year`, `Backyard / small space`. Entered `María {count} $&` stayed verbatim. Viewport/document widths were both 320.
- Changed English → Spanish through the actual Settings radios with a paused practice saved. The complete training JSON stayed byte-for-byte unchanged; Back retained the stack and reopened the same session/snapshots. Resuming and pausing the timer advanced elapsed time normally while preserving ID, index, duration and snapshots.
- Injected a failed initial locale read, then held the retry read pending. During `ready: false`, the original Settings DOM node remained connected. Resolving the read loaded Spanish without replacing that node, losing navigation or changing training/active practice. This injection is confined to an isolated QA browser; no fault injection exists in application code.
- Created a custom drill named `Sole rolls` with cue `Keep the ball close` and an English step containing `{count} $&`. Despite matching built-in presentation phrases, its free text remained original in the UI and storage; `Passing` and `Small space` stayed canonical. The Spanish detail screen had no horizontal overflow at 320.
- Saved and reopened a Spanish notebook entry with original English `{count} $&` text; its stored `training` kind and free text stayed unchanged. Downloaded a real Spanish HTML progress report and checked `lang="es"`, its Spanish title and exclusion of private notes.
- Exported actual backup and exchange JSON files through Spanish controls. Backups retained canonical English profile/custom-drill enums and original notes; the exchange retained the entered sender label and excluded private notebook content. Changed planner readiness/space/equipment/weekly target/match days/path in Spanish, verifying stored `High`, `Open space`, `markers`, `Tue`, and `midfielder`. Saved a user-named playlist with canonical `sole`/`inside` IDs. Narrow pages had no horizontal overflow.


Representative screenshots: `language-setting-es-390.png`, `paused-practice-es-390.png`, `language-retry-loading-390.png`, `custom-drill-es-320.png`, `notebook-es-320.png`, `report-es-320.png`, `planner-es-320.png` and `playlist-es-320.png`. Settled onboarding proof includes `onboarding-player-es-settled-320.png`, `onboarding-player-es-settled-390.png`, `onboarding-session-es-settled-390.png`, `onboarding-card-es-settled-390.png` and `onboarding-plan-final-before-scroll-320.png`. The last first-session check confirmed Continue at x24/y694, 272×50, inside a 320×760 viewport, fixed while the content scrolls. Early captures during scene transitions are superseded by these settled stills. Program/offline, progress/assessment, Coach/Analyze and progression owners document their additional narrow/wide browser evidence in their localization notes.

No paid generation/API calls, native release build, upload or deployment was part of this work.
