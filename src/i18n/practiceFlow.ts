import type { Locale } from "./catalog";
export function practiceFlowCopy(locale: Locale) {
  return locale === "es"
    ? {
        videoUnavailable: "Vídeo no disponible.",
        skipSet: "Saltar serie",
        skipSetTitle: "¿Saltar esta serie?",
        skipSetMessage:
          "El temporizador está en pausa. Se saltará el tiempo restante de esta serie.",
        skipRest: "Saltar descanso",
        drillFinished: "Ejercicio finalizado",
        cancelCountdown: "Cancelar cuenta atrás",
        startCountdown: (number: number) => `Empieza en ${number}`,
        readyTimer: "0:00. Temporizador sin iniciar.",
        leaveTitle: "¿Salir del entrenamiento?",
        leaveMessage:
          "El temporizador está en pausa. Guarda para continuar desde este punto o descarta esta sesión sin guardar.",
        keep: "Seguir entrenando",
        save: "Guardar y salir",
        discard: "Descartar sesión",
        rest: "Descanso",
        set: (index: number, total: number) => `Serie ${index} de ${total}`,
        nextSet: (index: number, total: number) =>
          `Siguiente: serie ${index} de ${total}`,
        remaining: (value: string) => `${value} restantes`,
      }
    : {
        videoUnavailable: "Video unavailable.",
        skipSet: "Skip set",
        skipSetTitle: "Skip this set?",
        skipSetMessage:
          "The timer is paused. The remaining time in this set will be skipped.",
        skipRest: "Skip rest",
        drillFinished: "Drill finished",
        cancelCountdown: "Cancel countdown",
        startCountdown: (number: number) => `Starting in ${number}`,
        readyTimer: "0:00. Timer not started.",
        leaveTitle: "Leave training?",
        leaveMessage:
          "The timer is paused. Save to continue from this point, or discard this unsaved session.",
        keep: "Keep training",
        save: "Save & exit",
        discard: "Discard session",
        rest: "Rest",
        set: (index: number, total: number) => `Set ${index} of ${total}`,
        nextSet: (index: number, total: number) => `Next: Set ${index} of ${total}`,
        remaining: (value: string) => `${value} remaining`,
      };
}
