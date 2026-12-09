# Local product measurement

The default-off local diagnostics feature measures accepted operations across setup, practice, planning and analysis. Settings → Local diagnostics exports the actual retained counts plus a grouped report. This is local operational evidence, with no remote analytics SDK, automatic upload, user identifier or claim of a conversion funnel.

## Decisions and triggers

| Question | Event | Accepted trigger |
| --- | --- | --- |
| Is setup being completed? | `setup.completed` | Successful normal training save changes onboarded from false to true. |
| Is practice being used and finished? | `practice.started`, `practice.completed`, `practice.ended_early` | Successful normal training save creates active practice or adds a nonzero-duration history entry. |
| Are players saving plans and assessments? | `plan.saved`, `assessment.saved` | Successful normal save changes a customized plan or adds an assessment. No test value enters diagnostics. |
| Are analysis requests reaching transport and returning valid contracts? | `analysis.requested`, `analysis.completed`, `analysis.failed`, `analysis.cancelled` | Pose/technique request dispatch immediately before transport send; then accepted parsed/validated response, dispatched failure, or observed abort. Preparation, permission, authentication and validation failures before dispatch produce no request event. |
| Are local recovery/content tools used? | `backup.exported`, `offline.opened` | Existing explicit backup export and offline-library visit boundaries. |

Setup, practice, plan and assessment events run after persistence commits. Loading, import, restoring backups, rerendering and resetting do not fabricate training activity. Successful retry counts the previously unsaved transition once. Analysis counts describe individual requests, including retries and separate pose/technique calls. A contract accepted by the service layer can still fail later UI/video alignment checks; completed is not a full review-journey completion.

## Reading the export

The existing v1 export remains compatible: `days` contains only fixed allowlisted positive integer counters, keyed by UTC date. The added `report` contains independent totals grouped into setup, practice, planning, analysis and local tools, the exact retained date window, days with activity, and interpretation limits.

Do not calculate conversion or success rates from these totals. Request and terminal outcome can fall on opposite sides of midnight, retention expiry, a clear, opt-in/opt-out, reload or process exit. Starts and completions are not paired. An empty count can mean no activity or no observation. The report deliberately has no unique-user count, session linking, cohort, completion percentage, duration or performance claim. No persistent operation identifier is needed.

Retention includes today and the preceding 29 UTC calendar dates. Reads/exports and subsequent events sanitize old data; there is no background expiry process while the app is closed. Turning diagnostics off clears the store; Clear counts preserves opt-in; Reset all data returns it to off. Storage errors remain visible, recording never blocks product actions, and exporting while a read/write error or reset is unresolved is rejected rather than presenting unsaved counts as persisted evidence. Retry does not replay the event.

No profile fields, names, ages, free text, questions, test values, drill IDs, clip data or operation IDs are accepted. Collection has a one-argument fixed event enum with runtime allowlisting and sanitized restore. This implementation does not add providers, network calls, authorization, service configuration or deployment.

## Verification

`tests/diagnostics.test.ts`, `tests/diagnostics-integration.test.ts`, and `tests/diagnostics-controller.test.ts` cover default-off/no disk writes, allowlist/privacy stripping, 30-day UTC retention, invalid/future dates, actual committed training transitions, failed save/retry deduplication, import/reset silence, failed diagnostics callback isolation, controller clear/disable/reset, independent counts without fabricated rates, blocked exports for failed persistence, and read failure recovery.

`tests/analysis-request-lifecycle.test.ts` exercises the actual analysis lifecycle helper: dispatch, accepted contract, validation/auth failure before dispatch, provider/schema failure after dispatch, cancellation, and diagnostics callback failure isolation. Native sharing and device process-exit behavior require native-device verification.

Isolated browser QA on the local Expo web preview (port 8086) passed seven checks in `tools/qa/measurement-flow.js`: default-off offline visit creates no diagnostics storage; an actual practice start records once; actual timed early ending records once without duplicating the start; reload does not recount; explicit JSON export succeeds; Clear preserves opt-in; disabling clears counts. The fixture seeds an onboarded plan only; practice counters are created through the real app UI and accepted storage transitions. The exported file was inspected and contains exactly one start and one early ending, zero invented setup/analysis activity, and the grouped report. Screenshot reviewed at 390×844. Evidence: `output/playwright/measurement-real-practice-export.json` and `output/playwright/measurement-real-practice-390.png`.
