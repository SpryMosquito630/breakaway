import { createLocalStore } from "../features/localStore";
import { awardLedgerKey, initialAwardLedger, restoreAwardLedger } from "./awardLedger";
import {
  initialStreakLedger,
  restoreStreakLedger,
  streakLedgerKey,
} from "./trainingStreak";
import { createTrainingLifetimeRecorder } from "./lifetimeCore";
import {
  achievementTrackLedgerKey,
  initialAchievementTrackLedger,
  restoreAchievementTrackLedger,
  recordAchievementActionInLedger,
  type AchievementAction,
} from "./achievementTrackLedger";
export const awardStore = createLocalStore({
  key: awardLedgerKey,
  initial: initialAwardLedger,
  restore: restoreAwardLedger,
});
export const streakStore = createLocalStore({
  key: streakLedgerKey,
  initial: initialStreakLedger,
  restore: restoreStreakLedger,
});
export const achievementTrackStore = createLocalStore({
  key: achievementTrackLedgerKey,
  initial: initialAchievementTrackLedger,
  restore: restoreAchievementTrackLedger,
});
export const achievementActionToken = () => achievementTrackStore.getGeneration();
export function recordAchievementAction(
  action: AchievementAction,
  token = achievementActionToken(),
): Promise<boolean> {
  if (token !== achievementActionToken()) return Promise.resolve(false);
  const empty = initialAchievementTrackLedger();
  if (recordAchievementActionInLedger(empty, action) === empty)
    return Promise.resolve(false);
  return achievementTrackStore.update((ledger) =>
    recordAchievementActionInLedger(ledger, action),
  );
}
export const trainingLifetime = createTrainingLifetimeRecorder(
  awardStore,
  streakStore,
  achievementTrackStore,
);
