import type { AgeBand } from "../domain/model";
import { ServiceError } from "./serviceResponse";

/** Conservative launch policy; the local age answer is self-declared, not verified. */
export function hostedCoachAccess(ageBand: AgeBand | undefined) {
  if (ageBand === "adult") return { allowed: true, reason: "adult" } as const;
  if (ageBand === "under13") return { allowed: false, reason: "under13" } as const;
  if (ageBand === "13to17") return { allowed: false, reason: "teen_pending" } as const;
  return { allowed: false, reason: "age_unknown" } as const;
}

export function assertHostedCoachAge(
  ageBand: AgeBand | undefined,
): asserts ageBand is "adult" {
  const access = hostedCoachAccess(ageBand);
  if (!access.allowed)
    throw new ServiceError(
      "Public AI Coach is not available for this age range. Built-in training is still available.",
      access.reason === "age_unknown" ? "age_required" : "age_restricted",
    );
}

/** Eligibility belongs to the service gate, never the provider's training context. */
export function hostedCoachBody(payload: object, ageBand: AgeBand | undefined) {
  assertHostedCoachAge(ageBand);
  return JSON.stringify({ ...payload, eligibility: { ageBand } });
}

export function assertHostedCoachBody(body: string) {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    throw new ServiceError("Send your Coach question again.", "invalid_request");
  }
  const eligibility =
    value && typeof value === "object" && "eligibility" in value
      ? value.eligibility
      : null;
  const age =
    eligibility && typeof eligibility === "object" && "ageBand" in eligibility
      ? eligibility.ageBand
      : undefined;
  assertHostedCoachAge(
    age === "adult" || age === "under13" || age === "13to17" ? age : undefined,
  );
}
