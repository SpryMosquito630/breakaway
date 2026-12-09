import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { HOSTED_COACH_CONFIG } from "../config/hostedCoach";
import { registerFeatureReset } from "../features/resetRegistry";
import { createCoachGuestIdentity } from "./hostedCoachIdentityCore";
import { waitForShotTask } from "./shotReviewPreparation";

const key = `breakaway-coach-firebase-${HOSTED_COACH_CONFIG?.projectId ?? "disabled"}`;
// Web preview credentials are tab-scoped; native refresh credentials use the keychain.
const identity = HOSTED_COACH_CONFIG
  ? createCoachGuestIdentity({
      ...HOSTED_COACH_CONFIG,
      read: async () =>
        Platform.OS === "web"
          ? sessionStorage.getItem(key)
          : SecureStore.getItemAsync(key),
      write: async (value) => {
        if (Platform.OS === "web") sessionStorage.setItem(key, value);
        else
          await SecureStore.setItemAsync(key, value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
          });
      },
      remove: async () => {
        if (Platform.OS === "web") sessionStorage.removeItem(key);
        else await SecureStore.deleteItemAsync(key);
      },
      send: fetch,
    })
  : null;

export function hostedCoachIdentityScope() {
  if (!identity) throw Error("Coach is not connected in this build.");
  return identity.scope();
}
export async function hostedCoachIdentity(scope: string, signal: AbortSignal) {
  if (!identity) throw Error("Coach is not connected in this build.");
  return waitForShotTask(signal, () => identity.get(scope));
}
/** Explicit Coach recovery clears only its guest credential, never training data. */
export async function resetHostedCoachIdentity() {
  if (identity) await identity.reset();
}
if (identity) registerFeatureReset("hosted-coach-identity", resetHostedCoachIdentity);
