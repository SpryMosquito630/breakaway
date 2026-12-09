import test from "node:test";
import assert from "node:assert/strict";
import {
  helpAreaIds,
  obstaclesForPriority,
  sanitizeTrainingNeeds,
  supportedGoalForPriority,
  toggleExclusiveChoice,
} from "../src/domain/trainingNeeds";
import {
  patchFlowDraft,
  sanitizeOnboardingAnswers,
  isFlowStepReady,
  finishOnboardingDraft,
  hasEligiblePriorityDrill,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import { initialData, makeSession } from "../src/domain/model";
import { restoreAppData } from "../src/domain/storage";
import { drills } from "../src/data/drills";
import { buildTrainingPayload } from "../src/connected/sync";
import { helpAreaLabel, obstacleLabel } from "../src/i18n/trainingNeeds";

test("unsure is exclusive in both directions and individual choices toggle", () => {
  assert.deepEqual(toggleExclusiveChoice(["passing", "first-touch"], "not-sure"), [
    "not-sure",
  ]);
  assert.deepEqual(toggleExclusiveChoice(["not-sure"], "passing"), ["passing"]);
  assert.deepEqual(toggleExclusiveChoice(["passing"], "passing"), []);
  assert.deepEqual(toggleExclusiveChoice(["passing"], "first-touch"), [
    "passing",
    "first-touch",
  ]);
});

test("restoration allowlists selections, priority membership and tailored obstacles", () => {
  assert.deepEqual(
    sanitizeTrainingNeeds({
      helpAreas: ["passing", "passing", "first-touch", "invented"],
      priority: "passing",
      obstacles: ["pass-rushed", "touch-too-far", "pass-rushed", "invented"],
    }),
    {
      helpAreas: ["first-touch", "passing"],
      priority: "passing",
      obstacles: ["pass-rushed"],
    },
  );
  assert.deepEqual(
    sanitizeTrainingNeeds({
      helpAreas: ["passing"],
      priority: "finishing",
      obstacles: ["shot-rushed"],
    }),
    { helpAreas: ["passing"] },
  );
  assert.deepEqual(
    sanitizeTrainingNeeds({
      helpAreas: ["passing", "not-sure"],
      priority: "not-sure",
      obstacles: ["lose-ball", "not-sure"],
    }),
    { helpAreas: ["not-sure"], priority: "not-sure", obstacles: ["not-sure"] },
  );
  assert.deepEqual(
    sanitizeOnboardingAnswers({ name: "Keep me", helpAreas: "bad", priority: "passing" }),
    { name: "Keep me" },
  );
});

test("Back edits keep a valid priority and clear incompatible downstream choices", () => {
  let draft: FlowDraft = {};
  draft = patchFlowDraft(draft, { answers: { helpAreas: ["passing", "first-touch"] } });
  assert.equal(isFlowStepReady(draft, "focus"), true);
  assert.equal(isFlowStepReady(draft, "priority"), false);
  draft = patchFlowDraft(draft, { answers: { priority: "passing" } });
  assert.equal(draft.goal, "Passing");
  assert.equal(isFlowStepReady(draft, "priority"), true);
  assert.equal(isFlowStepReady(draft, "obstacles"), false);
  draft = patchFlowDraft(draft, { answers: { obstacles: ["pass-off-target"] } });
  assert.equal(isFlowStepReady(draft, "obstacles"), true);
  draft = patchFlowDraft(draft, { answers: { helpAreas: ["passing"] } });
  assert.deepEqual(draft.answers?.obstacles, ["pass-off-target"]);
  draft = patchFlowDraft(draft, { answers: { helpAreas: ["first-touch"] } });
  assert.equal(draft.answers?.priority, "first-touch");
  assert.equal(draft.answers?.obstacles, undefined);
  assert.equal(draft.goal, "Ball control");
  draft = patchFlowDraft(draft, { answers: { priority: "first-touch" } });
  assert.equal(draft.goal, "Ball control");
  assert.equal(isFlowStepReady(draft, "obstacles"), false);
});

test("every priority has specific readable choices and maps to its real curriculum", () => {
  for (const priority of helpAreaIds) {
    const choices = obstaclesForPriority(priority);
    assert.equal(choices.length, 4);
    assert.equal(choices.at(-1), "not-sure");
    for (const locale of ["en", "es"] as const) {
      assert.notEqual(helpAreaLabel(priority, locale), priority);
      for (const id of choices) assert.notEqual(obstacleLabel(id, locale), id);
    }
  }
  assert.equal(supportedGoalForPriority("passing"), "Passing");
  assert.equal(supportedGoalForPriority("first-touch"), "Ball control");
  assert.equal(supportedGoalForPriority("ball-close"), "Ball control");
  assert.equal(supportedGoalForPriority("beating-defender"), "Dribbling");
  assert.equal(supportedGoalForPriority("weaker-foot"), "Weaker foot");
  assert.equal(supportedGoalForPriority("finishing"), "Finishing");
  assert.equal(supportedGoalForPriority("defending"), "Defending");
  assert.equal(supportedGoalForPriority("quickness"), "Quickness");
  assert.equal(supportedGoalForPriority("stamina"), "Stamina");
  assert.equal(supportedGoalForPriority("not-sure"), "Ball control");
});

test("requested focus cannot silently become unrelated drills when setup is unsuitable", () => {
  const finishing = {
    ...drills[0],
    id: "real-finishing",
    skill: "Finishing",
    space: "Open space",
    gear: ["markers"],
  };
  const draft: FlowDraft = {
    ageBand: "adult",
    position: "Forward",
    experience: "New to training",
    days: ["Tue"],
    minutes: 15,
    gear: [],
    space: "Small space",
    goal: "Ball control",
    answers: {
      helpAreas: ["finishing"],
      priority: "finishing",
      obstacles: ["shot-rushed"],
      trainingLocation: "Backyard / small space",
    },
  };
  const catalog = [...drills.filter((drill) => drill.skill !== "Finishing"), finishing];
  assert.equal(hasEligiblePriorityDrill(draft, catalog), false);
  assert.equal(isFlowStepReady(draft, "equipment", catalog), false);
  assert.equal(finishOnboardingDraft(initialData(), draft, catalog), null);
  const ready = patchFlowDraft(draft, {
    space: "Open space",
    gear: ["markers"],
    answers: { trainingLocation: "Park or field" },
  });
  assert.equal(hasEligiblePriorityDrill(ready, catalog), true);
  assert.equal(isFlowStepReady(ready, "equipment", catalog), true);
  const complete = finishOnboardingDraft(initialData(), ready, catalog)!;
  assert.equal(complete.profile.goal, "Finishing");
  assert.equal(complete.plan[0], finishing.id);
});

test("supported priority drives real drills, restores locally and stays out of connected data", () => {
  const draft = patchFlowDraft(
    {
      ageBand: "adult",
      position: "Midfielder",
      experience: "Some experience",
      days: ["Tue"],
      minutes: 15,
      gear: [],
      space: "Small space",
      answers: { helpAreas: ["passing"], priority: "passing" },
    },
    { goal: "Passing", answers: { obstacles: ["pass-rushed"] } },
  );
  const completed = finishOnboardingDraft(initialData(), draft, drills)!;
  assert.equal(completed.profile.goal, "Passing");
  assert.ok(
    completed.plan.some(
      (id) => drills.find((drill) => drill.id === id)?.skill === "Passing",
    ),
  );
  assert.deepEqual(
    restoreAppData(JSON.stringify(completed), drills).onboardingAnswers,
    draft.answers,
  );
  const connected = JSON.stringify(buildTrainingPayload(completed));
  for (const privateKey of ["helpAreas", "priority", "obstacles", "pass-rushed"])
    assert.equal(connected.includes(privateKey), false);

  const existing = initialData();
  existing.onboarded = true;
  existing.profile = { ...completed.profile };
  existing.history = [
    {
      id: "past",
      date: "2026-11-20",
      seconds: 60,
      done: 1,
      skipped: 0,
      total: 1,
      completed: true,
    },
  ];
  existing.benchmarks = [{ id: "test", date: "2026-11-20", count: 15 }];
  existing.assessments = [];
  existing.active = makeSession([drills[0].id], 15, 123, drills);
  existing.plan = [drills[2].id];
  existing.planCustomized = true;
  const replayed = finishOnboardingDraft(existing, draft, drills, true)!;
  assert.deepEqual(replayed.history, existing.history);
  assert.deepEqual(replayed.benchmarks, existing.benchmarks);
  assert.deepEqual(replayed.assessments, existing.assessments);
  assert.deepEqual(replayed.active, existing.active);
  assert.deepEqual(replayed.plan, existing.plan);
});
