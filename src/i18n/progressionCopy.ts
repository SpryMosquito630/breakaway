import type { Locale } from "./catalog";
import type { deriveProgression, latestPersonalBest } from "../progression/engine";

export const progressionSpanish = {
  "XP records saved activity. Player ratings are shown separately.":
    "Los XP registran la actividad guardada. Las puntuaciones del jugador se muestran por separado.",
  "Each calendar month is a fresh season. Your lifetime XP stays with you.":
    "Cada mes empieza una nueva temporada. Conservas tus XP acumulados.",
  "Each recorded timed drill with practice earns 10 XP plus 2 XP per full minute, up to 200 practice XP per day. Skipping without training and sessions without drill records earn no XP.":
    "Cada ejercicio cronometrado con práctica registrada da 10 XP más 2 XP por minuto completo, hasta 200 XP de práctica al día. Saltarse ejercicios sin practicar y las sesiones sin ejercicios registrados no dan XP.",
  "Challenges & badges": "Retos e insignias",
  "Practice skill tree": "Árbol de práctica",
  "Milestones earned through actual practice": "Hitos ganados mediante la práctica real",
  "Season goals": "Metas de temporada",
  "Progress updates automatically from saved practice. There is nothing to claim twice.":
    "El progreso se actualiza automáticamente con la práctica guardada. Cada logro se registra una sola vez.",
  Complete: "Completado",
  Progress: "Progreso",
  "Your badges": "Tus insignias",
  Earned: "Ganada",
  Locked: "Bloqueado",
  "How XP works": "Cómo funcionan los XP",
  Unlocked: "Desbloqueado",
  "In progress": "En curso",
  "Unlock practice milestones by returning and exploring. These milestones describe experience, not measured ability.":
    "Desbloquea hitos al volver a practicar y explorar. Estos hitos reflejan experiencia, no una habilidad medida.",
  "Each calendar month is a fresh season. Your lifetime XP and test results stay with you.":
    "Cada mes empieza una nueva temporada. Conservas tus XP acumulados y los resultados de tus pruebas.",
  "Season goal reached": "Meta de temporada alcanzada",
  "Build your monthly rhythm": "Crea tu ritmo mensual",
  "Practice days this season": "Días de práctica esta temporada",
  "Choose your season goal": "Elige tu meta de temporada",
  "Count practice days, with room for rest and recovery.":
    "Cuenta días de práctica y deja espacio para descansar y recuperarte.",
  "Loading your season goal…": "Cargando tu meta de temporada…",
  "Retry saving goal": "Reintentar guardar la meta",
  "Past seasons": "Temporadas anteriores",
  "XP records completed practice and tests. Your ability scores come from assessments.":
    "Los XP registran la práctica y las pruebas completadas. Tus puntuaciones de habilidad proceden de las evaluaciones.",
  "Daily challenges reset at local midnight. Weekly challenges run Monday–Sunday. Challenges do not award bonus XP.":
    "Los retos diarios se reinician a medianoche local. Los semanales van de lunes a domingo. Los retos no dan XP adicionales.",
  "Each recorded timed drill with practice earns 10 XP plus 2 XP per full minute, up to 200 practice XP per day. A saved test earns 5 XP, once per test protocol per day. Skipping without training and sessions without drill records earn no XP.":
    "Cada ejercicio cronometrado con práctica registrada da 10 XP más 2 XP por minuto completo, hasta 200 XP de práctica al día. Una prueba guardada da 5 XP, una vez por protocolo y día. Saltarse ejercicios sin practicar y las sesiones sin ejercicios registrados no dan XP.",
  "All training drills remain available. Unlocks acknowledge completed practice; they never restrict safe training choices.":
    "Todos los ejercicios siguen disponibles. Los desbloqueos reconocen la práctica completada y permiten seguir eligiendo ejercicios seguros.",
} as const;
export function progressionText(key: keyof typeof progressionSpanish, locale: Locale) {
  return locale === "es" ? progressionSpanish[key] : key;
}

export const progressionTemplates = {
  meter: {
    en: "{label}: {value} of {target}",
    es: "{label}: {value} de {target}",
  },
  level: {
    en: "Level {level} · {rank}",
    es: "Nivel {level} · {rank}",
  },
  totalXP: {
    en: "{xp} total XP",
    es: "{xp} XP totales",
  },
  weekDay: {
    en: "{days} practice day this week",
    es: "{days} día de práctica esta semana",
  },
  weekDays: {
    en: "{days} practice days this week",
    es: "{days} días de práctica esta semana",
  },
  streakOne: { en: "{days} day streak", es: "Racha de {days} día" },
  streak: {
    en: "{days} day streak",
    es: "Racha de {days} días",
  },
  challengeCount: {
    en: "{count} of {total} challenges complete",
    es: "{count} de {total} retos completados",
  },
  monthDay: {
    en: "{days} practice day this month",
    es: "{days} día de práctica este mes",
  },
  monthDays: {
    en: "{days} practice days this month",
    es: "{days} días de práctica este mes",
  },
  xpBreakdown: {
    en: "Your {xp} XP = {practice} practice + {tests} tests. XP is reconstructed from your local records.",
    es: "Tus {xp} XP = {practice} de práctica + {tests} de pruebas. Los XP se reconstruyen a partir de tus registros locales.",
  },
  branch: {
    en: "{count} completed drills · {days} practice days · {variety} different drills",
    es: "Ejercicios completados: {count} · Días de práctica: {days} · Ejercicios diferentes: {variety}",
  },
  monthDrills: {
    en: "{count} completed drills · {minutes} completed-drill minutes this month",
    es: "Ejercicios completados: {count} · Minutos de ejercicios completados este mes: {minutes}",
  },
  practiceDays: {
    en: "{days} practice days",
    es: "{days} días de práctica",
  },
  past: {
    en: "{days} days · {count} drills",
    es: "Días: {days} · Ejercicios: {count}",
  },
  pastGoal: {
    en: " · goal {goal}",
    es: " · meta: {goal}",
  },
} as const;
export function progressionTemplate(
  key: keyof typeof progressionTemplates,
  values: Record<string, string | number>,
  locale: Locale,
) {
  return progressionTemplates[key][locale].replace(/\{([^{}]+)\}/g, (_, slot: string) => {
    const value = values[slot];
    if (value === undefined) throw Error(`Missing progression placeholder: ${slot}`);
    return typeof value === "number"
      ? new Intl.NumberFormat(locale).format(value)
      : value;
  });
}

const authoredPairs = [
  [
    "First whistle",
    "Complete your first timed drill",
    "Primer silbato",
    "Completa tu primer ejercicio cronometrado",
  ],
  [
    "Back for more",
    "Practice on 3 different days",
    "De vuelta",
    "Practica en 3 días diferentes",
  ],
  [
    "All-round practice",
    "Complete a drill in each of the 4 training families",
    "Práctica completa",
    "Completa un ejercicio de cada una de las 4 familias de entrenamiento",
  ],
  [
    "Steady rhythm",
    "Reach a 6-practice-day schedule streak",
    "Ritmo constante",
    "Alcanza una racha de 6 días de práctica según tu horario",
  ],
  [
    "Know your baseline",
    "Record all 6 fixed-protocol assessments",
    "Conoce tu referencia",
    "Registra las 6 evaluaciones de protocolo fijo",
  ],
  [
    "Daily practice",
    "Complete 2 timed drills today",
    "Práctica diaria",
    "Completa 2 ejercicios cronometrados hoy",
  ],
  [
    "Weekly variety",
    "Complete 3 different drills this week",
    "Variedad semanal",
    "Completa 3 ejercicios diferentes esta semana",
  ],
  [
    "Check your benchmark",
    "Save 1 fixed-protocol assessment or touch test this week",
    "Comprueba tu referencia",
    "Guarda 1 evaluación de protocolo fijo o prueba de toques esta semana",
  ],
  ["Begin", "Complete 1 drill", "Empieza", "Completa 1 ejercicio"],
  ["Return", "Practice on 3 different days", "Vuelve", "Practica en 3 días diferentes"],
  [
    "Explore",
    "Complete 3 different drills, after Return",
    "Explora",
    "Completa 3 ejercicios diferentes después de Vuelve",
  ],
  [
    "Build",
    "Complete 15 drills across 6 days, after Explore",
    "Construye",
    "Completa 15 ejercicios en 6 días después de Explora",
  ],
] as const;

/** Exact authored title + detail pairs only; unknown/custom content passes through. */
export function presentProgressionEntity<T extends { title: string; detail: string }>(
  row: T,
  locale: Locale,
): T {
  if (locale !== "es") return row;
  const expectedIds: Record<string, string> = {
    "First whistle": "first",
    "Back for more": "return",
    "All-round practice": "variety",
    "Steady rhythm": "steady",
    "Know your baseline": "tested",
  };
  const expectedChallenges: Record<string, string> = {
    "Daily practice": "practice",
    "Weekly rhythm": "days",
    "Weekly variety": "variety",
    "Check your benchmark": "test",
  };
  const nodeTargets: Record<string, number> = {
    Begin: 1,
    Return: 3,
    Explore: 3,
    Build: 15,
  };
  if (expectedIds[row.title] && (!("id" in row) || row.id !== expectedIds[row.title]))
    return row;
  if (
    expectedChallenges[row.title] &&
    (!("id" in row) ||
      typeof row.id !== "string" ||
      !new RegExp(`^\\d{4}-\\d{2}-\\d{2}:${expectedChallenges[row.title]}$`).test(row.id))
  )
    return row;
  if (
    nodeTargets[row.title] &&
    (!("target" in row) || row.target !== nodeTargets[row.title])
  )
    return row;
  const pair = authoredPairs.find(
    ([title, detail]) => row.title === title && row.detail === detail,
  );
  if (pair) return { ...row, title: pair[2], detail: pair[3] };
  if (
    row.title === "Weekly rhythm" &&
    "target" in row &&
    [1, 2, 3].includes(Number(row.target)) &&
    row.detail === `Practice on ${row.target} different days this week`
  )
    return {
      ...row,
      title: "Ritmo semanal",
      detail: `Practica en ${row.target} ${row.target === 1 ? "día diferente" : "días diferentes"} esta semana`,
    };
  return row;
}
type Progression = ReturnType<typeof deriveProgression>;
const ranks: Record<string, string> = {
  "Training veteran": "Veterano del entrenamiento",
  "Committed player": "Jugador constante",
  "Routine builder": "Creador de hábitos",
  "Developing routine": "Creando una rutina",
};
const branches: Record<string, string> = {
  "Ball control": "Control del balón",
  Dribbling: "Regate",
  Passing: "Pases",
  "Weaker foot": "Pie menos hábil",
};
const cache = new WeakMap<Progression, Progression>();
/** Display view only: IDs, values, thresholds, event history and reward math are unchanged. */
export function presentProgression(value: Progression, locale: Locale): Progression {
  if (locale !== "es") return value;
  const cached = cache.get(value);
  if (cached) return cached;
  const view = {
    ...value,
    rank: ranks[value.rank] ?? value.rank,
    challenges: value.challenges.map((row) => presentProgressionEntity(row, locale)),
    badges: value.badges.map((row) => presentProgressionEntity(row, locale)),
    branches: value.branches.map((branch) => ({
      ...branch,
      skill: branches[branch.skill] ?? branch.skill,
      nodes: branch.nodes.map((row) => presentProgressionEntity(row, locale)),
    })),
  };
  cache.set(value, view);
  return view;
}
/** Match complete generated personal-best messages; never translate free text. */
export function presentPersonalBest(
  value: ReturnType<typeof latestPersonalBest>,
  locale: Locale,
): ReturnType<typeof latestPersonalBest> {
  if (!value || locale !== "es") return value;
  if (value.title === "Touch-test personal best") {
    const detail = /^(\d+) controlled touches in 30 seconds$/.exec(value.detail);
    if (detail)
      return {
        ...value,
        title: "Mejor marca en la prueba de toques",
        detail: `${detail[1]} toques controlados en 30 segundos`,
      };
  }
  const title =
    /^(Pace|Shooting|Passing|Dribbling|Defending|Physical) personal best$/.exec(
      value.title,
    );
  const detail = /^(\d+(?:\.\d+)?) (seconds|count) · fixed-protocol test$/.exec(
    value.detail,
  );
  const skills: Record<string, string> = {
    Pace: "velocidad",
    Shooting: "tiro",
    Passing: "pases",
    Dribbling: "regate",
    Defending: "defensa",
    Physical: "físico",
  };
  if (
    title &&
    detail &&
    detail[2] === (["Pace", "Dribbling"].includes(title[1]) ? "seconds" : "count")
  )
    return {
      ...value,
      title: `Mejor marca de ${skills[title[1]]}`,
      detail: `${new Intl.NumberFormat(locale).format(Number(detail[1]))} ${detail[2] === "seconds" ? "segundos" : "repeticiones"} · prueba de protocolo fijo`,
    };
  return value;
}
