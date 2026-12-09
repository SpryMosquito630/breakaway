import type { Locale } from "./catalog";

const spanish = {
  Coach: "Entrenador",
  "What will you practice today?": "¿Qué practicarás hoy?",
  "AI not connected. Use the built-in guide.": "IA sin conectar. Usa la guía integrada.",
  "Adds this question to the message field": "Añade esta pregunta al campo de mensaje",
} as const;

export function coachPresentation(key: keyof typeof spanish, locale: Locale) {
  return locale === "es" ? spanish[key] : key;
}
