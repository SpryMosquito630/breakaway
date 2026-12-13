import { playerAvatarStore } from "../avatar/store";
import { leagueSelfAvatarSeed } from "../avatar/leagueSelfAvatar";
import { useSocial } from "../social/SocialProvider";
import { SocialAvatar } from "./SocialAvatar";

/** Mounted only for a real self row, never another player or development preview. */
export function LeagueSelfAvatar({
  name,
  owner,
  avatarSeed,
  size,
}: {
  name: string;
  owner: string;
  avatarSeed?: string;
  size: number;
}) {
  const saved = playerAvatarStore.useStore();
  const { connection } = useSocial();
  const verifiedOwner =
    connection.configured &&
    connection.eligible &&
    !connection.loading &&
    !connection.error &&
    connection.user?.verified
      ? connection.user.id
      : null;
  return (
    <SocialAvatar
      name={name}
      avatarSeed={leagueSelfAvatarSeed(avatarSeed, owner, verifiedOwner, saved)}
      size={size}
      fallback="initial"
    />
  );
}
