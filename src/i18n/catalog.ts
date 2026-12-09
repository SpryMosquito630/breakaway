/** Presentation only. Persisted drill/program IDs and legacy domain values never change. */
export type Locale = "en" | "es";
const en = {
  "offline.title": "Offline library",
  "offline.included": "Included in the app",
  "offline.programs": "Program coverage",
  "offline.missing": "Without a bundled video",
  "offline.bytes": "Owned media size",
  "offline.webLimit":
    "Web preview needs an initial connection. Browser storage can be cleared; offline playback is not guaranteed.",
  "offline.nativeLimit":
    "Instructions, photos and these videos ship with the native app. External references still need internet.",
  "diagnostics.title": "Local diagnostics",
  "diagnostics.enabled": "Count activity on this device",
  "diagnostics.clear": "Clear counts",
  "diagnostics.export": "Export counts",
  "diagnostics.empty": "No activity counted in the last 30 days.",
  "diagnostics.privacy":
    "Optional daily totals stay on this device. No names, age, notes, questions, clips or test values are collected.",
  "diagnostics.retention":
    "Counts expire after 30 days. Turning this off clears saved counts.",
  "event.analysis.requested": "Analysis requests dispatched",
  "event.analysis.completed": "Analysis requests completed",
  "event.analysis.failed": "Analysis requests failed",
  "event.analysis.cancelled": "Analysis requests cancelled",
  "event.setup.completed": "Setup completed",
  "event.practice.started": "Practice started",
  "event.practice.completed": "Practice completed",
  "event.practice.ended_early": "Practice ended early",
  "event.assessment.saved": "Test saved",
  "event.plan.saved": "Plan saved",
  "event.backup.exported": "Backup export requested",
  "event.offline.opened": "Offline library opened",
} as const;
export type MessageKey = keyof typeof en;
const es: Record<MessageKey, string> = {
  "offline.title": "Biblioteca sin conexión",
  "offline.included": "Incluido en la aplicación",
  "offline.programs": "Contenido de los programas",
  "offline.missing": "Sin vídeo incluido",
  "offline.bytes": "Tamaño de los archivos incluidos",
  "offline.webLimit":
    "La vista web necesita una conexión inicial. El navegador puede borrar los archivos; no se garantiza la reproducción sin conexión.",
  "offline.nativeLimit":
    "La aplicación nativa incluye instrucciones, fotos y estos vídeos. Las referencias externas necesitan internet.",
  "diagnostics.title": "Diagnóstico local",
  "diagnostics.enabled": "Contar la actividad en este dispositivo",
  "diagnostics.clear": "Borrar recuentos",
  "diagnostics.export": "Exportar recuentos",
  "diagnostics.empty": "No se ha contado actividad en los últimos 30 días.",
  "diagnostics.privacy":
    "Los totales diarios opcionales se guardan en este dispositivo. No se recopilan nombres, edad, notas, preguntas, vídeos personales ni resultados de pruebas.",
  "diagnostics.retention":
    "Los recuentos caducan a los 30 días. Al desactivar esta opción se borran los recuentos guardados.",
  "event.analysis.requested": "Solicitudes de análisis enviadas",
  "event.analysis.completed": "Solicitudes de análisis completadas",
  "event.analysis.failed": "Solicitudes de análisis fallidas",
  "event.analysis.cancelled": "Solicitudes de análisis canceladas",
  "event.setup.completed": "Configuración completada",
  "event.practice.started": "Práctica iniciada",
  "event.practice.completed": "Práctica completada",
  "event.practice.ended_early": "Práctica finalizada antes de tiempo",
  "event.assessment.saved": "Prueba guardada",
  "event.plan.saved": "Plan guardado",
  "event.backup.exported": "Exportación de copia solicitada",
  "event.offline.opened": "Biblioteca sin conexión abierta",
};
export const catalogs: Record<Locale, Record<MessageKey, string>> = { en, es };
export function message(key: MessageKey, locale: Locale = "en"): string {
  return catalogs[locale][key];
}
export function formatNumber(
  value: number,
  locale: Locale = "en",
  options?: Intl.NumberFormatOptions,
) {
  return new Intl.NumberFormat(locale, options).format(value);
}
export function formatDate(
  value: Date,
  locale: Locale = "en",
  options?: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(
    locale,
    options ?? { year: "numeric", month: "short", day: "numeric" },
  ).format(value);
}
export function plural(
  value: number,
  forms: { one: string; other: string },
  locale: Locale = "en",
) {
  // Some native Hermes runtimes provide number/date formatting without PluralRules.
  if (typeof Intl !== "undefined" && typeof Intl.PluralRules === "function") {
    try {
      return new Intl.PluralRules(locale).select(value) === "one"
        ? forms.one
        : forms.other;
    } catch {
      // Fall back when a partial Intl implementation cannot select this locale.
    }
  }
  // EN/ES both select "one" for absolute 1 after default rounding to 3 decimals.
  // The interval also leaves NaN and infinities in "other" without a dependency.
  const absolute = Math.abs(value);
  return absolute >= 0.9995 && absolute < 1.0005 ? forms.one : forms.other;
}
export function formatUnit(
  value: number,
  unit: "minute" | "second" | "meter" | "kilometer" | "megabyte",
  locale: Locale = "en",
) {
  return formatNumber(value, locale, {
    style: "unit",
    unit,
    unitDisplay: "short",
    maximumFractionDigits: 1,
  });
}
/** Legacy stored focus strings stay stable; use an explicit presentation mapping. */
export const focusLabels = {
  "Ball control": { en: "Ball control", es: "Control del balón" },
  Dribbling: { en: "Dribbling", es: "Regate" },
  Passing: { en: "Passing", es: "Pases" },
  "Weaker foot": { en: "Weaker foot", es: "Pie menos hábil" },
  Finishing: { en: "Finishing", es: "Finalización" },
  Defending: { en: "Defending", es: "Defensa" },
  Quickness: { en: "Quickness", es: "Rapidez" },
  Stamina: { en: "Stamina", es: "Resistencia" },
} satisfies Record<import("../domain/model").Goal, Record<Locale, string>>;
