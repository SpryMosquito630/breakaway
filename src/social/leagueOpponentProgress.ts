import { profileSkills } from "../domain/skillProfile";
import type { SharedPlayerProgress } from "./networkTypes";
import { leagueTierIndexForId } from "./practiceLeague";
import { leagueComputerSlot } from "./leagueOpponentAvatar";
import type { leagueOpponentProfile } from "./leagueOpponentProfile";

/** Game-only starting ratings. Never published as player assessments or history. */
export function leagueOpponentProgress(
  profile: NonNullable<ReturnType<typeof leagueOpponentProfile>>,
): SharedPlayerProgress | null {
  const { standing, tier } = profile;
  if (!leagueComputerSlot(standing.player)) return null;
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
    earnedAchievements: [],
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
