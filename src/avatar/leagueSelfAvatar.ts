import type { LocalSnapshot } from "../features/localStoreCore";
import { publicationAvatarSeed, type AvatarIdentity } from "./preset";

/** Local projection only: a verified owner can see their explicit saved preset immediately. */
export function leagueSelfAvatarSeed(
  publishedSeed: string | undefined,
  rowOwner: string,
  verifiedOwner: string | null,
  saved: LocalSnapshot<AvatarIdentity>,
): string | undefined {
  if (rowOwner !== verifiedOwner || !saved.ready || saved.resetting || saved.error)
    return publishedSeed;
  // Undefined covers defaults and unbound/other-account choices; null covers local photos.
  return publicationAvatarSeed(saved.data, rowOwner) ?? publishedSeed;
}
