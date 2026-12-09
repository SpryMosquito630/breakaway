# Portable offline program packages

Settings → Offline library exports any of the five existing training programs as a real ZIP. Each contains all four authored weeks, every included drill’s three stages and targets, written self-checks, actual photos, covered licensed MP4 examples and posters, attribution, `program.json`, `README.txt`, and a standalone `index.html` player. The five programs reference 24 unique catalog drills; the separate built-in library still has 30. Missing videos remain missing and explicitly marked. No footage, exercise or coverage was invented.

Extract the entire ZIP and open `index.html` while keeping its `assets` folder beside it. The player has local week/drill/stage navigation, ordinary video controls and a manually started, paused and reset interval timer. It pauses on backgrounding. It does not write to training history or include a personal schedule, profile or saved results. Some phone file viewers do not execute HTML; the package documents using a desktop browser when necessary.

All player data is inline, all media paths are relative, credits use plain text URLs, and CSP sets `connect-src 'none'`. There is no server, provider embed, CDN, font request or service worker. This is a portable extracted-folder guarantee, not a promise that the app’s browser cache survives eviction.

## Export behavior and limits

`packageContent(programId)` derives the package from the current authored catalog and existing rights metadata. `createProgramPackage(content, { readAsset, sha256, signal, onProgress })` constructs a STORE ZIP with fflate’s pure JavaScript `Zip` and `ZipPassThrough`, yielding between files. The asset registry is static for Metro. Every input file must match the owned ledger’s exact byte count and SHA-256. `manifest.json` records SHA-256 checksums and sizes for every other file, including the HTML and attribution; it intentionally excludes itself.

Media inputs are limited to 32 MiB and archive output to 40 MiB. Web reads stream into exact-size buffers and reject bad lengths, overflow, truncation and redirects; only the app’s own origin is allowed. AbortSignal cancels fetches and stops archive construction, with checks around reads and hashing. Native reads use Expo Asset and File, check the file size before loading bytes, require at least 48 MiB of available disk space for the temporary ZIP plus headroom, invoke the share sheet, and delete the temporary archive afterward. Native asset downloading uses the existing Expo Asset API, so a cancellation prevents further packaging after the current asset operation returns. Files already bundled in the app are never removed.

On web, an actual Blob download is handed to the browser. On native, a ZIP is handed to the system share sheet. Status text states only that the download was requested or the share sheet closed. The app does not claim the user saved a copy. Exported copies are managed by Files/the browser; no fake removable catalog, stored-package history or reclaimed-space counter is added.

## Verification

- Six focused tests pass: five complete real ZIP roundtrips, all authored stages and attribution, manifest hashes for all files, ledger/actual-file coverage, asset registry parity, size/hash/path rejection, cancellation, and bounded browser streams.
- An actual live Metro web export produced a Midfielder ZIP, saved through Chromium’s download event. All 25 manifest entries verified after extraction. Its 50,187-byte HTML was byte-identical to the fixture produced with tsx, proving runtime-source parity across both transpilers.
- The extracted `file://` player passed 57 browser checks with the browser offline and HTTP(S) requests intercepted: 36 week/drill/stage combinations, local photos and real MP4 playback, actual elapsed timer/pause/reset, narrow layout and zero external requests or player errors.
- Eight live app browser checks covered initial byte progress, cancel without a download, corrupted-media error without a download, retry with a chosen Goalkeeper program, an actual successful ZIP download, honest handoff copy and 320px overflow.
- Light at 320px and dark at 390px were visually reviewed. Explicit radio and progress ARIA properties cover React Native Web, with native accessibility state retained.
- The current Expo server returned an iOS JavaScript bundle successfully (HTTP 200, 13,807,439 bytes). No Metro restart, native build, upload, deployment or paid generation was performed. Physical iOS/Android share-sheet and file-viewer behavior still need device verification; browser evidence is not native device evidence.

Reproduction: `npx tsx --test tests/offline-package.test.ts tests/offline-foundations.test.ts`; `npx tsx tools/offline/build-package-fixture.ts`; Playwright CLI function files `tools/qa/offline-package-player.js` and `tools/qa/offline-package-export.js`. Browser evidence is in `output/playwright/offline-package/` and `output/playwright/offline-library-export-*.png`.

Full repository TypeScript initially reports the existing `tests/clip-url-owner.test 2.ts` copy missing `ReplayDriver.update`; this task leaves all `* 2.*` copies untouched. Canonical checks are coordinated by the parent agent.
