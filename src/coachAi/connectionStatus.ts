export type CoachConnectionStatus =
  "online" | "offline" | "connecting" | "signIn" | "unknown";

/** Availability comes only from Coach's existing requests, never account presence. */
export function coachConnectionStatus(input: {
  allowed: boolean;
  checking: boolean;
  reachable: boolean | null;
  serviceAvailable: boolean;
  signInRequired: boolean;
  pairingRequired: boolean;
}): CoachConnectionStatus {
  if (!input.allowed) return "unknown";
  if (input.signInRequired) return "signIn";
  if (input.checking) return "connecting";
  if (input.reachable === false) return "offline";
  if (input.reachable && input.serviceAvailable && !input.pairingRequired)
    return "online";
  return "unknown";
}

/** Timeouts, server rejections and local permission failures do not prove offline. */
export function coachTransportFailed(error: unknown): boolean {
  return (
    error instanceof Error &&
    error.name !== "ServiceError" &&
    /network request failed|failed to fetch|networkerror|load failed|network is (?:unreachable|offline)|internet connection.*offline/i.test(
      error.message,
    )
  );
}
