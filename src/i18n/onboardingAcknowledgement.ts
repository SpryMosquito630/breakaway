import type { Locale } from "./catalog";

export const onboardingAcknowledgementCopy = {
  en: {
    title: "Before you finish",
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
    allowAction: "Allow Coach",
    continueAction: "Continue",
    continueWithoutCoach: "Continue without Coach",
    notNow: "Not now",
    saving: "Saving…",
    saveFailed:
      "Coach permission could not be saved. Continue without Coach and review it in Settings.",
  },
  es: {
    title: "Antes de terminar",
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
    allowAction: "Permitir el entrenador",
    continueAction: "Continuar",
    continueWithoutCoach: "Continuar sin entrenador",
    notNow: "Ahora no",
    saving: "Guardando…",
    saveFailed:
      "No se pudo guardar el permiso del entrenador. Continúa sin entrenador y revísalo en Ajustes.",
  },
} satisfies Record<Locale, Record<string, string>>;
