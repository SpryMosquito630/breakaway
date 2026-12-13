import { useSyncExternalStore } from "react";
import { socialConnection } from "../social/network";
import { createPlayerAiAccount } from "./playerAccountCore";
const empty = { user: null, loading: false, error: "", sessionPersistenceIssue: false };
const noop = () => () => {};
export const getPlayerAiSession = createPlayerAiAccount(socialConnection);
/** No tokens or personal profile fields enter React state. No second sign-in is created. */
export function usePlayerAiAccount() {
  const state = useSyncExternalStore(
    socialConnection?.subscribe ?? noop,
    socialConnection?.getSnapshot ?? (() => empty),
    () => empty,
  );
  return {
    eligible: socialConnection?.isAllowed() ?? false,
    userId: state.user?.verified ? state.user.id : null,
    verified: state.user?.verified === true,
    revision: socialConnection?.getRevision() ?? 0,
  };
}
