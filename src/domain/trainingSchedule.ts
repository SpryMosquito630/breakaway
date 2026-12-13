import { days, normalizeHistoryCredit, type AppData } from "./model";
import { localDateKey } from "./planning";

export type ScheduleOverride = { date: string; kind: "train" | "rest" };
export function validScheduleDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const value = new Date(`${date}T12:00:00`);
  return Number.isFinite(value.getTime()) && localDateKey(value) === date;
}
export function sanitizeScheduleOverrides(raw: unknown): ScheduleOverride[] {
  if (!Array.isArray(raw)) return [];
  const entries = new Map<string, ScheduleOverride>();
  for (const value of raw.slice(-60)) {
    if (value && validScheduleDate(value.date) && ["train", "rest"].includes(value.kind))
      entries.set(value.date, { date: value.date, kind: value.kind });
  }
  return [...entries.values()].sort((a, b) => a.date.localeCompare(b.date));
}
export function scheduleForDate(data: AppData, date = new Date(), now = new Date()) {
  const key = localDateKey(date);
  const day = days[(date.getDay() + 6) % 7];
  const match = !!data.trainingPreferences?.matchDays.includes(day);
  const override = data.trainingPreferences?.scheduleOverrides?.find(
    (entry) => entry.date === key,
  );
  const trainingDay = override
    ? override.kind === "train"
    : data.profile.days.includes(day);
  const planned = !match && trainingDay;
  const completed = data.history
    .map(normalizeHistoryCredit)
    .some(
      (entry) =>
        entry.completed &&
        entry.seconds > 0 &&
        localDateKey(new Date(entry.date)) === key &&
        Date.parse(entry.date) <= now.getTime(),
    );
  return { key, day, match, planned, trainingDay, completed, changed: !!override };
}
export function nextScheduledDate(data: AppData, now = new Date()) {
  for (let offset = 0; offset < 35; offset++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    if (scheduleForDate(data, date).planned) return date;
  }
  return undefined;
}
/** Moves one uncompleted future intention; never changes recurring days, matches or history. */
export function moveScheduledSession(
  data: AppData,
  from: string,
  to: string,
  now = new Date(),
): AppData {
  if (data.active || !validScheduleDate(from) || !validScheduleDate(to) || from === to)
    return data;
  const today = localDateKey(now);
  const start = new Date(`${from}T12:00:00`),
    end = new Date(`${to}T12:00:00`);
  const horizon = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 28, 12);
  if (from < today || to < today || start > horizon || end > horizon) return data;
  const source = scheduleForDate(data, start, now),
    target = scheduleForDate(data, end, now);
  // Stay in the same Monday–Sunday week: moving cannot pile a missed week into the next.
  const monday = (date: Date) =>
    localDateKey(
      new Date(
        date.getFullYear(),
        date.getMonth(),
        date.getDate() - ((date.getDay() + 6) % 7),
      ),
    );
  if (
    monday(start) !== monday(end) ||
    !source.trainingDay ||
    source.completed ||
    target.match ||
    target.planned ||
    target.completed
  )
    return data;
  const prefs = data.trainingPreferences ?? {
    weeklyTarget: data.profile.days.length,
    matchDays: [],
  };
  return {
    ...data,
    trainingPreferences: {
      ...prefs,
      scheduleOverrides: sanitizeScheduleOverrides([
        ...(prefs.scheduleOverrides ?? []).filter(
          (entry) => entry.date >= today && entry.date !== from && entry.date !== to,
        ),
        { date: from, kind: "rest" },
        { date: to, kind: "train" },
      ]),
    },
  };
}
