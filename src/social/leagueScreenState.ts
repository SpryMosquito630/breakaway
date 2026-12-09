import type { PublicPlayer, SharedLeague, SocialUser } from "./networkTypes";

type LeagueScreenInput = {
  connection: {
    eligible: boolean;
    configured: boolean;
    loading: boolean;
    error: string;
    user: SocialUser | null;
  };
  own: Pick<PublicPlayer, "listed"> | null;
  league: SharedLeague | null;
  loading: boolean;
  error: boolean;
  syncError: boolean;
};

/** Admission comes from the shared week, never this device's unsynced practice. */
export function leagueScreenState(input: LeagueScreenInput) {
  const { connection, own, league } = input;
  if (!connection.eligible) return "training";
  if (!connection.configured) return "unavailable";
  if (connection.loading) return "loading";
  if (connection.error) return "accountError";
  if (!connection.user?.verified) return "account";
  if (
    input.loading &&
    own?.listed &&
    league?.status === "active" &&
    league.cohortId &&
    league.personalRank &&
    !input.error &&
    !input.syncError
  )
    return "active";
  if (input.loading) return "loading";
  if (input.error || input.syncError) return "error";
  if (!own?.listed) return "account";
  if (
    league?.status === "unranked" &&
    league.cohortId === null &&
    league.personalRank === null &&
    league.personalXp === 0 &&
    league.participantCount === 0 &&
    league.items.length === 0
  )
    return "inactive";
  if (league?.status === "active" && league.cohortId && league.personalRank)
    return "active";
  // A missing/inconsistent response is a retry state, not an empty week.
  return "error";
}
