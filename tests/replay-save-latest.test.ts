import test from "node:test";
import assert from "node:assert/strict";
import { saveLatest } from "../src/replays/saveLatest";

test("leaving waits for edits made during a slow report write", async () => {
  let current = { score: 60 };
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  const written: (typeof current)[] = [];
  const leaving = saveLatest(
    () => current,
    async () => {
      const snapshot = current;
      if (!written.length) await gate;
      written.push(snapshot);
      return true;
    },
    () => false,
  );
  current = { score: 80 };
  release();
  assert.equal(await leaving, true);
  assert.deepEqual(written, [{ score: 60 }, { score: 80 }]);
});

test("failed writes and discard cancellation prevent leaving successfully", async () => {
  assert.equal(
    await saveLatest(
      () => 1,
      async () => false,
      () => false,
    ),
    false,
  );
  let canceled = false;
  assert.equal(
    await saveLatest(
      () => 1,
      async () => {
        canceled = true;
        return true;
      },
      () => canceled,
    ),
    false,
  );
});
