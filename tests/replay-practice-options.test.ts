import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import { allowed, initialData } from "../src/domain/model";
import type { ShotTechnique } from "../src/domain/shotTechnique";
import {
  techniquePracticeOptions,
  TECHNIQUE_PRACTICE_CANDIDATES,
} from "../src/replays/practiceOptions";
import { addCoachDrillToPlan, undoCoachPlanAction } from "../src/coachAi/planAction";
const now = new Date("2026-11-16T12:00:00");
const review: ShotTechnique = {
  source: "gemini",
  subjective: true,
  label: "AI coaching estimate",
  score: 70,
  confidence: "medium",
  shotStyle: "Instep",
  summary: "Visible test action",
  limitations: "One view",
  durationSeconds: 3,
  sampledFrames: 3,
  categories: (["body_control", "striking_action", "follow_through"] as const).map(
    (id) => ({ id, score: 70, reason: "Visible test observation", timestampSeconds: 1 }),
  ),
  improvement: null,
};
test("curated options require a validated scored report with confidence and timestamp evidence", () => {
  const data = initialData();
  for (const candidate of [
    null,
    {
      ...review,
      score: null,
      confidence: "low",
      categories: review.categories.map((c) => ({
        ...c,
        score: null,
        timestampSeconds: null,
      })),
    },
    { ...review, confidence: "low" },
    {
      ...review,
      categories: review.categories.map((c) => ({ ...c, timestampSeconds: null })),
    },
    { ...review, score: 99 },
  ])
    assert.deepEqual(
      techniquePracticeOptions(candidate as ShotTechnique | null, 3, data, drills, now),
      [],
    );
  assert.deepEqual(techniquePracticeOptions(review, 10, data, drills, now), []);
});
test("editorial links resolve only real compatible catalog drills and never mutate the plan", () => {
  const data = initialData(),
    before = JSON.stringify(data);
  const result = techniquePracticeOptions(review, 3, data, drills, now);
  assert.equal(JSON.stringify(data), before);
  assert.deepEqual(
    result.map((row) => row.drills.map((d) => d.id)),
    [["foundation-stop", "sole"], ["push"], ["push"]],
  );
  for (const row of result)
    for (const drill of row.drills) {
      assert.ok(allowed(drill, data.profile));
      assert.ok(drills.includes(drill));
      assert.ok(TECHNIQUE_PRACTICE_CANDIDATES[row.id].some((id) => id === drill.id));
    }
  assert.equal(
    techniquePracticeOptions(review, 3, data, [], now).every((row) => !row.drills.length),
    true,
  );
  const equipped = {
    ...data,
    profile: { ...data.profile, gear: ["wall", "partner"], space: "Open space" },
  };
  assert.deepEqual(
    techniquePracticeOptions(review, 3, equipped, drills, now)[1].drills.map((d) => d.id),
    ["push", "wall", "partner"],
  );
});
test("selected real practice option uses explicit add and fenced undo without changing the report", () => {
  const data = initialData(),
    snapshot = JSON.stringify(review);
  const option = techniquePracticeOptions(review, 3, data, drills, now)[0].drills[0];
  const added = addCoachDrillToPlan(data, drills, option.id, now);
  assert.equal(added.status, "added");
  if (added.status !== "added") return;
  assert.ok(added.data.plan.includes(option.id));
  assert.deepEqual(undoCoachPlanAction(added.data, added.undo), data);
  assert.equal(
    undoCoachPlanAction(
      { ...added.data, profile: { ...data.profile, minutes: 20 } },
      added.undo,
    ),
    null,
  );
  assert.equal(JSON.stringify(review), snapshot);
});

test("saved practice reasons omit third-person timecodes and capture excuses without changing evidence", () => {
  const saved = {
    ...review,
    categories: review.categories.map((c) => ({
      ...c,
      reason: "At 1.000s the player is blurry. You keep your body steady.",
    })),
  };
  const options = techniquePracticeOptions(saved, 3, initialData(), drills, now);
  assert.equal(options.length, 3);
  assert.ok(
    options.every(
      (option) => option.reason === "You keep your body steady." && option.time === 1,
    ),
  );
  assert.match(saved.categories[0].reason, /player/);
});
