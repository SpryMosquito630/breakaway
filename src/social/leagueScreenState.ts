import {
  currentDrillResult,
  creditedDrillResult,
  type Active,
  type AppData,
  type Drill,
} from "../domain/model";
import { practiceEvents } from "../progression/engine";
import { currentLeagueWeek } from "./achievements";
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
  syncing?: boolean;
  hasWeeklyPractice?: boolean;
  hasUnsubmittedPractice?: boolean;
  localSavePending?: boolean;
  localSaveError?: boolean;
};

/** Only committed evidence can be submitted; pending work must not invite a repeat. */
export function leagueSavePending(
  live: Pick<AppData, "history" | "profile">,
  saved: Pick<AppData, "history" | "profile">,
  catalog: readonly Drill[],
  now = new Date(),
) {
  if (live.profile.ageBand !== saved.profile.ageBand) return true;
  const savedIds = new Set(practiceEvents(saved.history, catalog, now).map((e) => e.id));
  const { start, end } = currentLeagueWeek(now);
  return practiceEvents(live.history, catalog, now).some(
    (event) =>
      event.date.toISOString() >= start &&
      event.date.toISOString() < end &&
      !savedIds.has(event.id),
  );
}

/** A completed active drill remains resumable and earns no submitted XP yet. */
export function hasUnsubmittedPractice(active: Active | null) {
  return (
    !!active &&
    (!!active.results?.some(creditedDrillResult) ||
      (active.phase === "timer" && currentDrillResult(active)?.status === "done"))
  );
}

/** Admission comes from the shared week, never this device's unsynced practice. */
export function leagueScreenState(input: LeagueScreenInput) {
  const { connection, own, league } = input;
  const saving = input.localSaveError ? "saveError" : "saving";
  if (!connection.eligible) return input.localSavePending ? saving : "profileUnavailable";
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
  ) {
    if (input.localSavePending) return saving;
    if (input.syncing) return "syncing";
    if (input.hasWeeklyPractice) return "error";
    return input.hasUnsubmittedPractice ? "resume" : "inactive";
  }
  if (league?.status === "active" && league.cohortId && league.personalRank)
    return "active";
  // A missing/inconsistent response is a retry state, not an empty week.
  return "error";
}
