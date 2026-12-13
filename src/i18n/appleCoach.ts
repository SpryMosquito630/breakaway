import type { Locale } from "./catalog";
import type { AppleCoachAvailability } from "../coachAi/appleCoach";
const copy = {
  en: {
    title: "Apple on-device Coach",
    choose: "Use Apple on-device Coach",
    guide: "Use offline guide",
    cloud: "Use cloud Coach",
    local: "On-device AI · Apple",
    ready:
      "Prototype · Answers stay on this iPhone. Uses your training focus and current plan.",
    checking: "Checking on-device Coach…",
    unsupported:
      "Apple on-device Coach needs a compatible iPhone with iOS 26 or later. The offline guide is available.",
    disabled: "Turn on Apple Intelligence in iPhone Settings to use on-device Coach.",
    notReady:
      "Apple’s model is still getting ready. Try again later or use the offline guide.",
    unavailable:
      "On-device Coach needs a native iPhone build. The offline guide is available.",
    failed: "On-device Coach couldn’t answer. Try again or use the offline guide.",
    questionTooLong: "Shorten your question for on-device Coach and try again.",
    cancelled: "On-device answer stopped. Your question is still here.",
    working: "Thinking on this iPhone…",
    retry: "Check again",
  },
  es: {
    title: "Coach de Apple en el dispositivo",
    choose: "Usar Coach de Apple en el dispositivo",
    guide: "Usar guía sin conexión",
    cloud: "Usar Coach en la nube",
    local: "IA en el dispositivo · Apple",
    ready:
      "Prototipo · Las respuestas se quedan en este iPhone. Usa tu objetivo y plan actuales.",
    checking: "Comprobando el Coach en el dispositivo…",
    unsupported:
      "El Coach de Apple requiere un iPhone compatible con iOS 26 o posterior. La guía sin conexión está disponible.",
    disabled:
      "Activa Apple Intelligence en los ajustes del iPhone para usar el Coach en el dispositivo.",
    notReady:
      "El modelo de Apple aún se está preparando. Inténtalo más tarde o usa la guía sin conexión.",
    unavailable:
      "El Coach en el dispositivo requiere una compilación nativa para iPhone. La guía sin conexión está disponible.",
    failed:
      "El Coach en el dispositivo no pudo responder. Reinténtalo o usa la guía sin conexión.",
    questionTooLong:
      "Acorta tu pregunta para el Coach en el dispositivo e inténtalo de nuevo.",
    cancelled: "Se detuvo la respuesta en el dispositivo. Tu pregunta sigue aquí.",
    working: "Pensando en este iPhone…",
    retry: "Comprobar de nuevo",
  },
} as const;
export function appleCoachCopy(locale: Locale) {
  return copy[locale];
}
export function appleCoachAvailabilityCopy(
  value: AppleCoachAvailability | null,
  locale: Locale,
) {
  const text = copy[locale];
  return value
    ? value.status === "available"
      ? text.ready
      : text[value.status]
    : text.checking;
}
