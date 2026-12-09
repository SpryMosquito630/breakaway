import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import { allowed, initialData, makeSession } from "../src/domain/model";
import { trainingPlanToday } from "../src/domain/training";
import { addCoachDrillToPlan, undoCoachPlanAction } from "../src/coachAi/planAction";

const now = new Date("2026-11-16T12:00:00");
function fixture() {
  const data = { ...initialData(), onboarded: true };
  const plan = trainingPlanToday(data, drills, now);
  const candidate = drills.find((d) => allowed(d, data.profile) && !plan.includes(d.id))!;
  assert.ok(candidate);
  return { data, plan, candidate };
}
test("explicit Coach action adds a real compatible drill, freezes the current plan and deduplicates retries", () => {
  const { data, plan, candidate } = fixture();
  const result = addCoachDrillToPlan(data, drills, candidate.id, now);
  assert.equal(result.status, "added");
  if (result.status !== "added") return;
  assert.deepEqual(result.data.plan, [...plan, candidate.id]);
  assert.equal(result.data.planCustomized, true);
  assert.deepEqual(trainingPlanToday(result.data, drills, now), result.data.plan);
  assert.equal(
    addCoachDrillToPlan(result.data, drills, candidate.id, now).status,
    "already",
  );
  assert.deepEqual(data.plan, []);
  assert.deepEqual(undoCoachPlanAction(result.data, result.undo), data);
});
test("unknown or incompatible drills and active practice cannot be changed by a recommendation", () => {
  const { data, plan, candidate } = fixture();
  assert.equal(addCoachDrillToPlan(data, drills, "invented", now).status, "blocked");
  const incompatible = drills.find((d) => !allowed(d, data.profile))!;
  assert.equal(addCoachDrillToPlan(data, drills, incompatible.id, now).status, "blocked");
  const active = { ...data, active: makeSession(plan, 15, now.getTime(), drills) };
  const blocked = addCoachDrillToPlan(active, drills, candidate.id, now);
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.data, active);
});
test("a saved paused program allows explicit plan edits and preserves its checkpoint", () => {
  const { data, candidate } = fixture();
  const paused = {
    ...data,
    trainingProgram: {
      id: "midfielder-4-week" as const,
      startedAt: now.toISOString(),
      paused: true,
      baseline: { count: 20, recordedAt: now.toISOString() },
    },
  };
  const result = addCoachDrillToPlan(paused, drills, candidate.id, now);
  assert.equal(result.status, "added");
  if (result.status !== "added") return;
  assert.equal(result.data.trainingProgram, paused.trainingProgram);
  assert.deepEqual(undoCoachPlanAction(result.data, result.undo), paused);
});
test("undo is fenced against later changes, a newly active session and another program", () => {
  const { data, candidate } = fixture();
  const result = addCoachDrillToPlan(data, drills, candidate.id, now);
  if (result.status !== "added") return assert.fail("expected an addition");
  assert.equal(
    undoCoachPlanAction({ ...result.data, plan: [candidate.id] }, result.undo),
    null,
  );
  assert.equal(
    undoCoachPlanAction(
      { ...result.data, profile: { ...data.profile, minutes: 20 } },
      result.undo,
    ),
    null,
  );
  assert.equal(
    undoCoachPlanAction(
      {
        ...result.data,
        active: makeSession(result.data.plan, 15, now.getTime(), drills),
      },
      result.undo,
    ),
    null,
  );
  const program = {
    ...data,
    trainingProgram: { id: "midfielder-4-week" as const, startedAt: now.toISOString() },
  };
  const programIds = trainingPlanToday(program, drills, now);
  const extra = drills.find(
    (d) => allowed(d, data.profile) && !programIds.includes(d.id),
  )!;
  assert.ok(extra);
  assert.equal(addCoachDrillToPlan(program, drills, extra.id, now).status, "blocked");
});
