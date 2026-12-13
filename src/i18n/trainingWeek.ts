import type { Locale } from "./catalog";

export function trainingWeekLabels(locale: Locale) {
  return locale === "es"
    ? {
        adjustToday: "Ajustar hoy",
        todayOnly: "Se guarda al elegir. Solo cambia la sesión de hoy.",
        settings: "Ajustes de la semana",
        review: "Resumen",
        paths: "Rutas de entrenamiento",
      }
    : {
        adjustToday: "Adjust today",
        todayOnly: "Choices save as you go. Only today’s session changes.",
        settings: "Week settings",
        review: "Review",
        paths: "Training paths",
      };
}
