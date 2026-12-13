import { leagueTierIds } from "./practiceLeague";
import { allAchievementTracks } from "./achievementTracks";
import type {
  SharedEarnedAchievement,
  SharedPlayerCard,
  SharedPlayerProgress,
} from "./networkTypes";
import { isStartingOverall, isStartingStats } from "../domain/playerCardRatings";
import { profileSkills } from "../domain/skillProfile";

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const whole = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max;
const exactKeys = (value: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(value).length === keys.length && keys.every((key) => key in value);
const sharedTracks = new Map(
  allAchievementTracks.map((track) => [track.id, track.targets.length]),
);

export function parseSharedPlayerCard(value: unknown): SharedPlayerCard | null {
  if (value === null) return null;
  const invalid = (): never => {
    throw Error("Player card response is invalid. Try again.");
  };
  if (
    !record(value) ||
    !exactKeys(value, [
      "overall",
      "tested",
      "starting",
      "skills",
      ...("startingStats" in value ? ["startingStats"] : []),
    ]) ||
    !whole(value.overall, 0, 100) ||
    !whole(value.tested, 0, 6) ||
    typeof value.starting !== "boolean" ||
    !Array.isArray(value.skills) ||
    value.skills.length !== 6
  )
    return invalid();
  if ("startingStats" in value && !isStartingStats(value.startingStats)) return invalid();
  const startingStats = isStartingStats(value.startingStats)
    ? value.startingStats
    : undefined;
  const skills: SharedPlayerCard["skills"] = [];
  for (let i = 0; i < profileSkills.length; i++) {
    const skill = value.skills[i];
    if (
      !record(skill) ||
      !exactKeys(skill, ["id", "rating", "starting"]) ||
      skill.id !== profileSkills[i].id ||
      !whole(skill.rating, 0, 100) ||
      typeof skill.starting !== "boolean" ||
      (skill.starting &&
        (startingStats
          ? skill.rating !== startingStats[profileSkills[i].id]
          : !isStartingOverall(skill.rating)))
    )
      return invalid();
    skills.push({
      id: profileSkills[i].id,
      rating: skill.rating as number,
      starting: skill.starting,
    });
  }
  if (
    (!startingStats &&
      new Set(skills.filter((skill) => skill.starting).map((skill) => skill.rating))
        .size > 1) ||
    value.tested !== skills.filter((skill) => !skill.starting).length ||
    value.starting !== skills.some((skill) => skill.starting) ||
    value.overall !== Math.round(skills.reduce((sum, skill) => sum + skill.rating, 0) / 6)
  )
    return invalid();
  return {
    ...(startingStats ? { startingStats } : {}),
    overall: value.overall as number,
    tested: value.tested as number,
    starting: value.starting,
    skills,
  };
}

/** Fail closed on malformed successes; null is a hidden, blocked or missing profile. */
export function parseSharedPlayerProgress(value: unknown): SharedPlayerProgress | null {
  if (value === null) return null;
  const invalid = (): never => {
    throw Error("Player progress response is invalid. Try again.");
  };
  if (
    !record(value) ||
    !exactKeys(value, [
      "totalXp",
      "currentStreak",
      "currentLeagueTier",
      "topThreeFinishes",
      "earnedAchievements",
      "playerCard",
    ]) ||
    (value.totalXp !== null && !whole(value.totalXp, 0, 1_000_000_000)) ||
    (value.currentStreak !== null && !whole(value.currentStreak, 0, 36_600)) ||
    (value.topThreeFinishes !== null && !whole(value.topThreeFinishes)) ||
    (value.currentLeagueTier !== null &&
      !leagueTierIds.some((id) => id === value.currentLeagueTier))
  )
    return invalid();
  const earned: SharedEarnedAchievement[] | null =
    value.earnedAchievements === null ? null : [];
  if (earned !== null) {
    if (
      !Array.isArray(value.earnedAchievements) ||
      value.earnedAchievements.length > sharedTracks.size
    )
      return invalid();
    const seen = new Set<string>();
    for (const item of value.earnedAchievements) {
      if (
        !record(item) ||
        !exactKeys(item, ["trackId", "level"]) ||
        typeof item.trackId !== "string" ||
        !sharedTracks.has(item.trackId) ||
        seen.has(item.trackId) ||
        !whole(item.level, 1, sharedTracks.get(item.trackId))
      )
        return invalid();
      seen.add(item.trackId);
      earned.push({ trackId: item.trackId, level: item.level as number });
    }
  }
  return {
    totalXp: value.totalXp as number | null,
    currentStreak: value.currentStreak as number | null,
    currentLeagueTier: value.currentLeagueTier as number | null,
    topThreeFinishes: value.topThreeFinishes as number | null,
    earnedAchievements: earned,
    playerCard: parseSharedPlayerCard(value.playerCard),
  };
}
