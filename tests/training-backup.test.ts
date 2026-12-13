import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import { initialData, makeSession } from "../src/domain/model";
import { trainingBackup, readTrainingBackup } from "../src/domain/trainingBackup";
import {
  APP_STORAGE_KEY,
  APP_RECOVERY_BACKUP_KEY,
  createAppStoreCore,
} from "../src/state/appStoreCore";

const saved = () => ({ ...initialData(), onboarded: true });
test("portable training excludes live state, private notes and unknown credentials; restores child restriction", () => {
  const data = saved();
  data.active = makeSession(["sole"], 15);
  const raw = trainingBackup({
    ...data,
    onboardingAnswers: { nickname: "private" },
  } as any);
  assert.ok(!raw.includes("private"));
  assert.equal(JSON.parse(raw).training.active, null);
  const envelope = JSON.parse(raw);
  envelope.training.secret = "secret";
  const current = saved();
  current.profile.ageBand = "under13";
  const restored = readTrainingBackup(JSON.stringify(envelope), drills, current);
  assert.equal(restored.profile.ageBand, "under13");
  assert.equal(restored.active, null);
  assert.equal(restored.backgroundPractice, false);
  assert.ok(!("secret" in restored));
  for (const bad of [
    "oops",
    JSON.stringify({ version: 2 }),
    JSON.stringify({ ...envelope, version: 2 }),
    JSON.stringify({ ...envelope, training: { ...envelope.training, profile: {} } }),
  ])
    assert.throws(() => readTrainingBackup(bad, drills));
});
test("restore preserves the exact original before commit; failed backup leaves current data unchanged", async () => {
  const original = JSON.stringify(saved());
  const values = new Map([[APP_STORAGE_KEY, original]]);
  let failBackup = true;
  const writes: string[] = [];
  const store = createAppStoreCore({
    getItem: async (k) => values.get(k) ?? null,
    removeItem: async (k) => {
      values.delete(k);
    },
    setItem: async (k, v) => {
      if (failBackup && k.startsWith(APP_RECOVERY_BACKUP_KEY)) throw Error("full");
      writes.push(k);
      values.set(k, v);
    },
  });
  await store.load();
  // load sanitization may preserve an older representation; explicitly permit it first.
  failBackup = false;
  await store.retry();
  const before = store.getData();
  const oldRaw = values.get(APP_STORAGE_KEY)!;
  const imported = saved();
  imported.profile.goal = "Passing";
  failBackup = true;
  // A byte-identical preserved original may already exist after migration, so remove only this test fixture copy.
  values.delete(APP_RECOVERY_BACKUP_KEY);
  await assert.rejects(store.restoreTrainingBackup(trainingBackup(imported)));
  assert.equal(store.getData(), before);
  assert.equal(values.get(APP_STORAGE_KEY), oldRaw);
  failBackup = false;
  writes.length = 0;
  await store.restoreTrainingBackup(trainingBackup(imported));
  assert.equal(values.get(APP_RECOVERY_BACKUP_KEY), oldRaw);
  assert.equal(writes[0], APP_RECOVERY_BACKUP_KEY);
  assert.equal(store.getData().profile.goal, "Passing");
  assert.equal(JSON.parse(values.get(APP_STORAGE_KEY)!).profile.goal, "Passing");
});
test("restore refuses active sessions and unreadable stores", async () => {
  const data = saved();
  data.active = makeSession(["sole"], 15);
  const store = createAppStoreCore({
    getItem: async () => JSON.stringify(data),
    setItem: async () => {},
    removeItem: async () => {},
  });
  await assert.rejects(store.restoreTrainingBackup(trainingBackup(saved())));
  await store.load();
  await assert.rejects(store.restoreTrainingBackup(trainingBackup(saved())), /Finish/);
});

test("ordinary-session opt-out survives portable backup and blocks re-adoption", async () => {
  const { adoptLegacyPositionProgram } = await import("../src/domain/trainingWeekPlan");
  const data = {
    ...saved(),
    profile: { ...saved().profile, position: "Defender" as const },
    positionProgramSetupHandled: true,
  };
  const restored = readTrainingBackup(trainingBackup(data), drills, saved());
  assert.equal(restored.positionProgramSetupHandled, true);
  assert.equal(adoptLegacyPositionProgram(restored), restored);
  const malformed = JSON.parse(trainingBackup(data));
  malformed.training.positionProgramSetupHandled = "true";
  assert.equal(
    readTrainingBackup(JSON.stringify(malformed), drills).positionProgramSetupHandled,
    undefined,
  );
});
