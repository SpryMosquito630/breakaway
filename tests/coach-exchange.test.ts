import assert from "node:assert/strict";
import test from "node:test";
import { initialData, makeSession } from "../src/domain/model";
import { drills } from "../src/data/drills";
import {
  createProgressShare,
  readProgressShare,
  readSessionAssignment,
  applySessionAssignment,
  undoSessionAssignment,
} from "../src/exchange/domain";
const now = new Date("2026-11-17T12:00:00");
const assignment = () =>
  readSessionAssignment(
    JSON.stringify({
      format: "breakaway-session",
      version: 1,
      id: "session-one",
      createdAt: now.toISOString(),
      from: "Coach",
      title: "Ball control",
      ids: ["sole"],
      minutes: 15,
      note: "Keep it close",
    }),
  );
test("sharing is opt-in by scope and strips private fields recursively", () => {
  const data = initialData();
  const share = createProgressShare(
    {
      ...data,
      practiceNotes: [
        {
          id: "private-note",
          date: now.toISOString(),
          kind: "training",
          focus: "private detail",
          next: "private next",
        },
      ],
    },
    { sessions: true, tests: false, plan: false },
    "Player",
    drills,
    now,
    "share-one",
  );
  assert.deepEqual(share.sessions, []);
  assert.ok(!("tests" in share));
  assert.ok(!("plan" in share));
  assert.ok(!JSON.stringify(share).includes("private"));
  const parsed = readProgressShare(
    JSON.stringify({
      ...share,
      email: "secret",
      sessions: [
        {
          date: now.toISOString(),
          seconds: 30,
          done: 1,
          total: 2,
          completed: false,
          secret: "private",
        },
      ],
    }),
  );
  assert.ok(!JSON.stringify(parsed).includes("secret"));
  assert.throws(() =>
    createProgressShare(
      data,
      { sessions: false, tests: false, plan: false },
      "Player",
      drills,
      now,
    ),
  );
});
test("exchange rejects malformed, oversized and coerced input", () => {
  for (const raw of ["[]", "null", "bad", "x".repeat(131073)])
    assert.throws(() => readProgressShare(raw));
  const value = assignment();
  for (const change of [
    { minutes: "15" },
    { ids: ["sole", "sole"] },
    { ids: [] },
    { note: "x".repeat(501) },
    { version: 2 },
  ])
    assert.throws(() => readSessionAssignment(JSON.stringify({ ...value, ...change })));
});
test("applying a session preserves history and profile; undo is fenced against later plan edits", () => {
  const before = initialData();
  const applied = applySessionAssignment(before, assignment(), drills, now);
  assert.deepEqual(applied.data.plan, ["sole"]);
  assert.equal(applied.data.planCustomized, true);
  assert.equal(applied.data.profile, before.profile);
  assert.equal(applied.data.history, before.history);
  const restored = undoSessionAssignment(applied.data, applied.undo)!;
  assert.deepEqual(restored.plan, before.plan);
  assert.equal(restored.planCustomized, before.planCustomized);
  assert.equal(
    undoSessionAssignment({ ...applied.data, plan: ["turn"] }, applied.undo),
    null,
  );
  assert.equal(
    undoSessionAssignment(
      { ...applied.data, active: makeSession(["sole"], 15) },
      applied.undo,
    ),
    null,
  );
});
test("unknown drills and active sessions cannot be applied", () => {
  const before = initialData();
  assert.throws(() =>
    applySessionAssignment(before, { ...assignment(), ids: ["missing"] }, drills, now),
  );
  assert.throws(() =>
    applySessionAssignment(
      { ...before, active: makeSession(["sole"], 15) },
      assignment(),
      drills,
      now,
    ),
  );
});
