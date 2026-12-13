import type { Locale } from "./catalog";

export function analysisLoadingLabel(locale: Locale) {
  return locale === "es" ? "Cargando análisis" : "Loading Analyze";
}
