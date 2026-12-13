import type { Locale } from "./catalog";

export function drillPreparationLabels(locale: Locale, duration: string) {
  return locale === "es"
    ? {
        action: "Preparar ejercicio",
        timedAction: `Preparar ejercicio · ${duration}`,
      }
    : {
        action: "Prepare drill",
        timedAction: `Prepare drill · ${duration}`,
      };
}
