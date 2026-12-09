import { plural, formatNumber, type Locale } from "./catalog";
/** Placeholder contracts are shared across both catalogs. Values are presentation only. */
export const templates = {
  "count.drills.one": { en: "{count} drill", es: "{count} ejercicio" },
  "count.drills.other": { en: "{count} drills", es: "{count} ejercicios" },
  "count.sessions.one": { en: "{count} session", es: "{count} sesión" },
  "count.sessions.other": { en: "{count} sessions", es: "{count} sesiones" },
  "count.minutes.one": { en: "{count} minute", es: "{count} minuto" },
  "count.minutes.other": { en: "{count} minutes", es: "{count} minutos" },
  "offline.allDrills": {
    en: "All built-in drills ({count})",
    es: "Todos los ejercicios incluidos ({count})",
  },
  "photo.source": { en: "Photo source · {author}", es: "Fuente de la foto · {author}" },
  "practice.drill": {
    en: "Drill {index} of {total}",
    es: "Ejercicio {index} de {total}",
  },
  "practice.stage": { en: "Stage {stage}", es: "Nivel {stage}" },
  "practice.start": { en: "Start drill · {time}", es: "Iniciar ejercicio · {time}" },
  "practice.startLabel": {
    en: "Start {name}, {time} practice block",
    es: "Iniciar {name}, bloque de práctica de {time}",
  },
  "practice.next": {
    en: "Next drill, {name}. Open setup.",
    es: "Siguiente ejercicio, {name}. Abrir preparación.",
  },
  "practice.upNext": {
    en: "Up next · Drill {index} of {total}",
    es: "A continuación · Ejercicio {index} de {total}",
  },
  "practice.progress": {
    en: "Session progress {percent} percent",
    es: "Progreso de la sesión: {percent} por ciento",
  },
  "practice.summary": {
    en: "{time} practiced · {done}/{total} drills completed",
    es: "{time} de práctica · {done}/{total} ejercicios completados",
  },
  "home.next": { en: "Next session · {date}", es: "Próxima sesión · {date}" },
  "home.active": {
    en: "{time} · drill {index}/{total}",
    es: "{time} · ejercicio {index}/{total}",
  },
  "calendar.progress": {
    en: "Edit weekly schedule. {count} of {target} sessions complete this week. {description}",
    es: "Editar horario semanal. {count} de {target} sesiones completadas esta semana. {description}",
  },
  "library.filters": { en: "Filters, {count} active", es: "Filtros, {count} activos" },
  "library.replace": {
    en: "Choose a replacement for {name}.",
    es: "Elige un sustituto para {name}.",
  },
  "drill.row": { en: "{action} {name}{video}", es: "{action} {name}{video}" },
  "onboarding.card": {
    en: "Your player card{greeting}",
    es: "Tu tarjeta de jugador{greeting}",
  },
  "onboarding.session": {
    en: "Your first session awaits",
    es: "Tu primera sesión te espera",
  },
  "onboarding.progress": {
    en: "Setup step {index} of {total}",
    es: "Paso de configuración {index} de {total}",
  },
  "onboarding.inspiration": {
    en: "{name}, playstyle inspiration",
    es: "{name}, inspiración de estilo de juego",
  },
  "wheel.choose": {
    en: "{label}, scroll or tap to choose {unit}",
    es: "{label}, desplázate o toca para elegir {unit}",
  },
  "card.overall": {
    en: "Overall test rating {rating}",
    es: "Puntuación general {rating}",
  },
  "card.rating": { en: "test rating {rating}", es: "puntuación {rating}" },
  "card.coverage": { en: "{count}/6 assessed", es: "{count}/6 evaluadas" },
  "library.setup": {
    en: "You need {space}{gear}. Available now?",
    es: "Necesitas {space}{gear}. ¿Lo tienes ahora?",
  },
  "home.program": { en: "{name} · week {week}/4", es: "{name} · semana {week}/4" },
  "home.programTasks": {
    en: "{name} week {week} · repeat this week’s tasks",
    es: "{name}, semana {week} · repite las tareas de esta semana",
  },
  "home.sessionLength": {
    en: "{minutes} minutes per session",
    es: "{minutes} minutos por sesión",
  },
  "drill.swap": { en: "Swap {name}", es: "Cambiar {name}" },
  "drill.view": { en: "View {name}", es: "Ver {name}" },
  "drill.add": { en: "Add {name} to My plan", es: "Añadir {name} a Mi plan" },
  "count.days.one": { en: "{count} day", es: "{count} día" },
  "count.days.other": { en: "{count} days", es: "{count} días" },
  "count.savedResults.one": {
    en: "{count} saved result",
    es: "{count} resultado guardado",
  },
  "count.savedResults.other": {
    en: "{count} saved results",
    es: "{count} resultados guardados",
  },
  "count.practiceDays.one": { en: "{count} practice day", es: "{count} día de práctica" },
  "count.practiceDays.other": {
    en: "{count} practice days",
    es: "{count} días de práctica",
  },
  "count.completedSessions.one": {
    en: "{count} completed session",
    es: "{count} sesión completada",
  },
  "count.completedSessions.other": {
    en: "{count} completed sessions",
    es: "{count} sesiones completadas",
  },
  "count.loggedMinutes.one": {
    en: "{count} minute logged",
    es: "{count} minuto registrado",
  },
  "count.loggedMinutes.other": {
    en: "{count} minutes logged",
    es: "{count} minutos registrados",
  },
  "report.delta": {
    en: "{delta} test-score points since the previous result in this period",
    es: "{delta} puntos de prueba desde el resultado anterior de este periodo",
  },
  "backup.contents": {
    en: "{sessions} sessions · {tests} skill tests · {touches} touch checks · {custom} custom drills",
    es: "Sesiones: {sessions} · Pruebas de habilidad: {tests} · Pruebas de toques: {touches} · Ejercicios propios: {custom}",
  },
  "backup.preview": {
    en: "Preview saved copy {index}",
    es: "Revisar copia guardada {index}",
  },
  "backup.export": {
    en: "Export saved copy {index}",
    es: "Exportar copia guardada {index}",
  },
  "exchange.requested": {
    en: "From {sender} · {minutes} min requested",
    es: "De {sender} · {minutes} min solicitados",
  },
  "training.weeklyGoal": {
    en: "Completed practice days over the last seven days: {count} of {target}. Your target does not add sessions automatically.",
    es: "Días de práctica completados en los últimos siete días: {count} de {target}. El objetivo no añade sesiones automáticamente.",
  },
  "training.reviewMinutes": {
    en: "{minutes} minutes actually practiced. Effort comes from your saved recaps.",
    es: "Minutos practicados: {minutes}. El esfuerzo procede de los resúmenes guardados.",
  },
  "training.tryMinutes": {
    en: "Try {minutes} min today",
    es: "Prueba {minutes} min hoy",
  },
  "training.unavailable": {
    en: "{count} drill(s) need another setup; eligible focus drills fill those places.",
    es: "Ejercicios que necesitan otra preparación: {count}. Se sustituyen por ejercicios compatibles de tu objetivo.",
  },
  "training.stage": { en: " · stage {stage}/3", es: " · nivel {stage}/3" },
  "training.moveTraining": {
    en: "Move {day} training",
    es: "Mover entrenamiento del {day}",
  },
  "training.moveSession": { en: "Move {day} session", es: "Mover sesión del {day}" },
  "training.moveHere": { en: "Move here · {day}", es: "Mover aquí · {day}" },
  "playlist.selected": {
    en: "{count} of 8 selected · tap in practice order",
    es: "{count} de 8 elegidos · Toca en el orden de práctica",
  },
  "playlist.timing": {
    en: "Planned {total} · warm-up {warmup} · work up to {work} · rest {rest}{own}. Rest is included in each {duration} drill block.",
    es: "Previsto: {total} · Calentamiento: {warmup} · Trabajo hasta {work} · Descanso: {rest}{own}. Cada bloque de ejercicio de {duration} incluye el descanso.",
  },
  "playlist.ownPacing": { en: " · own pacing {time}", es: " · A tu ritmo: {time}" },
  "playlist.selectedIndex": { en: "Selected {index}", es: "Elegido {index}" },
  "home.rotation": {
    en: "For {day} · rotates each training day",
    es: "Para el {day} · Cambia cada día de entrenamiento",
  },
  "exchange.summary": {
    en: "{sessions} sessions · {tests} tests{drills}",
    es: "Sesiones: {sessions} · Pruebas: {tests}{drills}",
  },
  "exchange.drills": { en: " · {count} drills", es: " · Ejercicios: {count}" },
  "practice.partial.one": {
    en: "{count} partial drill",
    es: "{count} ejercicio parcial",
  },
  "practice.partial.other": {
    en: "{count} partial drills",
    es: "{count} ejercicios parciales",
  },
  "practice.skipped.one": { en: "{count} skipped", es: "{count} omitido" },
  "practice.skipped.other": { en: "{count} skipped", es: "{count} omitidos" },
  "practice.legacySkipped": {
    en: "{count} skipped or finished early.",
    es: "Omitidos o terminados antes: {count}.",
  },
  "media.play": { en: "Play {title}", es: "Reproducir {title}" },
  "media.loadFrom": {
    en: "Loads from {host} when you play · Internet required.",
    es: "Se carga desde {host} al reproducir · Necesita internet.",
  },
} as const;
type TemplateKey = keyof typeof templates;
type Slots<S extends string> = S extends `${string}{${infer K}}${infer Tail}`
  ? K | Slots<Tail>
  : never;
export type TemplateParameters<K extends TemplateKey> = Record<
  Slots<(typeof templates)[K]["en"]>,
  string | number
>;
export function template<K extends TemplateKey>(
  key: K,
  values: TemplateParameters<K>,
  locale: Locale = "en",
): string {
  return templates[key][locale].replace(/\{([^{}]+)\}/g, (_, slot: string) => {
    const value = (values as Record<string, string | number>)[slot];
    if (value === undefined) throw Error(`Missing presentation placeholder: ${slot}`);
    return typeof value === "number" ? formatNumber(value, locale) : value;
  });
}
export function countLabel(
  value: number,
  noun:
    | "drills"
    | "sessions"
    | "minutes"
    | "days"
    | "savedResults"
    | "practiceDays"
    | "completedSessions"
    | "loggedMinutes",
  locale: Locale = "en",
) {
  const form = plural(value, { one: "one", other: "other" }, locale) as "one" | "other";
  return template(`count.${noun}.${form}`, { count: value }, locale);
}
