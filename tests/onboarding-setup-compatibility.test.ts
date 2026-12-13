import { normalizePlayerCardStartingStats } from "../src/domain/playerCardRatings";
import assert from "node:assert/strict";
import test from "node:test";
import { drills as baseDrills } from "../src/data/drills";
import {
  ageBands,
  allowed,
  initialData,
  makeSession,
  positions,
  recommendedForPosition,
} from "../src/domain/model";
import {
  equipmentChoices,
  finishOnboardingDraft,
  hasEligiblePriorityDrill,
  isFlowStepReady,
  trainingLocations,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import { planForDate } from "../src/domain/planning";
import { sessionForToday } from "../src/domain/sessionTime";
import { restoreAppData } from "../src/domain/storage";
import {
  combinedCatalog,
  profileForToday,
  trainingPlanToday,
} from "../src/domain/training";
import { programCatalog, programWeekSetup } from "../src/domain/trainingProgram";
import {
  helpAreaIds,
  obstaclesForPriority,
  supportedGoalForPriority,
} from "../src/domain/trainingNeeds";

const drills = combinedCatalog(baseDrills, initialData());

test("every supported priority completes with a real focus plan for every location and equipment combination", () => {
  const now = new Date(2026, 11, 14, 12);
  for (const priority of helpAreaIds)
    for (const location of trainingLocations)
      for (let mask = 0; mask < 8; mask++)
        for (const position of positions)
          for (const ageBand of ageBands)
            for (const experience of ["New to training", "Some experience"]) {
              const gear = equipmentChoices.filter((_, i) => mask & (1 << i));
              const goal = supportedGoalForPriority(priority)!;
              const draft: FlowDraft = {
                ageBand,
                position,
                goal,
                experience,
                days: ["Mon"],
                minutes: 15,
                space: location.space,
                gear,
                answers: {
                  helpAreas: [priority],
                  priority,
                  obstacles: [obstaclesForPriority(priority)[0]],
                  trainingLocation: location.label,
                  heightCm: 170,
                  weightKg: 65,
                },
              };
              const context = JSON.stringify(draft);
              const before = JSON.stringify(draft);
              assert.ok(hasEligiblePriorityDrill(draft, drills), context);
              assert.ok(isFlowStepReady(draft, "equipment", drills), context);
              assert.ok(isFlowStepReady(draft, "plan", drills), context);
              const completed = finishOnboardingDraft(
                initialData(),
                draft,
                drills,
                false,
                now,
              );
              assert.ok(completed, context);
              assert.equal(completed.profile.goal, goal, context);
              assert.equal(completed.profile.ageBand, ageBand, context);
              assert.equal(completed.profile.space, location.space, context);
              assert.deepEqual(completed.profile.gear, gear, context);
              assert.deepEqual(completed.onboardingAnswers, draft.answers, context);
              if (position !== "Still exploring")
                assert.ok(
                  completed.trainingProgram,
                  "keep the four-week position program",
                );
              for (const plan of [
                completed.plan,
                planForDate(drills, completed.profile, [], now, false),
                trainingPlanToday(completed, drills, now),
                ...(completed.trainingProgram
                  ? [0, 1, 2, 3].map((week) =>
                      programWeekSetup(completed, drills, week, now).map(
                        (slot) => slot.id,
                      ),
                    )
                  : []),
              ]) {
                assert.equal(new Set(plan).size, 3, context);
                const entries = plan.map((id) => drills.find((d) => d.id === id)!);
                assert.ok(
                  entries.some((d) => d.skill === goal),
                  context,
                );
                assert.ok(
                  entries.every((d) => allowed(d, completed.profile)),
                  context,
                );
                assert.ok(
                  entries.every((d) => recommendedForPosition(d, completed.profile)),
                  context,
                );
              }
              assert.equal(
                JSON.stringify(draft),
                before,
                "completion preserves the draft",
              );
            }
});

test("position focus substitution preserves explicit program choices, custom plans and frozen sessions", () => {
  const now = new Date(2026, 11, 14, 12);
  const data = initialData();
  data.profile = { ...data.profile, position: "Forward", goal: "Finishing" };
  data.trainingProgram = { id: "forward-4-week", startedAt: now.toISOString() };
  const before = JSON.stringify(data);
  const slots = programWeekSetup(data, drills, 0, now);
  assert.deepEqual(
    slots.map((slot) => slot.id),
    ["sole", "turn", "finish-setup-rehearsal"],
  );
  assert.equal(
    JSON.stringify(data),
    before,
    "projection does not mutate program or profile",
  );
  const authored = drills.find((d) => d.id === "finish-setup-rehearsal")!;
  const presented = programCatalog(data, drills, now).find((d) => d.id === authored.id)!;
  assert.deepEqual(
    presented.steps,
    authored.steps,
    "unrelated weekly rules never override preparation",
  );

  const frozen = makeSession(["sole", "turn", "weak"], 15, now.getTime(), drills);
  const active = { ...data, active: frozen };
  assert.equal(sessionForToday(active, drills, now), frozen);
  assert.deepEqual(active.active.snapshots, frozen.snapshots);

  const custom = { ...data, planCustomized: true, plan: ["weak", "sole", "inside"] };
  assert.deepEqual(trainingPlanToday(custom, drills, now), custom.plan);
  const differentProgram = {
    ...data,
    trainingProgram: { id: "weak-foot-4-week" as const, startedAt: now.toISOString() },
  };
  const explicit = trainingPlanToday(differentProgram, drills, now);
  assert.equal(explicit.length, 3);
  assert.ok(!explicit.includes("finish-setup-rehearsal"));
});

test("ball-only finishing keeps its focus and safe setup after saving and daily planning", () => {
  for (const location of trainingLocations)
    for (const ageBand of ageBands) {
      const draft: FlowDraft = {
        ageBand,
        position: "Forward",
        goal: "Finishing",
        experience: "New to training",
        days: ["Mon", "Wed", "Fri"],
        minutes: 15,
        space: location.space,
        gear: [],
        answers: {
          helpAreas: ["finishing"],
          priority: "finishing",
          obstacles: ["shot-weak", "shot-rushed"],
          trainingLocation: location.label,
        },
      };
      const completed = finishOnboardingDraft(initialData(), draft, drills)!;
      assert.ok(completed);
      const restored = restoreAppData(JSON.stringify(completed), drills);
      assert.deepEqual(
        restored.profile,
        normalizePlayerCardStartingStats(completed).profile,
      );
      assert.deepEqual(restored.onboardingAnswers, completed.onboardingAnswers);
      for (const date of [14, 16, 18]) {
        const now = new Date(2026, 11, date, 12);
        const profile = profileForToday(restored, now);
        const plan = trainingPlanToday(restored, drills, now);
        assert.equal(new Set(plan).size, 3);
        assert.ok(plan.includes("finish-setup-rehearsal"));
        assert.ok(
          plan.every((id) =>
            allowed(
              drills.find((d) => d.id === id)!,
              profile,
            ),
          ),
        );
      }
    }
});

test("a catalog without compatible finishing preparation still blocks an empty or substituted focus plan", () => {
  const draft: FlowDraft = {
    ageBand: "adult",
    position: "Forward",
    goal: "Finishing",
    experience: "New to training",
    days: ["Mon"],
    minutes: 15,
    space: "Small space",
    gear: [],
    answers: {
      helpAreas: ["finishing"],
      priority: "finishing",
      obstacles: ["shot-weak"],
      trainingLocation: "Indoor / garage",
    },
  };
  const withoutPreparation = drills.filter((d) => d.id !== "finish-setup-rehearsal");
  assert.equal(hasEligiblePriorityDrill(draft, withoutPreparation), false);
  assert.equal(isFlowStepReady(draft, "equipment", withoutPreparation), false);
  assert.equal(finishOnboardingDraft(initialData(), draft, withoutPreparation), null);
});
