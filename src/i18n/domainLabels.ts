import { focusLabels, type Locale } from "./catalog";
import type { Goal, Position } from "../domain/model";
export const positionLabels = {
  Goalkeeper: { en: "Goalkeeper", es: "Portero" },
  Defender: { en: "Defender", es: "Defensa" },
  Midfielder: { en: "Midfielder", es: "Centrocampista" },
  Forward: { en: "Forward", es: "Delantero" },
  "Still exploring": { en: "Still exploring", es: "Aún explorando" },
} satisfies Record<Position, Record<Locale, string>>;
export const weekdayLabels = {
  Mon: { en: "Mon", es: "Lun" },
  Tue: { en: "Tue", es: "Mar" },
  Wed: { en: "Wed", es: "Mié" },
  Thu: { en: "Thu", es: "Jue" },
  Fri: { en: "Fri", es: "Vie" },
  Sat: { en: "Sat", es: "Sáb" },
  Sun: { en: "Sun", es: "Dom" },
} as const;
export function positionLabel(position: Position, locale: Locale = "en") {
  return positionLabels[position][locale];
}
export function goalLabel(goal: Goal, locale: Locale = "en") {
  return focusLabels[goal][locale];
}
/** Unknown legacy/custom values are displayed unchanged, never sent to translation. */
export function weekdayLabel(day: string, locale: Locale = "en") {
  return Object.prototype.hasOwnProperty.call(weekdayLabels, day)
    ? weekdayLabels[day as keyof typeof weekdayLabels][locale]
    : day;
}
/** Known equipment and space IDs are translated only at their presentation boundary. */
export function gearLabel(value: string, locale: Locale = "en") {
  const labels: Record<string, string> = {
    markers: "marcas",
    wall: "pared",
    partner: "compañero",
  };
  return locale === "es" ? (labels[value] ?? value) : value;
}
export function spaceLabel(value: string, locale: Locale = "en") {
  return locale === "es"
    ? value === "Small space"
      ? "Espacio pequeño"
      : value === "Open space"
        ? "Espacio amplio"
        : value
    : value;
}
export function experienceLabel(value: string, locale: Locale = "en") {
  return locale === "es"
    ? value === "New to training"
      ? "Estoy empezando"
      : value === "Some experience"
        ? "Tengo experiencia"
        : value
    : value;
}
export function effortLabel(value: string, locale: Locale = "en") {
  const labels: Record<string, string> = {
    Easy: "Fácil",
    "Just right": "Adecuado",
    Challenging: "Exigente",
  };
  return locale === "es" ? (labels[value] ?? value) : value;
}
