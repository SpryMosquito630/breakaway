# Replay library and review evidence — November 16, 2026

The Shot analysis entry surface now includes a local replay library with editable titles, up to eight comma-separated tags, combined title/tag search, and explicit All / AI reviewed / No AI review filters. Legacy saved entries need no migration. Capacity remains 20 clips / 200 MB, including record overhead; the UI explains oldest-closed-clip replacement. Video removal still uses the existing confirmation.

Metadata edits are serialized with report updates and read the latest stored record before merging, so report autosave cannot overwrite titles or tags and metadata edits cannot overwrite reports. Edits do not recopy videos. Validation, storage budget checks, clear-generation fencing, original-video preservation on errors, existing report restore, leases, and safe close remain intact. Native report commit names now use the monotonically increasing record timestamp so rapid report/details commits have deterministic recovery order.

The actual Gemini technique schema supplies category reasons and optional timestamps plus one optional improvement timestamp. Review moments displays only those validated observations in chronological order, with provider confidence, sampled-frame count and limitations. Tapping pauses the existing player at that exact time. Missing timestamps produce no synthetic markers. Scores remain subjective AI estimates. No player selection, identity tracking, fabricated contact timing, automated physical measurement, or new provider request was added.

## Verification

24 focused tests passed across replay repository, report drain, search/filter and evidence extraction, plus existing technique validator tests. Coverage includes metadata/report concurrency, reopening, invalid details, failed writes, reset fencing, retention, corrupt optional reports and provider timestamp validity.

An isolated Playwright browser at localhost:8086 used a bundled licensed clip with explicitly labeled QA report data. Search across title/tags, empty results, reviewed filtering, rename/tag save, reload persistence and validation errors passed. Evidence navigation paused the actual video at 2.0 seconds. Screenshots at 390×844 dark and 320×740 light were visually inspected; the narrow page had no horizontal overflow. No paid AI calls or uploads were made.

Artifacts: `output/playwright/batch1-analysis-library-empty.png`, `batch1-library-search-edit-390.png`, `batch1-evidence-seek-390.png`, `batch1-library-light-320.png`, `batch1-library-validation-light-320.png`.

Repository-wide typecheck currently reports the preexisting sync duplicate `tests/clip-url-owner.test 2.ts` missing `ReplayDriver.update`. Sync duplicate files were deliberately preserved. Native device and filesystem failure behavior still requires device validation; no native build was authorized.

## Proposed next analysis bundle

After batch review, add comparison of two already-saved clips with independently selectable evidence moments, explicit manual time alignment, linked pause/seek and local report provenance. Keep subjective technique scores separate rather than claim a calibrated improvement delta. Hold repository leases for both clips and release both players/URLs on close, blur or replacement.

Pair that with a clip compatibility lab: inspect actual codec/metadata/readability on import, offer useful trim/re-export guidance, and exercise portrait/landscape, short/near-30s, failed/partial media, storage-full and delayed-close fixtures. Never infer codec support from file extension or promise successful native playback from web checks.
