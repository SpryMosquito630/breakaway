import type { AppData } from "../domain/model";
import { sessionMinutesToday } from "../domain/sessionTime";
import { programProgress } from "../domain/trainingProgram";
import { sanitizeTrainingNeeds, supportedGoalForPriority } from "../domain/trainingNeeds";
import type { Locale } from "./catalog";
import { goalLabel, positionLabel } from "./domainLabels";
import { programName } from "./presentProgram";
import { helpAreaLabel } from "./trainingNeeds";

export const trainingCopy = {
  en: {
    savedSession: "Saved session",
    customPlan: "Your custom plan",
    planned: "min planned",
    resetFilters: "Reset filters",
  },
  es: {
    savedSession: "Sesión guardada",
    customPlan: "Tu plan personalizado",
    planned: "min previstos",
    resetFilters: "Restablecer filtros",
  },
} as const;

/** Describe saved choices, never an inferred ability or an unsaved active-session profile. */
export function sessionFocusLabel(
  data: AppData,
  locale: Locale,
  now = new Date(),
): string {
  if (data.active) return trainingCopy[locale].savedSession;
  if (data.planCustomized) return trainingCopy[locale].customPlan;
  if (
    data.trainingProgram &&
    !data.trainingProgram.paused &&
    !programProgress(data, now)?.complete
  )
    return programName(data.trainingProgram.id, locale);
  const { priority } = sanitizeTrainingNeeds(data.onboardingAnswers ?? {});
  return priority &&
    priority !== "not-sure" &&
    supportedGoalForPriority(priority) === data.profile.goal &&
    !data.trainingPreferences?.pathId
    ? helpAreaLabel(priority, locale)
    : goalLabel(data.profile.goal, locale);
}

export function plannedSessionLabel(
  data: AppData,
  locale: Locale,
  now = new Date(),
): string {
  const minutes = data.active
    ? data.active.ids.length
      ? Math.round((120 + data.active.duration * data.active.ids.length) / 60)
      : 0
    : sessionMinutesToday(data, now);
  return `${minutes} ${trainingCopy[locale].planned}`;
}

export function sessionPositionLabel(data: AppData, locale: Locale): string | undefined {
  // Active sessions store timing and drill snapshots, but no position snapshot.
  return !data.active && data.profile.position
    ? positionLabel(data.profile.position, locale)
    : undefined;
}
