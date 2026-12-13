import type { Locale } from "./catalog";

export function coachLoadingLabel(locale: Locale) {
  return locale === "es" ? "Cargando Coach" : "Loading Coach";
}
