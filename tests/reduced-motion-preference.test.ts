import assert from "node:assert/strict";
import test from "node:test";
import { observeReducedMotionPreference } from "../src/domain/reducedMotionPreference";

function fixture() {
  let resolve!: (enabled: boolean) => void;
  let reject!: (reason: Error) => void;
  const pending = new Promise<boolean>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  let listener!: (enabled: boolean) => void;
  let removed = false;
  let enabled = true;
  const updates: boolean[] = [];
  const dispose = observeReducedMotionPreference(
    {
      isReduceMotionEnabled: () => pending,
      addEventListener: (event, callback) => {
        assert.equal(event, "reduceMotionChanged");
        listener = callback;
        return { remove: () => (removed = true) };
      },
    },
    (value) => {
      enabled = value;
      updates.push(value);
    },
  );
  return {
    resolve,
    reject,
    emit: (value: boolean) => listener(value),
    dispose,
    updates,
    get enabled() {
      return enabled;
    },
    get removed() {
      return removed;
    },
  };
}

const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

test("the unresolved conservative preference yields to a successful initial query", async () => {
  const preference = fixture();
  assert.equal(preference.enabled, true);
  assert.deepEqual(preference.updates, []);
  preference.resolve(false);
  await flush();
  assert.equal(preference.enabled, false);
  preference.dispose();
});

for (const latest of [true, false]) {
  test(`a newer ${latest} event supersedes the delayed initial query`, async () => {
    const preference = fixture();
    preference.emit(latest);
    preference.resolve(!latest);
    await flush();
    assert.deepEqual(preference.updates, [latest]);
    preference.emit(!latest);
    assert.equal(preference.enabled, !latest);
    preference.dispose();
  });
}

test("query rejection retains the conservative default and keeps event updates live", async () => {
  const preference = fixture();
  preference.reject(new Error("preference unavailable"));
  await flush();
  assert.equal(preference.enabled, true);
  assert.deepEqual(preference.updates, []);
  preference.emit(false);
  assert.equal(preference.enabled, false);
  preference.dispose();
});

test("a failed initial query cannot replace the latest system event", async () => {
  const preference = fixture();
  preference.emit(false);
  preference.reject(new Error("preference unavailable"));
  await flush();
  assert.deepEqual(preference.updates, [false]);
  preference.dispose();
});

test("disposal removes the subscription and ignores delayed query and queued events", async () => {
  const preference = fixture();
  preference.dispose();
  assert.equal(preference.removed, true);
  preference.emit(false);
  preference.resolve(false);
  await flush();
  assert.deepEqual(preference.updates, []);
});

test("a replacement observer stays independent of an obsolete query", async () => {
  const oldPreference = fixture();
  oldPreference.dispose();
  const currentPreference = fixture();
  currentPreference.resolve(false);
  oldPreference.resolve(true);
  await flush();
  assert.deepEqual(oldPreference.updates, []);
  assert.deepEqual(currentPreference.updates, [false]);
  currentPreference.dispose();
});

test("a synchronous platform query failure still permits live updates and cleanup", () => {
  const updates: boolean[] = [];
  let emit!: (value: boolean) => void;
  let removed = false;
  const dispose = observeReducedMotionPreference(
    {
      isReduceMotionEnabled: () => {
        throw new Error("platform preference unavailable");
      },
      addEventListener: (_event, callback) => {
        emit = callback;
        return { remove: () => (removed = true) };
      },
    },
    (value) => updates.push(value),
  );
  assert.deepEqual(updates, []);
  emit(false);
  assert.deepEqual(updates, [false]);
  dispose();
  assert.equal(removed, true);
});
