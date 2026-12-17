import { currentLeagueWeek } from "../../src/social/achievements";
import { profileSkills } from "../../src/domain/skillProfile";
import type {
  SharedLeague,
  SharedLeagueStanding,
  SharedPlayerProgress,
} from "../../src/social/networkTypes";

/** Local visual fixture only. Never pass these IDs or scores to the social network. */
export function createLeaguePreview(now = new Date()) {
  const selfId = "preview-self";
  const items: SharedLeagueStanding[] = Array.from({ length: 15 }, (_, index) => {
    const rank = index + 1;
    const id = rank === 8 ? selfId : `preview-player-${rank}`;
    const xp = 360 - index * 18;
    return {
      rank,
      xp,
      zone: rank <= 11 ? "promotion" : "demotion",
      player: {
        kind: "real",
        id,
        name: `Sample player ${rank}`,
        handle: `preview_${rank}`,
        position: "Midfielder",
        avatarSeed: id,
        listed: false,
        followerCount: null,
        followingCount: null,
        isFollowing: false,
        weeklyXp: xp,
        achievementCount: null,
      },
    };
  });
  const profiles: Record<string, SharedPlayerProgress> = Object.fromEntries(
    items.map((row) => {
      const skills = profileSkills.map((skill) => ({
        id: skill.id,
        rating: skill.sample - ((row.rank - 1) % 4),
        starting: false,
      }));
      return [
        row.player.id,
        {
          totalXp: 2480 + (15 - row.rank) * 80,
          currentStreak: 3 + (row.rank % 5),
          currentLeagueTier: 2,
          topThreeFinishes: row.rank === 1 ? 3 : row.rank % 3,
          playerCard: {
            overall: Math.round(
              skills.reduce((sum, skill) => sum + skill.rating, 0) / skills.length,
            ),
            tested: 6,
            starting: false,
            skills,
          },
          earnedAchievements: [
            { trackId: "showing-up", level: 3 },
            { trackId: "drill-finisher", level: 3 },
            { trackId: "time-on-ball", level: 2 },
            { trackId: "explorer", level: 2 },
            { trackId: "focused", level: 1 },
            { trackId: "both-feet", level: 1 },
          ],
        },
      ];
    }),
  );
  const league: SharedLeague = {
    ...currentLeagueWeek(now),
    status: "active",
    tier: 2,
    cohortId: "preview-cohort",
    participantCount: 15,
    capacity: 15,
    promotionCount: 11,
    demotionCount: 4,
    promotionRankEnd: 11,
    demotionRankStart: 12,
    items,
    nextCursor: null,
    personalRank: 8,
    personalXp: items[7].xp,
    history: [],
    podiumCount: 0,
  };
  return { league, selfId, profiles };
}
