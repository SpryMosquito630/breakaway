import test from "node:test";
import assert from "node:assert/strict";
import { initialData, makeSession } from "../src/domain/model";
import { APP_STORAGE_KEY, createAppStoreCore } from "../src/state/appStoreCore";
import { trainingDiagnosticEvents } from "../src/diagnostics/trainingEvents";
import { trainingBackup } from "../src/domain/trainingBackup";
test("diagnostic signals follow successful writes only; load, import and reset never fabricate activity", async () => {
  const data = { ...initialData(), onboarded: true };
  const values = new Map([[APP_STORAGE_KEY, JSON.stringify(data)]]);
  let fail = false;
  const events: string[] = [];
  const store = createAppStoreCore(
    {
      getItem: async (k) => values.get(k) ?? null,
      removeItem: async (k) => {
        values.delete(k);
      },
      setItem: async (k, v) => {
        if (fail && k === APP_STORAGE_KEY) throw Error("full");
        values.set(k, v);
      },
    },
    {
      onPersistedTransition: (before, after) =>
        events.push(...trainingDiagnosticEvents(before, after)),
    },
  );
  await store.load();
  assert.deepEqual(events, []);
  fail = true;
  store.update((current) => ({ ...current, plan: ["inside"], planCustomized: true }));
  await store.settled();
  assert.deepEqual(events, []);
  fail = false;
  await store.retry();
  assert.deepEqual(events, ["plan.saved"]);
  await store.retry();
  assert.deepEqual(events, ["plan.saved"]);
  const backup = {
    ...data,
    assessments: [
      {
        id: "imported",
        date: "2026-11-16T12:00:00Z",
        skill: "passing" as const,
        protocolVersion: 1 as const,
        value: 8,
      },
    ],
  };
  await store.restoreTrainingBackup(trainingBackup(backup));
  assert.deepEqual(events, ["plan.saved"]);
  store.update((current) => ({ ...current, active: makeSession(["sole"], 15) }));
  await store.settled();
  assert.deepEqual(events, ["plan.saved", "practice.started"]);
  store.update((current) => ({
    ...current,
    active: null,
    history: [
      {
        id: "new",
        date: "2026-11-16T12:00:00Z",
        seconds: 30,
        done: 0,
        skipped: 1,
        total: 1,
        completed: false,
      },
    ],
  }));
  await store.settled();
  assert.equal(events.at(-1), "practice.ended_early");
  const count = events.length;
  await store.reset();
  assert.equal(events.length, count);
});
test("a failed diagnostics callback cannot turn a successful training save into a failure", async () => {
  const values = new Map<string, string>();
  const store = createAppStoreCore(
    {
      getItem: async (k) => values.get(k) ?? null,
      removeItem: async () => {},
      setItem: async (k, v) => {
        values.set(k, v);
      },
    },
    {
      onPersistedTransition: () => {
        throw Error("unavailable");
      },
    },
  );
  await store.load();
  store.update((data) => ({ ...data, onboarded: true }));
  await store.settled();
  assert.equal(store.getSnapshot().error, null);
  assert.equal(JSON.parse(values.get(APP_STORAGE_KEY)!).onboarded, true);
});
