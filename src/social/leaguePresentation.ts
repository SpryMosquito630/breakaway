import {
  initialLeagueLedger,
  leagueTierForId,
  leagueTierIndexForId,
} from "./practiceLeague";
import type { SharedLeague } from "./networkTypes";

/** Boundaries follow absolute server ranks, including any hidden cohort members. */
export function leagueZoneMarkers(league: SharedLeague | null) {
  if (!league || league.status !== "active" || !league.cohortId) return [];
  return league.items.map((standing, index, rows) => {
    const previous = rows[index - 1];
    const next = rows[index + 1];
    return {
      standing,
      before:
        league.demotionRankStart !== null &&
        standing.rank >= league.demotionRankStart &&
        standing.zone === "demotion" &&
        previous?.zone !== "demotion"
          ? ("demotion" as const)
          : null,
      after:
        league.promotionRankEnd !== null &&
        standing.rank <= league.promotionRankEnd &&
        standing.zone === "promotion" &&
        next?.zone !== "promotion"
          ? ("promotion" as const)
          : null,
    };
  });
}

/** Convert stable server IDs to the zero-based positions used by the journey rail. */
export function sharedLeaguePresentation(league: SharedLeague | null) {
  return {
    tier: leagueTierForId(league?.tier ?? 1) ?? "Bronze",
    topThree: league?.podiumCount ?? 0,
    ledger: league
      ? {
          ...initialLeagueLedger(),
          tier: leagueTierIndexForId(league.tier),
          topThree: league.podiumCount,
          settledThrough: league.history[0]?.end ?? null,
          weeks: league.history
            .slice()
            .reverse()
            .map((week) => ({
              start: week.start,
              rank: week.rank,
              xp: week.xp,
              tier: leagueTierIndexForId(week.tier),
            })),
        }
      : initialLeagueLedger(),
    joined: !!league,
  };
}
