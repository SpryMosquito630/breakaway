import type { AppData, Drill } from "../domain/model";
import { trainingPlanToday } from "../domain/training";
import {
  assessmentProtocols,
  isAssessmentSkill,
  validAssessmentValue,
} from "../domain/assessments";

/** Purpose-built allowlist: no journal, names, measurements, clips or freeform notes. */
export function savedCoachContext(data: AppData, catalog: Drill[], now = new Date()) {
  const date = (value: string) =>
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}T/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value) <= now;
  return {
    currentPlan: trainingPlanToday(data, catalog, now)
      .slice(0, 8)
      .map((id) => ({ id })),
    sessionHistory: data.history
      .filter(
        (row) =>
          date(row.date) &&
          Number.isFinite(row.seconds) &&
          row.seconds > 0 &&
          row.seconds <= 86400 &&
          Number.isInteger(row.done) &&
          row.done >= 0 &&
          Number.isInteger(row.total) &&
          row.total >= row.done &&
          row.total <= 1000 &&
          typeof row.completed === "boolean",
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
      .slice(-8)
      .map(({ date, seconds, done, total, completed }) => ({
        date: date.slice(0, 10),
        seconds,
        done,
        total,
        completed,
      })),
    selfReportedTests: (data.assessments ?? [])
      .filter(
        (row) =>
          date(row.date) &&
          row.protocolVersion === 1 &&
          isAssessmentSkill(row.skill) &&
          validAssessmentValue(row.skill, row.value),
      )
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
      .slice(-12)
      .map(({ date, skill, value }) => ({
        date: date.slice(0, 10),
        skill,
        value,
        title: assessmentProtocols[skill].title,
        measure: assessmentProtocols[skill].measure,
      })),
  };
}

/** Prompts are local suggestions; selecting one only fills the composer. */
export function coachQuestionSuggestions(data: AppData, catalog: Drill[]) {
  const saved = savedCoachContext(data, catalog);
  return [
    saved.currentPlan.length
      ? "How should I approach my current plan?"
      : `Where should I start with ${data.profile.goal.toLowerCase()}?`,
    saved.sessionHistory.length
      ? "Help me review my saved practice sessions."
      : "How can I build a consistent practice routine?",
    saved.selfReportedTests.length
      ? "What do my self-reported tests show?"
      : "How should I record a baseline test?",
  ];
}

export function coachDrillFollowup(ids: string[], catalog: Drill[]) {
  const drill = ids.map((id) => catalog.find((row) => row.id === id)).find(Boolean);
  return drill ? `What should I focus on during ${drill.name}?` : null;
}
