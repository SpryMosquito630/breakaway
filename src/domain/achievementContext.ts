import { goals, type AppData, type Active } from "./model";
import { supportedGoalForPriority } from "./trainingNeeds";
export type AchievementContext = {
  startedAt: string;
  plannedDays: string[];
  focusSkills: string[];
};
export function sanitizeAchievementContext(raw: unknown): AchievementContext | undefined {
  if (!raw || typeof raw !== "object") return;
  const item = raw as Partial<AchievementContext>;
  if (
    typeof item.startedAt !== "string" ||
    !Number.isFinite(Date.parse(item.startedAt)) ||
    !Array.isArray(item.plannedDays) ||
    !Array.isArray(item.focusSkills)
  )
    return;
  return {
    startedAt: new Date(item.startedAt).toISOString(),
    plannedDays: [
      ...new Set(
        item.plannedDays.filter((day) =>
          ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].includes(day),
        ),
      ),
    ],
    focusSkills: [
      ...new Set(
        item.focusSkills.filter((skill) =>
          goals.includes(skill as (typeof goals)[number]),
        ),
      ),
    ],
  };
}
export function captureAchievementContext(
  data: AppData,
  now = new Date(),
): AchievementContext {
  const requested = (data.onboardingAnswers?.helpAreas ?? [])
    .map((area) => supportedGoalForPriority(area))
    .filter((skill): skill is NonNullable<typeof skill> => !!skill);
  return sanitizeAchievementContext({
    startedAt: now.toISOString(),
    plannedDays: data.profile.days,
    focusSkills: [data.profile.goal, ...requested],
  })!;
}
/** A resumed older session must not acquire today's preferences retroactively. */
export function sessionAchievementContext(
  active: Active,
  data: AppData,
  now = new Date(),
): AchievementContext | undefined {
  if (active.achievementContext) return active.achievementContext;
  const untouched =
    active.elapsed === 0 &&
    active.done === 0 &&
    active.skipped === 0 &&
    active.index === 0 &&
    !active.results?.length &&
    !active.blockElapsed;
  return untouched ? captureAchievementContext(data, now) : undefined;
}
