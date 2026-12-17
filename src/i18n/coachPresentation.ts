import type { Locale } from "./catalog";

const spanish = {
  Coach: "Entrenador",
  "AI football coach": "Entrenador de fútbol con IA",
  Online: "En línea",
  Offline: "Sin conexión",
  "Connecting…": "Conectando…",
  "Sign in": "Inicia sesión",
  "What will you practice today?": "¿Qué practicarás hoy?",
  "What are we working on today?": "¿Qué vamos a trabajar hoy?",
  "Improve my first touch": "Mejorar mi primer toque",
  "Help with today’s training": "Ayuda con el entrenamiento de hoy",
  "Prepare for match day": "Prepararme para el día del partido",
  "AI not connected. Use the built-in guide.": "IA sin conectar. Usa la guía integrada.",
  "Adds this question to the message field": "Añade esta pregunta al campo de mensaje",
} as const;

export function coachPresentation(key: keyof typeof spanish, locale: Locale) {
  return locale === "es" ? spanish[key] : key;
}
