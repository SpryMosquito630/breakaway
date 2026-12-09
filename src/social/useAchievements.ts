import { useSocial } from "./SocialProvider";
import { useMemo } from "react";
import { useApp } from "../state/AppState";
import { deriveAchievements, groupAchievementLevels } from "./achievements";
import { mergeSharedAchievements, withAwardLedger } from "./awardLedger";
import { trainingLifetime, awardStore, achievementTrackStore } from "./lifetimeStores";
import { projectAchievementTracks } from "./achievementTrackLedger";
export { awardStore } from "./lifetimeStores";
export function useAchievements() {
  const { savedData: data, catalog, lifetimeClock } = useApp();
  const saved = awardStore.useStore();
  const trackSaved = achievementTrackStore.useStore();
  const social = useSocial();
  const items = useMemo(
    () => deriveAchievements(data, catalog, new Date()),
    [data.history, catalog, lifetimeClock],
  );
  const projected = mergeSharedAchievements(
    withAwardLedger(items, saved.data),
    social.achievements,
  );
  return {
    items: projected,
    families: groupAchievementLevels(projected),
    ...projectAchievementTracks(trackSaved.data, data, projected, lifetimeClock),
    ready: saved.ready && trackSaved.ready,
    error: saved.error ?? trackSaved.error,
    retry: async () => {
      const [awardsOk, tracksOk] = await Promise.all([saved.retry(), trackSaved.retry()]);
      const ok = awardsOk && tracksOk;
      if (ok) await trainingLifetime.record(data, catalog, new Date());
      return ok;
    },
  };
}
