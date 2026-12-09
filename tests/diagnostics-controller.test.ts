import test from "node:test";
import assert from "node:assert/strict";
import { createLocalStoreCore } from "../src/features/localStoreCore";
import { createDiagnosticsController } from "../src/diagnostics/controller";
import {
  diagnosticReport,
  diagnosticTotals,
  initialDiagnostics,
  restoreDiagnostics,
} from "../src/diagnostics/domain";

const now = Date.parse("2026-11-17T00:00:00Z");
function fixture() {
  let value: string | null = null;
  let writes = 0;
  let failRead = false;
  let failWrite = false;
  const store = createLocalStoreCore(
    {
      key: "counts",
      initial: initialDiagnostics,
      restore: (raw) => restoreDiagnostics(raw, now),
    },
    {
      getItem: async () => {
        if (failRead) throw Error("unavailable");
        return value;
      },
      setItem: async (_, next) => {
        writes++;
        if (failWrite) throw Error("full");
        value = next;
      },
      removeItem: async () => {
        value = null;
      },
    },
  );
  return {
    store,
    controller: createDiagnosticsController(store, () => now),
    writes: () => writes,
    raw: () => value,
    failRead: (next: boolean) => {
      failRead = next;
    },
    failWrite: (next: boolean) => {
      failWrite = next;
    },
  };
}

test("real controller remains default-off without writes, clears consent data and resets to off", async () => {
  const f = fixture();
  assert.equal(await f.controller.record("analysis.requested"), true);
  assert.equal(f.writes(), 0);
  await f.controller.setEnabled(true);
  await Promise.all([
    f.controller.record("analysis.requested"),
    f.controller.record("analysis.completed"),
  ]);
  const exported = JSON.parse(await f.controller.export());
  assert.equal(exported.report.groups.analysis["analysis.requested"], 1);
  assert.equal(exported.report.groups.analysis["analysis.completed"], 1);
  assert.equal(exported.report.countingUnit, "operations");
  await f.controller.clear();
  assert.equal(f.store.get().enabled, true);
  assert.deepEqual(f.store.get().days, []);
  await f.controller.record("analysis.failed");
  await f.controller.setEnabled(false);
  assert.deepEqual(f.store.get(), initialDiagnostics());
  const writes = f.writes();
  await f.controller.record("analysis.completed");
  assert.equal(f.writes(), writes);
  await f.controller.setEnabled(true);
  await f.controller.record("practice.started");
  await f.store.reset();
  assert.equal(f.raw(), null);
  assert.deepEqual(f.store.get(), initialDiagnostics());
});

test("storage failure cannot export unsaved counts or fabricate repeats on retry", async () => {
  const f = fixture();
  await f.controller.setEnabled(true);
  f.failWrite(true);
  assert.equal(await f.controller.record("analysis.requested"), false);
  await assert.rejects(f.controller.export(), /Retry before exporting/);
  assert.equal(await f.controller.record("analysis.completed"), false);
  f.failWrite(false);
  await f.store.retry();
  const exported = JSON.parse(await f.controller.export());
  assert.equal(exported.report.groups.analysis["analysis.requested"], 1);
  assert.equal(exported.report.groups.analysis["analysis.completed"], 0);
  await f.store.retry();
  assert.equal(diagnosticTotals(f.store.get(), now)["analysis.requested"], 1);
});

test("failed reads preserve storage, remain no-throw for callers, and block misleading exports", async () => {
  const f = fixture();
  f.failRead(true);
  assert.equal(await f.controller.record("analysis.requested"), false);
  assert.equal(f.writes(), 0);
  await assert.rejects(f.controller.export(), /Retry before exporting/);
  f.failRead(false);
  await f.store.retry();
  assert.deepEqual(await f.controller.read(), initialDiagnostics());
});

test("report retains independent totals across day and consent boundaries without inferred rates", () => {
  const data = restoreDiagnostics(
    {
      version: 1,
      enabled: true,
      days: [
        { day: "2026-10-18", counts: { "analysis.requested": 10 } },
        { day: "2026-10-19", counts: { "practice.started": 2 } },
        {
          day: "2026-11-17",
          counts: { "analysis.completed": 3, "practice.completed": 5 },
          user: "PRIVATE",
        },
      ],
      question: "PRIVATE",
    },
    now,
  );
  const report = diagnosticReport(data, now);
  assert.equal(report.windowStart, "2026-10-19");
  assert.equal(report.groups.analysis["analysis.requested"], 0);
  assert.equal(report.groups.analysis["analysis.completed"], 3);
  assert.equal(report.groups.practice["practice.completed"], 5);
  assert.equal(report.daysWithActivity, 2);
  assert.ok(!JSON.stringify(report).includes("PRIVATE"));
  assert.ok(!Object.keys(report).some((key) => /conversion|rate|users/i.test(key)));
});
