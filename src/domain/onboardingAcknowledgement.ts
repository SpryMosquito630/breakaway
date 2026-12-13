import type { AgeBand } from "./model";

/** Local training acknowledgements; these never authorize an AI provider or an age range. */
export type OnboardingAcknowledgement = {
  trainingSafety: boolean;
  aiLimitations: boolean;
};

export function onboardingAcknowledged(value: OnboardingAcknowledgement) {
  return value.trainingSafety === true && value.aiLimitations === true;
}
export type OnboardingCoachChoice = {
  allowOpenAi: boolean;
  savedTrainingAllowed: boolean;
};

export function onboardingCoachAllowed(
  age: AgeBand | undefined,
  choice: OnboardingCoachChoice,
) {
  return (age === "adult" || age === "13to17") && choice.allowOpenAi === true;
}
