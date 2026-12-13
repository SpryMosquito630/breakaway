import type { Locale } from "./catalog";

export function techniqueScoreRevealCopy(locale: Locale) {
  return locale === "es"
    ? {
        title: "Puntuación de técnica",
        estimate: "Estimación de IA",
        ready: "Tu análisis está listo",
        continue: "Ver comentarios",
        opening: "Abriendo tus comentarios…",
        score: (value: number) =>
          `Puntuación de técnica: ${value} de 100. Estimación de IA.`,
      }
    : {
        title: "Technique score",
        estimate: "AI estimate",
        ready: "Your analysis is ready",
        continue: "View feedback",
        opening: "Opening your feedback…",
        score: (value: number) => `Technique score: ${value} out of 100. AI estimate.`,
      };
}
