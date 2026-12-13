import { useEffect, useSyncExternalStore } from "react";
import { socialConnection } from "./network";
import { socialAgeAllowed } from "./networkConfig";
import type { SocialUser } from "./networkTypes";
const empty = {
  user: null as SocialUser | null,
  loading: false,
  error: "",
  sessionPersistenceIssue: false,
};
const noopSubscribe = () => () => {};
export function useSocialConnection(ageBand: string | undefined) {
  const eligible = socialAgeAllowed(ageBand);
  const state = useSyncExternalStore(
    socialConnection?.subscribe ?? noopSubscribe,
    socialConnection?.getSnapshot ?? (() => empty),
    () => empty,
  );
  useEffect(() => {
    if (!socialConnection) return;
    socialConnection.setAllowed(eligible);
    if (eligible) void socialConnection.refresh().catch(() => {});
  }, [eligible]);
  return {
    ...state,
    configured: !!socialConnection,
    eligible,
    user: eligible ? state.user : null,
    refresh: async () => {
      if (socialConnection && eligible) await socialConnection.refresh();
    },
  };
}
