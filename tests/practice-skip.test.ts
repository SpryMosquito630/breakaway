import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import { advancePractice, skipPracticeSegment } from "../src/domain/practiceActions";
import {
  currentDrillResult,
  initialData,
  makeSession,
  pause,
  recap,
  replaceActiveDrill,
  tick,
  type Active,
} from "../src/domain/model";
import { startPracticeSets, validPracticeSetClock } from "../src/domain/practiceSets";
import { restoreAppData } from "../src/domain/storage";
import { trainingBackup } from "../src/domain/trainingBackup";
import { deriveProgression } from "../src/progression/engine";

function running(legacy = false): Active {
  const prepared = {
    ...makeSession(["sole"], 5, 1000, drills),
    duration: 70,
    remaining: 70,
    warmed: true,
  };
  return {
    ...(legacy
      ? prepared
      : startPracticeSets(prepared, "Work for up to 30 seconds, then rest")),
    phase: "timer",
    running: true,
  };
}
function step(active: Active, seconds: number): Active {
  return tick(active, active.last + seconds * 1000);
}
function skip(active: Active, now = active.last): Active {
  const next = skipPracticeSegment(active, active, now);
  assert.ok(next);
  assert.ok(validPracticeSetClock(next));
  return next;
}
function restored(active: Active): Active | null {
  return restoreAppData(JSON.stringify({ ...initialData(), active }), drills, active.last)
    .active;
}
const serialized = (value: unknown) => JSON.parse(JSON.stringify(value));
function saved(active: Active) {
  const command = advancePractice(active, active, false, active.last)!;
  assert.equal(command.kind, "finish");
  assert.equal(command.active.skippedWork, undefined);
  return recap(command.active, active.last);
}

test("Skip set snapshots work once, omits the remainder and keeps the frozen schedule", () => {
  const original = running();
  const rest = skip(original, 11000);
  assert.deepEqual(original.setClock?.work, [30, 30]);
  assert.deepEqual(rest.setClock, {
    work: [30, 30],
    index: 0,
    phase: "rest",
    remaining: 10,
  });
  assert.deepEqual(rest.skippedWork, [20, 0]);
  assert.equal(rest.duration, 70);
  assert.equal(rest.remaining, 40);
  assert.equal(rest.elapsed, 10);
  assert.equal(rest.blockElapsed, 10);
  assert.equal(rest.running, true);
  assert.equal(rest.last, 11000);
  const next = skip(rest, 15000);
  assert.equal(next.remaining, 30);
  assert.equal(next.setClock?.index, 1);
  assert.equal(next.setClock?.remaining, 30);
  assert.equal(next.elapsed, 10);
  assert.equal(next.blockElapsed, 10);
  const end = step(next, 30);
  const history = saved(end);
  assert.equal(history.seconds, 40);
  assert.equal(history.done, 1);
  assert.equal(history.skipped, 0);
  assert.equal(history.completed, true);
  assert.equal(history.drills?.length, 1);
  assert.equal(history.drills?.[0].status, "done");
  assert.equal(history.drills?.[0].seconds, 40);
  assert.equal(history.drills?.[0].fullDrill, false);
  assert.equal(
    deriveProgression({ ...initialData(), history: [history] }, drills).practiceXP,
    10,
  );
});

test("completed-drill checkpoints require all work while allowing skipped rests and a shorter saved session", () => {
  const first = step(running(), 30);
  assert.equal(first.setClock?.phase, "rest");
  const completed = step(skip(first), 30);
  assert.equal(currentDrillResult(completed)?.fullDrill, true);
  const history = recap({ ...completed, ids: ["sole", "inside"] }, completed.last);
  assert.equal(history.total, 2);
  assert.equal(history.done, 1);
  assert.equal(history.completed, false);
  assert.equal(history.drills?.[0].fullDrill, true);
  const loaded = restoreAppData(
    JSON.stringify({ ...initialData(), history: [history] }),
    drills,
    completed.last,
  );
  assert.equal(loaded.history[0].drills?.[0].fullDrill, true);
  assert.equal(currentDrillResult(step(running(), 5))?.fullDrill, false);
  assert.equal(currentDrillResult(skip(skip(skip(running()))))?.fullDrill, false);
});

test("paused work and rest skips retain pause without crediting time", () => {
  let active = pause(running(), 6000);
  const rest = skip(active, 606000);
  assert.equal(rest.running, false);
  assert.equal(rest.elapsed, 5);
  active = skip(rest, 1206000);
  assert.equal(active.running, false);
  assert.equal(active.elapsed, 5);
  assert.equal(active.blockElapsed, 5);
  assert.equal(active.setClock?.remaining, 30);
  const end = skip({ ...active, running: true }, active.last + 2000);
  assert.equal(end.remaining, 0);
  assert.equal(end.running, false);
  assert.equal(end.elapsed, 7);
  assert.equal(end.blockElapsed, 7);
  assert.deepEqual(end.skippedWork, [25, 28]);
  assert.equal(currentDrillResult(end)?.status, "done");
  assert.equal(skipPracticeSegment(end, end), null);
});

test("skipping rests alone permits one honestly completed drill and XP", () => {
  const rest = step(running(), 30);
  const next = skip(rest, rest.last + 4000);
  assert.equal(next.elapsed, 30);
  assert.equal(next.skippedWork, undefined);
  const history = saved(step(next, 30));
  assert.equal(history.seconds, 60);
  assert.equal(history.done, 1);
  assert.equal(history.completed, true);
  assert.equal(history.drills?.length, 1);
  assert.equal(history.drills?.[0].status, "done");
  assert.ok(
    deriveProgression({ ...initialData(), history: [history] }, drills).practiceXP > 0,
  );
});

test("all work skips produce a zero-work skipped row with zero XP", () => {
  const afterFirstSkip = skip(running());
  assert.equal(recap(afterFirstSkip, afterFirstSkip.last).drills?.[0].status, "skipped");
  const end = skip(skip(skip(running())));
  assert.equal(end.elapsed, 0);
  assert.equal(end.blockElapsed, 0);
  assert.equal(end.remaining, 0);
  assert.deepEqual(end.skippedWork, [30, 30]);
  assert.equal(recap(end, end.last).drills?.length, 1);
  const history = saved(end);
  assert.equal(history.drills?.length, 1);
  assert.equal(history.drills?.[0].status, "skipped");
  assert.equal(history.done, 0);
  assert.equal(history.completed, false);
  assert.equal(
    deriveProgression({ ...initialData(), history: [history] }, drills).practiceXP,
    0,
  );
});

test("last-set skip and legacy single-set skip preserve actual work and frozen durations", () => {
  const last = step(step(step(running(), 30), 10), 5);
  const end = skip(last);
  assert.equal(end.duration, 70);
  assert.equal(end.elapsed, 35);
  assert.equal(saved(end).drills?.[0].status, "done");
  for (const seconds of [0, 12]) {
    const legacy = step(running(true), seconds);
    const ended = skip(legacy);
    assert.equal(ended.setClock, undefined);
    assert.equal(ended.duration, 70);
    assert.equal(ended.remaining, 0);
    assert.equal(ended.elapsed, seconds);
    assert.equal(ended.blockElapsed, seconds);
    assert.deepEqual(ended.skippedWork, [70 - seconds]);
    assert.deepEqual(serialized(restored(ended)), serialized(ended));
    const history = saved(ended);
    assert.equal(history.done, Number(seconds > 0));
    assert.equal(history.drills?.[0].status, seconds > 0 ? "done" : "skipped");
  }
});

test("omitted-work ledger survives work/rest/end roundtrips and is excluded from portable active data", () => {
  const rest = skip(running(), 11000);
  const work = skip(pause(rest, rest.last));
  const partial = step({ ...work, running: true }, 5);
  const end = skip(partial);
  for (const active of [
    pause(rest, rest.last),
    work,
    pause(partial, partial.last),
    end,
  ]) {
    assert.deepEqual(serialized(restored(active)), serialized(active));
  }
  assert.equal(
    JSON.parse(trainingBackup({ ...initialData(), active: end })).training.active,
    null,
  );
  const replaced = replaceActiveDrill(
    end,
    0,
    "inside",
    drills.find((d) => d.id === "inside"),
    end.last,
  );
  assert.equal(replaced.skippedWork, undefined);
  assert.equal(replaced.results?.[0].status, "done");
});

test("malformed or inconsistent omissions reject the active session safely", () => {
  const rest = skip(running(), 11000);
  const invalid: unknown[] = [
    null,
    false,
    20,
    [],
    [20],
    [0, 0],
    [-1, 0],
    [31, 0],
    [20, 1],
    ["20", 0],
  ];
  for (const skippedWork of invalid) {
    const bad = { ...rest, skippedWork } as Active;
    assert.equal(validPracticeSetClock(bad), false);
    assert.equal(restored(bad), null);
  }
  for (const bad of [
    { ...rest, blockElapsed: 30 },
    { ...rest, elapsed: 0 },
    { ...running(), skippedWork: [1, 0] },
    { ...running(true), skippedWork: [10] },
    { ...skip(running(true)), skippedWork: [69] },
  ])
    assert.equal(restored(bad), null);
  assert.deepEqual(restored(pause(running(), 11000))?.skippedWork, undefined);
});

test("stale and repeated controls cannot skip a newly entered segment or replacement session", () => {
  const visible = running();
  const rest = skip(visible);
  assert.equal(skipPracticeSegment(rest, visible), null);
  const work = skip(rest);
  assert.equal(skipPracticeSegment(work, rest), null);
  assert.equal(skipPracticeSegment(work, visible), null);
  assert.equal(skipPracticeSegment({ ...visible, id: "replacement" }, visible), null);
  assert.equal(skipPracticeSegment(null, visible), null);
  const prepared = makeSession(["sole"], 5, 1000, drills);
  assert.equal(skipPracticeSegment(prepared, prepared), null);
  const naturalRest = skip(visible, visible.last + 30000);
  assert.equal(naturalRest.setClock?.phase, "rest");
  assert.equal(naturalRest.setClock?.remaining, 10);
  assert.equal(naturalRest.skippedWork, undefined);
  const naturalWork = skip(naturalRest, naturalRest.last + 10000);
  assert.equal(naturalWork.setClock?.index, 1);
  assert.equal(naturalWork.setClock?.remaining, 30);
  assert.equal(naturalWork.elapsed, 30);
});
