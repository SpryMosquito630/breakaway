export type CoachIdentityCode =
  | "coach_identity_auth"
  | "coach_identity_corrupt"
  | "coach_identity_storage"
  | "coach_identity_unavailable"
  | "coach_identity_invalid_response";

export class CoachIdentityError extends Error {
  constructor(
    public code: CoachIdentityCode,
    message: string,
  ) {
    super(message);
    this.name = "CoachIdentityError";
  }
}

/** Reconnection cannot fix provider failures, quotas, timeouts or network errors. */
export function coachReconnectAvailable(error: unknown): boolean {
  return Boolean(
    error &&
    typeof error === "object" &&
    "code" in error &&
    [
      "auth_required",
      "coach_identity_auth",
      "coach_identity_corrupt",
      "coach_identity_storage",
    ].includes(String(error.code)),
  );
}
