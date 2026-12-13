import { validShotTechnique } from "./shotTechnique";

export const TECHNIQUE_REVEAL_DURATION_MS = 8600;

/** Deliberate buildup, score landing, then a readable hold before feedback opens. */
export const TECHNIQUE_REVEAL_TIMING = {
  headingDurationMs: 220,
  ringDelayMs: 200,
  ringDurationMs: 3200,
  scoreDelayMs: 4400,
  scoreDurationMs: 600,
  accentsDelayMs: 4500,
  accentsDurationMs: 800,
  exitDurationMs: 200,
} as const;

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
      return validShotTechnique(review, duration) && review.score !== null
        ? review.score
        : null;
    },
  };
}
