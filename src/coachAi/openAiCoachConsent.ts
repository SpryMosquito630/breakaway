import {
  COACH_PERMISSION_POLICY,
  adultCoachPermission,
  type CoachPermission,
} from "./permission";
import type { AgeBand } from "../domain/model";
import { coachConsentKey, ServiceError } from "./serviceResponse";

type Service = Parameters<typeof coachConsentKey>[0];
export type OpenAiCoachPermission = {
  expectedRevision: number;
  allowed: () => boolean;
  revision: () => number;
};
/** The current expanded OpenAI policy never authorizes a different provider. */
export function openAiCoachConsentScope(
  service: Service,
  revision: number,
  age?: AgeBand,
) {
  return service.chatProvider === "openai"
    ? `${coachConsentKey(service)}|${COACH_PERMISSION_POLICY}|revision:${revision}|age:${age ?? "unknown"}`
    : coachConsentKey(service);
}
export function openAiCoachBasicAllowed(
  provider: string | undefined,
  snapshot: {
    record: CoachPermission | null;
    ready: boolean;
    error: boolean;
  },
  age: AgeBand | undefined,
  accountId?: string,
) {
  return (
    provider === "openai" &&
    snapshot.ready &&
    !snapshot.error &&
    adultCoachPermission(snapshot.record, age, accountId)
  );
}
/** Check at dispatch and acceptance; revoke-then-reallow cannot revive an older request. */
export function assertOpenAiCoachPermission(
  permission: OpenAiCoachPermission | undefined,
) {
  if (
    !permission ||
    !permission.allowed() ||
    permission.revision() !== permission.expectedRevision
  )
    throw new ServiceError(
      "OpenAI Coach permission changed. Send your question again after reviewing permission.",
      "permission_required",
    );
}

/** Include saved training only within the current grant's explicit saved-data scope. */
export function openAiCoachSavedTrainingIncluded(
  authorized: boolean,
  savedTrainingAllowed = true,
) {
  return authorized && savedTrainingAllowed;
}
