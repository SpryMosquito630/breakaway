import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { createCoachPairStore } from "../src/coachAi/pairStoreCore";

function harness(os: "ios" | "web", failStorage = false) {
  const saved = new Map<string, string>();
  const resets = new Map<string, () => Promise<void>>();
  const source = readFileSync(
    path.resolve(__dirname, "../src/coachAi/pairStore.ts"),
    "utf8",
  );
  const script = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const storage = {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (failStorage) throw new Error("storage unavailable");
      saved.set(key, value);
    },
    removeItem: (key: string) => {
      if (failStorage) throw new Error("storage unavailable");
      saved.delete(key);
    },
  };
  const mocks: Record<string, unknown> = {
    "react-native": { Platform: { OS: os } },
    "expo-secure-store": {
      getItemAsync: async (key: string) => storage.getItem(key),
      setItemAsync: async (key: string, value: string) => storage.setItem(key, value),
      deleteItemAsync: async (key: string) => storage.removeItem(key),
    },
    "./pairStoreCore": { createCoachPairStore },
    "../features/resetRegistry": {
      registerFeatureReset: (key: string, reset: () => Promise<void>) =>
        resets.set(key, reset),
    },
  };
  const exports: any = {};
  new Function("require", "exports", "sessionStorage", script)(
    (name: string) => {
      assert.ok(name in mocks, `Unexpected import: ${name}`);
      return mocks[name];
    },
    exports,
    storage,
  );
  return { saved, resets, store: exports };
}

for (const os of ["ios", "web"] as const) {
  test(`reset clears persisted and cached Coach pairing on ${os}`, async () => {
    const { saved, resets, store } = harness(os);
    const pair = {
      base: "https://example.invalid",
      token: "x".repeat(43),
      expiresAt: Date.now() + 1000,
    };
    const pending = store.saveCoachPair(pair);
    const revision = store.coachPairRevision();
    assert.equal(resets.size, 1);
    await Promise.all([...resets.values()].map((reset) => reset()));
    await pending;
    assert.equal(saved.size, 0);
    assert.equal(await store.readCoachPair(), null);
    assert.deepEqual(await store.saveCoachPairIfUnchanged(pair, revision), {
      applied: false,
      persisted: false,
    });
  });
}

test("reset reports a failed protected credential deletion", async () => {
  const { resets, store } = harness("ios", true);
  await assert.rejects([...resets.values()][0](), /credential could not be cleared/);
  assert.equal(await store.readCoachPair(), null);
});
