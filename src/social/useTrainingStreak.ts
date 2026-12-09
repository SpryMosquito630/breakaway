import { useMemo } from "react";
import { useApp } from "../state/AppState";
import { practiceEvents } from "../progression/engine";
import { recordTrainingDays, trainingStreak } from "./trainingStreak";
import { trainingLifetime, streakStore } from "./lifetimeStores";
export { streakStore } from "./lifetimeStores";
export function useTrainingStreak() {
  const { savedData: data, catalog, lifetimeClock } = useApp();
  const saved = streakStore.useStore();
  const value = useMemo(() => {
    const now = new Date();
    const merged = recordTrainingDays(
      saved.data,
      practiceEvents(data.history, catalog, now),
      data.profile.days,
      now,
    );
    return trainingStreak(merged, data.profile.days, now);
  }, [saved.data, data.history, data.profile.days, catalog, lifetimeClock]);
  return { ...value, error: saved.error, retry: saved.retry };
}
