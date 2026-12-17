import type { PublicPlayer, SharedLeague, SocialUser } from "./networkTypes";
import type { FollowedOpponent } from "./opponentFollows";

export type LeagueOpponentRoute = {
  id?: unknown;
  cohortId?: unknown;
  viewerId?: unknown;
};

/** Resolve the viewer's live cohort or their own persisted follow, never route display data. */
export function leagueOpponentProfile(
  social: {
    connection: {
      configured: boolean;
      eligible: boolean;
      loading: boolean;
      error: string;
      user: SocialUser | null;
    };
    own: Pick<PublicPlayer, "listed"> | null;
    league: SharedLeague | null;
    error: boolean;
    syncError: boolean;
    opponentFollows?: { items: readonly FollowedOpponent[]; ready: boolean };
  },
  route: LeagueOpponentRoute | undefined,
  now = Date.now(),
) {
  const { connection, league } = social;
  if (
    !connection.configured ||
    !connection.eligible ||
    connection.loading ||
    connection.error ||
    !connection.user?.verified ||
    connection.user.id !== route?.viewerId ||
    !social.own?.listed ||
    social.error ||
    social.syncError
  )
    return null;
  const saved = social.opponentFollows?.ready
    ? social.opponentFollows.items.find(
        (item) =>
          item.standing.player.id === route?.id &&
          item.standing.player.id.startsWith(`league-computer:${route?.cohortId}:`),
      )
    : undefined;
  if (
    league?.status !== "active" ||
    !league.cohortId ||
    league.cohortId !== route?.cohortId ||
    !league.personalRank ||
    !(Date.parse(league.start) <= now && now < Date.parse(league.end))
  )
    return saved ?? null;
  const standing = league.items.find(
    (row) => row.player.kind === "computer" && row.player.id === route?.id,
  );
  return standing ? { standing, tier: league.tier, end: league.end } : (saved ?? null);
}
