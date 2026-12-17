import type { PlanBuildDetails } from "../domain/onboardingPlanBuild";
import type { Locale } from "./catalog";
export function planBuildCopy(details: PlanBuildDetails, locale: Locale) {
  return locale === "es"
    ? {
        headline: "Estamos preparando todo para ti",
        cardTitle: "Tu plan de entrenamiento",
        rows: [
          `Posición · ${details.position}`,
          `Enfoque · ${details.focus}`,
          `Espacio y equipo · ${details.setup}`,
          `Tu semana · ${details.week}`,
          `Sesiones · ${details.session}`,
        ],
        statuses: [
          "Revisando tus respuestas…",
          "Preparando tu plan de entrenamiento…",
          "Preparando tus sesiones…",
          "Terminando tu plan…",
        ],
        readyStatus: "Tu plan está listo.",
      }
    : {
        headline: "We’re setting everything up for you",
        cardTitle: "Your training plan",
        rows: [
          `Position · ${details.position}`,
          `Focus · ${details.focus}`,
          `Setup · ${details.setup}`,
          `Your week · ${details.week}`,
          `Your sessions · ${details.session}`,
        ],
        statuses: [
          "Reviewing your answers…",
          "Matching your training plan…",
          "Preparing your sessions…",
          "Finalizing your plan…",
        ],
        readyStatus: "Your plan is ready.",
      };
}
