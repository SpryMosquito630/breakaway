# Coach exchange — local file workflow

Settings → Coach exchange offers an explicit, bounded file exchange. A player chooses which scopes to share: up to 20 actual practice sessions and 12 self-recorded tests in the last 30 calendar days, and/or today's effective plan. Every scope defaults off. A user-entered label replaces automatic profile identity. Preview shows the exact allowlisted contents before the user exports JSON. Private notebook entries, account details, recordings, onboarding answers and unrelated stored fields are not included.

Review & plan opens a progress file without merging it into the reviewer's training history. A coach can select and order 1–8 locally known drills, a supported duration, a title, sender label and a short cue, then export a session file. The player imports that file, reviews the exact drill list, setup restrictions and sender label, and explicitly confirms replacing the manual plan. Programs retain their progress and can be resumed separately. Current readiness/match-day duration limits still apply. No active workout is replaced. Undo restores the previous plan only while the relevant training state has not changed.

Files are capped at 128 KB, schema/version checked and projected onto allowlisted fields. Imported practice remains self-recorded, not independently verified. Sender labels are file contents, not authenticated identities. Custom drills must already exist on the receiving installation. This workflow provides no linked accounts, guardian consent service, delivery service, remote permissions or revocation of exported copies. Shared snapshots are held in screen memory; training assignments become the existing persisted manual plan only after confirmation.

## Verification

`tests/coach-exchange.test.ts` checks scope opt-in, private-field stripping, malformed/oversized input, duration coercion, duplicated drill rejection, active-workout protection, unknown drill rejection, preservation of history/profile, and stale Undo fencing.

`tools/qa/coach-exchange-flow.js` runs in an isolated browser context at port 8086. It replaces only that context's training fixture and exercises a real progress-file download, a real session-file download, actual file import, a changed manual plan, persisted Undo and 320/390/768 layout bounds. Browser confirmation is stubbed to accept during repeatable automation; the native confirmation/share-sheet/file-picker flows require physical-device verification. Evidence resides under `output/playwright/coach-exchange-*`.

Native training backup import also now uses Expo 58's actual `File.pickFileAsync` result rather than a placeholder; cancellation and file-size bounds are handled. No native build or hardware verification is claimed.
