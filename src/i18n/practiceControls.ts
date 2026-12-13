import type { Active } from "../domain/model";
import type { Locale } from "./catalog";

const copy = {
  en: {
    finishDrill: "Finish drill",
    backToDrill: "Back to drill",
    endTitle: "End session?",
    finishTitle: "Finish this drill early?",
    skipTitle: "Skip this drill?",
    saveAndEnd: "Save and end",
    skipDrill: "Skip drill",
    paused: "The timer is paused.",
    endMessage: "Saves your practiced time and ends this session.",
    drillMessage:
      "Recorded training counts as a completed drill. Skipping without training earns no credit.",
    nextMessage: "The next drill opens without starting its timer.",
    lastMessage: "This is the last drill, so the session will be saved and ended.",
  },
  es: {
    finishDrill: "Finalizar ejercicio",
    backToDrill: "Volver al ejercicio",
    endTitle: "¿Terminar la sesión?",
    finishTitle: "¿Finalizar este ejercicio antes de tiempo?",
    skipTitle: "¿Saltar este ejercicio?",
    saveAndEnd: "Guardar y terminar",
    skipDrill: "Saltar ejercicio",
    paused: "El temporizador está en pausa.",
    endMessage: "Guarda el tiempo practicado y termina esta sesión.",
    drillMessage:
      "La práctica registrada cuenta como un ejercicio completado. Saltarlo sin practicar no da crédito.",
    nextMessage: "El siguiente ejercicio se abre sin iniciar su temporizador.",
    lastMessage: "Es el último ejercicio: la sesión se guardará y terminará.",
  },
} as const;

export function practiceControlCopy(locale: Locale) {
  return copy[locale];
}

/** Describe the paused snapshot that the confirmation will actually save. */
export function practiceStopConfirmation(
  action: "end" | "finish" | "skip",
  active: Active,
  locale: Locale,
) {
  const strings = copy[locale];
  return {
    title:
      action === "end"
        ? strings.endTitle
        : action === "finish"
          ? strings.finishTitle
          : strings.skipTitle,
    message: [
      active.warmed && active.phase === "timer" && active.remaining > 0
        ? strings.paused
        : "",
      action === "end" ? strings.endMessage : strings.drillMessage,
      action === "end"
        ? ""
        : active.index + 1 < active.ids.length
          ? strings.nextMessage
          : strings.lastMessage,
    ]
      .filter(Boolean)
      .join(" "),
    cancel: strings.backToDrill,
    confirm:
      action === "end"
        ? strings.saveAndEnd
        : action === "finish"
          ? strings.finishDrill
          : strings.skipDrill,
  };
}
