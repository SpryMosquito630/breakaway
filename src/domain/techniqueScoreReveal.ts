import { gradedShotTechnique } from "./shotTechnique";

export const TECHNIQUE_REVEAL_READING_HOLD_MS = 1000;

/** Count with the base arc, brighten the earned arc once, then hold for reading. */
export const TECHNIQUE_REVEAL_TIMING = {
  headingDurationMs: 220,
  ringDelayMs: 200,
  ringDurationMs: 3200,
  scoreDelayMs: 0,
  scoreDurationMs: 200,
  reducedScoreDurationMs: 160,
  sweepDelayMs: 3600,
  sweepDurationMs: 1000,
  accentsDelayMs: 4500,
  accentsDurationMs: 800,
  exitDurationMs: 200,
} as const;

/** A mode's visual build ends before its one-second reading hold and short exit. */
export function techniqueScoreRevealSchedule(reducedMotion: boolean) {
  const timing = TECHNIQUE_REVEAL_TIMING;
  const buildEndMs = reducedMotion
    ? Math.max(timing.headingDurationMs, timing.reducedScoreDurationMs)
    : Math.max(
        timing.headingDurationMs,
        timing.ringDelayMs + timing.ringDurationMs,
        timing.scoreDelayMs + timing.scoreDurationMs,
        timing.sweepDelayMs + timing.sweepDurationMs,
        timing.accentsDelayMs + timing.accentsDurationMs,
      );
  const exitStartMs = buildEndMs + TECHNIQUE_REVEAL_READING_HOLD_MS;
  return { buildEndMs, exitStartMs, durationMs: exitStartMs + timing.exitDurationMs };
}

export const TECHNIQUE_REVEAL_DURATION_MS =
  techniqueScoreRevealSchedule(false).durationMs;

/** Only an explicitly begun, still-current analysis can reveal a verified score. */
export function createTechniqueScoreRevealGate() {
  let generation = 0;
  let pending: number | null = null;
  return {
    begin() {
      pending = ++generation;
      return pending;
    },
    cancel() {
      generation++;
      pending = null;
    },
    complete(ticket: number, review: unknown, duration: number): number | null {
      if (ticket !== pending) return null;
      pending = null;
      return gradedShotTechnique(review, duration) ? review.score : null;
    },
  };
}
