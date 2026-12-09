import type { AppData } from "../domain/model";
import { trainingAdaptation, weeklyReview } from "../domain/training";
import type { Locale } from "./catalog";

const reviewCopyEs = {
  "Your review starts after your first logged practice.":
    "Tu resumen empieza después de la primera práctica registrada.",
  "Two or more sessions felt challenging. Try a shorter session and keep the pace comfortable.":
    "Dos o más sesiones te resultaron exigentes. Prueba una sesión más corta y mantén un ritmo cómodo.",
  "Keep the next session manageable. Missed days do not need to be made up.":
    "Haz que la próxima sesión sea llevadera. No hace falta recuperar los días perdidos.",
  "You completed two Easy sessions. Eligible drill stages can progress; your weekly time stays the same.":
    "Completaste dos sesiones con esfuerzo Fácil. Las etapas de los ejercicios aptos pueden avanzar; tu tiempo semanal se mantiene.",
  "Keep your current routine and review how the next sessions feel.":
    "Mantén tu rutina actual y revisa cómo te sientes en las próximas sesiones.",
} as const;
export function presentWeeklyReview(data: AppData, locale: Locale, now = new Date()) {
  const review = weeklyReview(data, now);
  return {
    ...review,
    message:
      locale === "es"
        ? (reviewCopyEs[review.message as keyof typeof reviewCopyEs] ?? review.message)
        : review.message,
  };
}
const adaptationCopyEs = {
  "Your active session keeps its saved setup and timing.":
    "Tu sesión activa conserva su preparación y tiempos guardados.",
  "Low energy keeps today at 10 minutes or less.":
    "Con poca energía, hoy se mantiene un máximo de 10 minutos.",
  "Today’s drills use the equipment and space selected here.":
    "Los ejercicios de hoy usan el material y espacio que has seleccionado aquí.",
  "Your usual time stays the same. Drill choices use your focus, position and available setup.":
    "Tu duración habitual se mantiene. Los ejercicios se eligen según tu objetivo, posición y preparación disponible.",
} as const;
/** Only inspect the domain's authored explanation, never persisted names or comments. */
export function presentTrainingAdaptation(
  data: AppData,
  locale: Locale,
  now = new Date(),
) {
  const original = trainingAdaptation(data, now);
  if (locale !== "es") return original;
  const review = weeklyReview(data, now);
  const shorter = `Two saved recaps felt challenging; try ${review.minutes} minutes. Apply the shorter time below.`;
  const fragments = [...Object.keys(adaptationCopyEs), shorter].sort(
    (a, b) => b.length - a.length,
  );
  let remainder = original;
  const translated: string[] = [];
  while (remainder) {
    const fragment = fragments.find(
      (value) => remainder === value || remainder.startsWith(value + " "),
    );
    if (!fragment) return original;
    translated.push(
      fragment === shorter
        ? `Dos resúmenes guardados indicaron un esfuerzo exigente; prueba ${review.minutes} minutos. Aplica abajo la duración más corta.`
        : adaptationCopyEs[fragment as keyof typeof adaptationCopyEs],
    );
    remainder = remainder.slice(fragment.length).trimStart();
  }
  return translated.join(" ");
}
