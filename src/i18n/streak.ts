import type { Locale } from "./catalog";

const copy = {
  title: ["Streak", "Racha"],
  personal: ["Personal", "Personal"],
  friends: ["Friends", "Amigos"],
  share: ["Share streak", "Compartir racha"],
  shareError: [
    "Your streak couldn't be shared. Try again.",
    "No se pudo compartir tu racha. Inténtalo de nuevo.",
  ],
  extend: ["Extend streak", "Extender racha"],
  train: ["Go to Train", "Ir a Entrenar"],
  done: [
    "Today's practice is saved. Your streak is up to date!",
    "La práctica de hoy está guardada. ¡Tu racha está al día!",
  ],
  rest: [
    "Rest day. Your streak carries on without adding a day.",
    "Día de descanso. Tu racha se conserva sin sumar un día.",
  ],
  start: [
    "Complete and save a timed drill to start your streak.",
    "Completa y guarda un ejercicio cronometrado para empezar tu racha.",
  ],
  practiced: ["Days practiced", "Días de práctica"],
  restDays: ["Rest days", "Días de descanso"],
  restDay: ["Scheduled rest day", "Día de descanso programado"],
  previousMonth: ["Previous month", "Mes anterior"],
  nextMonth: ["Next month", "Mes siguiente"],
  today: ["Today", "Hoy"],
  upcoming: ["Upcoming", "Próximo"],
  friendsTitle: ["Practice alongside other players", "Practica junto a otros jugadores"],
  friendsBody: [
    "Find players in League and keep up with the people you follow.",
    "Encuentra jugadores en Liga y sigue a quienes te interesan.",
  ],
  following: ["View following", "Ver a quién sigues"],
  league: ["Find players in League", "Encontrar jugadores en Liga"],
} satisfies Record<string, readonly [string, string]>;
export function streakCopy(key: keyof typeof copy, locale: Locale) {
  return copy[key][locale === "es" ? 1 : 0];
}
export function streakCountLabel(count: number, locale: Locale) {
  return locale === "es"
    ? `¡${count === 1 ? "día" : "días"} de racha!`
    : `${count === 1 ? "day" : "days"} streak!`;
}
export function streakDeadline(minutes: number, keeping: boolean, locale: Locale) {
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  const time =
    hours > 0 ? `${hours} h${remainder ? ` ${remainder} min` : ""}` : `${remainder} min`;
  return locale === "es"
    ? `Quedan ${time} para ${keeping ? "conservar" : "empezar"} tu racha hoy.`
    : `${time} left to ${keeping ? "keep" : "start"} your streak today.`;
}
export function streakShareMessage(current: number, longest: number, locale: Locale) {
  return locale === "es"
    ? `Mi racha de práctica en Breakaway: ${current} ${current === 1 ? "día" : "días"}. Mejor racha: ${longest}.`
    : `My Breakaway practice streak: ${current} ${current === 1 ? "day" : "days"}. Longest streak: ${longest}.`;
}
