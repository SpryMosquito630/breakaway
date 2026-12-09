# Program and offline library localization

Spanish presentation covers all five authored four-week programs (20 stage titles,
goals and rules), the selector, stage progress, setup constraints, checkpoint timing,
accessibility labels, and weekly review/adaptation explanations. Display helpers retain
canonical program/drill IDs, curricula, session minutes, schedule days, counts and stage
rules. Edited program fields and unknown guidance remain verbatim. These helpers are
render-only and must never be passed to planning or storage.

The offline library and its export controls present authored program/drill names,
media counts, progress, cancellation, retry errors and save results in the selected
language. An explicit note identifies exported content as English. ZIP contents,
standalone player, canonical filenames, SHA-256 manifests and media remain unchanged.

## Verification (November 17, 2026)

- `npx tsx --test tests/i18n-program.test.ts tests/training-program.test.ts tests/offline-package.test.ts tests/offline-foundations.test.ts`: 19 passing tests, including all five actual ZIP roundtrips and checksum validation.
- Isolated Playwright session `program-es` on port 8086, page-local HMR websocket closure. No shared browser data changed.
- `tools/qa/program-localization-flow.js`: all five program selectors and four-week setup in Spanish, actual weak-foot start, canonical persisted ID, unchanged 20 minutes and Mon/Wed/Fri schedule, localized current progress/checkpoint instructions; no page overflow at 320/390 pixels.
- `tools/qa/offline-package-localization.js`: actual progress, cancel without download, corrupt asset with Spanish recovery guidance, no corrupt download, retry to actual goalkeeper ZIP, truthful Spanish save result, no page overflow at 320/390 pixels.
- Screenshots visually inspected: `output/playwright/program-es-selector-320.png`, `program-es-progress-320.png`, `program-es-progress-390.png`, `offline-library-export-es-320.png`, and `offline-library-export-es-390.png`.
- Actual browser export: `output/playwright/offline-package/spanish-live-goalkeeper.zip`, canonical download filename `breakaway-goalkeeper-4-week.zip`.

Native builds, native share-sheet interactions, paid services and deployment were outside
this verification. Export language is the existing English authored package; this change
localizes its in-app controls only.
