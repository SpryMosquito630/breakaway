import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  readServiceResponse,
  requireGradedShotReview,
  ServiceError,
} from "../src/coachAi/serviceResponse";
import { gradedShotTechnique, validShotTechnique } from "../src/domain/shotTechnique";
import { createTechniqueScoreRevealGate } from "../src/domain/techniqueScoreReveal";
const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/shot-review-score-contract.json", import.meta.url),
    "utf8",
  ),
);
test("actual backend normalized success shape parses with its derived grade and opens the verified score gate", async () => {
  const parsed = await readServiceResponse({
    ok: true,
    json: async () => structuredClone(fixture.success),
  });
  const accepted = requireGradedShotReview(parsed, fixture.duration);
  assert.equal(accepted.score, 75);
  const gate = createTechniqueScoreRevealGate();
  assert.equal(gate.complete(gate.begin(), accepted, fixture.duration), 75);
});
test("actual backend normalized abstention remains readable as history but is never successful graded analysis", async () => {
  const parsed = await readServiceResponse({
    ok: true,
    json: async () => structuredClone(fixture.abstained),
  });
  assert.equal(validShotTechnique(parsed, fixture.duration), true);
  assert.equal(gradedShotTechnique(parsed, fixture.duration), false);
  assert.throws(
    () => requireGradedShotReview(parsed, fixture.duration),
    (error: any) =>
      error instanceof ServiceError &&
      error.code === "ungraded_review" &&
      error.message.includes("no technique score"),
  );
});
test("zero is valid; null, missing, nonnumeric, inconsistent and ungrounded grades never become success", () => {
  const zero = {
    ...fixture.success,
    score: 0,
    categories: fixture.success.categories.map((c: any) => ({ ...c, score: 0 })),
  };
  assert.equal(requireGradedShotReview(zero, fixture.duration).score, 0);
  for (const score of [undefined, "75", Number.NaN, -1, 101, 2.5, 99]) {
    const invalid = { ...fixture.success, score };
    assert.throws(
      () => requireGradedShotReview(invalid, fixture.duration),
      (e: any) => e.code === "invalid_analysis_result",
    );
  }
  const ungrounded = {
    ...zero,
    categories: zero.categories.map((c: any) => ({ ...c, timestampSeconds: null })),
  };
  assert.throws(() => requireGradedShotReview(ungrounded, fixture.duration));
});

test("partial low-confidence backend shape uses only scored visible categories with the same half-up result", () => {
  const accepted = requireGradedShotReview(fixture.partial, fixture.duration);
  assert.equal(accepted.score, 13);
  assert.equal(accepted.confidence, "low");
  assert.equal(accepted.categories[2].score, null);
  const gate = createTechniqueScoreRevealGate();
  assert.equal(gate.complete(gate.begin(), accepted, fixture.duration), 13);
  assert.throws(() =>
    requireGradedShotReview({ ...fixture.partial, score: 12 }, fixture.duration),
  );
});
