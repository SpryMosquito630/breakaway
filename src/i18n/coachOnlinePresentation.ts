import type { Locale } from "./catalog";

/** Setup and failures are status messages, never replacement Coach answers. */
export function coachOnlinePresentation(locale: Locale) {
  return locale === "es"
    ? {
        notConfigured: "El Coach en línea no está configurado en esta versión.",
        unavailable:
          "El Coach en línea no está disponible ahora. Tu pregunta sigue aquí; inténtalo de nuevo más tarde.",
        connectionFailed:
          "No se pudo conectar con el Coach. Comprueba tu conexión e inténtalo de nuevo.",
        sessionUnavailable:
          "Tu sesión no está disponible. Inicia sesión y vuelve a enviar tu pregunta.",
        timedOut: "El Coach tardó demasiado. Tu pregunta sigue aquí; inténtalo de nuevo.",
        permissionNeeded:
          "No se envió tu pregunta. Revisa el permiso de OpenAI al volver a enviarla.",
        permissionSaveFailed:
          "No se pudo guardar el permiso. No se envió tu pregunta. Inténtalo de nuevo cuando el almacenamiento esté disponible.",
        permissionUnavailable:
          "No se pudo comprobar el permiso del Coach en tu cuenta. No se envió tu pregunta. Inténtalo de nuevo más tarde.",
        ageRequired: "Elige tu edad real en Ajustes antes de usar el Coach en línea.",
        ageRestricted: "El Coach en línea es para jugadores de 13 años o más.",
        cancelled: "No se envió tu pregunta. Puedes volver a intentarlo cuando quieras.",
        cancel: "Ahora no",
      }
    : {
        notConfigured: "Online Coach is not configured in this build.",
        unavailable:
          "Online Coach is unavailable right now. Your question is still here; try again later.",
        connectionFailed:
          "Could not connect to Coach. Check your connection and retry your question.",
        sessionUnavailable:
          "Your session is unavailable. Sign in and send your question again.",
        timedOut: "Coach took too long. Your question is still here; try again.",
        permissionNeeded:
          "Your question was not sent. Review OpenAI permission when you send it again.",
        permissionSaveFailed:
          "Permission could not be saved. Your question was not sent. Try again when device storage is available.",
        permissionUnavailable:
          "Coach permission could not be checked for your account. Your question was not sent. Try again later.",
        ageRequired:
          "Choose your actual age range in Settings before using online Coach.",
        ageRestricted: "Online Coach is for players 13 and over.",
        cancelled:
          "Your question was not sent. You can try again whenever you are ready.",
        cancel: "Not now",
      };
}
