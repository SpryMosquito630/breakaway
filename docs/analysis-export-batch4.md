# Saved replay exports — November 16, 2026

Each replay library row has a quiet Export action. The expanded controls export the original saved video or a separate report JSON. They create actual files, never an in-app share-link placeholder. The original is not transcoded or edited. Container extensions follow file signature bytes (MP4, QuickTime, WebM, Matroska); unknown signatures use `.bin` rather than infer a codec from a filename.

The JSON artifact contains allowlisted, validated replay metadata, analysis, actual technique evidence/limitations, pose data and manual marks. It explicitly identifies itself as report provenance only: no video bytes, no content hash, no automated restore, no full app backup. A local replay ID plus dimensions/duration cannot establish identity with another clip. There is no report import or automatic association UI.

Both export paths retain the replay before opening it, verify the saved video size, and keep the opened URI and retention lease through the download handoff or native share-sheet completion. Failure and cancellation release ownership. Unmount aborts pending work and suppresses UI updates; an aborted pending read cannot open a download/share afterward. Native share sheets cannot report whether the user saved or canceled, so the result says only that the share sheet closed. Web says Download requested, not Saved; the browser does not expose completion through anchor downloads.

Native exports use a separate temporary cache file, deleted after the share sheet returns. Video copying does not change the saved original. Web exports keep source/download object URLs through browser handoff and then revoke both. Retention remains 20 clips / 200 MB; a new save skips an exporting clip until its lease ends.

## Verification

45 focused tests pass across replay batches and shared plan actions. New tests cover export leases through asynchronous sharing, cancellation during delayed opening, missing media, failed sharing/download, validation, allowlisted fields, known/unknown container signatures, and real retention pressure while the oldest clip exports. Owned `git diff --check` passes. Global typecheck still reports only the preserved sync duplicate `tests/clip-url-owner.test 2.ts` missing `ReplayDriver.update`.

Actual browser downloads at localhost:8086 produced:

- `output/playwright/replay-exports/original.mp4`
- `output/playwright/replay-exports/report.json`

The original download SHA-256 exactly matched `output/compatibility-lab/landscape.mp4`:

```
ba4ed0cba616886caa8703d64f4f4946f74b3a84a80adb6794031f70b19ac7f0
```

The JSON was parsed and checked for its provenance-only label, null content hash, saved title/tags and exact technique timestamps. Download names were checked. Browser instrumentation confirmed both source and download URLs were revoked. A delayed blob-read fixture followed by library unmount aborted the request, released its source URL and produced no late download.

Visually reviewed `output/playwright/batch4-replay-export-light-320.png` and `batch4-replay-export-dark-390.png`; no horizontal overflow. Synthetic clips and labeled report fixtures were used. Native share sheets, cache pressure and device cancellation still require native/device validation; no native build was authorized. No providers, uploads or paid calls were used.
