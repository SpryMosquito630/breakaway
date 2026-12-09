import test from "node:test";
import assert from "node:assert/strict";
import {
  countDiagnostic,
  diagnosticTotals,
  diagnosticsExport,
  initialDiagnostics,
  restoreDiagnostics,
  type DiagnosticEvent,
} from "../src/diagnostics/domain";
const now = Date.parse("2026-11-16T20:00:00Z");
test("diagnostics are default-off, payload-free and event-allowlisted at runtime", () => {
  assert.deepEqual(
    countDiagnostic(initialDiagnostics(), "practice.started", now).days,
    [],
  );
  const enabled = { ...initialDiagnostics(), enabled: true };
  let data = countDiagnostic(enabled, "practice.started", now);
  data = countDiagnostic(data, "practice.started", now);
  assert.equal(diagnosticTotals(data, now)["practice.started"], 2);
  assert.deepEqual(countDiagnostic(data, "name" as DiagnosticEvent, now), data);
  const poisoned = {
    ...data,
    name: "PRIVATE",
    days: [
      ...data.days,
      {
        day: "2026-11-15",
        notes: "PRIVATE",
        counts: {
          age: 13,
          "assessment.saved": 1,
          "plan.saved": -3,
          "practice.started": 0.5,
        },
      },
    ],
  };
  const output = diagnosticsExport(poisoned, now);
  assert.ok(!output.includes("PRIVATE"));
  assert.ok(!output.includes("age"));
  assert.equal(JSON.parse(output).days[0].counts["assessment.saved"], 1);
});
test("retention retains exactly 30 UTC calendar days, rejects future/invalid days and restores disabled as empty", () => {
  const data = restoreDiagnostics(
    {
      version: 1,
      enabled: true,
      days: ["2026-10-17", "2026-10-18", "2026-11-16", "2026-11-17", "2026-11-99"].map(
        (day) => ({ day, counts: { "plan.saved": 1 } }),
      ),
    },
    now,
  );
  assert.deepEqual(
    data.days.map((x) => x.day),
    ["2026-10-18", "2026-11-16"],
  );
  assert.equal(diagnosticTotals(data, now)["plan.saved"], 2);
  assert.deepEqual(
    restoreDiagnostics({ ...data, enabled: false }, now),
    initialDiagnostics(),
  );
  assert.deepEqual(
    restoreDiagnostics({ ...data, version: 2 }, now),
    initialDiagnostics(),
  );
  assert.deepEqual(
    restoreDiagnostics(
      {
        version: 1,
        enabled: true,
        days: [{ day: "2026-02-30", counts: { "plan.saved": 4 } }],
      },
      Date.parse("2026-03-02"),
    ),
    { version: 1, enabled: true, days: [] },
  );
});
