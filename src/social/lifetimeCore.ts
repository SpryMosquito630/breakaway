import type { AppData, Drill } from "../domain/model";
import { practiceEvents } from "../progression/engine";
import { deriveAchievementsFromEvents } from "./achievements";
import { recordAwards, type AwardLedger } from "./awardLedger";
import { recordTrainingDays, type StreakLedger } from "./trainingStreak";
import {
  recordAchievementTraining,
  type AchievementTrackLedger,
} from "./achievementTrackLedger";
type FeatureStore<T> = {
  load(): Promise<void>;
  get(): T;
  update(change: (value: T) => T): Promise<boolean>;
};
export function achievementRelevantTransition(before: AppData, after: AppData): boolean {
  return (
    before.history !== after.history ||
    before.customDrills !== after.customDrills ||
    before.profile.days !== after.profile.days ||
    before.assessments !== after.assessments ||
    before.practiceNotes !== after.practiceNotes ||
    before.profile.position !== after.profile.position ||
    before.onboardingAnswers?.positionDetail !==
      after.onboardingAnswers?.positionDetail ||
    before.achievementPositionDetail !== after.achievementPositionDetail
  );
}
/** One recorder is called after persisted training changes, independent of any screen. */
export function createTrainingLifetimeRecorder(
  awards: FeatureStore<AwardLedger>,
  streak: FeatureStore<StreakLedger>,
  tracks?: FeatureStore<AchievementTrackLedger>,
) {
  let tail: Promise<unknown> = Promise.resolve();
  let paused = false,
    generation = 0;
  return {
    pause() {
      paused = true;
      generation++;
    },
    resume() {
      paused = false;
    },
    record(data: AppData, catalog: readonly Drill[], now = new Date()) {
      if (paused) return Promise.resolve();
      const admitted = generation;
      const work = tail.then(async () => {
        if (paused || admitted !== generation || !data.onboarded) return;
        const events = practiceEvents(data.history, catalog, now);
        const items = deriveAchievementsFromEvents(events);
        await Promise.all([awards.load(), streak.load(), tracks?.load()]);
        if (paused || admitted !== generation) return;
        const saves: Promise<boolean>[] = [];
        const localAwards = recordAwards(awards.get(), items);
        const nextStreak = recordTrainingDays(
          streak.get(),
          events,
          data.profile.days,
          now,
        );
        if (items.some((item) => item.earnedAt && !awards.get().earned[item.id]))
          saves.push(awards.update((ledger) => recordAwards(ledger, items)));
        if (nextStreak !== streak.get())
          saves.push(
            streak.update((ledger) =>
              recordTrainingDays(ledger, events, data.profile.days, now),
            ),
          );
        if (tracks) {
          const next = recordAchievementTraining(
            tracks.get(),
            data,
            catalog,
            now,
            localAwards,
          );
          if (JSON.stringify(next) !== JSON.stringify(tracks.get()))
            saves.push(
              tracks.update((ledger) =>
                recordAchievementTraining(ledger, data, catalog, now, localAwards),
              ),
            );
        }
        await Promise.all(saves);
      });
      tail = work.catch(() => {});
      return work;
    },
  };
}
