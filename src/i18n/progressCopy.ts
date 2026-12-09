import { assessmentProtocols, type AssessmentSkill } from "../domain/assessments";
import type { Locale } from "./catalog";
export const skillNames: Record<AssessmentSkill, string> = {
  pace: "Velocidad",
  shooting: "Tiro",
  passing: "Pases",
  dribbling: "Regate",
  defending: "Defensa",
  physical: "Físico",
};
export const skillShortNames: Record<AssessmentSkill, string> = {
  pace: "VEL",
  shooting: "TIR",
  passing: "PAS",
  dribbling: "REG",
  defending: "DEF",
  physical: "FIS",
};
export const progressSpanish = {
  "Skill profile": "Perfil de habilidades",
  OVR: "GRL",
  "Overall unrated. All six tests needed.":
    "Sin puntuación general. Se necesitan las seis pruebas.",
  "not tested": "sin evaluar",
  "View history and retest": "Ver historial y repetir la prueba",
  "Take test": "Hacer la prueba",
  "Test score": "Puntuación de la prueba",
  "Take this test to set your starting point.":
    "Haz esta prueba para establecer tu punto de partida.",
  Retest: "Repetir la prueba",
  "Touch-test growth": "Progreso en la prueba de toques",
  "Baseline 100": "Referencia: 100",
  "No baseline yet": "Aún no hay referencia",
  "Baseline set": "Referencia establecida",
  "Level with baseline": "Al nivel de la referencia",
  "Touch-test index unset": "Índice de la prueba de toques sin establecer",
  "Start with a touch test": "Empieza con una prueba de toques",
  "Your touch-test growth. First positive result = 100.":
    "Tu progreso en la prueba de toques. Primer resultado positivo = 100.",
  Earlier: "Anterior",
  Latest: "Más reciente",
  "Set your baseline": "Establecer tu referencia",
  "Retest touch control": "Repetir la prueba de control",
  "Hide rating details": "Ocultar los detalles",
  "How it works & history": "Cómo funciona e historial",
  "Index = latest touches ÷ first positive result × 100. It can fall below or rise above 100. Use the same technique and space each time. Sessions do not change it.":
    "Índice = últimos toques ÷ primer resultado positivo × 100. Puede bajar o superar 100. Usa la misma técnica y el mismo espacio en cada prueba. Las sesiones no lo cambian.",
  "Assessment unavailable": "Prueba no disponible",
  "Back to Progress": "Volver a Progreso",
  "Save test score": "Guardar resultado de la prueba",
  "Finish · helper taps": "Terminar · pulsa tu ayudante",
  "All attempts complete": "Todos los intentos completados",
  "Cancel test": "Cancelar la prueba",
  "Start assessment": "Iniciar la prueba",
  "What you need": "Qué necesitas",
  "Your helper holds the phone at the finish. Sound on for Go. Timing includes reaction time.":
    "Tu ayudante sostiene el teléfono en la meta. Activa el sonido para oír la salida. El tiempo incluye la reacción de tu ayudante.",
  "Setup ready ✓": "Preparación lista ✓",
  "I have this setup": "Tengo lo necesario",
  "Setup confirmed. Tap to unconfirm.": "Preparación confirmada. Pulsa para desmarcarla.",
  "Confirm I have the required setup": "Confirmar que tengo lo necesario",
  "Time limit reached. Nothing saved; repeat the test.":
    "Se alcanzó el límite de tiempo. No se guardó nada; repite la prueba.",
  "Test cancelled. Nothing saved.": "Prueba cancelada. No se guardó nada.",
  "Do this later": "Hacerlo más tarde",
  "Helper-timed result · reaction time included":
    "Tiempo tomado por tu ayudante · incluye su reacción",
  "Zero-touch results are kept. A positive result is needed to set the baseline.":
    "Los resultados de cero toques se conservan. Se necesita un resultado positivo para establecer la referencia.",
  Unrated: "Sin evaluar",
  Radar: "Radar",
  Ratings: "Puntuaciones",
  "SAMPLE PROFILE · illustrative": "PERFIL DE EJEMPLO · ilustrativo",
  "Not assessed": "Sin evaluar",
  "Illustrative value only. It is not saved to your profile.":
    "Solo es un ejemplo. No se guarda en tu perfil.",
  "Sample values · tap a skill for details":
    "Valores de ejemplo · pulsa una habilidad para ver los detalles",
  "Tap a skill to assess or see your results":
    "Pulsa una habilidad para evaluarte o ver tus resultados",
  "Show sample profile": "Mostrar un perfil de ejemplo",
  "Show my profile": "Mostrar mi perfil",
  "Test complete": "Prueba completada",
  "App-defined targets, not validated player ratings. Use the same setup each time.":
    "Objetivos definidos por la aplicación, sin validar como valoraciones de jugadores. Usa la misma preparación en cada prueba.",
  "Discard & try again": "Descartar y repetir",
  "Discard & go back": "Descartar y volver",
  "Get ready": "Prepárate",
  "Go · helper watches the finish": "Ya · tu ayudante observa la meta",
  "Complete every attempt": "Completa todos los intentos",
  "Count controlled reps": "Cuenta las repeticiones controladas",
  "Start on the Go signal": "Empieza con la señal de salida",
  "OVR = mean of your six latest test scores.":
    "GRL = media de tus seis últimas puntuaciones.",
  "Complete all six tests to unlock OVR.":
    "Completa las seis pruebas para obtener la GRL.",
  "App-defined targets, not validated player ratings.":
    "Objetivos definidos por la aplicación, sin validar como valoraciones de jugadores.",
  "Return to my profile": "Volver a mi perfil",
  "Preview an illustrative example profile": "Vista previa de un perfil de ejemplo",
  "Back to my profile": "Volver a mi perfil",
  "Preview example": "Ver ejemplo",
} as const;
export type ProgressCopyKey = keyof typeof progressSpanish;
export function progressText(key: ProgressCopyKey, locale: Locale) {
  return locale === "es" ? progressSpanish[key] : key;
}

type ProtocolCopy = Record<
  "title" | "setup" | "cue" | "count" | "scoring" | "proxy",
  string
>;
const protocols: Record<AssessmentSkill, ProtocolCopy> = {
  pace: {
    title: "Carrera de 10 m",
    setup:
      "Un carril llano y despejado de 10 m, más espacio para frenar · 2 marcadores · un ayudante",
    cue: "Colócate en la primera línea. Al oír la salida, corre hasta pasar la línea de 10 m. Tu ayudante se coloca en la meta y detiene el cronómetro cuando tu torso cruza la línea.",
    count: "Segundos transcurridos",
    scoring:
      "100 con 2,5 s; puntuación = 2,5 ÷ tus segundos × 100, con un máximo de 100.",
    proxy: "El cronometraje manual incluye el tiempo de reacción de tu ayudante.",
  },
  shooting: {
    title: "Prueba de 10 tiros entre marcadores",
    setup: "Balón · 2 marcadores que formen una puerta de 1 m · 5 m de espacio despejado",
    cue: "Haz 10 tiros rasos desde 5 m. Un acierto pasa completamente entre los marcadores sin tocarlos. Recoge el balón y vuelve a colocarte en cada intento.",
    count: "Aciertos de 10 tiros",
    scoring: "10 puntos por acierto. Completa los 10 tiros antes de guardar.",
    proxy:
      "Prueba de precisión en tiros rasos; no mide la potencia ni la definición en un partido.",
  },
  passing: {
    title: "Prueba de 20 pases entre marcadores",
    setup: "Balón · 2 marcadores que formen una puerta de 1 m · 5 m de espacio despejado",
    cue: "Haz 20 pases rasos con el interior del pie desde 5 m. Un acierto pasa entre los marcadores sin tocarlos. Recoge el balón y vuelve a colocarte en cada intento.",
    count: "Aciertos de 20 pases",
    scoring: "5 puntos por acierto. Completa los 20 pases antes de guardar.",
    proxy:
      "Prueba de precisión en pases desde parado; no mide las decisiones de pase en juego.",
  },
  dribbling: {
    title: "Eslalon de ida y vuelta",
    setup: "Balón · 5 marcadores en línea recta, separados 1 m · un ayudante",
    cue: "Empieza con el balón en el marcador 1. Al oír la salida, pasa en zigzag los marcadores 2, 3 y 4, rodea una vez el marcador 5 y vuelve en zigzag por el 4, el 3 y el 2. Tu ayudante detiene el cronómetro cuando tú y el balón crucen la línea de salida junto al marcador 1. Si te saltas un marcador, repite la prueba.",
    count: "Segundos transcurridos",
    scoring: "100 con 12 s; puntuación = 12 ÷ tus segundos × 100, con un máximo de 100.",
    proxy:
      "Prueba de control del balón en un recorrido fijo; el cronometraje manual incluye un margen de reacción.",
  },
  defending: {
    title: "Desplazamiento lateral",
    setup: "2 líneas marcadas, separadas 3 m · espacio llano y despejado",
    cue: "Empieza con un pie en una línea. Desplázate de lado entre las líneas durante 30 s. Sigue mirando al frente y no cruces los pies. Cuenta cada llegada en la que un pie toca la línea opuesta.",
    count: "Llegadas de una línea a otra",
    scoring:
      "100 con 16 llegadas; puntuación = llegadas ÷ 16 × 100, con un máximo de 100.",
    proxy:
      "Solo representa el trabajo de pies defensivo; no mide las entradas ni la defensa táctica.",
  },
  physical: {
    title: "Toques con la suela durante 60 segundos",
    setup: "Balón · espacio llano y despejado de 2 m",
    cue: "Alterna toques suaves con las suelas sobre el balón durante 60 s. Cuenta cada contacto controlado. Si el balón se aleja, vuelve a colocarlo y continúa.",
    count: "Toques controlados con la suela",
    scoring: "100 con 90 toques; puntuación = toques ÷ 90 × 100, con un máximo de 100.",
    proxy:
      "Solo representa la coordinación sostenida; no mide la forma física general ni la fuerza.",
  },
};
/** Rendering only. Protocol IDs, raw values, numeric limits and scoring stay canonical. */
export function presentAssessmentProtocol(skill: AssessmentSkill, locale: Locale) {
  return { ...assessmentProtocols[skill], ...(locale === "es" ? protocols[skill] : {}) };
}

export const progressTemplates = {
  coverage: {
    en: "{count} of 6 tested · Tap a skill",
    es: "{count} de 6 pruebas · Pulsa una habilidad",
  },
  recorded: { en: "{count} of 6 tests recorded", es: "{count} de 6 pruebas registradas" },
  overall: {
    en: "Overall test score {score} out of 100",
    es: "Puntuación general de las pruebas: {score} de 100",
  },
  score: {
    en: "test score {score} out of 100. Latest result {raw}",
    es: "puntuación de la prueba: {score} de 100. Último resultado: {raw}",
  },
  skill: { en: "{name}, {state}. {action}.", es: "{name}, {state}. {action}." },
  close: { en: "Close {name} history", es: "Cerrar el historial de {name}" },
  improved: {
    en: "Improved {count} score points since your previous test",
    es: "Mejora de {count} puntos desde tu prueba anterior",
  },
  decreased: {
    en: "Decreased {count} score points since your previous test",
    es: "Descenso de {count} puntos desde tu prueba anterior",
  },
  unchanged: {
    en: "Unchanged {count} score points since your previous test",
    es: "Sin cambios: {count} puntos desde tu prueba anterior",
  },
  fromBaseline: { en: "{change} from baseline", es: "{change} respecto a la referencia" },
  growth: {
    en: "Touch-test growth {index}",
    es: "Progreso en la prueba de toques: {index}",
  },
  savedOne: { en: "{count} touch test saved", es: "{count} prueba de toques guardada" },
  savedMany: {
    en: "{count} touch tests saved",
    es: "{count} pruebas de toques guardadas",
  },
  trend: {
    en: "Recent touch-test growth trend: {values}. Baseline 100.",
    es: "Tendencia reciente de la prueba de toques: {values}. Referencia: 100.",
  },
  baseline: {
    en: "Baseline: {count} touches · {date}",
    es: "Referencia: {count} toques · {date}",
  },
  touches: { en: "{count} touches", es: "{count} toques" },
  index: { en: "{count} index", es: "Índice: {count}" },
  wholeNumber: {
    en: "Enter a whole number from 0 to {max}.",
    es: "Introduce un número entero de 0 a {max}.",
  },
  timeRange: {
    en: "Time must be 1–{max} seconds. Repeat this attempt.",
    es: "El tiempo debe ser de 1 a {max} segundos. Repite este intento.",
  },
  sampleOverall: {
    en: "Sample OVR {score}, illustrative",
    es: "GRL de ejemplo: {score}, ilustrativo",
  },
  sampleRating: { en: "sample rating {score}", es: "puntuación de ejemplo: {score}" },
  testScore: { en: "test score {score}", es: "puntuación de la prueba: {score}" },
  breakdown: {
    en: "{name}, {state}. Show breakdown.",
    es: "{name}, {state}. Mostrar detalles.",
  },
  retest: { en: "Retest {name}", es: "Repetir la prueba de {name}" },
  assess: { en: "Assess {name}", es: "Evaluar {name}" },
  sinceLast: { en: "{change} since last", es: "{change} desde la anterior" },
} as const;
type ProgressTemplateKey = keyof typeof progressTemplates;
type Slots<S extends string> = S extends `${string}{${infer K}}${infer Rest}`
  ? K | Slots<Rest>
  : never;
export function progressTemplate<K extends ProgressTemplateKey>(
  key: K,
  values: Record<Slots<(typeof progressTemplates)[K]["en"]>, string | number>,
  locale: Locale,
) {
  return progressTemplates[key][locale].replace(/\{([^{}]+)\}/g, (_, slot: string) => {
    const value = (values as Record<string, string | number>)[slot];
    if (value === undefined) throw Error(`Missing progress placeholder: ${slot}`);
    return typeof value === "number"
      ? new Intl.NumberFormat(locale).format(value)
      : value;
  });
}
