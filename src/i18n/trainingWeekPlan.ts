import type { Locale } from "./catalog";
export function trainingWeekPlanCopy(locale: Locale) {
  return locale === "es"
    ? {
        customize: "Personalizar",
        backToday: "Volver a hoy",
        today: "Hoy",
        upcoming: "Próxima",
        past: "Pasada",
        preview: "Vista previa",
        week: (n: number) => `Semana ${n} de 4`,
        program: (name: string) => `Programa de ${name}`,
        plan: (name?: string) => (name ? `Plan de ${name}` : "Tu plan de entrenamiento"),
        mainWork: "Trabajo principal",
        warmup: "Calentamiento",
        minutes: (n: number) => `${n} min`,
        lessThanMinute: "<1 min",
        drills: (n: number) => `${n} ${n === 1 ? "ejercicio" : "ejercicios"}`,
        rest: "Descanso",
        match: "Día de partido",
        restNote: "No hay entrenamiento programado. La práctica de hoy es opcional.",
        noHistory: "No hay práctica guardada para este día.",
        noResults: "Esta sesión no tiene resultados de ejercicios guardados.",
        previewNote:
          "Vista previa · Los ejercicios pueden cambiar según tu preparación de ese día.",
        startProgram: "Empezar programa de 4 semanas",
        currentPlan: "Plan actual",
        complete: "Programa completado",
        nextProgram: "Elegir siguiente programa",
        optional: "Práctica opcional",
        browseDrills: "Elegir práctica opcional",
        resumeSession: "Continuar sesión guardada",
        logged: "registrados",
        archived: "Ejercicio archivado",
        savedSessions: "Sesiones guardadas",
      }
    : {
        customize: "Customize",
        backToday: "Back to today",
        today: "Today",
        upcoming: "Upcoming",
        past: "Past",
        preview: "Preview",
        week: (n: number) => `Week ${n} of 4`,
        program: (name: string) => `${name} program`,
        plan: (name?: string) => (name ? `${name} plan` : "Your training plan"),
        mainWork: "Main work",
        warmup: "Warm-up",
        minutes: (n: number) => `${n} min`,
        lessThanMinute: "<1 min",
        drills: (n: number) => `${n} ${n === 1 ? "drill" : "drills"}`,
        rest: "Rest day",
        match: "Match day",
        restNote: "No session is scheduled. Today’s practice is optional.",
        noHistory: "No saved practice for this day.",
        noResults: "This session has no saved drill results.",
        previewNote: "Preview · Drills may change with that day’s setup.",
        startProgram: "Start 4-week program",
        currentPlan: "Current plan",
        complete: "Program complete",
        nextProgram: "Choose next program",
        optional: "Optional practice",
        browseDrills: "Choose optional practice",
        resumeSession: "Resume saved session",
        logged: "logged",
        archived: "Archived drill",
        savedSessions: "Saved sessions",
      };
}

export function translatedTrainingPosition(position: string) {
  const names: Record<string, string> = {
    "Right back": "Lateral derecho",
    "Right wing back": "Carrilero derecho",
    "Left wing back": "Carrilero izquierdo",
    "Left back": "Lateral izquierdo",
    "Centre back": "Defensa central",
    Striker: "Delantero centro",
    "Left winger": "Extremo izquierdo",
    "Right winger": "Extremo derecho",
    "Attacking midfielder": "Mediapunta",
    "Left midfielder": "Centrocampista izquierdo",
    "Central midfielder": "Centrocampista central",
    "Right midfielder": "Centrocampista derecho",
    "Defensive midfielder": "Pivote",
    Goalkeeper: "Portero",
    Defender: "Defensa",
    Midfielder: "Centrocampista",
    Forward: "Delantero",
    "Still exploring": "Aún explorando",
    Player: "Jugador",
  };
  return names[position] ?? position;
}

export function trainingHeaderDate(date: Date, locale: Locale) {
  return date.toLocaleDateString(locale, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

/** Compact list labels only; timers and stored practice seconds stay exact. */
export function trainingDrillMinutes(seconds: number, locale: Locale, recorded = false) {
  const copy = trainingWeekPlanCopy(locale);
  const valid = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  if (recorded && valid > 0 && valid < 60) return copy.lessThanMinute;
  return copy.minutes(valid > 0 ? Math.max(1, Math.round(valid / 60)) : 0);
}
