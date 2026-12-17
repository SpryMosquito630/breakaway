import type { Locale } from "./catalog";

export function analysisProgressCopy(locale: Locale) {
  return locale === "es"
    ? {
        analyze: "Analizar",
        title: "Analizando tu tiro",
        subtitle: "Revisando tu movimiento",
        readyTitle: "Tu análisis está listo",
        readySubtitle: "Preparando tus comentarios",
        estimate: "Progreso estimado",
        complete: "Análisis completo",
        preparing: "Preparando el video",
        videoReady: "Video listo",
        checking: "Revisando la técnica",
        feedback: "Preparando comentarios",
        cancel: "Cancelar",
        cancelLabel: "Cancelar análisis",
        preview: "Tu video seleccionado",
        progress: (value: number, done: boolean) =>
          `${done ? "Análisis completo" : "Progreso estimado"}: ${value}%.`,
      }
    : {
        analyze: "Analyze",
        title: "Analyzing your shot",
        subtitle: "Reviewing your movement",
        readyTitle: "Your analysis is ready",
        readySubtitle: "Preparing your feedback",
        estimate: "Estimated progress",
        complete: "Analysis complete",
        preparing: "Preparing video",
        videoReady: "Video ready",
        checking: "Checking technique",
        feedback: "Preparing feedback",
        cancel: "Cancel",
        cancelLabel: "Cancel analysis",
        preview: "Your selected video",
        progress: (value: number, done: boolean) =>
          `${done ? "Analysis complete" : "Estimated progress"}: ${value}%.`,
      };
}
