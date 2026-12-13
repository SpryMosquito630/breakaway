import { useEffect, useRef, useState } from "react";
import { playerAvatarStore } from "./store";
import { parseAvatarSeed, publicationAvatarSeed } from "./preset";
import { publishPlayerAvatar } from "./publication";
import { socialConnection } from "../social/network";
import type { PublicPlayer } from "../social/networkTypes";

/** Match existing directory consent and account fencing. Never publish a default portrait. */
export function useAvatarPublication({
  id,
  own,
  allowed,
  onPublished,
  retry,
}: {
  id: string | null;
  own: PublicPlayer | null;
  allowed: boolean;
  onPublished: () => void;
  retry: number;
}) {
  const saved = playerAvatarStore.useStore();
  const activeOwner = useRef(id);
  activeOwner.current = id;
  const tail = useRef<Promise<unknown>>(Promise.resolve());
  const [error, setError] = useState({ owner: "", failed: false });
  useEffect(() => {
    if (
      !id ||
      own?.id !== id ||
      !own.listed ||
      !allowed ||
      !saved.ready ||
      saved.resetting ||
      saved.error ||
      !saved.data.chosen ||
      !socialConnection
    )
      return;
    const seed = publicationAvatarSeed(saved.data, id);
    if (seed === undefined) return;
    if (seed === own.avatarSeed || (seed === null && !parseAvatarSeed(own.avatarSeed))) {
      setError((previous) =>
        previous.owner === id && previous.failed
          ? { owner: id, failed: false }
          : previous,
      );
      return;
    }
    const connection = socialConnection;
    const scope = connection.getRevision();
    const epoch = playerAvatarStore.getGeneration();
    const identity = saved.data;
    let live = true;
    const assertCurrent = () => {
      const now = playerAvatarStore.getSnapshot();
      if (
        !live ||
        activeOwner.current !== id ||
        playerAvatarStore.getGeneration() !== epoch ||
        now.data !== identity ||
        now.resetting ||
        now.error
      )
        throw Error("Avatar changed before it could be shared.");
    };
    const task = tail.current
      .catch(() => {})
      .then(async () => {
        assertCurrent();
        const committed = await playerAvatarStore.readPersisted();
        assertCurrent();
        if (committed !== identity) return;
        await publishPlayerAvatar(connection, committed, id, scope, assertCurrent);
        if (live) setError({ owner: id, failed: false });
        onPublished();
      })
      .catch(() => {
        if (live && activeOwner.current === id) setError({ owner: id, failed: true });
      });
    tail.current = task;
    return () => {
      live = false;
    };
  }, [
    id,
    own?.id,
    own?.listed,
    own?.avatarSeed,
    allowed,
    saved.ready,
    saved.resetting,
    saved.error,
    saved.data,
    onPublished,
    retry,
  ]);
  return allowed && own?.listed && error.owner === id && error.failed;
}
