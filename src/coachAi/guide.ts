import type { Locale } from "../i18n/catalog";
import { analysisCoachText, analysisCoachFormat } from "../i18n/analysisCoachCopy";
import { goalLabel } from "../i18n/domainLabels";
import { presentDrill } from "../i18n/presentDrill";
import type { AppData, Drill } from "../domain/model";
import { assessmentProtocols } from "../domain/assessments";
export function trainingContext(data: AppData, catalog: Drill[]) {
  return {
    position: data.profile.position ?? "Still exploring",
    goal: data.profile.goal,
    plan: data.plan.slice(0, 20).map((id) => {
      const d = catalog.find((d) => d.id === id);
      return { id, name: d?.name ?? id, cue: d?.cue ?? "" };
    }),
    sessionHistory: data.history
      .slice(-8)
      .map(({ date, seconds, done, total, completed }) => ({
        date,
        seconds,
        done,
        total,
        completed,
      })),
    selfReportedTests: (data.assessments ?? [])
      .slice(-12)
      .map(({ date, skill, value }) => ({
        date,
        skill,
        value,
        measure: assessmentProtocols[skill].measure,
      })),
    allowedDrillIds: catalog.slice(0, 100).map((d) => d.id),
  };
}
/** Generate a new fixed local reply in the selected language; existing replies stay verbatim. */
export function localGuide(
  message: string,
  data: AppData,
  catalog: Drill[],
  locale: Locale = "en",
) {
  const query = message.toLowerCase();
  if (/test|score|assess|progress|session|history|complete|week/.test(query)) {
    const count = data.history.filter((h) => h.completed).length;
    return analysisCoachFormat(
      "You have {0} completed saved sessions across {1} saved sessions. Your training goal is {2}. Completion records describe practice activity, not measured skill improvement.",
      locale,
      count,
      data.history.length,
      goalLabel(data.profile.goal, locale),
    );
  }
  const plan = data.plan
    .map((id) => catalog.find((d) => d.id === id))
    .filter((d): d is Drill => Boolean(d))
    .map((drill) => presentDrill(drill, locale));
  return plan.length
    ? analysisCoachFormat(
        "Your {0} plan includes {1}. Start with {2}: {3} Your planned session is {4} minutes. Use the drill instructions and stop if you feel pain.",
        locale,
        goalLabel(data.profile.goal, locale),
        plan
          .slice(0, 4)
          .map((d) => d.name)
          .join(", "),
        plan[0].name,
        plan[0].cue,
        data.profile.minutes,
      )
    : analysisCoachText(
        "Your plan has no available drills. Open the drill library to choose a practice drill. I can summarize your plan and saved sessions.",
        locale,
      );
}
