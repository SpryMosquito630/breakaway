import test from "node:test";
import assert from "node:assert/strict";
import { featureResetFallbacks } from "../src/features/featureResetFallbacks";
import { registerFeatureReset, resetFeatureStores } from "../src/features/resetRegistry";
import { createLocalStoreCore } from "../src/features/localStoreCore";

test("reset clears saved feature data and photos without importing their screens", async () => {
  const values = new Map([
    ["breakaway-athlete-v1", "private health notes"],
    ["breakaway-coach-v1", "private team notes"],
    ["breakaway-coach-feedback-v1", "private feedback"],
    ["unrelated-app-data", "preserve"],
    ["breakaway-appearance-v1", "dark"],
  ]);
  let photos = true;
  let profilePhoto = true;
  await resetFeatureStores(
    featureResetFallbacks(
      {
        removeItem: async (key) => {
          values.delete(key);
        },
      },
      async () => {
        photos = false;
      },
      async () => {
        profilePhoto = false;
      },
    ),
  );
  assert.deepEqual(
    [...values],
    [
      ["unrelated-app-data", "preserve"],
      ["breakaway-appearance-v1", "dark"],
    ],
  );
  assert.equal(photos, false);
  assert.equal(profilePhoto, false);
});

test("a loaded store reset fences a pending write before deleting persisted data", async () => {
  const key = "breakaway-athlete-v1";
  const values = new Map([[key, '{"notes":"private"}']]);
  let release!: () => void;
  let started!: () => void;
  const writing = new Promise<void>((resolve) => {
    started = resolve;
  });
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  const storage = {
    getItem: async (name: string) => values.get(name) ?? null,
    setItem: async (name: string, value: string) => {
      started();
      await blocked;
      values.set(name, value);
    },
    removeItem: async (name: string) => {
      values.delete(name);
    },
  };
  const store = createLocalStoreCore(
    {
      key,
      initial: () => ({ notes: "" }),
      restore: (value) => value as { notes: string },
    },
    storage,
  );
  const unregister = registerFeatureReset(key, store.reset);
  try {
    const update = store.update(() => ({ notes: "latest private notes" }));
    await writing;
    const reset = resetFeatureStores(featureResetFallbacks(storage, async () => {}));
    release();
    await Promise.all([update, reset]);
    assert.equal(values.has(key), false);
    assert.equal(store.get().notes, "");
  } finally {
    unregister();
  }
});

test("a failed fallback deletion is reported and can be retried", async () => {
  let fails = true;
  let photos = true;
  const fallback = featureResetFallbacks(
    {
      removeItem: async (key) => {
        if (fails && key === "breakaway-athlete-v1") throw Error("storage unavailable");
      },
    },
    async () => {
      photos = false;
    },
  );
  await assert.rejects(resetFeatureStores(fallback), /could not be cleared/);
  assert.equal(photos, false);
  fails = false;
  await resetFeatureStores(fallback);
});
