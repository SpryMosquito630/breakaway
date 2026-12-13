import { createLocalStore } from "../features/localStore";
import { avatarStorageKey, initialAvatarIdentity, restoreAvatarIdentity } from "./preset";
export const playerAvatarStore = createLocalStore({
  key: avatarStorageKey,
  initial: initialAvatarIdentity,
  restore: restoreAvatarIdentity,
});
