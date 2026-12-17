import type { AppData, Drill } from "./model";
import { finishOnboardingDraft, type FlowDraft } from "./onboardingFlow";
import { nextScheduledDate } from "./trainingSchedule";
import { projectTrainingDay } from "./trainingWeekPlan";

/** Project the same next session as Training, without saving setup or earning progress. */
export function onboardingPlanPreview(
  data: AppData,
  draft: FlowDraft,
  catalog: Drill[],
  replay = false,
  now = new Date(),
) {
  const planned = finishOnboardingDraft(data, draft, catalog, replay, now);
  if (!planned) return null;
  const date = nextScheduledDate(planned, now);
  return {
    profile: planned.profile,
    date,
    session: date ? projectTrainingDay(planned, catalog, date, now) : null,
  };
}
