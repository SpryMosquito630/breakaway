import { formatNumber, type Locale } from "./catalog";

const spanish = {
  "Your practice": "Tu práctica",
  "Start with toe taps": "Empieza con toques sobre el balón",
  "Save a result to compare next time.":
    "Guarda un resultado para comparar la próxima vez.",
  "View test setup": "Ver preparación de la prueba",
  "All skill tests": "Todas las pruebas de habilidades",
  "Next baseline test": "Siguiente prueba de referencia",
} as const;

export function progressPresentation(key: keyof typeof spanish, locale: Locale): string {
  return locale === "es" ? spanish[key] : key;
}

/** Counts come from the saved-practice report; planned time never enters this line. */
export function practiceSummary(
  complete: number,
  partial: number,
  duration: string,
  locale: Locale,
): string {
  const counts = [];
  if (complete) {
    counts.push(
      locale === "es"
        ? `${formatNumber(complete, locale)} ${complete === 1 ? "sesión completa" : "sesiones completas"}`
        : `${formatNumber(complete, locale)} ${complete === 1 ? "session complete" : "sessions complete"}`,
    );
  }
  if (partial) {
    counts.push(
      locale === "es"
        ? `${formatNumber(partial, locale)} ${partial === 1 ? "sesión parcial" : "sesiones parciales"}`
        : `${formatNumber(partial, locale)} ${partial === 1 ? "partial session" : "partial sessions"}`,
    );
  }
  counts.push(locale === "es" ? `${duration} registrado` : `${duration} logged`);
  return counts.join(" · ");
}
