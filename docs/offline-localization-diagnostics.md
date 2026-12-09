# Offline content, localization foundations and local diagnostics

November 16, 2026. These are separate capabilities, with separate limits.

## Offline library

Settings → Offline library describes **native bundled content**, not an installable/downloadable package manager. The current 30 built-in drills have written instructions and library photos, and 19 have bundled core-movement video examples across 16 unique active clips. Eleven filmed demonstrations remain missing. External video links do not count toward offline coverage. Custom drills are not included in the starter-content manifest.

The five authored four-week programs reuse this catalog. Coverage is computed from the union of drill IDs across every week, rather than adding repeated drill occurrences: Midfielder 6/9 video examples, Defender 6/10, Forward 6/11, Goalkeeper 3/7, Weaker foot 4/8. Every referenced drill has written guidance and a photo. This does not assert that footage demonstrates a complete program routine.

`src/offline/asset-ledger.json` records file paths, unique-file bytes, SHA-256 and drill IDs. `python3 tools/offline/update-manifest.py` rebuilds it locally from the authoritative photo and video registries, including active video posters. Current active owned media totals **12,704,147 bytes**: 10,234,305 video, 1,547,929 library-photo/poster and 921,913 additional active-video-poster bytes. Each shared file counts once; the slalom poster already counted as a library photo is not charged again. Program totals are likewise unique-file unions and overlap each other. Text, fonts, authored diagrams, inactive historical assets, other app media, application code and installation overhead are excluded. This is a content ledger, not a device storage reading or install-size claim.

The UI has no fake Download/Remove controls: bundled media is part of the native app. Browser preview requires an initial connection and browser storage can be evicted. No service worker/cache guarantee was added. Physical-device airplane-mode playback remains unverified.

## Localization preview

Settings → Language now offers English and **Español (vista previa)** through an independent versioned preference store. The public onboarding, core training/practice, authored drills/programs, Analyze/Coach, progress/tests and settings/export presentation paths use typed explicit catalogs and render-only projections. There is no global text interception, automatic translation service or persisted domain migration. User notes, custom content, imported labels, AI/provider replies and canonical IDs/enums stay original.

The locale provider waits for initial hydration and preserves the mounted app/navigation during later retry reads. Actual browser fault injection verified that a failed locale read and pending retry retain the same Settings DOM node and active practice. Actual language switching also preserved the entire training JSON, snapshots and paused clock; resume continued the same block normally.

Spanish remains a preview pending qualified Spanish review and physical-device/accessibility verification. Developer-disabled tools and unreachable legacy onboarding branches are outside its scope. Offline program ZIPs retain their explicitly disclosed English authored package; Spanish progress-report exports are localized, while JSON backups/exchange retain their portable schema and original user content. See [localization-preview.md](localization-preview.md) and the drill/program/progress localization notes for scope, tests and actual browser evidence. Do not claim a reviewed App Store language release on this basis.

## Local diagnostics

Settings → Local diagnostics offers an explicit, default-off toggle. This independent feature store holds a version, opt-in boolean and daily UTC counts only. `recordDiagnostic(event)` accepts a fixed typed/runtime-checked enum with no payload: setup completed, practice started/completed/ended early, test saved, plan saved, backup exported and offline library opened. The app never sends its data object to this collector.

No names, age bands, measurements, questions, journal/reflection text, clip data, identifiers, protocol values or raw results enter the export. No remote SDK, analytics endpoint, automatic upload, device identifier or conversion-rate estimate was added. Counts describe operations, not improvement or clinical/athletic outcomes. A failed persistence operation is surfaced by the store; diagnostic failures never block practice. Events while disabled are no-ops without new disk writes. Normal-flow instrumentation is applied by the application owner after accepted persistence; restore/hydration/import must not create events.

Retention keeps today and the previous 29 UTC calendar days. Restore, accepted events, reads and exports sanitize to that window; there is no background service deleting unopened app storage at a wall-clock deadline. Turning off clears counts, Clear counts preserves the chosen opt-in, and Reset all data includes this feature through the existing reset registry. Export is an explicit local JSON file download/share action; native share sheets remain unverified. Failed writes retain visible error/retry behavior and do not claim a successful save.

## Verification

Focused tests: `tests/offline-foundations.test.ts`, `tests/diagnostics.test.ts`, `tests/localization-foundations.test.ts`. These verify all ledger file hashes/bytes, real audited video-registry parity, unique program coverage, runtime event allowlist/privacy stripping, exact UTC retention boundary, invalid dates, default-off behavior and translation/formatting contracts. Browser flow evidence is appended after route integration. No native release build, paid generation, upload or deployment is part of this batch.

Browser verification on the isolated `foundations` session against Breakaway port 8086: visited Settings → Offline library while disabled and confirmed no diagnostics storage key was created. Enabled diagnostics, visited Offline library and read exactly one `offline.opened` daily count; opened Gate dribble from the eleven-gap list into the actual detail/photo screen. Returned to diagnostics and observed the real total, exported its JSON and inspected the allowlisted schema/daily counts, confirmed Clear emptied counts while retaining opt-in, then disabled and confirmed subsequent visits left disabled/empty counts. Screenshots were visually reviewed at 390×844 dark and 320×760 light; document width remained 320 at the narrow size. The compact offline view includes all five programs and the missing-video disclosure at 320. Evidence: `output/playwright/offline-library-fixture-dark-390.png`, `offline-library-fixture-light-320.png`, `local-diagnostics-fixture-dark-390.png`, `local-diagnostics-fixture-light-320.png` and `local-diagnostics-fixture-export.json`. Only isolated fixture storage was changed. Native airplane-mode playback/share sheets remain unverified.
