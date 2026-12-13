import type { Locale } from "./catalog";

export function playerCardCoverageLabel(tested: number, locale: Locale) {
  return locale === "es" ? `${tested}/6 evaluadas` : `${tested}/6 tested`;
}

export function playerCardStatus(
  tested: number,
  locale: Locale,
  startingRating?: number,
) {
  if (tested === 0)
    return locale === "es" ? "Puntuaciones iniciales" : "Starting ratings";
  if (tested === 6)
    return locale === "es"
      ? "Basado en pruebas de habilidades guardadas."
      : "Based on saved skill tests.";
  return locale === "es"
    ? `${tested} de 6 evaluadas · ${startingRating === undefined ? "Las demás usan puntuaciones iniciales" : `Las demás empiezan en ${startingRating}`}`
    : `${tested} of 6 tested · ${startingRating === undefined ? "Untested stats use starting ratings" : `Untested stats start at ${startingRating}`}`;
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
    : `Overall rating ${rating}`;
}
