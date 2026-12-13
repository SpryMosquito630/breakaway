import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import { advancePractice, samePracticeBlock } from "../src/domain/practiceActions";
import { practiceDeadline, practiceLifecycle } from "../src/domain/practiceClock";
import {
  initialData,
  makeSession,
  pause,
  recap,
  tick,
  tickWithSignals,
  type Active,
} from "../src/domain/model";
import {
  practiceSetWork,
  startPracticeSets,
  validPracticeSetClock,
} from "../src/domain/practiceSets";
import { sessionTimingPreview } from "../src/domain/sessionTime";
import { restoreAppData } from "../src/domain/storage";
import { createPracticeNotifier } from "../src/notifications/practiceSchedule";

const target =
  "12 controlled touches per 30-second work round. Rest 15 seconds after each round. Slow down or rest sooner whenever control slips.";
function running(duration = 70): Active {
  const prepared = {
    ...makeSession(["sole"], 5, 1000, drills),
    duration,
    remaining: duration,
  };
  return {
    ...startPracticeSets(prepared, target),
    phase: "timer",
    warmed: true,
    running: true,
  };
}
function step(active: Active, seconds: number) {
  return tick(active, active.last + seconds * 1000);
}

test("authored work intervals fill the frozen wall-time budget with ten-second rests and no terminal rest", () => {
  assert.deepEqual(practiceSetWork(260, target), [30, 30, 30, 30, 30, 30, 20]);
  assert.deepEqual(practiceSetWork(70, target), [30, 30]);
  assert.deepEqual(practiceSetWork(30, target), [30]);
  assert.deepEqual(practiceSetWork(40, target), [15, 15]);
  assert.deepEqual(practiceSetWork(41, target), [16, 15]);
  assert.deepEqual(practiceSetWork(260, "12 touches per minute."), [260]);
  assert.deepEqual(practiceSetWork(260), [260]);
  assert.deepEqual(
    practiceSetWork(
      70,
      "One balanced repetition at a time. Work for up to 20 seconds, then rest for 20 seconds; rests stay inside the block.",
    ),
    [20, 15, 15],
  );
  for (let duration = 1; duration <= 1800; duration++) {
    const work = practiceSetWork(duration, target);
    assert.ok(work.every((n) => n > 0 && n <= 30));
    assert.equal(work.reduce((sum, n) => sum + n, 0) + 10 * (work.length - 1), duration);
  }
});

test("work, automatic rest and the next set produce one result and credit only work", () => {
  let active = running();
  active = step(active, 30);
  assert.equal(active.setClock?.phase, "rest");
  assert.equal(active.setClock?.remaining, 10);
  assert.equal(active.remaining, 40);
  assert.equal(active.elapsed, 30);
  assert.equal(active.blockElapsed, 30);
  assert.equal(active.running, true);
  assert.equal(recap(active, active.last).drills?.[0].status, "partial");
  active = step(active, 4);
  assert.equal(active.setClock?.remaining, 6);
  assert.equal(active.elapsed, 30);
  const stopped = pause(active, active.last);
  assert.deepEqual(step(stopped, 60), stopped);
  active = step({ ...stopped, running: true, last: 100000 }, 6);
  assert.equal(active.setClock?.index, 1);
  assert.equal(active.setClock?.phase, "work");
  assert.equal(active.setClock?.remaining, 30);
  assert.equal(active.elapsed, 30);
  active = step(active, 30);
  assert.equal(active.remaining, 0);
  assert.equal(active.setClock?.phase, "work");
  assert.equal(active.running, false);
  assert.equal(active.elapsed, 60);
  const advanced = advancePractice(active, active, false, active.last)!;
  assert.equal(advanced.kind, "finish");
  const history = recap(advanced.active, active.last);
  assert.equal(history.seconds, 60);
  assert.equal(history.done, 1);
  assert.equal(history.completed, true);
  assert.equal(history.drills?.length, 1);
  assert.equal(history.drills?.[0].seconds, 60);
  assert.equal(history.drills?.[0].status, "done");
  assert.equal(advanced.active.setClock, undefined);
});

test("delayed foreground and background intervals cannot credit unseen sets", () => {
  const delayed = step(running(), 600);
  assert.equal(delayed.elapsed, 30);
  assert.equal(delayed.remaining, 40);
  assert.equal(delayed.setClock?.phase, "rest");
  assert.equal(delayed.setClock?.remaining, 10);
  const background = { ...running(), backgroundClock: true };
  assert.equal(practiceDeadline(background), 31000);
  const returned = practiceLifecycle(background, true, 601000);
  assert.equal(returned.elapsed, 30);
  assert.equal(returned.running, false);
  assert.equal(returned.setClock?.phase, "rest");
  assert.equal(practiceDeadline(returned), null);
  assert.deepEqual(practiceLifecycle(returned, true, 1001000), returned);
  const rest = { ...step(running(), 30), backgroundClock: true };
  const afterRest = practiceLifecycle(rest, true, rest.last + 600000);
  assert.equal(afterRest.setClock?.index, 1);
  assert.equal(afterRest.setClock?.phase, "work");
  assert.equal(afterRest.setClock?.remaining, 30);
  assert.equal(afterRest.elapsed, 30);
  assert.equal(afterRest.running, false);
  const defaultPaused = practiceLifecycle(step(running(), 30), false, 35000);
  assert.equal(defaultPaused.running, false);
  assert.equal(defaultPaused.setClock?.remaining, 6);
  assert.equal(defaultPaused.elapsed, 30);
});

test("warning and boundary signals are once per segment, with no rest warning", () => {
  let result = tickWithSignals(running(), 21000);
  assert.deepEqual(result.signals, ["warning"]);
  result = tickWithSignals(result.active, 22000);
  assert.deepEqual(result.signals, []);
  result = tickWithSignals(result.active, 31000);
  assert.deepEqual(result.signals, ["finish"]);
  result = tickWithSignals(result.active, 32000);
  assert.deepEqual(result.signals, []);
  result = tickWithSignals(result.active, 41000);
  assert.deepEqual(result.signals, ["finish"]);
  result = tickWithSignals(result.active, 61000);
  assert.deepEqual(result.signals, ["warning"]);
  result = tickWithSignals(result.active, 71000);
  assert.deepEqual(result.signals, ["finish"]);
  assert.deepEqual(tickWithSignals(result.active, 200000).signals, []);
});

test("paused legacy state and every new work/rest phase round-trip exactly without invented progress", () => {
  const legacy = {
    ...makeSession(["v-pull", "sole"], 15, 1000, drills),
    duration: 260,
    remaining: 246,
    elapsed: 15,
    blockElapsed: 14,
    warmed: true,
    phase: "timer" as const,
    running: false,
  };
  assert.equal(startPracticeSets(legacy, target), legacy);
  for (const active of [
    legacy,
    pause(running(), 11000),
    pause(step(running(), 30), 35000),
    pause(step(step(running(), 30), 10), 51000),
    step(step(step(running(), 30), 10), 30),
  ]) {
    assert.ok(validPracticeSetClock(active));
    const saved = { ...initialData(), active };
    const restored = restoreAppData(
      JSON.stringify(saved),
      drills,
      active.last + 60000,
    ).active;
    assert.deepEqual(
      JSON.parse(JSON.stringify(restored)),
      JSON.parse(JSON.stringify(active)),
    );
  }
});

test("malformed set storage cannot become a legacy or fabricated complete drill", () => {
  const active = running();
  const invalid = [
    { ...active, setClock: null },
    { ...active, setClock: { ...active.setClock, remaining: 0 } },
    {
      ...active,
      remaining: 30,
      setClock: { work: [30, 30], index: 0, phase: "rest", remaining: 0 },
    },
    {
      ...active,
      remaining: 0,
      blockElapsed: 70,
      setClock: { work: [30, 30], index: 1, phase: "work", remaining: 0 },
    },
    {
      ...active,
      remaining: 0,
      elapsed: 160,
      blockElapsed: undefined,
      setClock: { work: [30, 30], index: 1, phase: "work", remaining: 0 },
    },
    { ...active, setClock: { ...active.setClock, work: [30, -10, 30] } },
    { ...active, setClock: { ...active.setClock, index: 99 } },
  ];
  for (const bad of invalid) {
    const restored = restoreAppData(
      JSON.stringify({ ...initialData(), active: bad }),
      drills,
      1000,
    );
    assert.equal(restored.active, null);
    assert.deepEqual(restored.history, []);
  }
});

test("stale same-drill controls cannot act after a set or rest transition", () => {
  const visible = running();
  const rest = step(visible, 30);
  const nextSet = step(rest, 10);
  assert.equal(samePracticeBlock(rest, visible), false);
  assert.equal(samePracticeBlock(nextSet, rest), false);
  assert.equal(samePracticeBlock(nextSet, visible), false);
  assert.equal(advancePractice(rest, visible, true), null);
});

test("planned timing preview and notification phases agree with the set clock", async () => {
  const preview = sessionTimingPreview(["sole"], 5, drills);
  const drill = drills.find((d) => d.id === "sole")!;
  const raw = drill.variants![0].target;
  const work = practiceSetWork(preview.duration, raw);
  assert.equal(
    preview.work,
    work.reduce((sum, n) => sum + n, 0),
  );
  assert.equal(preview.rest, 10 * (work.length - 1));
  const events: boolean[] = [];
  const notifier = createPracticeNotifier(
    {
      cancel: async () => {},
      schedule: async (_deadline, _locale, interval) => {
        events.push(Boolean(interval));
      },
    },
    () => 0,
  );
  let active: Active = { ...running(), backgroundClock: true };
  await notifier.sync(active);
  active = step(active, 30);
  await notifier.sync(active);
  active = step(active, 10);
  await notifier.sync(active);
  assert.deepEqual(events, [true, true, false]);
});
