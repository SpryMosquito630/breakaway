import type { AppData } from "../domain/model";
import type { DiagnosticEvent } from "./domain";
/** Called only after a normal training save commits. Restore/load/reset must rebase silently. */
export function trainingDiagnosticEvents(
  before: AppData,
  after: AppData,
): DiagnosticEvent[] {
  const events: DiagnosticEvent[] = [];
  if (!before.onboarded && after.onboarded) events.push("setup.completed");
  if (after.active && after.active.id !== before.active?.id)
    events.push("practice.started");
  const sessionIds = new Set(before.history.map((h) => h.id));
  for (const session of after.history)
    if (!sessionIds.has(session.id) && session.seconds > 0) {
      events.push(session.completed ? "practice.completed" : "practice.ended_early");
      sessionIds.add(session.id);
    }
  const testIds = new Set((before.assessments ?? []).map((t) => t.id));
  for (const result of after.assessments ?? [])
    if (!testIds.has(result.id)) {
      events.push("assessment.saved");
      testIds.add(result.id);
    }
  if (after.planCustomized && JSON.stringify(before.plan) !== JSON.stringify(after.plan))
    events.push("plan.saved");
  return events;
}
