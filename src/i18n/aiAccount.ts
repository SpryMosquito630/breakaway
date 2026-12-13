import type { Locale } from "./catalog";
export function aiAccountCopy(locale: Locale) {
  return locale === "es"
    ? {
        signIn: "Iniciar sesión",
        required: "Inicia sesión en tu cuenta de jugador para usar la IA.",
        unavailable: "Las cuentas no están disponibles ahora. Inténtalo más tarde.",
        changed: "Tu cuenta cambió. Reintenta tu pregunta.",
        analysisRequired:
          "Inicia sesión para usar el análisis con IA. Puedes seguir revisando el vídeo.",
        restricted:
          "Las cuentas requieren una edad de 13 años o más. La guía y la revisión del vídeo siguen disponibles.",
      }
    : {
        signIn: "Sign in",
        required: "Sign in to your player account to use AI.",
        unavailable: "Player accounts are temporarily unavailable. Try again later.",
        changed: "Your account changed. Retry your question.",
        analysisRequired: "Sign in for AI analysis. You can still review your video.",
        restricted:
          "Accounts require an age range of 13 or older. The guide and video review remain available.",
      };
}
