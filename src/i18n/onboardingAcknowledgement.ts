import type { Locale } from "./catalog";

export const onboardingAcknowledgementCopy = {
  en: {
    title: "Before you start",
    trainingSafety:
      "I’ll warm up, use a safe space and stop if I feel pain or dizziness.",
    aiLimitations:
      "I understand AI Coach can make mistakes. It does not replace medical or nutrition advice.",
    coachTitle: "Coach with OpenAI",
    sharing:
      "OpenAI receives your questions, recent replies, position and training focus.",
    allowCoach: "I allow OpenAI to use this information for Coach replies.",
    guardianHandoff: "Hand your phone to a parent or guardian for this choice.",
    guardianAllow:
      "I’m this player’s parent or guardian, and I allow this information to be sent to OpenAI for Coach replies.",
    savedTraining:
      "Also include my saved plan, last 8 sessions and 12 self-reported tests.",
    optional: "Optional. You can change this in Settings.",
    privacy: "Privacy details",
    privacyDetails:
      "Avoid private details. OpenAI normally keeps safety logs for up to 30 days, or longer for legal or safety reasons. Saved training excludes names, body measurements, private notes and videos. Cached replies expire after 24 hours; deletion can take longer.",
    guardianDetails:
      "This records a parent or guardian declaration, not verified identity.",
    allowAction: "Allow Coach",
    continueAction: "Continue",
    notNow: "Not now",
    saving: "Saving…",
    saveFailed: "Coach permission could not be saved. You can review it in Settings.",
  },
  es: {
    title: "Antes de empezar",
    trainingSafety:
      "Calentaré, entrenaré en un lugar seguro y pararé si siento dolor o mareo.",
    aiLimitations:
      "Entiendo que el entrenador con IA puede equivocarse. No sustituye el asesoramiento médico o nutricional.",
    coachTitle: "Entrenador con OpenAI",
    sharing:
      "OpenAI recibe tus preguntas, respuestas recientes, posición y enfoque de entrenamiento.",
    allowCoach: "Permito que OpenAI use esta información para responder como entrenador.",
    guardianHandoff: "Dale el teléfono a tu madre, padre o tutor para que decida.",
    guardianAllow:
      "Soy la madre, el padre o tutor de este jugador y permito enviar esta información a OpenAI para recibir respuestas del entrenador.",
    savedTraining:
      "Incluir también mi plan guardado, las últimas 8 sesiones y 12 pruebas autodeclaradas.",
    optional: "Opcional. Puedes cambiarlo en Ajustes.",
    privacy: "Detalles de privacidad",
    privacyDetails:
      "Evita los datos privados. OpenAI suele conservar registros de seguridad hasta 30 días, o más por motivos legales o de seguridad. El entrenamiento guardado excluye nombres, medidas corporales, notas privadas y vídeos. Las respuestas en caché caducan a las 24 horas; la eliminación puede tardar más.",
    guardianDetails:
      "Esto registra una declaración del tutor, no una identidad verificada.",
    allowAction: "Permitir el entrenador",
    continueAction: "Continuar",
    notNow: "Ahora no",
    saving: "Guardando…",
    saveFailed:
      "No se pudo guardar el permiso del entrenador. Puedes revisarlo en Ajustes.",
  },
} satisfies Record<Locale, Record<string, string>>;
