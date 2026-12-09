import assert from "node:assert/strict";
import test from "node:test";
import { initialData, type AppData } from "../src/domain/model";
import {
  progressReport,
  progressReportHtml,
  escapeReportText,
} from "../src/domain/progressReport";
test("period boundaries exclude future data, distinguish real practice days, and preserve decreasing scores", () => {
  const data: AppData = {
    ...initialData(),
    history: [
      {
        id: "a",
        date: "2026-11-16T08:00:00Z",
        seconds: 120,
        done: 1,
        total: 1,
        skipped: 0,
        completed: true,
      },
      {
        id: "b",
        date: "2026-11-16T09:00:00Z",
        seconds: 60,
        done: 0,
        total: 1,
        skipped: 1,
        completed: false,
      },
      {
        id: "future",
        date: "2027-01-01T12:00:00Z",
        seconds: 100,
        done: 1,
        total: 1,
        skipped: 0,
        completed: true,
      },
    ],
    assessments: [
      {
        id: "one",
        date: "2026-11-12T12:00:00Z",
        skill: "passing",
        protocolVersion: 1,
        value: 18,
      },
      {
        id: "two",
        date: "2026-11-16T10:00:00Z",
        skill: "passing",
        protocolVersion: 1,
        value: 12,
      },
      {
        id: "pace1",
        date: "2026-11-12T12:00:00Z",
        skill: "pace",
        protocolVersion: 1,
        value: 4,
      },
      {
        id: "pace2",
        date: "2026-11-16T10:00:00Z",
        skill: "pace",
        protocolVersion: 1,
        value: 5,
      },
    ],
  };
  const report = progressReport(data, 7, new Date("2026-11-16T12:00:00Z"));
  assert.equal(report.practicedDays, 1);
  assert.equal(report.complete, 1);
  assert.equal(report.seconds, 180);
  const passing = report.skills.find((s) => s.id === "passing")!;
  assert.equal(passing.best?.value, 18);
  assert.equal(passing.delta, -30);
  assert.equal(report.skills.find((s) => s.id === "pace")?.best?.value, 4);
  assert.equal(report.skills.find((s) => s.id === "shooting")?.latest, undefined);
  const html = progressReportHtml(report);
  assert.match(html, /Self-recorded tests/);
  assert.ok(!html.includes("2027"));
  assert.equal(escapeReportText('<script>"&'), "&lt;script&gt;&quot;&amp;");
});
