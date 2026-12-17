import test from "node:test";
import assert from "node:assert/strict";
import {
  flowSteps,
  flowStepsForDraft,
  adjacentFlowStepIndex,
  secondaryActionForStep,
  isFlowStepReady,
  autoAdvanceSteps,
  patchFlowDraft,
  trainingSetupForLocation,
  finishOnboardingDraft,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import { helpAreaIds, supportedGoalForPriority } from "../src/domain/trainingNeeds";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";

const ready: FlowDraft = {
  ageBand: "adult",
  position: "Midfielder",
  goal: "Passing",
  experience: "Some experience",
  gear: [],
  space: "Small space",
  days: ["Tue"],
  minutes: 15,
  answers: {
    helpAreas: ["passing", "first-touch"],
    priority: "passing",
    obstacles: ["pass-off-target"],
    playstyle: "Kevin De Bruyne",
    positionDetail: "CM",
    trainingLocation: "Backyard / small space",
  },
};

test("setup builds and previews the real plan before the final acknowledgements", () => {
  assert.deepEqual(flowSteps, [
    "welcome",
    "name",
    "focus",
    "priority",
    "obstacles",
    "position",
    "playstyle",
    "experience",
    "trainingLocation",
    "equipment",
    "days",
    "identity",
    "measurements",
    "makingPlan",
    "plan",
    "account",
    "beforeStart",
  ]);
  assert.deepEqual(autoAdvanceSteps, [
    "position",
    "experience",
    "trainingLocation",
    "identity",
  ]);
  for (const step of flowSteps) assert.equal(secondaryActionForStep(step), null);
});

test("the opening name step accepts blank and keeps training choices unanswered", () => {
  assert.equal(flowSteps[1], "name");
  assert.equal(flowSteps[2], "focus");
  assert.equal(flowSteps.filter((step) => step === "name").length, 1);
  assert.equal(isFlowStepReady({}, "name"), true);
  assert.equal(autoAdvanceSteps.includes("name"), false);
  const named = patchFlowDraft({}, { answers: { name: "Alex" } });
  assert.equal(named.answers?.name, "Alex");
  assert.equal(named.answers?.helpAreas, undefined);
  assert.equal(named.ageBand, undefined);
  assert.equal(isFlowStepReady(named, "focus"), false);
  assert.equal(isFlowStepReady(named, "identity"), false);
});

test("one help choice skips only priority in both directions, including unsure", () => {
  for (const area of helpAreaIds) {
    const draft = patchFlowDraft(
      { ageBand: "adult" },
      { answers: { helpAreas: [area] } },
    );
    const route = flowStepsForDraft(draft);
    assert.equal(draft.answers?.priority, area);
    assert.equal(draft.goal, supportedGoalForPriority(area));
    assert.equal(isFlowStepReady(draft, "focus"), true);
    assert.equal(isFlowStepReady(draft, "priority"), true);
    assert.equal(isFlowStepReady(draft, "obstacles"), false);
    assert.equal(route.includes("priority"), false);
    assert.equal(route.includes("obstacles"), true);
    assert.equal(route.length, flowSteps.length - 1);
    for (let active = 0; active < route.length - 1; active++) {
      const from = flowSteps.indexOf(route[active]);
      const to = flowSteps.indexOf(route[active + 1]);
      assert.equal(adjacentFlowStepIndex(from, draft, 1), to);
      assert.equal(
        adjacentFlowStepIndex(to, draft, -1),
        route[active] === "makingPlan" ? from - 1 : from,
      );
    }
    assert.equal(adjacentFlowStepIndex(0, draft, -1), 0);
    assert.equal(
      adjacentFlowStepIndex(flowSteps.length - 1, draft, 1),
      flowSteps.length - 1,
    );
  }
});

test("adding another help choice restores the explicit priority question without selecting it", () => {
  const single = patchFlowDraft(
    { ageBand: "adult" },
    { answers: { helpAreas: ["passing"] } },
  );
  const withObstacle = patchFlowDraft(single, {
    answers: { obstacles: ["pass-rushed"] },
  });
  const multiple = patchFlowDraft(withObstacle, {
    answers: { helpAreas: ["passing", "first-touch"] },
  });
  assert.equal(multiple.answers?.priority, undefined);
  assert.equal(multiple.answers?.obstacles, undefined);
  assert.equal(multiple.goal, undefined);
  assert.equal(isFlowStepReady(multiple, "priority"), false);
  assert.deepEqual(flowStepsForDraft(multiple), flowSteps);
  assert.equal(
    adjacentFlowStepIndex(flowSteps.indexOf("focus"), multiple, 1),
    flowSteps.indexOf("priority"),
  );
  assert.equal(
    adjacentFlowStepIndex(flowSteps.indexOf("obstacles"), multiple, -1),
    flowSteps.indexOf("priority"),
  );
  assert.deepEqual(withObstacle.answers?.obstacles, ["pass-rushed"]);
});

test("a single chosen focus completes with the same plan as an explicit matching priority", () => {
  const single = patchFlowDraft(
    { ...ready, answers: { ...ready.answers, name: "Sam", helpAreas: [] } },
    { answers: { helpAreas: ["passing"] } },
  );
  const selected = patchFlowDraft(single, { answers: { obstacles: ["pass-rushed"] } });
  const complete = finishOnboardingDraft(initialData(), selected, drills)!;
  const explicit = finishOnboardingDraft(
    initialData(),
    { ...ready, answers: { ...ready.answers, obstacles: ["pass-rushed"] } },
    drills,
  )!;
  assert.ok(complete);
  assert.deepEqual(complete.profile, explicit.profile);
  assert.deepEqual(complete.plan, explicit.plan);
  assert.equal(complete.onboardingAnswers?.name, "Sam");
  assert.equal(complete.onboardingAnswers?.priority, "passing");
  assert.deepEqual(complete.onboardingAnswers?.helpAreas, ["passing"]);
});

test("fresh setup never preselects required choices and the schedule requires both parts", () => {
  for (const step of flowSteps) {
    assert.equal(
      isFlowStepReady({}, step),
      ["welcome", "name", "measurements"].includes(step),
      step,
    );
    assert.equal(isFlowStepReady(ready, step), step !== "account", step);
  }
  assert.equal(isFlowStepReady({ gear: [] }, "equipment"), false);
  assert.equal(isFlowStepReady({ space: "Small space" }, "equipment"), false);
  assert.equal(isFlowStepReady({ gear: [], space: "Small space" }, "equipment"), false);
  assert.equal(
    isFlowStepReady(
      {
        gear: [],
        space: "Small space",
        answers: { trainingLocation: "Backyard / small space" },
      },
      "equipment",
    ),
    true,
  );
  assert.equal(
    isFlowStepReady(
      { gear: [], space: "Open space", answers: { trainingLocation: "Indoor / garage" } },
      "equipment",
    ),
    false,
  );
  assert.equal(isFlowStepReady({ days: ["Tue"] }, "days"), false);
  assert.equal(isFlowStepReady({ minutes: 15 }, "days"), false);
  assert.equal(isFlowStepReady({ days: [], minutes: 15 }, "days"), false);
  assert.equal(isFlowStepReady({ days: ["Tue"], minutes: 15 }, "days"), true);
  assert.equal(autoAdvanceSteps.includes("equipment"), false);
  assert.equal(autoAdvanceSteps.includes("trainingLocation"), true);
  assert.equal(autoAdvanceSteps.includes("days"), false);
  assert.equal(autoAdvanceSteps.includes("identity"), true);
  assert.equal(autoAdvanceSteps.includes("name"), false);
  assert.equal(isFlowStepReady({ answers: { name: "Alex" } }, "identity"), false);
});

test("location and equipment are separate questions and Back retains explicit setup", () => {
  const locationIndex = flowSteps.indexOf("trainingLocation");
  const equipmentIndex = flowSteps.indexOf("equipment");
  assert.equal(equipmentIndex, locationIndex + 1);
  assert.equal(adjacentFlowStepIndex(locationIndex, {}, 1), equipmentIndex);
  assert.equal(adjacentFlowStepIndex(equipmentIndex, {}, -1), locationIndex);
  assert.equal(isFlowStepReady({ space: "Small space" }, "trainingLocation"), false);
  assert.equal(
    isFlowStepReady(
      { answers: { trainingLocation: "Park or field" } },
      "trainingLocation",
    ),
    false,
  );
  assert.equal(
    isFlowStepReady(
      { space: "Open space", answers: { trainingLocation: "Indoor / garage" } },
      "trainingLocation",
    ),
    false,
  );
  const location = patchFlowDraft({}, trainingSetupForLocation("Park or field")!);
  assert.equal(isFlowStepReady(location, "trainingLocation"), true);
  assert.equal(location.gear, undefined, "location does not answer the gear question");
  assert.equal(isFlowStepReady(location, "equipment"), false);
  for (const gear of [[], ["wall"], ["markers", "partner"]]) {
    const equipped = patchFlowDraft(location, { gear });
    assert.equal(isFlowStepReady(equipped, "equipment"), true);
    const revised = patchFlowDraft(
      equipped,
      trainingSetupForLocation("Indoor / garage", equipped.gear)!,
    );
    assert.equal(revised.answers?.trainingLocation, "Indoor / garage");
    assert.deepEqual(revised.gear, gear);
    assert.equal(isFlowStepReady(revised, "equipment"), true);
    assert.deepEqual(equipped.gear, gear);
    assert.equal(equipped.answers?.trainingLocation, "Park or field");
  }
});
