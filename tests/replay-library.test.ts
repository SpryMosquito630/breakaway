import test from "node:test";
import assert from "node:assert/strict";
import { filterReplays } from "../src/replays/library";
import { techniqueMoments } from "../src/replays/evidence";
import type { SavedReplay } from "../src/replays/repository";
import type { ShotTechnique } from "../src/domain/shotTechnique";
const review: ShotTechnique = {
  source: "gemini",
  subjective: true,
  label: "AI coaching estimate",
  score: 70,
  confidence: "medium",
  shotStyle: "Instep",
  summary: "Test observation",
  limitations: "One camera view",
  durationSeconds: 3,
  sampledFrames: 3,
  categories: [
    {
      id: "body_control",
      score: 70,
      reason: "Body control observation",
      timestampSeconds: 2,
    },
    {
      id: "striking_action",
      score: 70,
      reason: "Striking observation",
      timestampSeconds: 1,
    },
    {
      id: "follow_through",
      score: 70,
      reason: "Follow-through observation",
      timestampSeconds: 3,
    },
  ],
  improvement: { text: "Next shot cue", timestampSeconds: 1.5 },
};
test("search combines case-insensitive title and tags and explicit reviewed filters", () => {
  const records = [
    { title: "Morning practice", tags: ["Left foot", "Shooting"] },
    { title: "Evening shooting", report: { technique: review } },
    { title: "Older replay" },
  ] as SavedReplay[];
  assert.deepEqual(filterReplays(records, " MORNING left ", "all"), [records[0]]);
  assert.deepEqual(filterReplays(records, "shooting", "reviewed"), [records[1]]);
  assert.deepEqual(filterReplays(records, "", "unreviewed"), [records[0], records[2]]);
  assert.deepEqual(filterReplays(records, "missing", "all"), []);
});
test("moment navigation uses exact provider evidence in chronological order", () => {
  const moments = techniqueMoments(review, 3);
  assert.deepEqual(
    moments.map((m) => [m.id, m.time]),
    [
      ["striking_action", 1],
      ["improvement", 1.5],
      ["body_control", 2],
      ["follow_through", 3],
    ],
  );
  assert.equal(moments[0].text, "Striking observation");
  assert.deepEqual(techniqueMoments(null, 3), []);
  assert.deepEqual(techniqueMoments({ ...review, durationSeconds: 20 }, 3), []);
  assert.deepEqual(
    techniqueMoments(
      {
        ...review,
        categories: review.categories.map((c) => ({ ...c, timestampSeconds: 8 })),
      },
      3,
    ),
    [],
  );
});
test("unscored reports never gain synthetic phases or missing timestamps", () => {
  const unscored: ShotTechnique = {
    ...review,
    score: null,
    confidence: "low",
    improvement: null,
    categories: review.categories.map((c) => ({
      ...c,
      score: null,
      timestampSeconds: null,
    })),
  };
  assert.deepEqual(techniqueMoments(unscored, 3), []);
  const oneEvidence = {
    ...unscored,
    categories: unscored.categories.map((c, index) => ({
      ...c,
      timestampSeconds: index === 1 ? 1.2 : null,
    })),
  };
  assert.deepEqual(
    techniqueMoments(oneEvidence, 3).map((m) => m.time),
    [1.2],
  );
});
