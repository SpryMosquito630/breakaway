import { profileSkills } from "../domain/skillProfile";
import type { SharedPlayerProgress } from "./networkTypes";
import { leagueTierIndexForId } from "./practiceLeague";
import { leagueComputerSlot } from "./leagueOpponentAvatar";
import type { leagueOpponentProfile } from "./leagueOpponentProfile";
import { sharedAchievementTracks } from "./achievementTracks";

/** Game-only starting ratings. Never published as player assessments or history. */
export function leagueOpponentProgress(
  profile: NonNullable<ReturnType<typeof leagueOpponentProfile>>,
): SharedPlayerProgress | null {
  const { standing, tier } = profile;
  if (!leagueComputerSlot(standing.player)) return null;
  // The generated score models completed five-minute drills (20 XP each),
  // with a partial drill carrying no trophy credit. No session, assessment,
  // social, position or previous-week history is inferred from a starting rating.
  const drills = Math.floor(standing.xp / 20);
  const values: Record<string, number> = {
    "drill-finisher": drills,
    "time-on-ball": drills * 5,
    "showing-up": Math.ceil(drills / 10), // at most 200 XP per training day
    explorer: drills > 0 ? 1 : 0,
  };
  const earnedAchievements = sharedAchievementTracks.flatMap((track) => {
    const level = track.targets.filter(
      (target) => (values[track.id] ?? 0) >= target,
    ).length;
    return level ? [{ trackId: track.id, level }] : [];
  });
  const base = 40 + leagueTierIndexForId(tier) * 4;
  const skills = profileSkills.map(({ id }) => {
    let hash = 0;
    for (const character of `${standing.player.id}:${id}`)
      hash = (Math.imul(hash, 31) + character.charCodeAt(0)) >>> 0;
    return {
      id,
      rating: Math.max(20, Math.min(85, base + (hash % 21) - 10)),
      starting: true,
    };
  });
  return {
    // A generated identity exists only for this cohort: no prior lifetime is invented.
    totalXp: standing.xp,
    currentStreak: 0,
    currentLeagueTier: tier,
    topThreeFinishes: 0,
    earnedAchievements,
    playerCard: {
      overall: Math.round(
        skills.reduce((sum, skill) => sum + skill.rating, 0) / skills.length,
      ),
      tested: 0,
      starting: true,
      skills,
    },
  };
}
