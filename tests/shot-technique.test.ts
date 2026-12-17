import test from "node:test";
import assert from "node:assert/strict";
import { validShotTechnique, type ShotTechnique } from "../src/domain/shotTechnique";
const result = (): ShotTechnique => ({
  source: "gemini",
  subjective: true,
  label: "AI coaching estimate",
  score: 75,
  confidence: "medium",
  shotStyle: "instep",
  summary: "Synthetic visible sequence",
  limitations: "Subjective test fixture",
  categories: [
    {
      id: "body_control",
      score: 75,
      reason: "Visible body control",
      timestampSeconds: 0.2,
    },
    {
      id: "striking_action",
      score: 75,
      reason: "Visible striking action",
      timestampSeconds: 0.4,
    },
    {
      id: "follow_through",
      score: 75,
      reason: "Visible continuation",
      timestampSeconds: 0.6,
    },
  ],
  improvement: { text: "Synthetic visible improvement", timestampSeconds: 0.6 },
  durationSeconds: 1,
  sampledFrames: 5,
});
test("technique score is accepted only with a consistent subjective total and timestamped categories", () => {
  const value = result();
  assert.equal(validShotTechnique(value, 1), true);
  for (const corrupt of [
    { ...value, score: 99 },
    { ...value, subjective: false },
    { ...value, durationSeconds: 3 },
    { ...value, improvement: { text: "Invalid time", timestampSeconds: 2 } },
    { ...value, categories: [...value.categories.slice(0, 2), value.categories[0]] },
    {
      ...value,
      categories: value.categories.map((c) => ({ ...c, timestampSeconds: null })),
    },
  ])
    assert.equal(validShotTechnique(corrupt, 1), false);
});
test("an all-null abstention never becomes zero or borrows unrelated category scores", () => {
  const value = {
    ...result(),
    score: null,
    confidence: "low" as const,
    categories: result().categories.map((c) => ({ ...c, score: null })),
    improvement: null,
  };
  assert.equal(validShotTechnique(value, 1), true);
  assert.equal(validShotTechnique({ ...value, score: 0 }, 1), false);
  assert.equal(
    validShotTechnique({ ...value, categories: result().categories }, 1),
    false,
  );
});
test("malformed ratings and out of clip evidence are rejected", () => {
  for (const bad of [-1, 101, NaN, Infinity, 2.5, "75"])
    assert.equal(validShotTechnique({ ...result(), score: bad }, 1), false);
  assert.equal(
    validShotTechnique(
      {
        ...result(),
        categories: result().categories.map((c) => ({ ...c, timestampSeconds: 2 })),
      },
      1,
    ),
    false,
  );
  assert.equal(validShotTechnique(null, 1), false);
});

test("saved OpenAI and Gemini reviews preserve their actual source; other sources are rejected", () => {
  for (const source of ["openai", "gemini"])
    assert.equal(validShotTechnique({ ...result(), source }, 1), true);
  for (const source of ["unknown", undefined, null])
    assert.equal(validShotTechnique({ ...result(), source }, 1), false);
});

test("partial visible categories support a low-confidence estimate with half-up averaging and zero preserved", () => {
  const partial = {
    ...result(),
    score: 13,
    confidence: "low",
    categories: result().categories.map((c, i) => ({
      ...c,
      score: [0, 25, null][i],
      timestampSeconds: i === 2 ? null : c.timestampSeconds,
    })),
  };
  assert.equal(validShotTechnique(partial, 1), true);
  assert.equal(validShotTechnique({ ...partial, score: 12 }, 1), false);
  const zero = {
    ...partial,
    score: 0,
    categories: partial.categories.map((c, i) =>
      i === 1 ? { ...c, score: null, timestampSeconds: null } : c,
    ),
  };
  assert.equal(validShotTechnique(zero, 1), true);
  assert.equal(
    validShotTechnique(
      {
        ...zero,
        categories: zero.categories.map((c) => ({
          ...c,
          score: null,
          timestampSeconds: null,
        })),
      },
      1,
    ),
    false,
  );
});

test("explicit strengths must reference a scored category and its exact internal evidence moment", () => {
  const value = result();
  const strength = {
    categoryId: value.categories[0].id,
    text: "You keep your body centered.",
    timestampSeconds: value.categories[0].timestampSeconds!,
  };
  assert.equal(validShotTechnique({ ...value, strengths: [strength] }, 1), true);
  assert.equal(validShotTechnique({ ...value, strengths: [] }, 1), true);
  for (const strengths of [
    null,
    [{ ...strength, categoryId: "power" }],
    [{ ...strength, text: "" }],
    [{ ...strength, timestampSeconds: 0.99 }],
    Array(4).fill(strength),
  ])
    assert.equal(validShotTechnique({ ...value, strengths }, 1), false);
  const unsupported = {
    ...value,
    score: 75,
    strengths: [strength],
    categories: value.categories.map((c, i) => ({ ...c, score: i === 0 ? null : 75 })),
  };
  assert.equal(validShotTechnique(unsupported, 1), false);
});

test("new graded feedback cannot omit improvement or ground it in an unscored area", () => {
  const value = result();
  assert.equal(
    validShotTechnique({ ...value, strengths: [], improvement: null }, 1),
    false,
  );
  assert.equal(
    validShotTechnique(
      {
        ...value,
        strengths: [],
        improvement: { text: "Keep your body steady.", timestampSeconds: 0.99 },
      },
      1,
    ),
    false,
  );
});

test("new feedback cannot claim completion with only capture excuses as its improvement", () => {
  const value = result();
  assert.equal(
    validShotTechnique(
      {
        ...value,
        strengths: [],
        improvement: { text: "The player was blurry at 0.600s.", timestampSeconds: 0.6 },
      },
      1,
    ),
    false,
  );
});
