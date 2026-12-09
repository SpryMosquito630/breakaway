import { programCatalog, programTagForToday } from "./trainingProgram";
import { trainingPlanToday } from "./training";
import { makeSession, type AppData, type Drill, type TodaySession } from "./model";
import { localDateKey, planForDate } from "./planning";

export const todayMinuteChoices = [10, 15, 20, 30] as const;

/** An optional malformed override must never invalidate the rest of a saved app. */
export function sanitizeTodaySession(value: unknown): TodaySession | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const { date, minutes } = value as Record<string, unknown>;
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const parsed = new Date(`${date}T12:00:00`);
  if (!Number.isFinite(parsed.getTime()) || localDateKey(parsed) !== date) return;
  if (!todayMinuteChoices.includes(minutes as TodaySession["minutes"])) return;
  return { date, minutes: minutes as TodaySession["minutes"] };
}

export function todayOverride(data: AppData, now = new Date()) {
  const value = sanitizeTodaySession(data.todaySession);
  return value?.date === localDateKey(now) ? value : undefined;
}

export function sessionMinutesToday(data: AppData, now = new Date()) {
  const requested = todayOverride(data, now)?.minutes ?? data.profile.minutes;
  const match = data.trainingPreferences?.matchDays.includes(
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()],
  );
  const low =
    data.dailyReadiness?.date === localDateKey(now) &&
    data.dailyReadiness.energy === "Low";
  return match || low ? Math.min(10, requested) : requested;
}

export function setTodayMinutes(
  data: AppData,
  minutes: TodaySession["minutes"] | undefined,
  now = new Date(),
): AppData {
  // An active session always retains the timing it was created with.
  if (data.active) return data;
  if (minutes === undefined) {
    const { todaySession: _, ...rest } = data;
    return rest;
  }
  return { ...data, todaySession: { date: localDateKey(now), minutes } };
}

export function sessionForToday(data: AppData, catalog: Drill[], now = new Date()) {
  return (
    data.active ?? {
      ...makeSession(
        trainingPlanToday(data, catalog, now),
        sessionMinutesToday(data, now),
        now.getTime(),
        programCatalog(data, catalog, now),
      ),
      program: programTagForToday(data, now),
    }
  );
}

/** Calendar arithmetic handles 23- and 25-hour local days at DST boundaries. */
export function millisecondsUntilTomorrow(now = new Date()) {
  return (
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() -
    now.getTime()
  );
}

/** Planned work/rest allocation, never a measurement of what the player actually did. */
export function sessionTimingPreview(ids: string[], minutes: number, catalog: Drill[]) {
  const duration = makeSession(ids, minutes).duration;
  let work = 0,
    rest = 0,
    unstructured = 0;
  for (const id of ids) {
    const drill = catalog.find((item) => item.id === id);
    const target = drill?.variants?.find(
      (variant) => variant.difficulty === (drill.difficulty ?? 1),
    )?.target;
    const round =
      target?.match(/per (\d+)-second work round\. Rest (\d+) seconds/) ??
      target?.match(/Work for up to (\d+) seconds, then rest for (\d+) seconds/i);
    if (!round) {
      unstructured += duration;
      continue;
    }
    const working = Number(round[1]),
      resting = Number(round[2]);
    const cycles = Math.floor(duration / (working + resting));
    const plannedWork =
      cycles * working + Math.min(working, duration % (working + resting));
    work += plannedWork;
    rest += duration - plannedWork;
  }
  return {
    duration,
    warmup: ids.length ? 120 : 0,
    work,
    rest,
    unstructured,
    total: ids.length ? 120 + duration * ids.length : 0,
  };
}
