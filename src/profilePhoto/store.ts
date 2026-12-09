import { useEffect, useSyncExternalStore } from "react";
import { registerFeatureReset } from "../features/resetRegistry";
import { createProfilePhotoStore } from "./core";
import { profilePhotoDriver } from "./files";
import { pickProfilePhoto } from "./picker";
import { profilePhotoResetKey } from "./validation";
export const profilePhotoStore = createProfilePhotoStore(
  profilePhotoDriver,
  pickProfilePhoto,
);
registerFeatureReset(profilePhotoResetKey, profilePhotoStore.reset);
export function useProfilePhoto() {
  const snapshot = useSyncExternalStore(
    profilePhotoStore.subscribe,
    profilePhotoStore.getSnapshot,
    profilePhotoStore.getSnapshot,
  );
  useEffect(() => {
    void profilePhotoStore.load();
  }, []);
  return snapshot;
}
