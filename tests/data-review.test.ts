import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import { initialData } from "../src/domain/model";
import { restoreAppData } from "../src/domain/storage";
import { trainingBackup, readTrainingBackup } from "../src/domain/trainingBackup";
import {
  createAppStoreCore,
  APP_STORAGE_KEY,
  APP_RECOVERY_BACKUP_KEY,
  APP_RECOVERY_ARCHIVE_PREFIX,
} from "../src/state/appStoreCore";

function saved() {
  return restoreAppData(JSON.stringify({ ...initialData(), onboarded: true }), drills);
}
function memory() {
  const values = new Map([[APP_STORAGE_KEY, JSON.stringify(saved())]]);
  return {
    values,
    getItem: async (key: string) => values.get(key) ?? null,
    getAllKeys: async () => [...values.keys()],
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: async (key: string) => {
      values.delete(key);
    },
  };
}
test("restore waits for accepted writes and refuses replacement after a deferred save failure", async () => {
  const storage = memory();
  const store = createAppStoreCore(storage);
  await store.load();
  const original = storage.values.get(APP_STORAGE_KEY);
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const write = storage.setItem;
  storage.setItem = async (key, value) => {
    if (key === APP_STORAGE_KEY && JSON.parse(value).profile.goal === "Passing") {
      await blocked;
      throw Error("QA deferred save failure");
    }
    await write(key, value);
  };
  store.update((data) => ({ ...data, profile: { ...data.profile, goal: "Passing" } }));
  const replacement = saved();
  replacement.profile.goal = "Dribbling";
  const restoring = store.restoreTrainingBackup(trainingBackup(replacement));
  release();
  await assert.rejects(restoring, /Save your current changes/);
  assert.equal(store.getData().profile.goal, "Passing");
  assert.equal(storage.values.get(APP_STORAGE_KEY), original);
  assert.ok(store.getSnapshot().error);
});
test("previous saves remain discoverable and portable after repeated successful restores and disappear on reset", async () => {
  const storage = memory();
  const original = saved();
  (original.profile as any).qaSecret = { token: "QA-SECRET" };
  original.onboardingAnswers = { nickname: "QA-PRIVATE" } as any;
  storage.values.set(APP_STORAGE_KEY, JSON.stringify(original));
  const store = createAppStoreCore(storage);
  await store.load();
  const imported = saved();
  imported.profile.goal = "Passing";
  await store.restoreTrainingBackup(trainingBackup(imported));
  const second = saved();
  second.profile.goal = "Dribbling";
  await store.restoreTrainingBackup(trainingBackup(second));
  const copies = await store.listTrainingRecoveryCopies();
  assert.ok(copies.some((copy) => copy.key === APP_RECOVERY_BACKUP_KEY));
  assert.ok(copies.some((copy) => copy.key.startsWith(APP_RECOVERY_ARCHIVE_PREFIX)));
  const goals = [];
  for (const copy of copies) {
    const portable = await store.readTrainingRecoveryCopy(copy.key);
    assert.ok(!portable.includes("QA-SECRET"));
    assert.ok(!portable.includes("QA-PRIVATE"));
    goals.push(readTrainingBackup(portable, drills).profile.goal);
  }
  assert.ok(goals.includes("Ball control"));
  assert.ok(goals.includes("Passing"));
  await assert.rejects(store.readTrainingRecoveryCopy(APP_STORAGE_KEY), /Choose/);
  await store.reset();
  assert.deepEqual(await store.listTrainingRecoveryCopies(), []);
});
test("portable imports and exports drop unknown nested fields while retaining legitimate notebook text", () => {
  const data: any = saved();
  data.profile.accessToken = ["QA-SECRET"];
  data.history = [
    {
      id: "qa-session",
      date: "2026-11-15T12:00:00Z",
      seconds: 60,
      done: 1,
      total: 1,
      completed: true,
      privateNotes: { text: "QA-SECRET" },
      drills: [
        {
          id: "sole",
          version: 1,
          difficulty: 1,
          status: "done",
          seconds: 60,
          accessToken: "QA-SECRET",
        },
      ],
    },
  ];
  data.benchmarks = [
    { id: "qa-check", date: "2026-11-15T12:00:00Z", count: 12, token: "QA-SECRET" },
  ];
  data.practiceNotes = [
    {
      id: "note-qa",
      date: "2026-11-15T12:00:00Z",
      kind: "training",
      focus: "QA legitimate notebook text",
      next: "",
      token: "QA-SECRET",
    },
  ];
  const raw = trainingBackup(data);
  assert.ok(!raw.includes("QA-SECRET"));
  assert.ok(raw.includes("QA legitimate notebook text"));
  const envelope = JSON.parse(raw);
  envelope.training.profile.accessToken = { nested: "QA-SECRET" };
  envelope.training.history[0].secret = ["QA-SECRET"];
  envelope.training.history[0].drills[0].secret = "QA-SECRET";
  envelope.training.benchmarks[0].secret = "QA-SECRET";
  const imported = readTrainingBackup(JSON.stringify(envelope), drills);
  assert.ok(!JSON.stringify(imported).includes("QA-SECRET"));
});
