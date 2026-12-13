import { validShotTechnique } from "./shotTechnique";

export const TECHNIQUE_REVEAL_DURATION_MS = 2600;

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
