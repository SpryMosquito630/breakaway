import type { PracticeEvent } from "../progression/engine";
import { dayKey, scheduleStreak } from "../progression/engine";
export type StreakLedger = {
  version: 1;
  events: Record<string, string>;
  longest: number;
};
export const streakLedgerKey = "breakaway-training-streak-v1";
export const initialStreakLedger = (): StreakLedger => ({
  version: 1,
  events: {},
  longest: 0,
});
export function restoreStreakLedger(value: unknown, now = new Date()): StreakLedger {
  const clean = initialStreakLedger();
  if (!value || typeof value !== "object") return clean;
  const v = value as Partial<StreakLedger>;
  if (v.version !== 1 || !v.events || typeof v.events !== "object") return clean;
  const today = dayKey(now);
  for (const [id, day] of Object.entries(v.events))
    if (
      id.length > 0 &&
      id.length <= 500 &&
      typeof day === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      day <= today &&
      Number.isFinite(Date.parse(day + "T12:00:00Z")) &&
      new Date(day + "T12:00:00Z").toISOString().slice(0, 10) === day
    )
      clean.events[id] = day;
  if (
    Number.isSafeInteger(v.longest) &&
    v.longest! >= 0 &&
    v.longest! <= new Set(Object.values(clean.events)).size
  )
    clean.longest = v.longest!;
  return clean;
}
/** Each validated event keeps its first recorded local day, including after timezone changes. */
export function recordTrainingDays(
  ledger: StreakLedger,
  events: readonly PracticeEvent[],
  schedule: readonly string[],
  now = new Date(),
): StreakLedger {
  let changed = false;
  const saved = { ...ledger.events };
  for (const event of events)
    if (!saved[event.id]) {
      saved[event.id] = event.day;
      changed = true;
    }
  const longest = Math.max(
    ledger.longest,
    scheduleStreak([...new Set(Object.values(saved))], schedule, now).longest,
  );
  return changed || longest !== ledger.longest
    ? { version: 1, events: saved, longest }
    : ledger;
}
export function trainingStreak(
  ledger: StreakLedger,
  schedule: readonly string[],
  now = new Date(),
) {
  const days = [...new Set(Object.values(ledger.events))]
    .filter((day) => day <= dayKey(now))
    .sort();
  const derived = scheduleStreak(days, schedule, now);
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - ((now.getDay() + 6) % 7),
  );
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      day: dayKey(date),
      date,
      active: days.includes(dayKey(date)),
      today: dayKey(date) === dayKey(now),
    };
  });
  return {
    current: derived.current,
    longest: Math.max(ledger.longest, derived.longest),
    days,
    week,
    todayDone: days.includes(dayKey(now)),
  };
}
