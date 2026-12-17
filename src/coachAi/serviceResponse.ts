import {
  gradedShotTechnique,
  validShotTechnique,
  SHOT_TECHNIQUE_UNGRADED_MESSAGE,
} from "../domain/shotTechnique";
import { readAIUsage, type AIUsage } from "./usage";
import { validCoachPair } from "./pairing";
import type { AgeBand } from "../domain/model";

export class ServiceError extends Error {
  constructor(
    message: string,
    public code?: string,
    public usage?: AIUsage,
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
/** A successful new analysis always includes an evidence-backed numeric grade. */
export function requireGradedShotReview(value: unknown, duration: number) {
  if (!validShotTechnique(value, duration))
    throw new ServiceError(
      "This analysis result could not be validated. Retry your video.",
      "invalid_analysis_result",
      readAIUsage(value) ?? undefined,
    );
  if (!gradedShotTechnique(value, duration))
    throw new ServiceError(
      SHOT_TECHNIQUE_UNGRADED_MESSAGE,
      "ungraded_review",
      readAIUsage(value) ?? undefined,
    );
  return value;
}

export type CoachRequestIdentity = {
  userId: string | null;
  pairRevision?: number;
  accountRevision?: number;
  currentHostedAgeBand?: () => AgeBand | undefined;
  currentHostedPermission?: () => boolean;
  currentHostedPermissionRevision?: () => number;
  openAiPermission?: import("./openAiCoachConsent").OpenAiCoachPermission;
};

/** Memory-only sharing scope: a paired grant and account are independent identities. */
export function coachConsentKey(service: {
  base: string;
  chatProvider?: string;
  chatMemoryAvailable?: boolean;
  coachIdentity?: string;
  chatPairToken?: string;
  hostedCoach?: boolean;
  hostedAgeBand?: AgeBand;
  accountRevision?: number;
}) {
  return `chat-v2-${service.chatMemoryAvailable ? "memory" : "single"}|${service.base}|${service.chatProvider}|${service.coachIdentity ?? ""}|${service.chatPairToken ?? ""}${service.hostedCoach ? `|adult-policy-v1:${service.hostedAgeBand ?? "unknown"}` : ""}${service.accountRevision === undefined ? "" : `|account-revision:${service.accountRevision}`}`;
}

/** Never place provider HTML, objects or unbounded diagnostics into a UI message. */
export async function readServiceResponse<T>(response: {
  ok: boolean;
  json: () => Promise<unknown>;
}): Promise<T> {
  let value: unknown;
  try {
    value = await response.json();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    throw new ServiceError(
      "The analysis service returned an unreadable reply. Try again.",
      "invalid_response",
    );
  }
  if (!response.ok) {
    const error =
      value && typeof value === "object" && "error" in value ? value.error : null;
    const message =
      error && typeof error === "object" && "message" in error ? error.message : null;
    const code =
      error && typeof error === "object" && "code" in error ? error.code : null;
    throw new ServiceError(
      typeof message === "string" && message.trim() && message.length <= 500
        ? message.trim()
        : "The analysis service is unavailable. Try again.",
      typeof code === "string" && /^[a-z_]{1,80}$/.test(code) ? code : undefined,
      readAIUsage(value) ?? undefined,
    );
  }
  return value as T;
}

/** A rejection of an older pairing asks for fresh consent, not another stale code. */
export function coachRequestFailure(
  error: unknown,
  pairRevision: number | undefined,
  currentRevision: number,
): unknown {
  return error instanceof ServiceError &&
    error.code === "pair_required" &&
    pairRevision !== undefined &&
    pairRevision !== currentRevision
    ? new ServiceError(
        "Your private connection changed. Retry your question using the latest connection.",
        "pair_changed",
      )
    : error;
}

/** Synchronous final fence immediately before fetch; credential values never enter errors. */
export function assertCoachRequestIdentity(
  expected: CoachRequestIdentity,
  actual: {
    userId: string | null;
    accountRevision?: number;
    pairRevision: number;
    pair: unknown;
    base: string;
    pairToken?: string;
    now?: number;
  },
) {
  if (
    expected.userId !== actual.userId ||
    (expected.accountRevision !== undefined &&
      expected.accountRevision !== actual.accountRevision)
  )
    throw new ServiceError(
      "Your account changed. Retry your question to review sharing before using AI.",
      "account_changed",
    );
  if (
    expected.pairRevision !== undefined &&
    (expected.pairRevision !== actual.pairRevision ||
      !validCoachPair(actual.pair, actual.base, actual.now) ||
      actual.pair.token !== actual.pairToken)
  )
    throw new ServiceError(
      "Your private connection changed or expired. Retry your question to review sharing before using AI.",
      "pair_changed",
    );
}
