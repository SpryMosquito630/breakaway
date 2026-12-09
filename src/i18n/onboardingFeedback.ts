import type { OnboardingFeedback } from "../domain/onboardingFeedback";
import type { Locale } from "./catalog";
const feedback = {
  club: [
    "Club football is real football",
    "Keep your individual practice alongside your club sessions.",
    "El fútbol de club cuenta",
    "Mantén la práctica individual junto a tus sesiones de club.",
  ],
  lineup: [
    "Starting spots are earned midweek",
    "A repeatable week starts with the sessions you can actually keep.",
    "El puesto se trabaja entre semana",
    "Una semana repetible empieza por las sesiones que puedes mantener.",
  ],
  routine: [
    "Consistent beats intense",
    "Sessions you enjoy are the ones you repeat. Make room for them in your week.",
    "La constancia suma",
    "Las sesiones que disfrutas son las que repites. Hazles sitio en tu semana.",
  ],
  ball: [
    "A ball is enough to start",
    "Your plan uses ball-only drills that fit your space.",
    "Un balón basta para empezar",
    "Tu plan usa ejercicios solo con balón adecuados a tu espacio.",
  ],
  "four-days": [
    "Four days, serious rhythm",
    "Your week has four practice days. You can adjust them any time.",
    "Cuatro días para crear ritmo",
    "Tu semana tiene cuatro días de práctica. Puedes cambiarlos cuando quieras.",
  ],
} as const;
export function presentOnboardingFeedback(
  message: OnboardingFeedback,
  locale: Locale,
): OnboardingFeedback {
  if (locale !== "es" || !Object.prototype.hasOwnProperty.call(feedback, message.id))
    return message;
  const [title, body, titleEs, bodyEs] = feedback[message.id as keyof typeof feedback];
  return {
    ...message,
    title: message.title === title ? titleEs : message.title,
    body: message.body === body ? bodyEs : message.body,
  };
}
