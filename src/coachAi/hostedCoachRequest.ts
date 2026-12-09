export type HostedCoachRequest = { id: string; body: string; scope: string };

/** A retry reuses its original disclosure-scoped payload, even if saved data changes. */
export function stableHostedCoachRequest(
  previous: HostedCoachRequest | undefined,
  scope: string,
  body: string,
  createId: () => string,
): HostedCoachRequest {
  return previous?.scope === scope ? previous : { id: createId(), body, scope };
}
