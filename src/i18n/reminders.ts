import type { Locale } from "./catalog";
import type { Reminder } from "../notifications/schedule";
export const reminderCopy = {
  en: {
    title: "Time for your next touch",
    body: "Your Breakaway training plan is ready.",
    channel: "Training reminders",
  },
  es: {
    title: "Es hora de volver al balón",
    body: "Tu plan de entrenamiento de Breakaway está listo.",
    channel: "Recordatorios de entrenamiento",
  },
};
const spanish = {
  "Reminders work in the iOS and Android app.":
    "Los recordatorios funcionan en la aplicación para iOS y Android.",
  "Notifications are blocked. Allow them in device Settings, or turn reminders off.":
    "Las notificaciones están bloqueadas. Permítelas en los ajustes del dispositivo o desactiva los recordatorios.",
  "Scheduled for untrained days in the next 7 days. Open the app each week to refresh. Device settings may delay delivery.":
    "Programados para los días sin entrenamiento de los próximos siete días. Abre la aplicación cada semana para actualizarlos. Los ajustes del dispositivo pueden retrasar su entrega.",
  "Reminders could not be updated. Existing reminders may still be scheduled. Try saving again on your device.":
    "No se han podido actualizar los recordatorios. Los anteriores pueden seguir programados. Vuelve a guardarlos en tu dispositivo.",
  "Saved reminder settings could not be read. Set them again below.":
    "No se han podido leer los ajustes guardados. Configúralos de nuevo aquí.",
  "Notifications are blocked. Allow them in device Settings to enable reminders.":
    "Las notificaciones están bloqueadas. Permítelas en los ajustes del dispositivo para activar los recordatorios.",
} as const;
export function presentReminderMessage(value: string, locale: Locale) {
  return locale === "es" && Object.prototype.hasOwnProperty.call(spanish, value)
    ? spanish[value as keyof typeof spanish]
    : value;
}
/** Language is part of presentation freshness, never the notification ID or preferences. */
export function reminderForLocale(reminder: Reminder, locale: Locale): Reminder {
  return locale === "es"
    ? { ...reminder, signature: `${reminder.signature}|locale=es` }
    : reminder;
}
