import type { Locale } from "./catalog";
const spanish = {
  "Allow OpenAI for Coach?": "¿Permitir OpenAI para el entrenador?",
  "Coach sends questions, recent replies, position and training focus to OpenAI. Avoid private details.":
    "El entrenador envía preguntas, respuestas recientes, posición y enfoque de entrenamiento a OpenAI. Evita los datos privados.",
  "OpenAI normally keeps safety logs up to 30 days, or longer for legal or safety reasons.":
    "OpenAI suele conservar registros de seguridad hasta 30 días, o más por motivos legales o de seguridad.",
  "Saved training needs a separate choice, off by default. Clear permission in Settings. Built-in plans work either way.":
    "Compartir entrenamiento guardado es una opción aparte, desactivada por defecto. Borra el permiso en Ajustes. Los planes de la aplicación funcionan en ambos casos.",
  "Breakaway's cached replies expire after 24 hours; deletion can take longer.":
    "Las respuestas en caché de Breakaway caducan a las 24 horas; la eliminación puede tardar más.",
  "Permission can be saved, but online Coach for teens is not available yet.":
    "El permiso puede guardarse, pero el entrenador en línea para adolescentes aún no está disponible.",
  "For a parent or guardian": "Para una madre, un padre o tutor",
  "Coach sends questions, recent chat replies, position and training focus to OpenAI for football guidance. Do not include names or other private details.":
    "El entrenador envía preguntas, respuestas recientes, posición y enfoque de entrenamiento a OpenAI para ofrecer orientación de fútbol. No incluyas nombres ni otros datos privados.",
  "OpenAI may retain content in safety logs for up to 30 days by default, or longer for legal or safety reasons. Breakaway's cached replies expire after 24 hours; scheduled deletion can take longer.":
    "OpenAI puede conservar contenido en registros de seguridad hasta 30 días por defecto, o más por motivos legales o de seguridad. Las respuestas en caché de Breakaway caducan a las 24 horas; la eliminación programada puede tardar más.",
  "Saved plans, sessions and tests are a separate choice, off by default. You can clear this permission in Settings. Built-in plans work either way.":
    "Compartir planes, sesiones y pruebas guardados es una opción aparte, desactivada por defecto. Puedes borrar este permiso en Ajustes. Los planes de la aplicación funcionan en ambos casos.",
  "I'm this player's parent or guardian, and I allow their questions to be sent to OpenAI for Coach replies.":
    "Soy la madre, el padre o tutor de este jugador y permito que sus preguntas se envíen a OpenAI para recibir respuestas del entrenador.",
  "This records a declaration only; it does not verify who tapped. Online Coach for teens is not available yet. Built-in guidance remains available.":
    "Esto registra solo una declaración; no verifica quién ha pulsado. El entrenador en línea para adolescentes aún no está disponible. La guía de la aplicación sigue disponible.",
  "Allow OpenAI": "Permitir OpenAI",
  "Keep built-in": "Seguir con la guía de la aplicación",
  "Not now": "Ahora no",
  "Saving…": "Guardando…",
  "Privacy details": "Detalles de privacidad",
  "Clear OpenAI Coach permission": "Borrar el permiso de OpenAI para el entrenador",
  "OpenAI Coach permission": "Permiso de OpenAI para el entrenador",
  "Online Coach is not available yet. Built-in guidance still works.":
    "El entrenador en línea aún no está disponible. La guía de la aplicación sigue funcionando.",
  "Allowed for adults": "Permitido para adultos",
  "Parent declaration saved · teen access pending":
    "Declaración parental guardada · acceso adolescente pendiente",
  "Built-in guidance selected": "Guía de la aplicación seleccionada",
  "No permission saved": "Sin permiso guardado",
  "Permission could not be saved. Built-in guidance is still available.":
    "No se pudo guardar el permiso. La guía de la aplicación sigue disponible.",
  "Permission could not be cleared from storage. Online Coach is blocked for this session; try again.":
    "No se pudo borrar el permiso del almacenamiento. El entrenador en línea está bloqueado durante esta sesión; inténtalo de nuevo.",
  "Include saved training for this chat": "Incluir entrenamiento guardado en este chat",
} as const;
export type CoachPermissionCopy = keyof typeof spanish;
export function coachPermissionCopy(key: CoachPermissionCopy, locale: Locale) {
  return locale === "es" ? spanish[key] : key;
}
