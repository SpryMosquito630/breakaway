import type { AppData, Drill } from "../domain/model";
import { practiceEvents, type PracticeEvent } from "../progression/engine";

export const achievementTiers = [
  "bronze",
  "silver",
  "gold",
  "emerald",
  "sapphire",
  "diamond",
] as const;
export type AchievementTier = (typeof achievementTiers)[number];
export type AchievementKind = "drills" | "days" | "minutes" | "variety";
const targets: Record<AchievementKind, readonly number[]> = {
  drills: [1, 10, 25, 50, 100, 250],
  days: [1, 3, 7, 14, 30, 60],
  minutes: [5, 30, 60, 180, 600, 1200],
  variety: [1, 3, 5, 10, 15, 25],
};
export type Achievement = {
  id: string;
  kind: AchievementKind;
  tier: AchievementTier;
  target: number;
  value: number;
  earnedAt: string | null;
};
export const achievementKinds: readonly AchievementKind[] = [
  "drills",
  "days",
  "minutes",
  "variety",
];
/** A display projection only. Individual award IDs/dates remain the source of truth. */
export type AchievementFamily = {
  id: AchievementKind;
  levels: readonly Achievement[];
  level: number;
  current: Achievement | null;
  next: Achievement | null;
  display: Achievement;
  value: number;
  progress: number;
  complete: boolean;
};
export function groupAchievementLevels(
  items: readonly Achievement[],
): AchievementFamily[] {
  return achievementKinds.flatMap((kind) => {
    const levels = items
      .filter((item) => item.kind === kind)
      .sort((a, b) => a.target - b.target);
    if (!levels.length) return [];
    const currentIndex = levels.findLastIndex((item) => !!item.earnedAt);
    const current = levels[currentIndex] ?? null;
    const next = levels[currentIndex + 1] ?? null;
    // A retained award proves its threshold, even if an older backup has less history.
    // Do not infer new awards or dates from this floor, including private cloud rows.
    const value = Math.max(0, current?.target ?? 0, ...levels.map((item) => item.value));
    return [
      {
        id: kind,
        levels,
        level: currentIndex + 1,
        current,
        next,
        display: current ?? levels[0],
        value,
        progress: next ? Math.min(value, next.target) : levels[levels.length - 1].target,
        complete: next === null,
      },
    ];
  });
}
/** Awards are reconstructed from saved completed drills, including after restore. */
export function deriveAchievements(
  data: AppData,
  catalog: readonly Drill[],
  now = new Date(),
): Achievement[] {
  return deriveAchievementsFromEvents(practiceEvents(data.history, catalog, now));
}
export function deriveAchievementsFromEvents(
  events: readonly PracticeEvent[],
): Achievement[] {
  const totals = { drills: 0, days: 0, minutes: 0, variety: 0 };
  const days = new Set<string>();
  const drills = new Set<string>();
  let seconds = 0;
  const dates = new Map<string, string>();
  for (const event of events) {
    seconds += event.seconds;
    days.add(event.day);
    drills.add(event.drill);
    totals.drills += 1;
    totals.days = days.size;
    totals.minutes = Math.floor(seconds / 60);
    totals.variety = drills.size;
    for (const kind of Object.keys(targets) as AchievementKind[])
      for (const target of targets[kind]) {
        const id = `${kind}:${target}`;
        if (!dates.has(id) && totals[kind] >= target)
          dates.set(id, event.date.toISOString());
      }
  }
  return (Object.keys(targets) as AchievementKind[])
    .flatMap((kind) =>
      targets[kind].map((target, index) => ({
        id: `${kind}:${target}`,
        kind,
        tier: achievementTiers[index],
        target,
        value: totals[kind],
        earnedAt: dates.get(`${kind}:${target}`) ?? null,
      })),
    )
    .sort((a, b) => {
      if (a.earnedAt && b.earnedAt)
        return (
          Date.parse(b.earnedAt) - Date.parse(a.earnedAt) || a.id.localeCompare(b.id)
        );
      return Number(!!b.earnedAt) - Number(!!a.earnedAt);
    });
}
export function currentLeagueWeek(now = new Date()) {
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  const end = new Date(start.getTime() + 7 * 86400000);
  return { start: start.toISOString(), end: end.toISOString() };
}
export function weeklyPractice(
  data: AppData,
  catalog: readonly Drill[],
  now = new Date(),
) {
  const { start, end } = currentLeagueWeek(now);
  const events = practiceEvents(data.history, catalog, now).filter(
    (event) => event.date.toISOString() >= start && event.date.toISOString() < end,
  );
  const daily = new Map<string, number>();
  for (const event of events) {
    const day = event.date.toISOString().slice(0, 10);
    daily.set(
      day,
      Math.min(200, (daily.get(day) ?? 0) + 10 + Math.floor(event.seconds / 60) * 2),
    );
  }
  return {
    start,
    end,
    xp: [...daily.values()].reduce((sum, value) => sum + value, 0),
    days: daily.size,
    drills: events.length,
  };
}
