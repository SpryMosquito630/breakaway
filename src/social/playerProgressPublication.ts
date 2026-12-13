import type { AppData, Drill } from "../domain/model";
import { deriveProgression } from "../progression/engine";
import { deriveAchievements } from "./achievements";
import {
  mergeSharedAchievements,
  withAwardLedger,
  type AwardLedger,
} from "./awardLedger";
import {
  projectAchievementTracks,
  type AchievementTrackLedger,
} from "./achievementTrackLedger";
import { recordTrainingDays, trainingStreak, type StreakLedger } from "./trainingStreak";
import type { PlayerProgressPublication, SharedAchievement } from "./networkTypes";
import type { SyncConnection } from "./networkSync";
import { skillProfile } from "../domain/skillProfile";
import { playerCardRatings } from "../domain/playerCardRatings";

/** Same canonical projections as the owner's profile; inputs must be persisted. */
export function playerProgressPublication(
  data: AppData,
  catalog: readonly Drill[],
  ledgers: { awards: AwardLedger; streak: StreakLedger; tracks: AchievementTrackLedger },
  shared: readonly SharedAchievement[],
  now = new Date(),
): PlayerProgressPublication {
  const legacy = mergeSharedAchievements(
    withAwardLedger(deriveAchievements(data, catalog, now), ledgers.awards),
    shared,
    now,
  );
  const projected = projectAchievementTracks(ledgers.tracks, data, legacy, now);
  // useTrainingStreak merges committed history into the durable first-seen local days.
  const progress = deriveProgression(data, catalog, now);
  const streak = recordTrainingDays(
    ledgers.streak,
    progress.events,
    data.profile.days,
    now,
  );
  const card = playerCardRatings(
    skillProfile(false, data.assessments),
    data.profile.startingOverall,
    data.profile.startingStats,
  );
  return {
    totalXp: progress.xp,
    currentStreak: trainingStreak(streak, data.profile.days, now).current,
    earnedAchievements: [...projected.tracks, ...projected.archivedTracks]
      .filter((track) => track.current !== null)
      .map((track) => ({ trackId: track.id, level: track.level }))
      .sort((a, b) => a.trackId.localeCompare(b.trackId)),
    streakExpiresAt: new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    ).getTime(),
    playerCard: {
      ...(card.startingStats ? { startingStats: card.startingStats } : {}),
      overall: card.overall,
      tested: card.tested,
      starting: card.starting,
      skills: card.skills.map(({ id, rating, starting }) => ({ id, rating, starting })),
    },
  };
}

/** Capture the signed-in scope before the first await; never retry across accounts. */
export async function publishSharedPlayerProgress(
  active: SyncConnection,
  summary: PlayerProgressPublication,
  scope = active.getRevision(),
  assertPublicationCurrent: () => void = () => {},
): Promise<void> {
  active.assertAccess(scope);
  assertPublicationCurrent();
  const state = await active.call<{ revision: number }>(
    "getPlayerProgressPublication",
    {},
    scope,
  );
  active.assertAccess(scope);
  assertPublicationCurrent();
  if (!Number.isSafeInteger(state?.revision) || state.revision < 0)
    throw Error("Invalid progress publication revision.");
  const result = await active.call<{ revision: number; status: string }>(
    "publishPlayerProgress",
    { baseRevision: state.revision, summary },
    scope,
  );
  active.assertAccess(scope);
  assertPublicationCurrent();
  if (
    !Number.isSafeInteger(result?.revision) ||
    result.revision < state.revision ||
    !["saved", "unchanged"].includes(result.status)
  )
    throw Error("Player progress changed on another device. Refresh to try again.");
}
