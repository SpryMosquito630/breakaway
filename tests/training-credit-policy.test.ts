import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import {
  advance,
  initialData,
  makeSession,
  normalizeHistoryCredit,
  recap,
  replaceActiveDrill,
  type DrillResult,
  type History,
} from "../src/domain/model";
import { restoreAppData } from "../src/domain/storage";
import { trainingChecklist } from "../src/domain/trainingChecklist";
import { progressReport } from "../src/domain/progressReport";
import { practiceResultSummary } from "../src/domain/practiceActions";
import { deriveProgression, practiceEvents } from "../src/progression/engine";
import { practiceEventsToSync } from "../src/social/networkSync";
import {
  fullyCompletedSession,
  initialAchievementTrackLedger,
  recordAchievementTraining,
  restoreAchievementTrackLedger,
} from "../src/social/achievementTrackLedger";

const now = new Date("2026-12-13T12:00:00Z");
const row = (
  id: string,
  seconds: number,
  status: DrillResult["status"] = "partial",
): DrillResult => ({ id, version: 1, difficulty: 1, seconds, status });
const history = (drillRows: DrillResult[], total = drillRows.length): History => ({
  id: "recorded-training",
  date: now.toISOString(),
  seconds: drillRows.reduce((sum, result) => sum + result.seconds, 0),
  done: 0,
  skipped: total,
  total,
  completed: false,
  drills: drillRows,
});

test("legacy positive-work rows receive the same credit live and after repeated restore", () => {
  const legacy = history([row("inside", 1), row("sole", 12), row("weak", 29)]);
  const original = JSON.stringify(legacy);
  const normalized = normalizeHistoryCredit(legacy);
  assert.equal(JSON.stringify(legacy), original);
  assert.equal(normalized.done, 3);
  assert.equal(normalized.skipped, 0);
  assert.equal(normalized.completed, true);
  assert.equal(normalized.seconds, 42);
  assert.equal(normalizeHistoryCredit(normalized), normalized);
  assert.equal(practiceResultSummary(legacy), undefined);
  const data = { ...initialData(), onboarded: true, history: [legacy] };
  const restored = restoreAppData(JSON.stringify(data), drills, now.getTime());
  const again = restoreAppData(JSON.stringify(restored), drills, now.getTime());
  assert.deepEqual(again.history, restored.history);
  assert.equal(JSON.stringify(restored.history[0]), JSON.stringify(normalized));
  assert.equal(trainingChecklist(data, [], now).completed, 3);
  assert.equal(progressReport(data, "all", now).complete, 1);
  const live = deriveProgression(data, drills, now);
  assert.equal(live.practiceXP, 30);
  assert.deepEqual(deriveProgression(restored, drills, now), live);
  assert.deepEqual(practiceEventsToSync(live.events, new Set()), live.events);
  assert.equal(fullyCompletedSession(legacy), true);
  const ledger = recordAchievementTraining(
    initialAchievementTrackLedger(),
    data,
    drills,
    now,
  );
  assert.equal(Object.keys(ledger.practice).length, 3);
  assert.equal(
    Object.keys(restoreAchievementTrackLedger(ledger, now).practice).length,
    3,
  );
});

test("one trained drill remains one of three; skipped or unknown work earns no credit", () => {
  const saved = history([row("inside", 2), row("sole", 0, "skipped")], 3);
  const normalized = normalizeHistoryCredit(saved);
  assert.equal(normalized.done, 1);
  assert.equal(normalized.total, 3);
  assert.equal(normalized.completed, false);
  assert.equal(normalized.skipped, 1);
  const data = { ...initialData(), history: [saved] };
  assert.equal(trainingChecklist(data, [], now).completed, 1);
  assert.equal(deriveProgression(data, drills, now).practiceXP, 10);
  assert.equal(fullyCompletedSession(saved), false);
  const unknown = { ...saved, drills: undefined };
  assert.equal(normalizeHistoryCredit(unknown), unknown);
  assert.equal(practiceEvents([unknown], drills, now).length, 0);
  const zero = history([row("inside", 0), row("sole", 0, "skipped")]);
  assert.equal(normalizeHistoryCredit(zero).done, 0);
  assert.equal(practiceEvents([zero], drills, now).length, 0);
});

test("replacement attempts retain actual work without completing untouched slots", () => {
  let active = makeSession(["inside", "sole", "weak"], 5, now.getTime(), drills);
  active = replaceActiveDrill(
    { ...active, elapsed: 2, blockElapsed: 2 },
    0,
    "turn",
    undefined,
    now.getTime(),
  );
  active = replaceActiveDrill(
    { ...active, elapsed: 5, blockElapsed: 3 },
    0,
    "gates",
    undefined,
    now.getTime(),
  );
  active = advance(active, true, now.getTime());
  const checklist = trainingChecklist({ ...initialData(), active }, [], now);
  assert.equal(checklist.completed, 1);
  assert.equal(checklist.rows[0].id, "turn");
  assert.equal(checklist.rows[0].status, "done");
  const saved = recap(active, now.getTime());
  assert.equal(saved.done, 1);
  assert.equal(saved.skipped, 0);
  assert.equal(saved.total, 3);
  assert.equal(saved.completed, false);
  assert.equal(saved.seconds, 5);
  assert.deepEqual(
    saved.drills?.map((result) => result.slot),
    [0, 0, 0],
  );
  const restored = restoreAppData(
    JSON.stringify({ ...initialData(), history: [saved] }),
    drills,
    now.getTime(),
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(restored.history[0])),
    JSON.parse(JSON.stringify(saved)),
  );
  assert.equal(fullyCompletedSession(saved), false);
});

test("legacy duplicate records stay deduplicated while revisions and stages remain distinct", () => {
  const original = row("inside", 1);
  const saved = history([
    original,
    original,
    { ...original, version: 2 },
    { ...original, difficulty: 2 },
  ]);
  assert.equal(normalizeHistoryCredit(saved).done, 3);
  const events = practiceEvents([saved, saved], drills, now);
  assert.equal(events.length, 3);
  assert.equal(new Set(events.map((event) => event.id)).size, 3);
  assert.equal(
    events.reduce((sum, event) => sum + event.seconds, 0),
    3,
  );
  const invalid = history([
    { ...original, version: 0 },
    { ...original, seconds: NaN },
  ]);
  assert.equal(normalizeHistoryCredit(invalid).done, 0);
  assert.equal(practiceEvents([invalid], drills, now).length, 0);
  const many = Array.from({ length: 30 }, (_, index) => ({
    ...history([original]),
    id: `short-${index}`,
  }));
  assert.equal(
    deriveProgression({ ...initialData(), history: many }, drills, now).practiceXP,
    200,
  );
});

test("legacy promotion preserves already admitted event IDs, seconds and budget precedence", () => {
  const early = row("inside", 30);
  const done = { ...early, seconds: 60, status: "done" as const };
  const saved = { ...history([early, done], 1), done: 1, skipped: 0, completed: true };
  const expected = practiceEvents([{ ...saved, drills: [done] }], drills, now);
  assert.equal(expected[0].seconds, 60);
  const restore = (value: History) =>
    restoreAppData(
      JSON.stringify({ ...initialData(), history: [value] }),
      drills,
      now.getTime(),
    ).history[0];
  for (const value of [
    saved,
    normalizeHistoryCredit(saved),
    restore(saved),
    restore(restore(saved)),
  ])
    assert.deepEqual(practiceEvents([value], drills, now), expected);
  const constrained = {
    ...history([row("inside", 1), row("sole", 30, "done")]),
    seconds: 30,
  };
  const preserved = practiceEvents(
    [{ ...constrained, drills: [constrained.drills![1]] }],
    drills,
    now,
  );
  for (const value of [
    constrained,
    normalizeHistoryCredit(constrained),
    restore(constrained),
  ])
    assert.deepEqual(practiceEvents([value], drills, now), preserved);
});

test("short imported done rows cannot replace immutable previously qualifying events", () => {
  const oldDone = row("inside", 60, "done");
  const short = row("inside", 1, "done");
  const saved = { ...history([short, oldDone], 1), done: 1, skipped: 0, completed: true };
  const old = practiceEvents([{ ...saved, drills: [oldDone] }], drills, now);
  assert.deepEqual(practiceEvents([saved], drills, now), old);
  const other = { ...saved, drills: [row("sole", 1, "done"), oldDone], seconds: 60 };
  assert.deepEqual(practiceEvents([other], drills, now), old);
});

test("fractional imports and rounded replacement attempts use the same whole-second budget as XP", () => {
  for (const saved of [
    { ...history([row("inside", 1), row("sole", 1)]), seconds: 1.5 },
    {
      ...history(
        [
          { ...row("inside", 1), slot: 0 },
          { ...row("turn", 1), slot: 0 },
          { ...row("sole", 1), slot: 1 },
        ],
        2,
      ),
      seconds: 2,
    },
  ]) {
    const normalized = normalizeHistoryCredit(saved);
    assert.equal(normalized.done, 1);
    assert.equal(normalized.completed, false);
    assert.ok(
      practiceEvents([saved], drills, now).reduce(
        (sum, event) => sum + event.seconds,
        0,
      ) <= Math.floor(saved.seconds),
    );
    const restored = restoreAppData(
      JSON.stringify({ ...initialData(), history: [saved] }),
      drills,
      now.getTime(),
    );
    assert.equal(restored.history[0].done, 1);
    assert.deepEqual(
      practiceEvents(restored.history, drills, now),
      practiceEvents([saved], drills, now),
    );
  }
});
