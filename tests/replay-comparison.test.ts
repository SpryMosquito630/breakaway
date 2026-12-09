import test from "node:test";
import assert from "node:assert/strict";
import {
  comparisonAlignment,
  comparisonTimes,
  openComparison,
} from "../src/replays/comparison";
test("manual origins restrict shared playback to the actual remaining overlap", () => {
  const alignment = comparisonAlignment(10, 8, 2, 3)!;
  assert.deepEqual(alignment, { left: 2, right: 3, duration: 5 });
  assert.deepEqual(comparisonTimes(alignment, 99), { elapsed: 5, left: 7, right: 8 });
  assert.deepEqual(comparisonTimes(alignment, -1), { elapsed: 0, left: 2, right: 3 });
  assert.deepEqual(comparisonTimes(alignment, 0.25), {
    elapsed: 0.25,
    left: 2.25,
    right: 3.25,
  });
  assert.deepEqual(comparisonTimes(alignment, NaN), { elapsed: 0, left: 2, right: 3 });
  for (const args of [
    [0, 8, 0, 0],
    [10, 8, 10, 0],
    [10, 8, -1, 0],
    [10, 8, 0, 8],
    [NaN, 8, 0, 0],
  ])
    assert.equal(
      comparisonAlignment(...(args as [number, number, number, number])),
      null,
    );
});
function fake() {
  const retained: string[] = [],
    released: string[] = [],
    unleased: string[] = [];
  const pending = new Map<
    string,
    { resolve: (uri: string) => void; reject: (error: Error) => void }
  >();
  return {
    retained,
    released,
    unleased,
    pending,
    repository: {
      retain(id: string) {
        retained.push(id);
        return () => {
          unleased.push(id);
        };
      },
      release(uri: string) {
        released.push(uri);
      },
      open(id: string) {
        return new Promise<string>((resolve, reject) =>
          pending.set(id, { resolve, reject }),
        );
      },
    },
  };
}
test("comparison leases both before media opens and closes idempotently", async () => {
  const f = fake();
  const pair = openComparison(f.repository, "a", "b");
  assert.deepEqual(f.retained, ["a", "b"]);
  f.pending.get("a")!.resolve("blob:a");
  f.pending.get("b")!.resolve("blob:b");
  assert.deepEqual(await pair.ready, { leftUri: "blob:a", rightUri: "blob:b" });
  pair.close();
  pair.close();
  assert.deepEqual(f.released, ["blob:a", "blob:b"]);
  assert.deepEqual(f.unleased, ["a", "b"]);
});
test("closing during open releases delayed URLs and both leases without publishing", async () => {
  const f = fake();
  const pair = openComparison(f.repository, "a", "b");
  pair.close();
  f.pending.get("a")!.resolve("blob:a");
  f.pending.get("b")!.resolve("blob:b");
  await assert.rejects(pair.ready, /closed/);
  assert.deepEqual(f.released, ["blob:a", "blob:b"]);
  assert.deepEqual(f.unleased, ["a", "b"]);
});
test("one failed open releases the successful clip even if it arrives later", async () => {
  const f = fake();
  const pair = openComparison(f.repository, "a", "b");
  f.pending.get("a")!.reject(Error("missing video"));
  await assert.rejects(pair.ready, /missing/);
  f.pending.get("b")!.resolve("blob:b");
  await Promise.resolve();
  assert.deepEqual(f.released, ["blob:b"]);
  assert.deepEqual(f.unleased, ["a", "b"]);
  assert.throws(() => openComparison(f.repository, "a", "a"), /different/);
});
