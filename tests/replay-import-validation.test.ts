import test from "node:test";
import assert from "node:assert/strict";
import { archiveEntries } from "../src/replays/archive";
import { validReport } from "../src/replays/report";
import { validTargetMetadata } from "../src/domain/shotTarget";
import { createReplayRepository, type ReplayDriver } from "../src/replays/repository";

const analysis = {
  width: 320,
  height: 240,
  duration: 2,
  frames: [{ time: 0, x: null, y: null, trackId: null, confidence: null }],
};
const record = {
  version: 2,
  id: "replay-malformed-report",
  title: "Original video",
  createdAt: "2026-11-17T12:00:00Z",
  bytes: 1,
  analysis,
};
const malformedReports: unknown[] = [
  { version: 1 },
  { version: 1, pose: {}, technique: undefined },
  { version: 1, pose: { targetSelection: {} }, technique: { targetSelection: {} } },
];

test("untrusted incomplete report objects return false without throwing", () => {
  for (const report of malformedReports)
    assert.equal(validReport(report, analysis), false);
});

test("malformed optional reports never hide or delete the original playable video", async () => {
  let removes = 0;
  const driver = {
    list: async () => [{ ...record, report: malformedReports[0] }],
    open: async (id: string) => `local:${id}`,
    remove: async () => {
      removes++;
    },
  } as unknown as ReplayDriver;
  const repository = createReplayRepository(driver);
  const restored = await repository.list();
  assert.equal(restored[0].report, undefined);
  assert.equal(await repository.open(record.id), `local:${record.id}`);
  assert.equal(removes, 0);
});

test("malformed archive reports produce the validation error before storage", () => {
  for (const report of malformedReports) {
    const manifest = new TextEncoder().encode(
      JSON.stringify({
        format: "breakaway-replays",
        version: 1,
        entries: [{ record: { ...record, report }, sha256: "a".repeat(64) }],
      }),
    );
    assert.throws(() => archiveEntries(manifest, 101, 100), /invalid replay report/);
  }
});

test("deeply nested unknown report data cannot throw past optional report recovery", () => {
  // JSON.parse accepts nesting that can exceed JSON.stringify's call stack.
  const nested = JSON.parse("[".repeat(20_000) + "0" + "]".repeat(20_000));
  const report = {
    version: 1,
    pose: null,
    technique: null,
    measurement: { distance: "5", start: 0, end: 1 },
    kickingFoot: null,
    showPose: true,
    showLabels: false,
    unrelated: nested,
  };
  assert.equal(validReport(report, analysis), false);
});

test("target association statuses reject JSON objects without coercing them", () => {
  const target = {
    targetSelection: {
      version: 1,
      sourceSha256: "a".repeat(64),
      timestampSeconds: 0,
      point: { x: 0.5, y: 0.5 },
    },
    targetAssociation: {
      version: 1,
      method: "conservative_geometry",
      selectionHash: "b".repeat(64),
      limitations: "Test only",
      frames: [
        {
          timestampSeconds: 0,
          confidence: 0,
          status: JSON.parse('{"toString":null}'),
        },
      ],
    },
  };
  assert.equal(validTargetMetadata(target, 2), false);
  assert.equal(
    validReport({ version: 1, pose: target, technique: null }, analysis),
    false,
  );
});
