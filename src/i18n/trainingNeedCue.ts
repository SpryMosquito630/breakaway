import type { Drill } from "../domain/model";
import { sanitizeTrainingNeeds, supportedGoalForPriority } from "../domain/trainingNeeds";
import type { Locale } from "./catalog";

// Authored applicability, not a diagnosis. Shared skill labels alone are insufficient:
// keeper distribution is Passing, and some footwork drills never move the ball.
const closeControl = [
  "sole",
  "inside",
  "v-pull",
  "foundation-stop",
  "shield-turn",
  "protect-live-possession",
];
const receiving = [
  "receive-across",
  "partner-first",
  "receive-drop-cushion",
  "receive-thigh-settle",
  "receive-moving-gate",
  "receive-wall-turn-away",
  "receive-bounce-ground",
  "receive-chest-settle",
];
const passing = [
  "wall",
  "partner",
  "push",
  "pass-brake",
  "pass-angle",
  "gate-pass",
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
];
const moves = [
  "turn",
  "l-turn",
  "inside-out",
  "outside-cut",
  "inside-cut",
  "step-over",
  "dribble-cruyff",
  "dribble-body-feint",
  "dribble-double-touch",
  "dribble-mirror-exit",
  "dribble-two-gate-duel",
  "dribble-retreat-reattack",
];
const finishing = [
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
];
const weakerFoot = [
  "weak",
  "weak-roll",
  "weak-v",
  "weak-cut",
  "weak-juggle-catch",
  "weak-release-support",
];
const defensiveMovement = [
  "defend-jockey",
  "defend-close-set",
  "defend-recover-inside",
  "defend-curve-screen",
  "defend-deny-turn",
  "defend-press-or-drop",
];
const quickness = [
  "quick-step-set",
  "quick-ball-step",
  "quick-mirror-line",
  "quick-three-gate-react",
  "quick-brake-return",
  "quick-return-read",
  "quick-break-follow",
];
const stamina = [
  "stamina-touch-interval",
  "stamina-carry-return",
  "stamina-wall-triangle",
  "stamina-figure-eight",
  "stamina-support-arc",
  "stamina-movement-loop",
];

type Cue = { drills: readonly string[]; en: string; es: string };
const cues: Record<string, Cue> = {
  "ball-runs-away": {
    drills: closeControl,
    en: "If the ball escapes, soften the next contact before continuing.",
    es: "Si el balón se escapa, suaviza el siguiente contacto antes de continuar.",
  },
  "look-down": {
    drills: closeControl,
    en: "Once the ball is settled, glance ahead between touches.",
    es: "Con el balón controlado, mira al frente entre toques.",
  },
  "lose-under-pressure": {
    drills: ["shield-turn", "protect-live-possession"],
    en: "Keep the ball on the foot farther from the imagined or shadowing defender.",
    es: "Mantén el balón en el pie más alejado del defensor imaginario o que te sigue.",
  },
  "touch-too-far": {
    drills: receiving,
    en: "Give with the arriving ball rather than pushing through it.",
    es: "Amortigua la llegada del balón en vez de empujarlo.",
  },
  "ball-under-feet": {
    drills: [
      "receive-across",
      "partner-first",
      "receive-moving-gate",
      "receive-wall-turn-away",
    ],
    en: "Let the first touch clear your standing foot before the next action.",
    es: "Deja que el primer toque supere el pie de apoyo antes de la siguiente acción.",
  },
  "touch-wrong-direction": {
    drills: [
      "receive-across",
      "partner-first",
      "receive-moving-gate",
      "receive-wall-turn-away",
    ],
    en: "Check the receiving space before the ball reaches you.",
    es: "Comprueba el espacio de recepción antes de que llegue el balón.",
  },
  "pass-off-target": {
    drills: passing,
    en: "Notice which side the pass misses; adjust the next contact toward your intended lane.",
    es: "Observa hacia qué lado falla el pase; ajusta el siguiente contacto hacia la línea prevista.",
  },
  "pass-wrong-weight": {
    drills: passing,
    en: "Check whether the pass arrives at a controllable pace; adjust the next contact.",
    es: "Comprueba si el pase llega a una velocidad controlable; ajusta el siguiente contacto.",
  },
  "pass-rushed": {
    drills: passing,
    en: "Choose the passing lane early so your feet are ready at contact.",
    es: "Elige pronto la línea de pase para colocar los pies antes del contacto.",
  },
  "move-predictable": {
    drills: [
      "step-over",
      "dribble-body-feint",
      "dribble-mirror-exit",
      "dribble-two-gate-duel",
    ],
    en: "Let your shoulder movement suggest the opposite side before the exit.",
    es: "Amaga con los hombros hacia el lado contrario antes de salir.",
  },
  "lose-during-move": {
    drills: moves,
    en: "If control slips during the move, reset before trying the exit again.",
    es: "Si pierdes el control durante el regate, reinicia antes de intentar la salida.",
  },
  "cannot-get-past": {
    drills: moves,
    en: "Follow your exit touch with your body instead of leaving the ball behind.",
    es: "Acompaña el toque de salida con el cuerpo sin dejar el balón atrás.",
  },
  "shot-off-target": {
    drills: finishing,
    en: "Check your body stays balanced over the ball at the strike.",
    es: "Comprueba que mantienes el equilibrio sobre el balón al golpear.",
  },
  "shot-weak": {
    drills: finishing,
    en: "Keep the striking ankle firm for clean contact rather than swinging harder.",
    es: "Mantén firme el tobillo al golpear para un contacto limpio, sin buscar más fuerza.",
  },
  "shot-rushed": {
    drills: finishing,
    en: "Find the target early and prepare your standing foot before the strike.",
    es: "Localiza pronto el objetivo y coloca el pie de apoyo antes de golpear.",
  },
  "avoid-weaker-foot": {
    drills: weakerFoot,
    en: "Notice any switch to your stronger foot; reset on the weaker side.",
    es: "Si cambias al pie más hábil, reinicia con el menos hábil.",
  },
  "weak-touch": {
    drills: weakerFoot,
    en: "Use a softer contact if your weaker-foot touch runs away.",
    es: "Suaviza el contacto si el toque con el pie menos hábil se aleja.",
  },
  "weak-pass": {
    drills: ["weak-release-support"],
    en: "Set your standing foot toward the receiver before the weaker-foot pass.",
    es: "Orienta el pie de apoyo hacia el receptor antes de pasar con el menos hábil.",
  },
  "beaten-one-on-one": {
    drills: defensiveMovement,
    en: "Keep your feet uncrossed so you can adjust to either side.",
    es: "Evita cruzar los pies para poder ajustar hacia cualquier lado.",
  },
  "commit-too-early": {
    drills: defensiveMovement,
    en: "Set your balance at a safe gap; avoid reaching a foot toward the ball.",
    es: "Fija el equilibrio a una distancia segura; evita estirar el pie hacia el balón.",
  },
  "lose-player": {
    drills: ["defend-deny-turn", "defend-recover-inside"],
    en: "Adjust your angle so you can keep both the ball and attacker in view.",
    es: "Ajusta el ángulo para mantener a la vista el balón y al atacante.",
  },
  "slow-first-steps": {
    drills: quickness,
    en: "Start from balance with a short first step, keeping the prescribed pace.",
    es: "Empieza en equilibrio con un primer paso corto, al ritmo indicado.",
  },
  "slow-change-direction": {
    drills: [
      "quick-step-set",
      "quick-mirror-line",
      "quick-three-gate-react",
      "quick-brake-return",
      "quick-break-follow",
    ],
    en: "Shorten your approach steps before turning, then move from balance.",
    es: "Acorta los pasos antes de girar y vuelve a moverte en equilibrio.",
  },
  "slow-with-ball": {
    drills: ["quick-return-read"],
    en: "Prepare your feet before the return arrives instead of chasing the touch.",
    es: "Coloca los pies antes de que llegue la devolución, sin perseguir el toque.",
  },
  "tire-early": {
    drills: stamina,
    en: "Check you can still speak comfortably; ease off or rest sooner if needed.",
    es: "Comprueba que puedes hablar con comodidad; baja el ritmo o descansa antes si hace falta.",
  },
  "cannot-repeat-runs": {
    drills: stamina,
    en: "Take the full planned rest, or longer, before the next work round.",
    es: "Descansa todo el intervalo previsto, o más, antes de la siguiente ronda.",
  },
  "technique-fades": {
    drills: [
      "stamina-touch-interval",
      "stamina-carry-return",
      "stamina-wall-triangle",
      "stamina-figure-eight",
      "stamina-support-arc",
    ],
    en: "If touches become loose, stop and rest rather than chasing the count.",
    es: "Si pierdes precisión en los toques, para y descansa sin perseguir la cuenta.",
  },
  "lose-ball": {
    drills: closeControl,
    en: "Reset your balance whenever a touch takes the ball out of reach.",
    es: "Recupera el equilibrio si un toque deja el balón fuera de tu alcance.",
  },
  "rushed-on-ball": {
    drills: [...closeControl, ...receiving],
    en: "Set your feet before the next contact; reset if the ball gets away.",
    es: "Coloca los pies antes del siguiente contacto; reinicia si el balón se aleja.",
  },
  "unsure-what-to-practice": {
    drills: closeControl,
    en: "Use the reset between touch sequences to check your balance.",
    es: "Aprovecha el reinicio entre secuencias de toques para comprobar el equilibrio.",
  },
};

/** One relevant local reflection cue, in the questionnaire's stable choice order. */
export function trainingNeedCue(
  answers: Record<string, unknown> | undefined,
  drill: Pick<Drill, "id" | "skill">,
  locale: Locale,
): string | null {
  const needs = sanitizeTrainingNeeds(answers ?? {});
  if (supportedGoalForPriority(needs.priority) !== drill.skill) return null;
  for (const obstacle of needs.obstacles ?? []) {
    const cue = cues[obstacle];
    if (cue?.drills.includes(drill.id))
      return locale === "es" ? `Fíjate: ${cue.es}` : `Watch for: ${cue.en}`;
  }
  return null;
}
