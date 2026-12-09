export const diagnosticEvents = [
  "setup.completed",
  "practice.started",
  "practice.completed",
  "practice.ended_early",
  "assessment.saved",
  "plan.saved",
  "backup.exported",
  "offline.opened",
  "analysis.requested",
  "analysis.completed",
  "analysis.failed",
  "analysis.cancelled",
] as const;
export type DiagnosticEvent = (typeof diagnosticEvents)[number];
export type DailyCounts = {
  day: string;
  counts: Partial<Record<DiagnosticEvent, number>>;
};
export type Diagnostics = { version: 1; enabled: boolean; days: DailyCounts[] };
export const DIAGNOSTICS_RETENTION_DAYS = 30;
export const initialDiagnostics = (): Diagnostics => ({
  version: 1,
  enabled: false,
  days: [],
});
const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);
const isEvent = (event: unknown): event is DiagnosticEvent =>
  typeof event === "string" && diagnosticEvents.includes(event as DiagnosticEvent);
/** Sanitize to a fixed allowlist; never retain arbitrary persisted properties. UTC days avoid DST drift. */
export function restoreDiagnostics(value: unknown, now = Date.now()): Diagnostics {
  if (!value || typeof value !== "object") return initialDiagnostics();
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || raw.enabled !== true) return initialDiagnostics();
  const cutoff = dayKey(now - (DIAGNOSTICS_RETENTION_DAYS - 1) * 86400000);
  const today = dayKey(now);
  const byDay = new Map<string, DailyCounts>();
  for (const item of Array.isArray(raw.days) ? raw.days.slice(-100) : []) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (
      typeof row.day !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.day) ||
      row.day < cutoff ||
      row.day > today ||
      !Number.isFinite(Date.parse(row.day)) ||
      new Date(row.day).toISOString().slice(0, 10) !== row.day
    )
      continue;
    const counts: DailyCounts["counts"] = {};
    if (row.counts && typeof row.counts === "object")
      for (const [key, count] of Object.entries(row.counts)) {
        if (
          isEvent(key) &&
          typeof count === "number" &&
          Number.isSafeInteger(count) &&
          count > 0
        )
          counts[key] = Math.min(count, 100000);
      }
    if (Object.keys(counts).length) byDay.set(row.day, { day: row.day, counts });
  }
  return {
    version: 1,
    enabled: true,
    days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
  };
}
export function countDiagnostic(
  data: Diagnostics,
  event: DiagnosticEvent,
  now = Date.now(),
): Diagnostics {
  const clean = restoreDiagnostics(data, now);
  if (!clean.enabled || !isEvent(event)) return clean;
  const day = dayKey(now);
  const days = clean.days.map((row) => ({ ...row, counts: { ...row.counts } }));
  let row = days.find((item) => item.day === day);
  if (!row) {
    row = { day, counts: {} };
    days.push(row);
  }
  row.counts[event] = Math.min(100000, (row.counts[event] ?? 0) + 1);
  return { ...clean, days };
}
export function diagnosticTotals(data: Diagnostics, now = Date.now()) {
  const totals = Object.fromEntries(
    diagnosticEvents.map((event) => [event, 0]),
  ) as Record<DiagnosticEvent, number>;
  for (const row of restoreDiagnostics(data, now).days)
    for (const event of diagnosticEvents) totals[event] += row.counts[event] ?? 0;
  return totals;
}
export function diagnosticsExport(data: Diagnostics, now = Date.now()) {
  const clean = restoreDiagnostics(data, now);
  return JSON.stringify(
    {
      schema: "breakaway-local-diagnostics-v1",
      exportedAt: new Date(now).toISOString(),
      retentionDays: DIAGNOSTICS_RETENTION_DAYS,
      dayBoundary: "UTC",
      ...clean,
      report: diagnosticReport(clean, now),
    },
    null,
    2,
  );
}

/** Independent operation totals: deliberately no inferred users, funnels or rates. */
export function diagnosticReport(data: Diagnostics, now = Date.now()) {
  const clean = restoreDiagnostics(data, now);
  const totals = diagnosticTotals(clean, now);
  const groups = {
    setup: ["setup.completed"],
    practice: ["practice.started", "practice.completed", "practice.ended_early"],
    planning: ["assessment.saved", "plan.saved"],
    analysis: [
      "analysis.requested",
      "analysis.completed",
      "analysis.failed",
      "analysis.cancelled",
    ],
    localTools: ["backup.exported", "offline.opened"],
  } satisfies Record<string, DiagnosticEvent[]>;
  return {
    countingUnit: "operations",
    windowStart: dayKey(now - (DIAGNOSTICS_RETENTION_DAYS - 1) * 86400000),
    windowEnd: dayKey(now),
    daysWithActivity: clean.days.length,
    groups: Object.fromEntries(
      Object.entries(groups).map(([group, events]) => [
        group,
        Object.fromEntries(events.map((event) => [event, totals[event]])),
      ]),
    ),
    interpretation: [
      "Counts begin only after local opt-in. Zero can mean no activity or no observation.",
      "Totals are independent operations, not unique people, sessions, conversion rates or improvement scores.",
      "Requests and outcomes may fall on different UTC days or consent windows. Do not divide outcomes by requests.",
      "Analysis counts describe dispatched requests, including retries; they do not count clips or full review journeys.",
      "Read, import, restore and reset do not create training activity. Failed training saves count only after a successful retry.",
    ],
  };
}
