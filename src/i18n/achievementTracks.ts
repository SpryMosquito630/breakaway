import type { Locale } from "./catalog";
import type {
  AchievementTrack,
  AchievementTrackDefinition,
} from "../social/achievementTracks";

const copy = {
  achievementsEyebrow: ["Achievements", "Logros"],
  viewAll: ["View all achievements", "Ver todos los logros"],
  openCollection: [
    "Opens your full achievement collection",
    "Abre tu colección completa de logros",
  ],
  trophyCase: ["Your trophy case", "Tu vitrina de trofeos"],
  closeDetails: ["Close achievement details", "Cerrar detalles del logro"],
  openDetails: [
    "Opens achievement details and progress",
    "Abre los detalles y el progreso del logro",
  ],
  consistency: ["Consistency", "Constancia"],
  practice: ["Practice", "Práctica"],
  growth: ["Learning & progress", "Aprendizaje y progreso"],
  community: ["Together", "En compañía"],
  position: ["Your position", "Tu posición"],
  archived: ["Past positions", "Posiciones anteriores"],
  archivedBody: [
    "Earned levels stay with you when your position changes.",
    "Conservas los niveles ganados al cambiar de posición.",
  ],
  locked: ["Locked", "Bloqueado"],
  unlocked: ["Unlocked", "Desbloqueado"],
  unlockedCount: ["unlocked", "desbloqueados"],
  max: ["All six levels earned", "Los seis niveles ganados"],
  once: ["One-time achievement", "Logro único"],
  milestones: ["Milestones", "Hitos"],
  reveal: [
    "Unlock level 1 to reveal the artwork.",
    "Desbloquea el nivel 1 para revelar la ilustración.",
  ],
  cumulative: [
    "Targets are cumulative. Each level upgrades this card.",
    "Los objetivos son acumulativos. Cada nivel mejora esta tarjeta.",
  ],
  friend: ["Trained with a friend", "Entrené con un amigo"],
  friendBody: [
    "Confirm for this completed session. No friend account is needed.",
    "Confírmalo para esta sesión completada. Tu amigo no necesita una cuenta.",
  ],
  friendSaved: ["Training partner recorded", "Entrenamiento en compañía guardado"],
  saving: ["Saving…", "Guardando…"],
  actionError: ["Could not save. Try again.", "No se pudo guardar. Inténtalo de nuevo."],
  retry: ["Try again", "Volver a intentar"],
  reflection: ["Add a session reflection", "Añadir una reflexión de la sesión"],
  reflectionBody: [
    "Save one observation or a next step in your private notebook.",
    "Guarda una observación o un siguiente paso en tu cuaderno privado.",
  ],
  takeaway: ["Your takeaway", "Tu conclusión"],
  takeawayBody: [
    "What will you take into your next practice? Saved only on this device. Each saved clip counts once.",
    "¿Qué aplicarás en tu próxima práctica? Solo se guarda en este dispositivo. Cada vídeo guardado cuenta una vez.",
  ],
  takeawayLabel: ["Replay takeaway", "Conclusión del vídeo"],
  saveTakeaway: ["Save takeaway", "Guardar conclusión"],
  takeawaySaved: ["Takeaway saved", "Conclusión guardada"],
  findPlayers: ["Find players", "Buscar jugadores"],
  reviewClip: ["Review a clip", "Revisar un vídeo"],
  skillTests: ["Open skill tests", "Abrir pruebas de habilidad"],
  sessionHistory: ["Reflect on a session", "Reflexionar sobre una sesión"],
} as const;
export function trackCopy(key: keyof typeof copy, locale: Locale) {
  return copy[key][locale === "es" ? 1 : 0];
}
export function trackTitle(track: AchievementTrackDefinition, locale: Locale) {
  return locale === "es" ? track.titleEs : track.titleEn;
}
export function trackDescription(track: AchievementTrackDefinition, locale: Locale) {
  return locale === "es" ? track.descriptionEs : track.descriptionEn;
}
export function trackTarget(
  track: AchievementTrackDefinition,
  target: number,
  locale: Locale,
) {
  const unit = locale === "es" ? track.unitEs : track.unitEn;
  const singular: Record<string, string> = {
    days: "day",
    weeks: "week",
    drills: "drill",
    sessions: "session",
    minutes: "minute",
    assessments: "assessment",
    "personal bests": "personal best",
    clips: "clip",
    reflections: "reflection",
    días: "día",
    semanas: "semana",
    ejercicios: "ejercicio",
    sesiones: "sesión",
    minutos: "minuto",
    pruebas: "prueba",
    "mejores marcas": "mejor marca",
    vídeos: "vídeo",
    reflexiones: "reflexión",
  };
  return `${target} ${target === 1 ? (singular[unit] ?? unit) : unit}`;
}
export function trackLevel(track: AchievementTrack, locale: Locale) {
  if (!track.level) return trackCopy("locked", locale);
  if (track.oneTime) return trackCopy("unlocked", locale);
  return locale === "es"
    ? `Nivel ${track.level} de ${track.totalLevels}`
    : `Level ${track.level} of ${track.totalLevels}`;
}
export function trackNext(track: AchievementTrack, locale: Locale) {
  if (!track.next) return trackCopy(track.oneTime ? "once" : "max", locale);
  const target = trackTarget(track, track.next.target, locale);
  return locale === "es" ? `Siguiente: ${target}` : `Next: ${target}`;
}

/** Concise modal copy; exact counting rules stay in the existing track definition. */
export function trackRequirement(track: AchievementTrack, locale: Locale) {
  if (track.complete) return trackCopy(track.oneTime ? "unlocked" : "max", locale);
  const target = track.next!.target;
  const amount = trackTarget(track, target, locale);
  const requirements: Record<string, readonly [string, string]> = {
    "showing-up": [`Complete practice on ${amount}.`, `Completa práctica en ${amount}.`],
    "on-a-roll": [
      `Reach ${amount} in a row on your saved plan.`,
      `Alcanza ${amount} seguidos de tu plan guardado.`,
    ],
    "plan-keeper": [
      `Complete your full weekly plan for ${amount}.`,
      `Cumple todo tu plan semanal durante ${amount}.`,
    ],
    "long-game": [
      `Finish a full session in ${target} different calendar ${target === 1 ? "week" : "weeks"}.`,
      `Completa una sesión entera en ${target} ${target === 1 ? "semana natural distinta" : "semanas naturales distintas"}.`,
    ],
    "drill-finisher": [`Complete and save ${amount}.`, `Completa y guarda ${amount}.`],
    "session-finisher": [`Finish ${amount} in full.`, `Completa ${amount} por entero.`],
    "time-on-ball": [
      `Log ${amount} in completed drills.`,
      `Acumula ${amount} en ejercicios completados.`,
    ],
    explorer: [
      `Complete ${target} different ${target === 1 ? "drill" : "drills"}.`,
      `Completa ${target} ${target === 1 ? "ejercicio diferente" : "ejercicios diferentes"}.`,
    ],
    "both-feet": [
      `Complete ${amount} designed for your weaker foot.`,
      `Completa ${amount} para el pie menos hábil.`,
    ],
    focused: [
      `Complete ${amount} matching your session's saved focus.`,
      `Completa ${amount} del enfoque guardado de tu sesión.`,
    ],
    benchmark: [
      `Save ${amount}; one per test type and day counts.`,
      `Guarda ${amount}; cuenta una por tipo y día.`,
    ],
    "personal-best": [
      `Beat a comparable assessment best ${target} ${target === 1 ? "time" : "times"}.`,
      `Mejora una marca comparable ${target} ${target === 1 ? "vez" : "veces"}.`,
    ],
    "film-student": [
      `Review ${amount} and save a takeaway for each.`,
      `Revisa ${amount} y guarda una conclusión por vídeo.`,
    ],
    "reflective-player": [
      `Save ${amount} from fully completed sessions.`,
      `Guarda ${amount} de sesiones completadas por entero.`,
    ],
    "first-connection": [
      "Successfully follow a real player.",
      "Sigue a un jugador real.",
    ],
    "training-partner": [
      "Finish a full session and confirm you trained with a friend.",
      "Completa una sesión y confirma que entrenaste con un amigo.",
    ],
  };
  const requirement = requirements[track.id];
  if (requirement) return requirement[locale === "es" ? 1 : 0];
  return locale === "es"
    ? `Completa ${target} ${target === 1 ? "ejercicio válido" : "ejercicios válidos"} para «${trackTitle(track, locale)}».`
    : `Complete ${target} qualifying ${target === 1 ? "drill" : "drills"} for “${trackTitle(track, locale)}”.`;
}
