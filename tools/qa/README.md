# Preview quality checks

Use an isolated Playwright CLI session on the Breakaway preview (8086). Never run
these fixture-writing scripts in a personal browser context or against another app.
They replace local training data only in the selected browser context.

```sh
bash ~/.codex/skills/playwright/scripts/playwright_cli.sh -s=visual-overnight open http://localhost:8086
bash ~/.codex/skills/playwright/scripts/playwright_cli.sh -s=visual-overnight run-code --filename tools/qa/visual-regression.js
```

The visual script captures 36 cases: 320/390/768 CSS pixels, dark/light, and Train,
long custom drill, full/empty skill profile, populated report and empty notebook.
It asserts the long custom drill survived restore, freezes the local calendar to
November 16, 2026, waits for fonts and navigation, and requests reduced motion.
It checks rendered control bounds (44px), accessible names, horizontal overflow,
flat-surface computed text contrast, player mounts and runtime errors. Contrast
checks are a useful floor, not WCAG certification: images, gradients, text rendering,
pseudo-elements, native accessibility trees and dynamic text scaling need separate
review. Offscreen content is inspected for metrics but screenshots cover the visible
viewport. Navigation animations are recorded, not automatically failed.

Candidates default to `output/playwright/visual-2026-11-17`. To capture a later run
without replacing those candidates, create an output directory and set the browser
sessionStorage key `visual-output-directory` to that relative path before running.
For a scoped refresh, set `visual-capture-scenes` to a JSON array of scene suffixes
(e.g. `["report-full", "notebook-empty"]`); unset it for the full matrix. The script
still navigates the whole path but only records those scenes. Merge those results
by capture name into the existing source-stable metrics after confirming the other
surfaces were unchanged. Never silently treat a partial result as a full run.

Read `visual-regression-result` from sessionStorage after the run and save its
parsed JSON as `metrics.json` in the candidate directory. CLI `eval` wraps the
returned string in JSON; unwrap that string once before writing the object.

```sh
python3 tools/qa/compare-visuals.py tools/qa/visual-manifest.json CANDIDATE_DIR CANDIDATE_DIR/metrics.json
```

The manifest records visually reviewed capture hashes. Comparison never updates
it or copies screenshots. A changed or missing PNG or failing semantic measurement
returns nonzero and requires review. Hash comparison is strict: pin browser, OS,
fonts and device scale for repeatability; it intentionally cannot distinguish
antialiasing from a layout regression. Do not bless a new run automatically.
Existing user goldens are never touched. Screenshots in `output/` are local review
artifacts; the manifest preserves their identities and review observations.

`training-flow.js` separately exercises timed practice and assessment accounting
using an isolated controlled browser clock. `media-performance.js` covers explicit
video play, navigation cleanup, focus and a bounded large-fixture browser sanity
check. All results describe development web behavior; native hardware performance,
VoiceOver/TalkBack, lock screen behavior and Dynamic Type require device checks.

`notebook-report-flow.js` exercises blank-note validation, keeping an unsaved draft,
actual note persistence/search, editing an unlinked note from a different session,
actual period totals and negative test changes, and a real report-file download.
Use its own named isolated browser. Browser confirmation was manually exercised;
the reusable script stubs the confirmation answer for uninterrupted automation.
Native share sheets/PDF and screen-reader behavior are not established by this script.

`coach-exchange-flow.js` verifies real progress and session downloads, file import, explicit plan replacement/Undo and narrow layouts. `adaptive-practice-flow.js` verifies suggestions from real raw test fixtures, actual guarded Add, persisted Undo and unchanged workload/history. Both replace only their isolated context's training data.

`python3 tools/qa/canonical-check.py` creates a disposable copy of tracked/nonignored source, filters untouched sync duplicates named `* 2.*`, links the existing dependencies, and runs TypeScript, all canonical test files and formatting. It never deletes/modifies duplicates in the real workspace. Logs go to `work/canonical-check/`; the scratch copy is removed afterward. This distinguishes canonical source regressions from the existing duplicate test/photo artifacts. It is a snapshot check: rerun after source changes, not a claim about later edits.

The November17 continuation baseline is `tools/qa/visual-continuation-manifest.json`. It was created after independent/coordinator visual review and a six-Train-capture refresh for the tablet portrait crop. The original manifest remains unchanged. Current candidates/metrics live in `output/playwright/visual-continuation-2026-11-17`; compare this explicit continuation manifest against that directory. Review evidence and limits are recorded alongside the candidate images.
