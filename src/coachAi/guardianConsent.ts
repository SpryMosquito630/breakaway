import type { AgeBand } from "../domain/model";
import {
  COACH_PERMISSION_POLICY,
  COACH_DECLARATION_VERSION,
  GUARDIAN_DECLARATION_VERSION,
  permissionMatches,
  permissionFor,
  type CoachPermission,
} from "./permission";
import { ServiceError } from "./serviceResponse";

export type GuardianCoachConsent = {
  accountId: string;
  ageBand: AgeBand | "unknown";
  policyVersion: typeof COACH_PERMISSION_POLICY;
  basicAllowed: boolean;
  savedTrainingAllowed: boolean;
  guardianStatus: "none" | "approved" | "revoked";
  guardianActor: "declared_parent_guardian" | null;
  grantId: string | null;
};
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Server state is account-bound; a saved on-device checkbox cannot stand in for it. */
export function readGuardianCoachConsent(
  value: unknown,
  accountId: string,
): GuardianCoachConsent {
  const row = value as Partial<GuardianCoachConsent> | null;
  if (
    !row ||
    !uuid.test(accountId) ||
    !["adult", "13to17", "under13", "unknown"].includes(row.ageBand ?? "") ||
    row.policyVersion !== COACH_PERMISSION_POLICY ||
    typeof row.basicAllowed !== "boolean" ||
    typeof row.savedTrainingAllowed !== "boolean" ||
    !["none", "approved", "revoked"].includes(row.guardianStatus ?? "") ||
    (row.guardianActor !== null && row.guardianActor !== "declared_parent_guardian") ||
    (row.grantId !== null && (typeof row.grantId !== "string" || !uuid.test(row.grantId)))
  )
    throw new ServiceError(
      "Coach permission is unavailable. Try again later.",
      "guardian_unavailable",
    );
  const result = { ...row, accountId } as GuardianCoachConsent;
  if (
    result.ageBand === "13to17" &&
    result.basicAllowed &&
    (result.guardianStatus !== "approved" ||
      result.guardianActor !== "declared_parent_guardian" ||
      !result.grantId)
  )
    throw new ServiceError("Parent permission needs review.", "guardian_required");
  return result;
}

export function guardianCoachAllowed(
  consent: GuardianCoachConsent | null,
  accountId: string | undefined,
  age: AgeBand | undefined,
) {
  return Boolean(
    age === "13to17" &&
    accountId &&
    consent?.accountId === accountId &&
    consent.ageBand === "13to17" &&
    consent.policyVersion === COACH_PERMISSION_POLICY &&
    consent.basicAllowed &&
    consent.guardianStatus === "approved" &&
    consent.guardianActor === "declared_parent_guardian" &&
    consent.grantId,
  );
}

/** Teen access needs this device's explicit current-account grant as well as the server grant. */
export function guardianLocalPermissionAllowed(
  snapshot: { record: CoachPermission | null; ready: boolean; error: boolean },
  accountId: string | undefined,
) {
  const record = snapshot.record;
  return Boolean(
    snapshot.ready &&
    !snapshot.error &&
    accountId &&
    permissionMatches(record, "13to17", accountId) &&
    record?.decision === "allowed" &&
    record.declarant === "declared_parent_guardian" &&
    record.guardianDeclarationVersion === GUARDIAN_DECLARATION_VERSION,
  );
}

/** Fresh one-slide adult permission may bind once; an old account grant never transfers. */
export function pendingAdultDeclaration(record: CoachPermission | null) {
  return Boolean(
    permissionMatches(record, "adult") &&
    record?.decision === "allowed" &&
    record.declarant === "self" &&
    record.accountId === undefined &&
    record.coachDeclarationVersion === COACH_DECLARATION_VERSION &&
    typeof record.savedTrainingAllowed === "boolean",
  );
}

/** An older account server must never be treated as enforcing guardian permission. */
export function guardianServiceSupported(value: {
  chatAuthentication?: unknown;
  chatConsentPolicyVersion?: unknown;
  chatGuardianConsent?: unknown;
}) {
  return (
    value.chatAuthentication === "account" &&
    value.chatConsentPolicyVersion === COACH_PERMISSION_POLICY &&
    value.chatGuardianConsent === "declared-parent-account-v1"
  );
}

/** Teen support is available only through the account service, never private pairing. */
export function coachAccountAgeAllowed(age: AgeBand | undefined) {
  return age === "adult" || age === "13to17";
}

/** Only the current, explicit onboarding declaration can attach once after sign-in. */
export function pendingGuardianDeclaration(
  record: CoachPermission | null,
  consent: GuardianCoachConsent,
) {
  return Boolean(
    permissionMatches(record, "13to17") &&
    record?.accountId === undefined &&
    record?.decision === "allowed" &&
    record.declarant === "declared_parent_guardian" &&
    record.guardianDeclarationVersion === GUARDIAN_DECLARATION_VERSION &&
    typeof record.savedTrainingAllowed === "boolean" &&
    consent.ageBand === "13to17" &&
    consent.guardianStatus === "none" &&
    consent.grantId === null,
  );
}

export function createGuardianConsentClient(options: {
  base: string;
  apiKey: string;
  credential: () => Promise<{ userId: string; accessToken: string; revision: number }>;
  revision: () => number;
  send: typeof fetch;
}) {
  type Credential = Awaited<ReturnType<typeof options.credential>>;
  function assertOwner(owner: Credential) {
    if (owner.revision !== options.revision())
      throw new ServiceError(
        "Your account changed. Review Coach permission again.",
        "account_changed",
      );
  }
  async function request(action: string, body: object, owner: Credential, fence = true) {
    const current = () => {
      if (fence) assertOwner(owner);
    };
    current();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await options.send(`${options.base}/rest/v1/rpc/${action}`, {
        method: "POST",
        redirect: "error",
        signal: controller.signal,
        headers: {
          apikey: options.apiKey,
          Authorization: `Bearer ${owner.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      current();
      if (!response.ok)
        throw new ServiceError(
          "Coach permission is unavailable. Try again later.",
          "guardian_unavailable",
        );
      const value: unknown = await response.json();
      current();
      return readGuardianCoachConsent(value, owner.userId);
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      throw new ServiceError(
        "Coach permission is unavailable. Try again later.",
        "guardian_unavailable",
      );
    } finally {
      clearTimeout(timer);
    }
  }
  async function call(action: string, body: object, expectedAccountId?: string) {
    const owner = await options.credential();
    if (expectedAccountId && owner.userId !== expectedAccountId)
      throw new ServiceError(
        "Your account changed. Review Coach permission again.",
        "account_changed",
      );
    return request(action, body, owner);
  }
  async function declareWithRollback(
    includeSavedTraining: boolean,
    expectedAccountId: string,
  ) {
    const owner = await options.credential();
    assertOwner(owner);
    if (owner.userId !== expectedAccountId)
      throw new ServiceError(
        "Your account changed. Review Coach permission again.",
        "account_changed",
      );
    // Parse the result even after sign-out so only this newly created grant can
    // be revoked with its original credential. Never substitute a new account.
    const consent = await request(
      "coach_declare_guardian_consent",
      {
        p_policy_version: COACH_PERMISSION_POLICY,
        p_include_saved_training: includeSavedTraining,
        p_guardian_attestation: true,
      },
      owner,
      false,
    );
    const rollback = async () => {
      if (consent.grantId)
        await request(
          "coach_revoke_guardian_consent",
          { p_grant_id: consent.grantId },
          owner,
          false,
        );
    };
    if (owner.revision !== options.revision()) {
      await rollback();
      throw new ServiceError(
        "Your account changed. Review Coach permission again.",
        "account_changed",
      );
    }
    return { consent, rollback };
  }
  async function revokeCurrent(expectedAccountId: string) {
    const owner = await options.credential();
    assertOwner(owner);
    if (owner.userId !== expectedAccountId)
      throw new ServiceError(
        "Your account changed. Review Coach permission again.",
        "account_changed",
      );
    const active = await request("coach_consent_status", {}, owner, false);
    return active.grantId
      ? request(
          "coach_revoke_guardian_consent",
          { p_grant_id: active.grantId },
          owner,
          false,
        )
      : active;
  }
  return {
    status: () => call("coach_consent_status", {}),
    registerAge: (ageBand: AgeBand, expectedAccountId: string) =>
      call("coach_register_age", { p_age_band: ageBand }, expectedAccountId),
    declareWithRollback,
    revokeCurrent,
    revoke: (grantId: string) =>
      call("coach_revoke_guardian_consent", { p_grant_id: grantId }),
  };
}

/** Save locally only after the account grant succeeds; stale work is rolled back. */
export async function persistDeclaredGuardianConsent(
  client: Pick<ReturnType<typeof createGuardianConsentClient>, "declareWithRollback">,
  store: {
    getSnapshot: () => { revision: number };
    save: (record: CoachPermission) => Promise<boolean>;
  },
  options: { accountId: string; includeSavedTraining: boolean; current: () => boolean },
) {
  const revision = store.getSnapshot().revision;
  const current = () => options.current() && store.getSnapshot().revision === revision;
  if (!current())
    throw new ServiceError("Review parent permission again.", "permission_required");
  const { consent, rollback } = await client.declareWithRollback(
    options.includeSavedTraining,
    options.accountId,
  );
  if (
    !current() ||
    consent.accountId !== options.accountId ||
    consent.savedTrainingAllowed !== options.includeSavedTraining ||
    !guardianCoachAllowed(consent, options.accountId, "13to17")
  ) {
    if (options.current())
      await store.save(permissionFor("13to17", "declined", options.accountId, false)!);
    await rollback();
    throw new ServiceError("Review parent permission again.", "permission_required");
  }
  const saved = await store.save(
    permissionFor("13to17", "allowed", options.accountId, options.includeSavedTraining)!,
  );
  if (!saved || !options.current()) {
    if (options.current())
      await store.save(permissionFor("13to17", "declined", options.accountId, false)!);
    await rollback();
    throw new ServiceError(
      "Permission could not be saved. Try again.",
      "permission_required",
    );
  }
  return consent;
}
