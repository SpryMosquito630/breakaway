import type { Locale } from "./catalog";
export const practiceNotificationCopy = {
  en: {
    channel: "Practice block complete",
    intervalTitle: "Practice timer",
    intervalBody: "This interval has ended. Open Breakaway to continue your session.",
    title: "Drill complete",
    body: "Your practice block is complete. Open Breakaway when you’re ready for the next drill.",
  },
  es: {
    channel: "Bloque de práctica terminado",
    intervalTitle: "Temporizador de práctica",
    intervalBody: "Este intervalo ha terminado. Abre Breakaway para continuar la sesión.",
    title: "Ejercicio terminado",
    body: "Tu bloque de práctica ha terminado. Abre Breakaway cuando quieras pasar al siguiente ejercicio.",
  },
};
const notices = {
  "Notifications are unavailable. Practice pauses when you leave the app. Allow notifications in device Settings to enable background practice.":
    "Las notificaciones no están disponibles. La práctica se pausa al salir de la aplicación. Permite las notificaciones en los ajustes del dispositivo para continuar en segundo plano.",
  "The end alert could not be updated. Practice is paused and background practice is off. An older alert may remain; check device notification settings before trying again.":
    "No se ha podido actualizar el aviso final. La práctica está en pausa y el segundo plano desactivado. Puede quedar un aviso anterior; revisa los ajustes de notificaciones antes de intentarlo de nuevo.",
  "Background practice could not be enabled. Practice will pause when you leave the app.":
    "No se ha podido activar la práctica en segundo plano. Se pausará al salir de la aplicación.",
} as const;
export function presentPracticeNotice(value: string, locale: Locale) {
  return locale === "es" && Object.prototype.hasOwnProperty.call(notices, value)
    ? notices[value as keyof typeof notices]
    : value;
}
