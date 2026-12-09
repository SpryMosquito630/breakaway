import { allowed, type AppData, type Drill } from "../domain/model";
import { profileForToday, trainingPlanToday } from "../domain/training";

export type CoachPlanUndo = {
  plan: string[];
  customized: boolean | undefined;
  expectedRevision: string;
};
type PlanAction =
  | { status: "added"; data: AppData; undo: CoachPlanUndo }
  | { status: "already"; data: AppData }
  | { status: "blocked"; data: AppData; reason: string };

// Local comparison only. Undo must never overwrite a newer manual edit or program.
function revision(data: AppData) {
  return JSON.stringify({
    plan: data.plan,
    customized: data.planCustomized,
    profile: data.profile,
    path: data.trainingPreferences?.pathId,
    program: "trainingProgram" in data ? data.trainingProgram : null,
  });
}

/** Invoked by an explicit tap; a model response alone cannot change the plan. */
export function addCoachDrillToPlan(
  data: AppData,
  catalog: Drill[],
  id: string,
  now = new Date(),
): PlanAction {
  const drill = catalog.find((row) => row.id === id);
  const block = (reason: string): PlanAction => ({ status: "blocked", data, reason });
  if (!drill) return block("This drill is no longer available.");
  if (data.active) return block("Finish your current session before changing the plan.");
  if (!allowed(drill, profileForToday(data, now)))
    return block(
      "This drill needs a different space or equipment. Review My plan first.",
    );
  const ids = trainingPlanToday(data, catalog, now);
  if (ids.includes(id)) return { status: "already", data };
  if (
    "trainingProgram" in data &&
    data.trainingProgram &&
    !data.trainingProgram.paused &&
    !data.planCustomized
  )
    return block(
      "Your program sets these drills. Switch to a custom plan in My plan to edit them.",
    );
  if (ids.length >= 8)
    return block("Your plan already has eight drills. Replace one in My plan.");
  const next: AppData = { ...data, plan: [...ids, id], planCustomized: true };
  return {
    status: "added",
    data: next,
    undo: {
      plan: [...data.plan],
      customized: data.planCustomized,
      expectedRevision: revision(next),
    },
  };
}

export function undoCoachPlanAction(data: AppData, undo: CoachPlanUndo): AppData | null {
  if (data.active || revision(data) !== undo.expectedRevision) return null;
  return { ...data, plan: [...undo.plan], planCustomized: undo.customized };
}
