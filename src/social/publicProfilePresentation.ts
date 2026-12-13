import { allAchievementTracks } from "./achievementTracks";
import type { SharedEarnedAchievement } from "./networkTypes";

/** Only explicit earned levels appear; missing sharing is distinct from no earned awards. */
export function publicEarnedTracks(
  earned: readonly SharedEarnedAchievement[] | null | undefined,
) {
  if (!earned) return null;
  const levels = new Map<string, number>();
  for (const item of earned) {
    const definition = allAchievementTracks.find((track) => track.id === item.trackId);
    if (
      !definition ||
      !Number.isInteger(item.level) ||
      item.level < 1 ||
      item.level > definition.targets.length
    )
      continue;
    levels.set(item.trackId, Math.max(levels.get(item.trackId) ?? 0, item.level));
  }
  return allAchievementTracks.flatMap((definition) => {
    const level = levels.get(definition.id);
    return level ? [{ definition, level }] : [];
  });
}
