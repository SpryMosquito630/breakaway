import type { Locale } from "./catalog";

const copy = {
  en: {
    title: "Start a new chat?",
    message: "This clears this conversation and any unsent message. You can’t undo this.",
    cancel: "Cancel",
    confirm: "New chat",
  },
  es: {
    title: "¿Empezar un nuevo chat?",
    message:
      "Se borrarán esta conversación y cualquier mensaje sin enviar. No se puede deshacer.",
    cancel: "Cancelar",
    confirm: "Nuevo chat",
  },
} as const;

export function coachNewChatCopy(locale: Locale) {
  return copy[locale];
}
