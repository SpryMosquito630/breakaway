import type { Locale } from "./catalog";

export function techniqueScoreRevealCopy(locale: Locale) {
  return locale === "es"
    ? {
        title: "Puntuación de técnica",
        ready: "Tu análisis está listo",
        opening: "Abriendo tus comentarios…",
        score: (value: number) => `Puntuación de técnica: ${value} de 100.`,
      }
    : {
        title: "Technique score",
        ready: "Your analysis is ready",
        opening: "Opening your feedback…",
        score: (value: number) => `Technique score: ${value} out of 100.`,
      };
}
