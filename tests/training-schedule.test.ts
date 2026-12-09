import test from "node:test";
import assert from "node:assert/strict";
import { initialData, makeSession } from "../src/domain/model";
import {
  moveScheduledSession,
  nextScheduledDate,
  sanitizeScheduleOverrides,
  scheduleForDate,
} from "../src/domain/trainingSchedule";
import {
  combinedCatalog,
  profileForToday,
  reorderDrill,
  trainingAdaptation,
  trainingPlanToday,
} from "../src/domain/training";
import { drills } from "../src/data/drills";
import { restoreAppData } from "../src/domain/storage";
import {
  sessionForToday,
  sessionMinutesToday,
  sessionTimingPreview,
} from "../src/domain/sessionTime";
import { startTrainingProgram } from "../src/domain/trainingProgram";
const monday = new Date(2026, 10, 16, 20);
const date = (day: number) => new Date(2026, 10, 16 + day, 20);

test("move one future training intention within its week; retain matches, recurring days and history", () => {
  const original = initialData();
  original.trainingPreferences = { weeklyTarget: 3, matchDays: ["Wed"] };
  const moved = moveScheduledSession(original, "2026-11-18", "2026-11-19", monday);
  assert.notEqual(moved, original);
  assert.equal(scheduleForDate(moved, date(2)).match, true);
  assert.equal(scheduleForDate(moved, date(2)).planned, false);
  assert.equal(scheduleForDate(moved, date(3)).planned, true);
  assert.equal(moved.profile, original.profile);
  assert.equal(moved.history, original.history);
  assert.deepEqual(moved.trainingPreferences!.matchDays, ["Wed"]);
  const restored = restoreAppData(
    JSON.stringify(moved),
    combinedCatalog(drills, moved),
    monday.getTime(),
  )!;
  assert.deepEqual(
    restored.trainingPreferences!.scheduleOverrides,
    moved.trainingPreferences!.scheduleOverrides,
  );
});
test("rescheduling rejects active/completed/past/occupied/match/cross-week dates and invalid calendars", () => {
  const base = initialData();
  const done = {
    id: "done",
    date: monday.toISOString(),
    seconds: 120,
    done: 1,
    skipped: 0,
    total: 1,
    completed: true,
  };
  for (const [from, to] of [
    ["2026-11-16", "2026-11-18"],
    ["2026-11-16", "2026-11-23"],
    ["2026-11-15", "2026-11-17"],
    ["2026-11-16", "2026-11-31"],
  ])
    assert.equal(moveScheduledSession(base, from, to, monday), base);
  const completed = { ...base, history: [done] };
  assert.equal(
    moveScheduledSession(completed, "2026-11-16", "2026-11-17", monday),
    completed,
  );
  assert.equal(
    moveScheduledSession(completed, "2026-11-18", "2026-11-16", monday),
    completed,
  );
  const active = { ...base, active: makeSession(["sole"], 15) };
  assert.equal(moveScheduledSession(active, "2026-11-16", "2026-11-17", monday), active);
  const matches = {
    ...base,
    trainingPreferences: { weeklyTarget: 3, matchDays: ["Tue"] },
  };
  assert.equal(
    moveScheduledSession(matches, "2026-11-16", "2026-11-17", monday),
    matches,
  );
  const moved = moveScheduledSession(base, "2026-11-16", "2026-11-17", monday);
  assert.equal(scheduleForDate(moved, date(0)).planned, false);
  assert.equal(scheduleForDate(moved, date(1)).planned, true);
  assert.equal(nextScheduledDate(moved, monday)!.getDate(), 17);
  assert.equal(moveScheduledSession(moved, "2026-11-18", "2026-11-17", monday), moved);
});
test("malformed override entries are discarded and duplicate dates have one explicit final intent", () => {
  assert.deepEqual(
    sanitizeScheduleOverrides([
      { date: "2026-02-30", kind: "train" },
      null,
      { date: "2026-11-16", kind: "train" },
      { date: "2026-11-16", kind: "rest" },
      { date: "2026-11-17", kind: "other" },
    ]),
    [{ date: "2026-11-16", kind: "rest" }],
  );
});
test("today-only space and equipment filter every program session and expire without changing the saved profile", () => {
  const base = startTrainingProgram(initialData(), monday, "forward-4-week");
  base.profile = { ...base.profile, space: "Open space", gear: ["markers"] };
  base.dailyReadiness = {
    date: "2026-11-16",
    energy: "Usual",
    space: "Small space",
    gear: [],
  };
  const catalog = combinedCatalog(drills, base);
  assert.equal(profileForToday(base, monday).space, "Small space");
  for (const id of trainingPlanToday(base, catalog, monday)) {
    const drill = catalog.find((d) => d.id === id)!;
    assert.equal(drill.space, "Small space");
    assert.equal(drill.gear.length, 0);
  }
  assert.equal(profileForToday(base, date(1)).space, "Open space");
  const restored = restoreAppData(JSON.stringify(base), catalog, monday.getTime())!;
  assert.equal(restored.dailyReadiness!.space, "Small space");
  const session = sessionForToday(base, catalog, monday);
  const changed = {
    ...base,
    active: session,
    dailyReadiness: { ...base.dailyReadiness, space: "Open space" as const },
  };
  assert.equal(sessionForToday(changed, catalog, monday), session);
});
test("effort recommendations cite saved challenging recaps and do not change time or invent skill", () => {
  const base = initialData();
  base.profile.minutes = 20;
  base.history = [0, 1].map((i) => ({
    id: String(i),
    date: date(i).toISOString(),
    seconds: 120,
    done: 1,
    skipped: 0,
    total: 1,
    completed: true,
    effort: "Challenging",
  }));
  assert.match(
    trainingAdaptation(base, date(2)),
    /Two saved recaps felt challenging; try 15 minutes/,
  );
  assert.equal(sessionMinutesToday(base, date(2)), 20);
  assert.equal(base.assessments, undefined);
  const future = {
    ...base,
    history: base.history.map((h) => ({ ...h, date: date(4).toISOString() })),
  };
  assert.doesNotMatch(trainingAdaptation(future, date(2)), /challenging/);
});
test("builder reorder is immutable and timing exactly partitions each block including partial rests", () => {
  const ids = ["sole", "slalom", "inside"];
  assert.deepEqual(reorderDrill(ids, 1, -1), ["slalom", "sole", "inside"]);
  assert.deepEqual(ids, ["sole", "slalom", "inside"]);
  assert.equal(reorderDrill(ids, 0, -1), ids);
  for (const minutes of [10, 15, 20, 30])
    for (const count of [1, 3, 8]) {
      const selected = Array.from({ length: count }, (_, i) => drills[i].id);
      const preview = sessionTimingPreview(selected, minutes, drills);
      assert.equal(
        preview.work + preview.rest + preview.unstructured,
        preview.duration * count,
      );
      assert.equal(preview.total, 120 + preview.duration * count);
      assert.ok(preview.total <= minutes * 60);
    }
  const own = sessionTimingPreview(["custom"], 15, []);
  assert.equal(own.unstructured, 780);
  assert.equal(own.work, 0);
  assert.equal(sessionTimingPreview([], 15, drills).total, 0);
});
