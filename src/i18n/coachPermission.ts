import type { Locale } from "./catalog";
const spanish = {
  "Sent to OpenAI": "Se envía a OpenAI",
  "Questions, recent replies, position and training focus.":
    "Preguntas, respuestas recientes, posición y enfoque de entrenamiento.",
  "Avoid private details.": "Evita los datos privados.",
  "Saved training": "Entrenamiento guardado",
  "Includes your saved plan and recent training progress automatically.":
    "Incluye tu plan guardado y progreso reciente del entrenamiento automáticamente.",
  "Storage and privacy details": "Detalles de almacenamiento y privacidad",
  "Hide storage and privacy details": "Ocultar detalles de almacenamiento y privacidad",
  "You can review or clear Coach permission in Settings.":
    "Puedes revisar o borrar el permiso del entrenador en Ajustes.",
  "Saved context excludes names, body measurements, private notes and videos.":
    "El contexto guardado excluye nombres, medidas corporales, notas privadas y vídeos.",
  "Includes your saved plan and recent training progress automatically when authorized.":
    "Incluye tu plan guardado y progreso reciente del entrenamiento automáticamente cuando se autoriza.",
  "Coach sends questions, recent replies, position, training focus, your saved plan and recent training progress to OpenAI. Avoid private details.":
    "El entrenador envía a OpenAI preguntas, respuestas recientes, posición, enfoque de entrenamiento, tu plan guardado y progreso reciente del entrenamiento. Evita los datos privados.",
  "Authorized saved training is included automatically. You can review or clear Coach permission in Settings. Saved context excludes names, body measurements, private notes and videos.":
    "El entrenamiento guardado autorizado se incluye automáticamente. Puedes revisar o borrar el permiso del entrenador en Ajustes. El contexto guardado excluye nombres, medidas corporales, notas privadas y vídeos.",
  "I'm this player's parent or guardian, and I allow their questions and saved training to be sent to OpenAI for Coach replies.":
    "Soy la madre, el padre o tutor de este jugador y permito que sus preguntas y entrenamiento guardado se envíen a OpenAI para recibir respuestas del entrenador.",
  "Use OpenAI for Coach": "Usar OpenAI para el entrenador",
  "Allow OpenAI for Coach?": "¿Permitir OpenAI para el entrenador?",
  "OpenAI normally keeps safety logs up to 30 days, or longer for legal or safety reasons.":
    "OpenAI suele conservar registros de seguridad hasta 30 días, o más por motivos legales o de seguridad.",
  "Breakaway's cached replies expire after 24 hours; deletion can take longer.":
    "Las respuestas en caché de Breakaway caducan a las 24 horas; la eliminación puede tardar más.",
  "Permission can be saved, but online Coach for teens is not available yet.":
    "El permiso puede guardarse, pero el entrenador en línea para adolescentes aún no está disponible.",
  "For a parent or guardian": "Para una madre, un padre o tutor",
  "OpenAI may retain content in safety logs for up to 30 days by default, or longer for legal or safety reasons. Breakaway's cached replies expire after 24 hours; scheduled deletion can take longer.":
    "OpenAI puede conservar contenido en registros de seguridad hasta 30 días por defecto, o más por motivos legales o de seguridad. Las respuestas en caché de Breakaway caducan a las 24 horas; la eliminación programada puede tardar más.",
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
