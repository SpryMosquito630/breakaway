import { useEffect, useSyncExternalStore } from "react";
import { onboardingAccountRequired } from "../domain/onboardingAccount";
import { socialConnection } from "./network";
import type { SocialUser } from "./networkTypes";
const empty = {
  user: null as SocialUser | null,
  loading: false,
  error: "",
  sessionPersistenceIssue: false,
};
const noop = () => () => {};
/** A draft-age lease cannot overwrite the saved-profile eligibility managed by SocialProvider. */
export function useOnboardingAccount(
  ageBand: string | undefined,
  active: boolean,
  replay: boolean,
) {
  const account = useSyncExternalStore(
    socialConnection?.subscribe ?? noop,
    socialConnection?.getSnapshot ?? (() => empty),
    () => empty,
  );
  const eligible = active && onboardingAccountRequired(ageBand, replay);
  useEffect(() => {
    if (!socialConnection || !eligible) return;
    const release = socialConnection.grantOnboardingAccess(ageBand);
    void socialConnection.refresh().catch(() => {});
    return release;
  }, [ageBand, eligible]);
  return { ...account, configured: !!socialConnection };
}
