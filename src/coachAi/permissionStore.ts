import { useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { registerFeatureReset } from "../features/resetRegistry";
import { COACH_PERMISSION_KEY, createCoachPermissionStore } from "./permission";

// Permission metadata only. It is intentionally outside AppData/training backups.
export const coachPermissionStore = createCoachPermissionStore({
  read: () => AsyncStorage.getItem(COACH_PERMISSION_KEY),
  write: (value) => AsyncStorage.setItem(COACH_PERMISSION_KEY, value),
  remove: () => AsyncStorage.removeItem(COACH_PERMISSION_KEY),
});
export function useCoachPermission() {
  const state = useSyncExternalStore(
    coachPermissionStore.subscribe,
    coachPermissionStore.getSnapshot,
    coachPermissionStore.getSnapshot,
  );
  useEffect(() => {
    void coachPermissionStore.load();
  }, []);
  return state;
}
registerFeatureReset(COACH_PERMISSION_KEY, async () => {
  if (!(await coachPermissionStore.clear()))
    throw Error(
      "Coach permission could not be cleared. Unlock your device and try again.",
    );
});
