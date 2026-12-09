# Authored drill presentation

`src/i18n/presentDrill.ts` produces render-only English or Spanish drill copies. Keep original domain objects for planning, progress, session creation, snapshots, exports and persistence. Do not save the translated copy.

Coverage: 30 built-in drills, all 90 difficulty variants, 317 unique names/cues/steps/tips/labels/targets, 60 watch/mistake prompts and 28 schematic movement captions. Stable IDs, revision/stage numbers, equipment, skill enums, geometry and timing data remain unchanged. Exact authored ID/revision/field matches are required. Unknown IDs, stale revisions and edited text stay verbatim. Translation does not scan or replace arbitrary player text.

`presentDrillInstruction(id, suppliedInstruction, locale)` and `presentDrillMovement(id, suppliedMovement, locale)` check the supplied content against the canonical authored prompt/caption before presenting its translation. Movement paths and equipment are retained exactly. `presentDrillTarget(drill, rawTarget, durationSeconds, locale)` localizes the authored pacing display using totals and the elapsed label returned by the existing domain helper; it does not duplicate pacing calculations.

Run `npx tsx --test tests/drillLocalization.test.ts` for full source/translation parity, all 90 stage presentations, numeric duration/repetition/rest preservation, original immutability, custom/edited content preservation and goalkeeper safety checks. The parity check fails if authored drill text changes without a corresponding translation update.

Spanish is neutral football vocabulary prepared for preview. No qualified human Spanish coaching/language review has been performed. Before claiming release-quality localization, review the Spanish in the running interface for accuracy, readability, regional vocabulary and text layout; obtain a human language review of safety instructions. Automated tests establish coverage and preservation, not linguistic certification.
