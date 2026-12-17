import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import { ACCOUNT_AI_CONFIG } from "../config/accountAi";
import { socialConnection } from "./network";
import { accountAppleRuntime } from "./nativeApple";
import {
  createAccountDeletion,
  deletionIssue,
  type PendingDeletion,
} from "./accountDeletionCore";
const deletionConnection = socialConnection;
const key = "breakaway-pending-account-deletion-v1";
export async function readPendingDeletion(): Promise<PendingDeletion | null> {
  const raw =
    Platform.OS === "web"
      ? sessionStorage.getItem(key)
      : await SecureStore.getItemAsync(key);
  if (!raw) return null;
  const value = JSON.parse(raw);
  if (
    !value ||
    typeof value.userId !== "string" ||
    typeof value.token !== "string" ||
    typeof value.operation !== "string" ||
    typeof value.remoteDeleted !== "boolean"
  )
    throw deletionIssue(
      "deletion_unavailable",
      "Pending deletion could not be loaded. Try again.",
    );
  return value;
}
export const deletePlayerAccount =
  ACCOUNT_AI_CONFIG && deletionConnection
    ? createAccountDeletion({
        base: ACCOUNT_AI_CONFIG.base,
        connection: deletionConnection,
        read: readPendingDeletion,
        write: async (value) => {
          if (Platform.OS === "web") sessionStorage.setItem(key, JSON.stringify(value));
          else
            await SecureStore.setItemAsync(key, JSON.stringify(value), {
              keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
            });
        },
        remove: async () => {
          if (Platform.OS === "web") sessionStorage.removeItem(key);
          else await SecureStore.deleteItemAsync(key);
        },
        randomId: () => Crypto.randomUUID(),
        send: (input, init) => fetch(input, init),
        appleProof: async () => {
          const runtime = accountAppleRuntime();
          const proof = await runtime.createProof();
          const revision = deletionConnection!.getRevision();
          const current = () => deletionConnection!.assertAccess(revision);
          const credential = await runtime.authenticate(proof, current);
          current();
          if (credential.state !== proof.state || !credential.authorizationCode)
            throw deletionIssue(
              "apple_reauthentication_required",
              "Confirm the same Apple account before deletion.",
            );
          return { code: credential.authorizationCode, nonce: proof.rawNonce };
        },
      })
    : null;
