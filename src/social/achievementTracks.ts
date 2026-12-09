import type { AppData } from "../domain/model";
import type { AchievementKind } from "./achievements";

export type AchievementTrackDefinition = {
  id: string;
  titleEn: string;
  titleEs: string;
  descriptionEn: string;
  descriptionEs: string;
  targets: readonly number[];
  unitEn: string;
  unitEs: string;
  category: "consistency" | "practice" | "growth" | "community" | "position";
  artKind?: AchievementKind;
  legacyKind?: AchievementKind;
  drillIds?: readonly string[];
};
export type AchievementTrackLevel = {
  id: string;
  level: number;
  target: number;
  earnedAt: string | null;
};
export type AchievementTrack = AchievementTrackDefinition & {
  level: number;
  totalLevels: number;
  current: AchievementTrackLevel | null;
  next: AchievementTrackLevel | null;
  levels: readonly AchievementTrackLevel[];
  value: number;
  progress: number;
  complete: boolean;
  archived: boolean;
  oneTime: boolean;
};
const usual = [1, 5, 15, 30, 60, 100];
function track(
  id: string,
  titleEn: string,
  titleEs: string,
  descriptionEn: string,
  descriptionEs: string,
  targets: readonly number[],
  unitEn: string,
  unitEs: string,
  category: AchievementTrackDefinition["category"],
  extra: Partial<AchievementTrackDefinition> = {},
): AchievementTrackDefinition {
  return {
    id,
    titleEn,
    titleEs,
    descriptionEn,
    descriptionEs,
    targets,
    unitEn,
    unitEs,
    category,
    ...extra,
  };
}
export const sharedAchievementTracks: readonly AchievementTrackDefinition[] = [
  track(
    "showing-up",
    "Showing Up",
    "Constancia",
    "Distinct days with saved completed practice.",
    "Días distintos con práctica completada y guardada.",
    [1, 3, 7, 14, 30, 60],
    "days",
    "días",
    "consistency",
    { artKind: "days", legacyKind: "days" },
  ),
  track(
    "on-a-roll",
    "On a Roll",
    "En racha",
    "Your longest run of scheduled training days. Rest days preserve the run.",
    "Tu mejor racha de días de entrenamiento programados. Los descansos conservan la racha.",
    [2, 3, 5, 10, 20, 30],
    "days",
    "días",
    "consistency",
  ),
  track(
    "plan-keeper",
    "Plan Keeper",
    "Plan cumplido",
    "Complete a full session on every day in your saved weekly plan.",
    "Completa una sesión entera cada día de tu plan semanal guardado.",
    [1, 2, 4, 8, 12, 24],
    "weeks",
    "semanas",
    "consistency",
  ),
  track(
    "long-game",
    "Long Game",
    "A largo plazo",
    "Distinct calendar weeks with a fully completed session.",
    "Semanas distintas con una sesión completada por entero.",
    [2, 4, 8, 16, 26, 52],
    "weeks",
    "semanas",
    "consistency",
  ),
  track(
    "drill-finisher",
    "Drill Finisher",
    "Ejercicios completados",
    "Saved completed timed drills. Repeated practice counts.",
    "Ejercicios cronometrados completados y guardados. Las repeticiones cuentan.",
    [1, 10, 25, 50, 100, 250],
    "drills",
    "ejercicios",
    "practice",
    { artKind: "drills", legacyKind: "drills" },
  ),
  track(
    "session-finisher",
    "Session Finisher",
    "Sesiones completadas",
    "Fully completed sessions. Ending early does not count.",
    "Sesiones completadas por entero. Terminar antes no cuenta.",
    usual,
    "sessions",
    "sesiones",
    "practice",
  ),
  track(
    "time-on-ball",
    "Time on the Ball",
    "Tiempo con el balón",
    "Active time in saved completed drills, excluding pauses.",
    "Tiempo activo en ejercicios completados y guardados, sin pausas.",
    [5, 30, 60, 180, 600, 1200],
    "minutes",
    "minutos",
    "practice",
    { artKind: "minutes", legacyKind: "minutes" },
  ),
  track(
    "explorer",
    "Explorer",
    "Explorador",
    "Different completed drills.",
    "Ejercicios diferentes completados.",
    [1, 3, 5, 10, 15, 25],
    "drills",
    "ejercicios",
    "practice",
    { artKind: "variety", legacyKind: "variety" },
  ),
  track(
    "both-feet",
    "Both Feet",
    "Ambos pies",
    "Completed drills explicitly designed for weaker-foot practice.",
    "Ejercicios completados diseñados expresamente para el pie menos hábil.",
    usual,
    "drills",
    "ejercicios",
    "practice",
  ),
  track(
    "focused",
    "Focused",
    "Con enfoque",
    "Completed drills matching the training focus saved when your session began.",
    "Ejercicios completados del enfoque guardado al empezar tu sesión.",
    usual,
    "drills",
    "ejercicios",
    "practice",
  ),
  track(
    "benchmark",
    "Benchmark",
    "Punto de referencia",
    "Valid saved protocol assessments, at most one per assessment type per day.",
    "Pruebas válidas guardadas: como máximo una por tipo de prueba y día.",
    [1, 3, 6, 12, 24, 40],
    "assessments",
    "pruebas",
    "growth",
  ),
  track(
    "personal-best",
    "Personal Best",
    "Mejor marca",
    "Improve a previous comparable assessment best. The first result is a baseline; at most one improvement per type per day.",
    "Mejora una marca anterior de la misma prueba. El primer resultado sirve de referencia; como máximo una mejora por tipo y día.",
    [1, 3, 5, 10, 20, 30],
    "personal bests",
    "mejores marcas",
    "growth",
  ),
  track(
    "film-student",
    "Film Student",
    "Estudiante de vídeo",
    "Distinct saved clips reviewed with a saved takeaway. Opening a clip does not count.",
    "Vídeos guardados distintos revisados con una conclusión guardada. Abrirlos no cuenta.",
    [1, 3, 5, 10, 20, 40],
    "clips",
    "vídeos",
    "growth",
  ),
  track(
    "reflective-player",
    "Reflective Player",
    "Jugador reflexivo",
    "A saved reflection linked to a fully completed session, once per session.",
    "Una reflexión guardada de una sesión completada por entero; una por sesión.",
    [1, 3, 10, 20, 40, 75],
    "reflections",
    "reflexiones",
    "growth",
  ),
  track(
    "first-connection",
    "First Connection",
    "Primera conexión",
    "Successfully follow a real player. Practice profiles do not count.",
    "Sigue a un jugador real. Los perfiles de práctica no cuentan.",
    [1],
    "connection",
    "conexión",
    "community",
  ),
  track(
    "training-partner",
    "Training Partner",
    "Compañero de entrenamiento",
    "After a fully completed session, confirm that you trained with a friend.",
    "Tras completar una sesión por entero, confirma que entrenaste con un amigo.",
    [1],
    "session",
    "sesión",
    "community",
  ),
];

/** Reviewed catalog ID classifications. Custom names/substring matches never imply a role activity. */
const rolePractice = {
  "safe-hands": [
    "Safe Hands",
    "Manos seguras",
    [
      "keeper-lateral-set-catch",
      "keeper-one-bounce-track",
      "keeper-ground-collect",
      "keeper-throw-reset",
    ],
  ],
  "keeper-footwork": [
    "Keeper Footwork",
    "Pasos de portero",
    ["keeper-lateral-set-catch", "keeper-support-angle", "keeper-backpass-exit"],
  ],
  distribution: [
    "Distribution",
    "Distribución",
    ["keeper-support-angle", "keeper-backpass-exit", "keeper-throw-reset"],
  ],
  "shot-stopping": [
    "Shot-Stopping",
    "Paradas",
    ["keeper-lateral-set-catch", "keeper-one-bounce-track", "keeper-ground-collect"],
  ],
  "one-on-one-defending": [
    "One-on-One Defending",
    "Defensa uno contra uno",
    ["defend-jockey", "defend-close-set", "defend-deny-turn", "defend-press-or-drop"],
  ],
  "reading-play": [
    "Reading the Play",
    "Lectura del juego",
    [
      "defend-screen-gate",
      "defend-read-intercept",
      "defend-intercept-release",
      "defend-press-or-drop",
    ],
  ],
  "defensive-footwork": [
    "Defensive Footwork",
    "Pasos defensivos",
    ["defend-jockey", "defend-close-set", "defend-recover-inside", "defend-deny-turn"],
  ],
  "playing-out": [
    "Playing Out",
    "Salida de balón",
    [
      "pass-brake",
      "pass-driven-ground",
      "pass-support-triangle",
      "pass-carry-release",
      "defend-intercept-release",
    ],
  ],
  "recovery-movement": [
    "Recovery Movement",
    "Movimientos de recuperación",
    ["defend-jockey", "defend-recover-inside", "quick-brake-return"],
  ],
  delivery: [
    "Delivery",
    "Centros y pases atrás",
    ["pass-ground-cutback", "pass-lead-runner", "pass-overlap"],
  ],
  "winning-it-back": [
    "Winning It Back",
    "Recuperación",
    [
      "defend-read-intercept",
      "defend-intercept-release",
      "defend-screen-gate",
      "defend-press-or-drop",
    ],
  ],
  "first-touch": [
    "First Touch",
    "Primer toque",
    [
      "wall",
      "partner-first",
      "receive-across",
      "wall-open",
      "receive-drop-cushion",
      "receive-thigh-settle",
      "receive-moving-gate",
      "receive-bounce-ground",
      "receive-chest-settle",
      "pass-let-run-return",
    ],
  ],
  passing: [
    "Passing",
    "Pases",
    [
      "wall",
      "partner",
      "push",
      "gate-pass",
      "pass-angle",
      "pass-brake",
      "wall-open",
      "pass-wall-one-touch",
      "pass-give-go",
      "pass-overlap",
      "pass-wall-switch-target",
      "pass-disguised-gates",
      "pass-driven-ground",
      "pass-lead-runner",
      "pass-outside-release",
      "pass-sole-layoff",
      "pass-support-triangle",
      "pass-carry-release",
      "pass-ground-cutback",
      "pass-let-run-return",
      "pass-reverse-angle",
    ],
  ],
  "turning-away": [
    "Turning Away",
    "Giros de salida",
    ["turn", "l-turn", "shield-turn", "receive-wall-turn-away", "dribble-cruyff"],
  ],
  turning: [
    "Turning",
    "Giros",
    [
      "turn",
      "l-turn",
      "inside-cut",
      "outside-cut",
      "weak-v",
      "receive-wall-turn-away",
      "dribble-cruyff",
    ],
  ],
  "ball-carrying": [
    "Ball Carrying",
    "Conducción",
    [
      "gates",
      "carry-scan",
      "dribble-pace-zones",
      "pass-carry-release",
      "stamina-carry-return",
    ],
  ],
  "creating-chances": [
    "Creating Chances",
    "Creación de ocasiones",
    [
      "pass-disguised-gates",
      "pass-lead-runner",
      "pass-reverse-angle",
      "pass-ground-cutback",
      "pass-give-go",
      "finish-combination-run",
    ],
  ],
  "beating-player": [
    "Beating a Player",
    "Superar al rival",
    [
      "step-over",
      "inside-out",
      "dribble-body-feint",
      "dribble-double-touch",
      "dribble-mirror-exit",
      "dribble-two-gate-duel",
      "dribble-retreat-reattack",
    ],
  ],
  finishing: [
    "Finishing",
    "Remate",
    [
      "finish-set-place",
      "finish-touch-wall",
      "finish-low-laces",
      "finish-first-time-ground",
      "finish-arrive-cutback",
      "finish-back-goal-turn",
      "finish-combination-run",
      "finish-carry-cut-in",
      "finish-shot-feint",
      "finish-low-bounce",
      "finish-called-target",
      "finish-diagonal-arrival",
    ],
  ],
  "close-control": [
    "Close Control",
    "Control cercano",
    [
      "sole",
      "inside",
      "toe-taps",
      "foundation-stop",
      "inside-out",
      "gates",
      "dribble-double-touch",
      "protect-live-possession",
    ],
  ],
  "one-on-one-moves": [
    "One-on-One Moves",
    "Movimientos uno contra uno",
    [
      "step-over",
      "inside-out",
      "dribble-body-feint",
      "dribble-double-touch",
      "dribble-mirror-exit",
      "dribble-two-gate-duel",
      "dribble-retreat-reattack",
    ],
  ],
  "attacking-movement": [
    "Attacking Movement",
    "Movimiento ofensivo",
    [
      "finish-arrive-cutback",
      "finish-combination-run",
      "finish-diagonal-arrival",
      "pass-give-go",
      "pass-lead-runner",
    ],
  ],
  "two-foot-finishing": [
    "Two-Foot Finishing",
    "Remate con ambos pies",
    ["finish-set-place"],
  ],
} as const;
const roleRequirements: Record<keyof typeof rolePractice, readonly [string, string]> = {
  "safe-hands": [
    "Complete goalkeeper handling drills: move into line and catch, track one bounce, collect ground balls, or catch and send.",
    "Completa ejercicios de portero: colócate y atrapa, sigue un bote, recoge balones rasos o atrapa y envía.",
  ],
  "keeper-footwork": [
    "Complete goalkeeper move-and-catch, back-pass support-angle, or back-pass exit drills.",
    "Completa ejercicios de portero de desplazamiento y recepción, apoyo para el pase atrás o salida tras el pase atrás.",
  ],
  distribution: [
    "Complete goalkeeper support-angle, back-pass exit, or catch-and-send drills.",
    "Completa ejercicios de portero de ángulos de apoyo, salida tras el pase atrás o recepción y envío.",
  ],
  "shot-stopping": [
    "Complete move-and-catch, one-bounce tracking, or ground-collection drills to practice movements used for saves.",
    "Completa ejercicios de desplazamiento y recepción, seguimiento de un bote o recogida de balones rasos para practicar movimientos de parada.",
  ],
  "one-on-one-defending": [
    "Complete jockey-and-recover, close-down-and-set, deny-the-turn, or press-or-drop drills.",
    "Completa ejercicios de pasos defensivos y recuperación, acercamiento y postura, impedir el giro o decidir entre presionar y replegar.",
  ],
  "reading-play": [
    "Complete drills that rehearse screening a pass, reading an interception, finding an outlet, or deciding when to press or drop.",
    "Completa ejercicios de cierre de líneas de pase, lectura de intercepciones, salida tras recuperar o decisión entre presionar y replegar.",
  ],
  "defensive-footwork": [
    "Complete jockeying, closing-down, recovery-to-the-inside, or deny-the-turn drills.",
    "Completa ejercicios de pasos defensivos, acercamiento al atacante, recuperación de la línea interior o impedir el giro.",
  ],
  "playing-out": [
    "Complete pass-and-brake, driven-ground passing, support-triangle, carry-and-release, or intercept-and-release drills.",
    "Completa ejercicios de pase y frenada, pase raso firme, triángulo de apoyo, conducción y pase o intercepción y salida.",
  ],
  "recovery-movement": [
    "Complete jockey-and-recover, recover-to-the-inside, or brake-and-return drills.",
    "Completa ejercicios de pasos defensivos y recuperación, recuperación de la línea interior o frenada y regreso.",
  ],
  delivery: [
    "Complete ground-cutback, pass-to-a-runner, or overlap-and-release drills.",
    "Completa ejercicios de pase atrás raso, pase por delante del corredor o desdoblamiento y pase por fuera.",
  ],
  "winning-it-back": [
    "Complete pass-screening, read-and-intercept, intercept-and-release, or press-or-drop drills.",
    "Completa ejercicios de cierre de líneas de pase, lectura e intercepción, intercepción y salida o decisión entre presionar y replegar.",
  ],
  "first-touch": [
    "Complete wall or partner receptions, controls across your body, moving receptions, or drop, bounce, thigh and chest control drills.",
    "Completa recepciones de pared o compañero, controles cruzando el cuerpo, recepciones en movimiento o controles de balones soltados, con bote, de muslo o de pecho.",
  ],
  passing: [
    "Complete passing drills such as wall or partner passes, gate passes, support triangles, give-and-go moves, or passes into a runner's path.",
    "Completa ejercicios de pase, como pases de pared o con compañero, entre marcas, triángulos de apoyo, paredes en movimiento o pases al corredor.",
  ],
  "turning-away": [
    "Complete pull-back turns, L-turns, shield-and-turn moves, wall-reception escape turns, or Cruyff turns.",
    "Completa giros con arrastre, giros en L, protección y giro, giros de salida tras recibir de pared o giros de Cruyff.",
  ],
  turning: [
    "Complete pull-back, L, Cruyff or reception turns, inside or outside cuts, or weaker-foot V-pulls.",
    "Completa giros con arrastre, en L, de Cruyff o tras recibir, recortes con interior o exterior, o arrastres en V con el pie menos hábil.",
  ],
  "ball-carrying": [
    "Complete gate dribbling, carry-and-scan, pace-change carrying, carry-and-release, or carry-and-return intervals.",
    "Completa conducción entre puertas, conducción y mirada al frente, cambios de ritmo, conducción y pase o intervalos de conducción y regreso.",
  ],
  "creating-chances": [
    "Complete disguised passes, passes to a runner, reverse-angle passes, ground cutbacks, give-and-go moves, or combination-and-finish drills.",
    "Completa pases disimulados, pases al corredor, devoluciones al ángulo contrario, pases atrás rasos, paredes en movimiento o combinaciones y remate.",
  ],
  "beating-player": [
    "Complete step-overs, inside-out moves, body feints, double touches, mirror exits, two-gate duels, or retreat-and-reattack drills.",
    "Completa bicicletas, movimientos interior-exterior, amagos de cuerpo, dobles toques, salidas ante un bloqueador, duelos de dos puertas o retrocesos y nuevo ataque.",
  ],
  finishing: [
    "Complete finishing drills such as placed or laces finishes, first-time shots, cutback arrivals, turn-and-finish moves, or combination finishes.",
    "Completa ejercicios de remate, como remates colocados o de empeine, al primer toque, tras pase atrás, después de girar o tras combinar.",
  ],
  "close-control": [
    "Complete sole rolls, inside touches, toe taps, controlled stops, inside-out moves, gate dribbling, double touches, or ball-protection drills.",
    "Completa arrastres de planta, toques de interior, toques sobre el balón, paradas controladas, movimientos interior-exterior, conducción entre puertas, dobles toques o protección del balón.",
  ],
  "one-on-one-moves": [
    "Complete step-overs, inside-out moves, body feints, double touches, mirror exits, two-gate duels, or retreat-and-reattack drills.",
    "Completa bicicletas, movimientos interior-exterior, amagos de cuerpo, dobles toques, salidas ante un bloqueador, duelos de dos puertas o retrocesos y nuevo ataque.",
  ],
  "attacking-movement": [
    "Complete cutback-arrival, combination-and-run, diagonal-arrival, give-and-go, or pass-to-a-runner drills.",
    "Completa llegadas al pase atrás, combinaciones con carrera, llegadas diagonales, paredes en movimiento o pases por delante del corredor.",
  ],
  "two-foot-finishing": [
    "Complete Set and place a finish at the Build stage, alternating your finishing foot after each collection.",
    "Completa Prepara y coloca el remate en la etapa Progresión, alternando el pie de remate después de recoger cada balón.",
  ],
};
export const positionAchievementTracks: readonly AchievementTrackDefinition[] =
  Object.entries(rolePractice).map(([id, [en, es, drillIds]]) =>
    track(
      `role-${id}`,
      en,
      es,
      roleRequirements[id as keyof typeof rolePractice][0],
      roleRequirements[id as keyof typeof rolePractice][1],
      usual,
      "drills",
      "ejercicios",
      "position",
      { drillIds },
    ),
  );
export type AchievementRole =
  | "goalkeeper"
  | "centre-back"
  | "fullback"
  | "defensive-midfielder"
  | "central-midfielder"
  | "attacking-midfielder"
  | "winger"
  | "striker";
const roleTracks: Record<AchievementRole, readonly string[]> = {
  goalkeeper: ["safe-hands", "keeper-footwork", "distribution", "shot-stopping"],
  "centre-back": [
    "one-on-one-defending",
    "reading-play",
    "defensive-footwork",
    "playing-out",
  ],
  fullback: ["one-on-one-defending", "recovery-movement", "delivery", "playing-out"],
  "defensive-midfielder": ["winning-it-back", "first-touch", "passing", "turning-away"],
  "central-midfielder": ["passing", "first-touch", "turning", "ball-carrying"],
  "attacking-midfielder": [
    "first-touch",
    "creating-chances",
    "beating-player",
    "finishing",
  ],
  winger: ["close-control", "one-on-one-moves", "delivery", "finishing"],
  striker: ["finishing", "first-touch", "attacking-movement", "two-foot-finishing"],
};
export function achievementRole(data: AppData): AchievementRole {
  let detail = data.onboardingAnswers?.positionDetail ?? data.achievementPositionDetail;
  const compatible: Record<string, string> = {
    GK: "Goalkeeper",
    CB: "Defender",
    LB: "Defender",
    RB: "Defender",
    LWB: "Defender",
    RWB: "Defender",
    DM: "Midfielder",
    CM: "Midfielder",
    AM: "Midfielder",
    LM: "Midfielder",
    RM: "Midfielder",
    LW: "Forward",
    RW: "Forward",
    ST: "Forward",
    Exploring: "Still exploring",
  };
  if (data.profile.position && detail && compatible[detail] !== data.profile.position)
    detail = undefined;
  if (detail === "GK") return "goalkeeper";
  if (detail === "CB") return "centre-back";
  if (["LB", "RB", "LWB", "RWB"].includes(detail ?? "")) return "fullback";
  if (detail === "DM") return "defensive-midfielder";
  if (detail === "CM") return "central-midfielder";
  if (detail === "AM") return "attacking-midfielder";
  if (["LW", "RW", "LM", "RM"].includes(detail ?? "")) return "winger";
  if (detail === "ST") return "striker";
  return data.profile.position === "Goalkeeper"
    ? "goalkeeper"
    : data.profile.position === "Defender"
      ? "centre-back"
      : data.profile.position === "Forward"
        ? "striker"
        : "central-midfielder";
}
export function activePositionTrackIds(data: AppData): string[] {
  return roleTracks[achievementRole(data)].map((id) => `role-${id}`);
}
export const allAchievementTracks = [
  ...sharedAchievementTracks,
  ...positionAchievementTracks,
];
