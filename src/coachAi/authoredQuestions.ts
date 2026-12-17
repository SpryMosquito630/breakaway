import { goals, type AppData, type Drill } from "../domain/model";
import { goalLabel } from "../i18n/domainLabels";
import { presentDrill } from "../i18n/presentDrill";
import {
  analysisCoachFormat,
  analysisCoachSpanish,
  analysisCoachText,
  type AnalysisCoachKey,
} from "../i18n/analysisCoachCopy";
import type { Locale } from "../i18n/catalog";
import { coachPresentation } from "../i18n/coachPresentation";

const fixedQuestions = [
  "How should I approach my current plan?",
  "Help me review my saved practice sessions.",
  "How can I build a consistent practice routine?",
] as const satisfies ReadonlyArray<AnalysisCoachKey>;

/** Authored suggestion presentation only; unrelated questions remain verbatim. */
export function presentCoachQuestion(
  question: string,
  data: AppData,
  locale: Locale,
): string {
  const start = `Where should I start with ${data.profile.goal.toLowerCase()}?`;
  if (question === start)
    return analysisCoachFormat(
      "Where should I start with {0}?",
      locale,
      goalLabel(data.profile.goal, locale).toLowerCase(),
    );
  return fixedQuestions.includes(question as (typeof fixedQuestions)[number])
    ? analysisCoachText(question as AnalysisCoachKey, locale)
    : question;
}

export function presentCoachDrillQuestion(drill: Drill, locale: Locale): string {
  return analysisCoachFormat(
    "What should I focus on during {0}?",
    locale,
    presentDrill(drill, locale).name,
  );
}

/** Internal rules only: recognize complete authored prompts, never rewrite stored or sent text.
 * Keeping the English semantic form lets both locales use the same plan/test/focus rules.
 * No loose Spanish keywords or arbitrary substring translation is applied to user questions.
 */
export function canonicalOfflineQuestion(question: string, catalog: Drill[]): string {
  for (const starter of [
    "Improve my first touch",
    "Help with today’s training",
    "Prepare for match day",
  ] as const)
    if (question === coachPresentation(starter, "es")) return starter;
  for (const authored of fixedQuestions)
    if (question === authored || question === analysisCoachSpanish[authored])
      // “practice sessions” is an explicit saved-history prompt, not a drill request.
      return authored === "Help me review my saved practice sessions."
        ? "my sessions"
        : authored;
  for (const goal of goals) {
    const spanish = analysisCoachFormat(
      "Where should I start with {0}?",
      "es",
      goalLabel(goal, "es").toLowerCase(),
    );
    if (question === spanish) return `Where should I start with ${goal.toLowerCase()}?`;
  }
  for (const drill of catalog)
    if (question === presentCoachDrillQuestion(drill, "es"))
      return presentCoachDrillQuestion(drill, "en");
  return question;
}
