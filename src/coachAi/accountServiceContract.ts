import { COACH_PERMISSION_POLICY } from "./permission";

/** A stale Firebase/laptop endpoint cannot masquerade as the player account service. */
export function accountServiceMatches(value: unknown) {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const limits = row.aiLimits as Record<string, unknown> | undefined;
  return (
    row.hosted === true &&
    row.authentication === "supabase_account" &&
    row.accountApiVersion === 1 &&
    row.chatAuthentication === "account" &&
    row.chatConsentPolicyVersion === COACH_PERMISSION_POLICY &&
    row.chatGuardianConsent === "declared-parent-account-v1" &&
    row.chatProvider === "openai" &&
    row.shotReviewProvider === "openai" &&
    limits?.scope === "verified_account" &&
    limits.coachDaily === 10 &&
    limits.analysisDaily === 2 &&
    limits.sharedSafetyDaily === 50
  );
}

/** This credential is freshly restored from player sign-in, never build configuration. */
export function accountAuthorization(accessToken: string | undefined) {
  if (!accessToken || accessToken.length > 8192)
    throw new Error("Player sign-in is required.");
  return { Authorization: `Bearer ${accessToken}` };
}
