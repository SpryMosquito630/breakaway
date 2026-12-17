import { useEffect, useRef } from "react";
import { createLocalStore } from "../features/localStore";
import { socialConnection } from "./network";
import {
  changeOpponentFollow,
  initialOpponentFollows,
  opponentFollowsKey,
  restoreOpponentFollows,
  refreshOpponentFollows,
  type FollowedOpponent,
} from "./opponentFollows";
import type { SharedLeague } from "./networkTypes";

const store = createLocalStore({
  key: opponentFollowsKey,
  initial: initialOpponentFollows,
  restore: restoreOpponentFollows,
});

/** Device-local relationships are partitioned by verified owner, including queued writes. */
export function useOpponentFollows({
  owner,
  allowed,
  league,
}: {
  owner: string | null;
  allowed: boolean;
  league: SharedLeague | null;
}) {
  const saved = store.useStore();
  const current = useRef({ owner, allowed });
  current.current = { owner, allowed };
  const items =
    owner && allowed && Object.hasOwn(saved.data.accounts, owner)
      ? saved.data.accounts[owner]
      : [];
  useEffect(() => {
    if (!owner || !allowed || !league || !saved.ready || saved.error || saved.resetting)
      return;
    if (refreshOpponentFollows(store.get(), owner, league) === store.get()) return;
    const connection = socialConnection;
    const scope = connection?.getRevision();
    void store.update((data) => {
      if (
        current.current.owner !== owner ||
        !current.current.allowed ||
        connection?.getSnapshot().user?.id !== owner
      )
        return data;
      try {
        connection.assertAccess(scope);
      } catch {
        return data;
      }
      return refreshOpponentFollows(data, owner, league);
    });
  }, [owner, allowed, league, saved.ready, saved.resetting]);
  async function setFollowing(item: FollowedOpponent, desired: boolean) {
    const connection = socialConnection;
    const scope = connection?.getRevision();
    const assertCurrent = () => {
      if (
        !owner ||
        !allowed ||
        current.current.owner !== owner ||
        !current.current.allowed ||
        !connection ||
        connection.getSnapshot().user?.id !== owner
      )
        throw Error("The player account changed. Try again.");
      connection.assertAccess(scope);
    };
    assertCurrent();
    const ok = await store.update((data) => {
      // A routine account switch cancels the write without poisoning the shared
      // storage error state for the next signed-in account.
      try {
        assertCurrent();
      } catch {
        return data;
      }
      return changeOpponentFollow(data, owner!, item, desired);
    });
    assertCurrent();
    if (!ok) throw Error("The follow could not be saved. Try again.");
  }
  return {
    items,
    ready: saved.ready && !saved.resetting,
    error: saved.error,
    retry: saved.retry,
    setFollowing,
  };
}
