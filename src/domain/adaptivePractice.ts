import { allowed, type AppData, type Drill } from "./model";
import {
  assessmentProtocols,
  skillAssessmentHistory,
  type AssessmentSkill,
} from "./assessments";
import { profileForToday, trainingPlanToday, weeklyReview } from "./training";
import { adaptDrill } from "./planning";
// Editorial practice links. Results never imply mastery or justify more workload.
const candidates: Partial<Record<AssessmentSkill, readonly string[]>> = {
  passing: ["wall", "partner", "push", "gate-pass"],
  dribbling: ["gates", "turn", "inside-cut", "outside-cut"],
  physical: ["toe-taps", "sole", "inside"],
};
export function adaptivePractice(data: AppData, catalog: Drill[], now = new Date()) {
  const recent = Object.keys(candidates)
    .flatMap((key) => {
      const skill = key as AssessmentSkill;
      const history = skillAssessmentHistory(data.assessments ?? [], skill).filter(
        (t) => {
          const age = now.getTime() - Date.parse(t.date);
          return age >= 0 && age <= 30 * 86400000;
        },
      );
      const latest = history.at(-1);
      return latest ? [{ skill, latest, previous: history.at(-2) }] : [];
    })
    .sort((a, b) => Date.parse(b.latest.date) - Date.parse(a.latest.date));
  const profile = profileForToday(data, now);
  const planned = new Set(trainingPlanToday(data, catalog, now));
  const review = weeklyReview(data, now);
  return recent
    .map(({ skill, latest, previous }) => ({
      id: latest.id,
      skill,
      title: assessmentProtocols[skill].title,
      date: latest.date,
      value: latest.value,
      previous: previous?.value ?? null,
      unit: assessmentProtocols[skill].measure,
      minutes: review.minutes,
      drills: (candidates[skill] ?? [])
        .flatMap((id) => {
          const drill = catalog.find((d) => d.id === id);
          return drill && allowed(drill, profile)
            ? [{ ...adaptDrill(drill, data.history), planned: planned.has(id) }]
            : [];
        })
        .sort((a, b) => Number(a.planned) - Number(b.planned))
        .slice(0, 2),
    }))
    .filter((option) => option.drills.length)
    .slice(0, 1);
}
