import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import {
  advance,
  currentDrillResult,
  initialData,
  makeSession,
  recap,
  replaceActiveDrill,
  tick,
  type Active,
} from "../src/domain/model";
import { startPracticeSets } from "../src/domain/practiceSets";
import { skipPracticeSegment } from "../src/domain/practiceActions";
import { keepPracticeTraining } from "../src/domain/practiceExit";
import { restoreAppData } from "../src/domain/storage";
import { trainingBackup } from "../src/domain/trainingBackup";
import { practiceEvents, sharedPracticeEvents } from "../src/progression/engine";
import {
  hasWeeklySharedPractice,
  leagueSavePending,
} from "../src/social/leagueScreenState";

const now = new Date("2026-12-13T20:00:00Z");
function started(): Active {
  const active = makeSession(["inside", "sole"], 5, now.getTime() - 600_000, drills);
  return {
    ...startPracticeSets(active, active.snapshots?.inside.target),
    warmed: true,
    phase: "timer",
    running: true,
  };
}
function complete(active: Active): Active {
  while (active.remaining > 0)
    active = tick(
      active,
      active.last + (active.setClock?.remaining ?? active.remaining) * 1000,
    );
  return active;
}
function data(active: Active | null) {
  return { ...initialData(), history: [], active };
}

test("one full drill is pending until saved, survives reload, and keeps its event after exit/keep and final recap", () => {
  const completed = complete(started());
  const live = data(completed);
  assert.equal(leagueSavePending(live, data(null), drills, now), true);
  const saved = restoreAppData(JSON.stringify(live), drills, now.getTime());
  assert.equal(leagueSavePending(live, saved, drills, now), false);
  assert.equal(saved.history.length, 0);
  assert.equal(hasWeeklySharedPractice(saved, drills, now), true);
  const [checkpoint] = sharedPracticeEvents(saved, drills, now);
  assert.equal(currentDrillResult(saved.active!)?.fullDrill, true);
  const kept = keepPracticeTraining(saved.active, saved.active!, false, now.getTime())!;
  assert.deepEqual(sharedPracticeEvents(data(kept), drills, now), [checkpoint]);
  const next = advance(kept, false, now.getTime());
  assert.equal(next.index, 1);
  assert.deepEqual(sharedPracticeEvents(data(next), drills, now), [checkpoint]);
  const final = recap(next, now.getTime());
  assert.equal(final.completed, false);
  assert.deepEqual(practiceEvents([final], drills, now), [checkpoint]);
  const backedUp = JSON.parse(trainingBackup({ ...data(null), history: [final] }, now));
  const restored = restoreAppData(
    JSON.stringify(backedUp.training),
    drills,
    now.getTime(),
  );
  assert.deepEqual(sharedPracticeEvents(restored, drills, now), [checkpoint]);
  assert.equal(
    hasWeeklySharedPractice(saved, drills, new Date("2026-12-14T00:00:00Z")),
    false,
  );
});

test("shortened work and skip-all stay resumable; skipping rest alone submits a complete drill", () => {
  const short = tick(started(), started().last + 5000);
  assert.equal(sharedPracticeEvents(data(short), drills, now).length, 0);
  let skipped = started();
  while (skipped.remaining > 0)
    skipped = skipPracticeSegment(skipped, skipped, skipped.last)!;
  assert.equal(sharedPracticeEvents(data(skipped), drills, now).length, 0);
  let rest = started();
  while (rest.remaining > 0)
    rest =
      rest.setClock?.phase === "rest"
        ? skipPracticeSegment(rest, rest, rest.last)!
        : tick(rest, rest.last + rest.setClock!.remaining * 1000);
  assert.equal(currentDrillResult(rest)?.fullDrill, true);
  assert.equal(sharedPracticeEvents(data(rest), drills, now).length, 1);
});

test("a full replacement attempt retains the checkpoint's event identity and seconds at final save", () => {
  const short = tick(started(), started().last + 5000);
  const swapped = replaceActiveDrill(
    short,
    0,
    "inside",
    drills.find((d) => d.id === "inside"),
    short.last,
  );
  const finished = complete({
    ...startPracticeSets(swapped, swapped.snapshots?.inside.target),
    phase: "timer",
    running: true,
  });
  const checkpoints = sharedPracticeEvents(data(finished), drills, now);
  assert.equal(checkpoints.length, 1);
  const final = recap(advance(finished, false, finished.last), now.getTime());
  assert.deepEqual(practiceEvents([final], drills, now), checkpoints);
});
