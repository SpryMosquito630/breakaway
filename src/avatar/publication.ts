import { parseAvatarSeed, publicationAvatarSeed, type AvatarIdentity } from "./preset";
import type { SyncConnection } from "../social/networkSync";

/** An avatar write carries no target ID, URL, image, ratings, or progress. */
export async function publishPlayerAvatar(
  connection: SyncConnection,
  identity: AvatarIdentity,
  owner: string,
  scope: number,
  assertCurrent: () => void,
): Promise<void> {
  const seed = publicationAvatarSeed(identity, owner);
  if (seed === undefined) throw Error("Save your avatar for this player account first.");
  connection.assertAccess(scope);
  assertCurrent();
  const result = await connection.call<{ avatarSeed: string }>(
    "setPlayerAvatar",
    { avatarSeed: seed },
    scope,
  );
  connection.assertAccess(scope);
  assertCurrent();
  if (
    !result ||
    (seed !== null
      ? result.avatarSeed !== seed
      : parseAvatarSeed(result.avatarSeed) !== null)
  )
    throw Error("Your avatar could not be shared. Try again.");
}
