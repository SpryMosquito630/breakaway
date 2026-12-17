/** Accounts remain unavailable below 13; existing local onboarding stays available. */
export function onboardingAccountRequired(ageBand: string | undefined, replay = false) {
  return !replay && (ageBand === "adult" || ageBand === "13to17");
}

export function onboardingAccountReady(
  ageBand: string | undefined,
  account: { user: { verified: boolean } | null; loading: boolean; error: string },
  replay = false,
) {
  return (
    !onboardingAccountRequired(ageBand, replay) ||
    (account.user?.verified === true && !account.loading && !account.error)
  );
}
