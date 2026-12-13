import { socialConnection } from "../social/network";
import { socialConfig } from "../social/networkConfig";
import {
  createGuardianConsentClient,
  persistDeclaredGuardianConsent,
} from "./guardianConsent";
import { ServiceError } from "./serviceResponse";
import { coachPermissionStore } from "./permissionStore";

export const guardianConsentClient =
  socialConnection && socialConfig
    ? createGuardianConsentClient({
        base: socialConfig.url,
        apiKey: socialConfig.key,
        credential: socialConnection.getAiCredential,
        revision: socialConnection.getRevision,
        send: (input, init) => fetch(input, init),
      })
    : null;

export function requireGuardianConsentClient() {
  if (!guardianConsentClient)
    throw new ServiceError(
      "Coach permission is unavailable in this build.",
      "guardian_unavailable",
    );
  return guardianConsentClient;
}

/** A changed account/declaration can never become a late remote permission grant. */
export async function saveDeclaredGuardianConsent(options: {
  accountId: string;
  includeSavedTraining: boolean;
  current: () => boolean;
}) {
  return persistDeclaredGuardianConsent(
    requireGuardianConsentClient(),
    coachPermissionStore,
    options,
  );
}
