import type { PublicPlayer, SharedLeague, SocialUser } from "./networkTypes";

export type LeagueOpponentRoute = {
  id?: unknown;
  cohortId?: unknown;
  viewerId?: unknown;
};

/** Resolve only from the current viewer's live cohort, never a route snapshot. */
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
    social.syncError ||
    league?.status !== "active" ||
    !league.cohortId ||
    league.cohortId !== route?.cohortId ||
    !league.personalRank ||
    !(Date.parse(league.start) <= now && now < Date.parse(league.end))
  )
    return null;
  const standing = league.items.find(
    (row) => row.player.kind === "computer" && row.player.id === route?.id,
  );
  return standing ? { standing, tier: league.tier, end: league.end } : null;
}
