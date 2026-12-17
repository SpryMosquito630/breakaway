import { targetSelectionKey, type ShotTargetSelection } from "./shotTarget";

export type ShotReviewProvider = "openai" | "gemini";
export type ShotSharingService = {
  base: string;
  hosted?: boolean;
  accountHosted?: boolean;
  accountRequired?: boolean;
  accountUserId?: string;
  accountRevision?: number;
  jointViewAvailable?: boolean;
  shotReviewAvailable?: boolean;
  shotReviewProvider?: string | null;
  targetSelectionAvailable?: boolean;
  targetSelectionContractVersion?: number;
  bodyRegionFeedbackAvailable?: boolean;
};

/** Unnamed providers never inherit a previous provider's media-sharing consent. */
export function shotReviewProvider(service: ShotSharingService | null | undefined) {
  return service?.shotReviewAvailable === true &&
    (service.shotReviewProvider === "openai" || service.shotReviewProvider === "gemini")
    ? service.shotReviewProvider
    : null;
}

/** Approval belongs to one endpoint, provider/capability set and chosen player. */
export function shotDisclosureKey(
  service: ShotSharingService,
  target: ShotTargetSelection | null,
) {
  return JSON.stringify([
    service.base,
    Boolean(service.hosted),
    service.jointViewAvailable === true,
    service.shotReviewAvailable === true,
    shotReviewProvider(service),
    service.targetSelectionAvailable === true,
    service.targetSelectionContractVersion ?? null,
    service.bodyRegionFeedbackAvailable === true,
    targetSelectionKey(target),
    ...(service.accountRequired
      ? ["account", service.accountUserId ?? null, service.accountRevision ?? null]
      : []),
  ]);
}

/** Choosing a clip after the inline notice authorizes the named account service.
 * Different providers and development connections still need their own disclosure. */
export function automaticShotUploadAllowed(
  service: ShotSharingService,
  consent: "openai" | undefined,
) {
  return (
    consent === "openai" &&
    service.accountRequired === true &&
    service.accountHosted === true &&
    shotReviewProvider(service) === "openai"
  );
}
