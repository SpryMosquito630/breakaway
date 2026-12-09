import type { Locale } from "./catalog";

export function trainingWeekLabels(locale: Locale) {
  return locale === "es"
    ? {
        settings: "Ajustes de la semana",
        review: "Resumen",
        paths: "Rutas de entrenamiento",
      }
    : {
        settings: "Week settings",
        review: "Review",
        paths: "Training paths",
      };
}
