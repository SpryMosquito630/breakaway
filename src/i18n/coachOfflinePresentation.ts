import type { Goal } from "../domain/model";
import type { Locale } from "./catalog";
import { goalLabel } from "./domainLabels";

/** Authored examples use the same supported focus and plan terms as free text. */
export function coachOfflinePresentation(goal: Goal, locale: Locale) {
  const focus = goalLabel(goal, locale).toLowerCase();
  return locale === "es"
    ? {
        welcome:
          "Busca ejercicios para tu objetivo o consulta tu plan guardado con la guía sin conexión.",
        suggestions: [`Busca ejercicios de ${focus}.`, "Consulta mi plan guardado."],
        placeholder: "Prueba «pases» o «mi plan»…",
      }
    : {
        welcome:
          "Find drills for your focus or check your saved plan with the offline guide.",
        suggestions: [`Find ${focus} drills.`, "Check my saved plan."],
        placeholder: "Try “passing” or “my plan”…",
      };
}
