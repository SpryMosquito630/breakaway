# Technique review to practice options — November 16, 2026

A validated technique review with a non-null score, medium/high confidence and timestamped category evidence can show Choose a practice option below its observations. The player explicitly chooses a review area. Editorial links resolve only existing catalog drills that match today's space and equipment; they are general ball work, not a diagnosis or a prescribed correction. No unreviewed, insufficient-evidence or malformed report creates options.

Curated links:

- Body control: Touch and freeze / Sole rolls, for controlled positioning and balance during ball work.
- Striking action: Push & follow / Wall pass & receive / Partner passing, for controlled inside-foot passing contact.
- Follow-through: Push & follow / Partner passing, for continuing toward the ball or moving after a gentle pass.

The UI shows the provider's actual category observation, its seekable timestamp, drill name, cue, skill, space and equipment. User taps Add to plan; the shared Coach plan-action helper revalidates against current data, including active session, equipment, plan capacity and program restrictions. Undo uses the same revision fence and keeps later manual edits. Merely viewing a report or selecting an area changes no training data. Scores and reports are unchanged by plan edits.

## Verification

38 focused tests pass across replay batches, effect-owned native player construction and Coach plan actions. New tests reject missing/low-confidence/malformed evidence, resolve only known compatible drills, cover missing catalog entries, prove options do not mutate data, and exercise explicit addition plus protected undo. Player-pair tests inject second-allocation failure, configuration failure and one-side cleanup failure.

The comparison player lifetime now begins inside an effect and ends with its cleanup; render creates no native player. Browser recheck after a fresh bundle load confirmed paired play/pause, two URL releases and no retained video nodes.

Browser localhost:8086 with clearly labeled QA report data passed: selecting an area; explicit Add; persisted plan inclusion; Undo restoring the normalized saved plan/customized state; exclusion of wall practice without a wall; exact evidence seek; and no options on an unreviewed clip. Visually inspected 390-wide Dark and 320-wide Light with no horizontal overflow. Artifacts: `output/playwright/batch3-analysis-practice-added-390-dark.png`, `output/playwright/batch3-analysis-practice-320-light.png`.

Repository typecheck still reports only the preserved sync duplicate test missing `ReplayDriver.update`. Native release behavior still requires device validation. No provider calls, native builds, uploads or deployment occurred.

Manual player selection is not implemented. The precise missing backend contracts and validation requirements are documented separately in `docs/analysis-player-selection-prerequisites.md`.
