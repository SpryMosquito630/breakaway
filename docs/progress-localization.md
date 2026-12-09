# Progress and assessment presentation

`src/i18n/progressCopy.ts` provides explicit Spanish authored copy for six skill labels, test protocols, history, raw results, score direction, personal touch growth and illustrative profile controls. Numeric measurement/scoring data stay in the canonical protocols; rendering cannot change scores, timestamps, timers or stored skill IDs. Existing user results remain raw values, with locale-aware number/date formatting.

Eight focused progress-localization/assessment tests passed. `tools/qa/progress-localization-flow.js` additionally exercised a real declining result, history sheet, setup confirmation, countdown, manual entry, save and return at 320 pixels. Saved value 14, skill passing, profile goal Passing and empty practice history remained canonical. Screenshots were visually reviewed; review caught and corrected score wrapping at the narrow width.

Artifacts: `output/playwright/progress-history-es-320.png`, `assessment-entry-es-320.png`, `progress-profile-es-320.png`. Browser confirmation and timer controls use an isolated fixture/context. Physical device delivery, screen-reader navigation and qualified Spanish review remain separate checks.
