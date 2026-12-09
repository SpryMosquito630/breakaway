import type { Locale } from "./catalog";

export function playerCardStatus(tested: number, locale: Locale) {
  if (tested === 0)
    return locale === "es" ? "Puntuaciones iniciales" : "Starting ratings";
  if (tested === 6)
    return locale === "es"
      ? "Basado en pruebas de habilidades guardadas."
      : "Based on saved skill tests.";
  return locale === "es"
    ? `${tested} de 6 evaluadas · Las demás empiezan en 50`
    : `${tested} of 6 tested · Untested stats start at 50`;
}

export function playerCardStartingLabel(rating: number, locale: Locale) {
  return locale === "es" ? `${rating}, puntuación inicial` : `${rating} starting rating`;
}

export function playerCardOverallLabel(
  rating: number,
  starting: boolean,
  locale: Locale,
) {
  if (locale === "es")
    return starting
      ? `Puntuación general ${rating}, incluye puntuaciones iniciales`
      : `Puntuación general ${rating}`;
  return starting
    ? `Overall rating ${rating}, includes starting ratings`
    : `Overall test rating ${rating}`;
}
