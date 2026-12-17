import test from "node:test";
import assert from "node:assert/strict";
import { initialData, type History } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { practiceEvents } from "../src/progression/engine";
import {
  initialStreakLedger,
  recordTrainingDays,
  restoreStreakLedger,
  trainingStreak,
} from "../src/social/trainingStreak";
import { createTrainingLifetimeRecorder } from "../src/social/lifetimeCore";
import { initialAwardLedger, restoreAwardLedger } from "../src/social/awardLedger";
import { createLocalStoreCore } from "../src/features/localStoreCore";
const schedule = ["Mon", "Wed", "Fri"];
const now = new Date(2026, 10, 6, 12);
const session = (id: string, day: number): History => ({
  id,
  date: new Date(2026, 10, day, 10).toISOString(),
  seconds: 60,
  done: 1,
  total: 1,
  skipped: 0,
  completed: true,
  drills: [{ id: drills[0].id, version: 1, difficulty: 1, seconds: 60, status: "done" }],
});
test("training streak preserves rest days, counts only completed days and resets after a missed scheduled day", () => {
  const events = practiceEvents([session("mon", 2), session("wed", 4)], drills, now);
  const ledger = recordTrainingDays(initialStreakLedger(), events, schedule, now);
  assert.equal(trainingStreak(ledger, schedule, now).current, 2);
  assert.equal(trainingStreak(ledger, schedule, new Date(2026, 10, 7, 0, 0)).current, 0);
  assert.equal(trainingStreak(ledger, schedule, new Date(2026, 10, 7, 0, 0)).longest, 2);
  assert.equal(
    trainingStreak(ledger, schedule, new Date(2026, 10, 5, 23, 59)).current,
    2,
  );
});
test("legacy recorded training adds its day once; duplicates and timezone reinterpretation do not", () => {
  const row = session("one", 6);
  const events = practiceEvents(
    [
      row,
      row,
      { ...session("partial", 5), drills: [{ ...row.drills![0], status: "partial" }] },
    ],
    drills,
    now,
  );
  let ledger = recordTrainingDays(initialStreakLedger(), events, schedule, now);
  ledger = recordTrainingDays(
    ledger,
    events.map((event) => ({ ...event, day: "2026-11-05" })),
    schedule,
    now,
  );
  assert.deepEqual(trainingStreak(ledger, schedule, now).days, [
    "2026-11-05",
    "2026-11-06",
  ]);
});
test("restoring older history preserves recorded days and longest streak; explicit reset clears it", () => {
  const events = practiceEvents(
    [session("mon", 2), session("wed", 4), session("fri", 6)],
    drills,
    now,
  );
  const ledger = recordTrainingDays(initialStreakLedger(), events, schedule, now);
  const restored = restoreStreakLedger(JSON.parse(JSON.stringify(ledger)), now);
  const older = recordTrainingDays(restored, [], schedule, now);
  assert.equal(trainingStreak(older, schedule, now).current, 3);
  assert.equal(trainingStreak(older, schedule, now).longest, 3);
  assert.equal(trainingStreak(initialStreakLedger(), schedule, now).current, 0);
  assert.deepEqual(
    restoreStreakLedger(
      { version: 1, events: { bad: "2026-02-31", future: "2999-01-01" }, longest: 999 },
      now,
    ),
    initialStreakLedger(),
  );
});
test("global lifetime recorder awards and records streaks before any profile opens, including an immediate older restore", async () => {
  const memory = new Map<string, string>();
  const storage = {
    async getItem(key: string) {
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      memory.set(key, value);
    },
    async removeItem(key: string) {
      memory.delete(key);
    },
  };
  const awards = createLocalStoreCore(
    { key: "awards", initial: initialAwardLedger, restore: restoreAwardLedger },
    storage,
  );
  const streak = createLocalStoreCore(
    { key: "streak", initial: initialStreakLedger, restore: restoreStreakLedger },
    storage,
  );
  const recorder = createTrainingLifetimeRecorder(awards, streak);
  const data = initialData();
  data.onboarded = true;
  data.history = [session("done", 6)];
  const first = recorder.record(data, drills, now);
  const second = recorder.record({ ...data, history: [] }, drills, now);
  await Promise.all([first, second]);
  assert.equal(awards.get().earned["drills:1"], data.history[0].date);
  assert.equal(trainingStreak(streak.get(), schedule, now).current, 1);
  recorder.pause();
  await Promise.all([awards.reset(), streak.reset()]);
  await recorder.record(data, drills, now);
  recorder.resume();
  assert.deepEqual(awards.get(), initialAwardLedger());
  assert.deepEqual(streak.get(), initialStreakLedger());
});
test("newly completed practice after a prior focus timestamp is included with a fresh clock", () => {
  const completion = new Date(2026, 10, 6, 15);
  const finished = { ...session("afternoon", 6), date: completion.toISOString() };
  assert.equal(practiceEvents([finished], drills, new Date(2026, 10, 6, 12)).length, 0);
  const events = practiceEvents([finished], drills, completion);
  const ledger = recordTrainingDays(initialStreakLedger(), events, schedule, completion);
  assert.equal(trainingStreak(ledger, schedule, completion).current, 1);
  assert.equal(trainingStreak(ledger, schedule, completion).todayDone, true);
});

test("failed training save cannot reach lifetime awards, streaks or persisted sync evidence", async () => {
  const { createAppStoreCore, APP_STORAGE_KEY } =
    await import("../src/state/appStoreCore");
  const data = initialData();
  data.onboarded = true;
  const memory = new Map([[APP_STORAGE_KEY, JSON.stringify(data)]]);
  let failTraining = false;
  const storage = {
    async getItem(key: string) {
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      if (key === APP_STORAGE_KEY && failTraining) throw Error("disk full");
      memory.set(key, value);
    },
    async removeItem(key: string) {
      memory.delete(key);
    },
  };
  const awards = createLocalStoreCore(
    { key: "awards", initial: initialAwardLedger, restore: restoreAwardLedger },
    storage,
  );
  const streak = createLocalStoreCore(
    { key: "streak", initial: initialStreakLedger, restore: restoreStreakLedger },
    storage,
  );
  const recorder = createTrainingLifetimeRecorder(awards, streak);
  const app = createAppStoreCore(storage, {
    onPersistedTransition: (_before, after) => recorder.record(after, drills, now),
  });
  await app.load();
  failTraining = true;
  app.update((value) => ({ ...value, history: [session("unsaved", 6)] }));
  await app.settled();
  assert.equal(app.getData().history.length, 1);
  assert.equal(app.getPersistedData().history.length, 0);
  await recorder.record(app.getPersistedData(), drills, now);
  assert.deepEqual(awards.get(), initialAwardLedger());
  assert.deepEqual(streak.get(), initialStreakLedger());
  failTraining = false;
  await app.retry();
  assert.ok(awards.get().earned["drills:1"]);
  assert.equal(trainingStreak(streak.get(), schedule, now).current, 1);
});

test("committed training backup restore notifies lifetime and shared-data consumers immediately", async () => {
  const { createAppStoreCore, APP_STORAGE_KEY } =
    await import("../src/state/appStoreCore");
  const { trainingBackup } = await import("../src/domain/trainingBackup");
  const data = initialData();
  data.onboarded = true;
  const memory = new Map([[APP_STORAGE_KEY, JSON.stringify(data)]]);
  const storage = {
    async getItem(key: string) {
      return memory.get(key) ?? null;
    },
    async setItem(key: string, value: string) {
      memory.set(key, value);
    },
    async removeItem(key: string) {
      memory.delete(key);
    },
  };
  const observed: string[] = [];
  let ordinaryTransitions = 0;
  const app = createAppStoreCore(storage, {
    onPersistedTransition: () => {
      ordinaryTransitions++;
    },
    onCommittedRestore: (after) => {
      observed.push(...after.history.map((row) => row.id));
    },
  });
  await app.load();
  const imported = { ...data, history: [session("imported", 6)] };
  await app.restoreTrainingBackup(trainingBackup(imported));
  assert.deepEqual(observed, ["imported"]);
  assert.equal(ordinaryTransitions, 0, "import must not fabricate normal activity");
  assert.equal(app.getPersistedData().history[0].id, "imported");
});

test("monthly streak calendar aligns Sunday columns, leap days and recorded local days", async () => {
  const { trainingStreakMonth } = await import("../src/social/trainingStreak");
  const month = trainingStreakMonth(
    ["2024-02-01", "2024-02-01", "2024-02-29", "2024-03-01"],
    new Date(2024, 1, 1, 12),
    ["Mon", "Wed", "Fri"],
    new Date(2024, 1, 29, 23, 59),
  );
  assert.equal(month.cells.length, 35);
  assert.deepEqual(month.cells.slice(0, 4), [null, null, null, null]);
  assert.equal(month.cells[4]?.day, "2024-02-01");
  assert.equal(month.cells[32]?.day, "2024-02-29");
  assert.equal(month.cells[32]?.today, true);
  assert.equal(month.practiced, 2);
  assert.equal(month.restDays, 15, "practice on a rest day is counted only as practice");
});

test("calendar does not count future practice or future rest days", async () => {
  const { trainingStreakMonth } = await import("../src/social/trainingStreak");
  const month = trainingStreakMonth(
    ["2026-11-02", "2026-11-30"],
    new Date(2026, 10, 1),
    schedule,
    new Date(2026, 10, 6, 12),
  );
  assert.equal(month.practiced, 1);
  assert.equal(
    month.restDays,
    3,
    "only elapsed Sunday, Tuesday and Thursday are rest days",
  );
  assert.equal(month.cells.find((cell) => cell?.day === "2026-11-30")?.active, false);
  assert.equal(month.cells.find((cell) => cell?.day === "2026-11-30")?.future, true);
});

test("streak status uses real scheduled-day deadlines, saved practice and rest protection", async () => {
  const { trainingStreakStatus } = await import("../src/social/trainingStreak");
  assert.deepEqual(
    trainingStreakStatus(false, 2, schedule, new Date(2026, 10, 6, 21, 15)),
    { kind: "due", minutesLeft: 165 },
  );
  assert.deepEqual(
    trainingStreakStatus(false, 0, schedule, new Date(2026, 10, 6, 23, 59, 40)),
    { kind: "startToday", minutesLeft: 1 },
  );
  assert.deepEqual(trainingStreakStatus(true, 3, schedule, new Date(2026, 10, 6, 21)), {
    kind: "done",
    minutesLeft: null,
  });
  assert.deepEqual(trainingStreakStatus(false, 2, schedule, new Date(2026, 10, 7, 21)), {
    kind: "rest",
    minutesLeft: null,
  });
  assert.deepEqual(trainingStreakStatus(false, 0, [], new Date(2026, 10, 7, 21)), {
    kind: "start",
    minutesLeft: null,
  });
});

test("streak deadline follows local midnight through daylight saving transitions", async () => {
  const { trainingStreakStatus } = await import("../src/social/trainingStreak");
  const previous = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  try {
    assert.equal(
      trainingStreakStatus(false, 1, ["Sun"], new Date(2026, 2, 8, 0)).minutesLeft,
      23 * 60,
    );
    assert.equal(
      trainingStreakStatus(false, 1, ["Sun"], new Date(2026, 10, 1, 0)).minutesLeft,
      25 * 60,
    );
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
