import { allowAutomaticTargetlessReview } from "../src/domain/shotTarget";
import assert from "node:assert/strict";
import test from "node:test";
import {
  targetPointFromDisplay,
  targetPointUpright,
  targetPointToDisplay,
} from "../src/domain/shotTarget";

test("contain rejects letterboxes and cover maps cropped source", () => {
  assert.equal(
    targetPointFromDisplay(
      { x: 20, y: 10 },
      { width: 200, height: 200 },
      { width: 200, height: 100 },
      "contain",
    ),
    null,
  );
  assert.deepEqual(
    targetPointFromDisplay(
      { x: 100, y: 100 },
      { width: 200, height: 200 },
      { width: 200, height: 100 },
      "contain",
    ),
    { x: 0.5, y: 0.5 },
  );
  assert.deepEqual(
    targetPointFromDisplay(
      { x: 0, y: 0 },
      { width: 100, height: 200 },
      { width: 200, height: 200 },
      "cover",
    ),
    { x: 0.25, y: 0 },
  );
  assert.equal(
    targetPointFromDisplay(
      { x: NaN, y: 0 },
      { width: 100, height: 100 },
      { width: 100, height: 100 },
      "contain",
    ),
    null,
  );
});
test("portrait rotations map raw encoded coordinates exactly once", () => {
  assert.deepEqual(targetPointUpright({ x: 0.2, y: 0.3 }, 90), { x: 0.7, y: 0.2 });
  assert.deepEqual(targetPointUpright({ x: 0.2, y: 0.3 }, 180), { x: 0.8, y: 0.7 });
  assert.deepEqual(targetPointUpright({ x: 0.2, y: 0.3 }, 270), { x: 0.3, y: 0.8 });
});

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  targetSelectionBytes,
  targetSelectionKey,
  targetSelectionAvailable,
  validTargetSelection,
  validTargetMetadata,
  validBodyRegionFeedback,
  type ShotTargetSelection,
} from "../src/domain/shotTarget";
import {
  checkedTargetResponse,
  assertTargetUploadSource,
} from "../src/coachAi/shotTargetRequest";
import { requestHostedAnalysis } from "../src/coachAi/hostedTransport";
import { createHostedOperationIds } from "../src/coachAi/hostedOperations";

const seed: ShotTargetSelection = {
  version: 1,
  sourceSha256: "a".repeat(64),
  timestampSeconds: 0.2,
  point: { x: 0.2, y: 0.4 },
};
const hash = (value: ShotTargetSelection) =>
  createHash("sha256").update(targetSelectionBytes(value)).digest("hex");
const metadata = () => ({
  targetSelection: structuredClone(seed),
  targetAssociation: {
    version: 1 as const,
    method: "conservative_geometry" as const,
    selectionHash: hash(seed),
    limitations: "Conservative geometry is not verified identity.",
    frames: [
      { timestampSeconds: 0, status: "gap" as const, confidence: 0 },
      {
        timestampSeconds: 0.2,
        status: "tracked" as const,
        confidence: 0.9,
        box: { x: 0.1, y: 0.1, width: 0.2, height: 0.7 },
      },
      { timestampSeconds: 0.4, status: "lost" as const, confidence: 0 },
      { timestampSeconds: 0.6, status: "gap" as const, confidence: 0 },
    ],
  },
});

test("Python and JS share binary v1 hashes including tiny coordinates and zero", () => {
  const fixtures = JSON.parse(
    readFileSync(new URL("./fixtures/shot-target-hash-v1.json", import.meta.url), "utf8"),
  );
  for (const row of fixtures) assert.equal(hash(row.selection), row.selectionHash);
  assert.equal(validTargetSelection({ ...seed, point: { x: NaN, y: 0 } }), false);
  assert.equal(validTargetSelection(seed, 1, "b".repeat(64)), false);
});
test("player selection requires explicit compatible health capability and full review path", () => {
  const ready = {
    targetSelectionAvailable: true,
    bodyRegionFeedbackAvailable: true,
    targetSelectionContractVersion: 1,
    jointViewAvailable: true,
    shotReviewAvailable: true,
  };
  assert.equal(targetSelectionAvailable(ready), true);
  for (const service of [
    null,
    {},
    { ...ready, targetSelectionAvailable: false },
    { ...ready, targetSelectionContractVersion: 2 },
    { ...ready, shotReviewAvailable: false },
    { ...ready, jointViewAvailable: false },
    { ...ready, bodyRegionFeedbackAvailable: false },
  ])
    assert.equal(targetSelectionAvailable(service), false);
});
test("target response validation refuses stale source, point, hash, and silent re-entry", () => {
  const result = metadata();
  assert.equal(validTargetMetadata(result, 1, seed, hash(seed)), true);
  assert.equal(validTargetMetadata({}, 1), true);
  assert.equal(validTargetMetadata({}, 1, seed), false);
  for (const changed of [
    { ...seed, sourceSha256: "b".repeat(64) },
    { ...seed, point: { x: 0.3, y: 0.4 } },
  ])
    assert.equal(validTargetMetadata(result, 1, changed, hash(changed)), false);
  assert.equal(validTargetMetadata(result, 1, seed, "b".repeat(64)), false);
  const reentry = metadata();
  reentry.targetAssociation.frames[3] = structuredClone(
    reentry.targetAssociation.frames[1],
  );
  reentry.targetAssociation.frames[3].timestampSeconds = 0.6;
  assert.equal(validTargetMetadata(reentry, 1), false);
  assert.throws(
    () =>
      checkedTargetResponse(
        result,
        { ...seed, point: { x: 0.3, y: 0.4 } },
        hash(seed),
        "pose",
      ),
    { code: "invalid_target_result" },
  );
  assert.equal(checkedTargetResponse(result, seed, hash(seed), "pose"), result);
});
test("body region evidence must echo exact target and reference tracked timestamps", () => {
  const value = {
    ...metadata(),
    target: { sourceSha256: seed.sourceSha256, selectionHash: hash(seed) },
    targetConfirmed: true,
    bodyRegions: ["head", "torso", "hips", "legs", "feet"].map((region) => ({
      region,
      observation: "Visible position.",
      timestampSeconds: 0.2,
    })),
  };
  assert.equal(validBodyRegionFeedback(value, 1), true);
  for (const mutate of [
    (v: typeof value) => {
      v.target.selectionHash = "b".repeat(64);
    },
    (v: typeof value) => {
      v.bodyRegions[0].timestampSeconds = 0.4;
    },
    (v: typeof value) => {
      v.targetConfirmed = false;
    },
    (v: typeof value) => {
      v.bodyRegions[0].region = "speed";
    },
  ]) {
    const bad = structuredClone(value);
    mutate(bad);
    assert.equal(validBodyRegionFeedback(bad, 1), false);
  }
});
test("upload binding hashes exact source bytes and reuses the validated file", async () => {
  const file = new Blob(["actual test source bytes"]);
  const bytesHash = async (bytes: ArrayBuffer) =>
    createHash("sha256").update(new Uint8Array(bytes)).digest("hex");
  const target = { ...seed, sourceSha256: await bytesHash(await file.arrayBuffer()) };
  assert.equal(await assertTargetUploadSource(file, target, bytesHash), file);
  await assert.rejects(
    assertTargetUploadSource(new Blob(["different bytes"]), target, bytesHash),
    { code: "invalid_target" },
  );
});
test("seeded retries reuse operation ID while changed player creates another reservation", () => {
  let count = 0;
  const ids = createHostedOperationIds(() => String(++count));
  const first = ids("clip", "pose", targetSelectionKey(seed));
  assert.equal(ids("clip", "pose", targetSelectionKey(seed)), first);
  assert.notEqual(
    ids("clip", "pose", targetSelectionKey({ ...seed, point: { x: 0.3, y: 0.4 } })),
    first,
  );
  assert.notEqual(ids("clip", "pose"), first);
});
test("mocked hosted request sends exact versioned target without weakening identity", async () => {
  let calls = 0;
  const options = {
    base: "https://analysis.example.com",
    path: "pose",
    body: new FormData(),
    signal: new AbortController().signal,
    requestId: "operation",
    target: seed,
    identity: async () => ({
      userId: "test",
      idToken: "firebase",
      appCheckToken: "app-check",
    }),
    send: (async (_url, init) => {
      calls++;
      const headers = init?.headers as Record<string, string>;
      assert.equal(headers.Authorization, "Bearer firebase");
      assert.equal(headers["X-Firebase-AppCheck"], "app-check");
      assert.equal(headers["X-Shot-Target"], JSON.stringify(seed));
      return { ok: true, json: async () => metadata() };
    }) as typeof fetch,
  };
  await requestHostedAnalysis(options);
  assert.equal(calls, 1);
  await assert.rejects(
    requestHostedAnalysis({ ...options, target: { ...seed, point: { x: 2, y: 0 } } }),
    { code: "invalid_target" },
  );
  assert.equal(calls, 1);
});

test("display marker and source touch mappings are inverse for portrait and crop", () => {
  for (const fit of ["contain", "cover"] as const) {
    const display = { width: 390, height: 500 },
      source = { width: 1080, height: 1920 },
      point = { x: 0.4, y: 0.6 };
    const mapped = targetPointToDisplay(point, display, source, fit)!;
    const back = targetPointFromDisplay(mapped, display, source, fit)!;
    assert.ok(Math.abs(back.x - point.x) < 1e-10);
    assert.ok(Math.abs(back.y - point.y) < 1e-10);
  }
});

test("automatic review waits for capability and gives supported connections a player choice first", () => {
  assert.equal(allowAutomaticTargetlessReview(false, false), false);
  assert.equal(allowAutomaticTargetlessReview(true, true), false);
  assert.equal(allowAutomaticTargetlessReview(true, false), true);
});
