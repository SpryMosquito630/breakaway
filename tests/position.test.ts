import test from "node:test";
import assert from "node:assert/strict";
import {
  initialData,
  positions,
  matchPlan,
  allowed,
  updateTrainingProfile,
  completeOnboarding,
  correctSavedAgeRange,
  goals,
  makeSession,
  type AppData,
} from "../src/domain/model";
import { isOnboardingStepReady, profileFromDraft } from "../src/domain/onboarding";
import { planForDate } from "../src/domain/planning";
import { restoreAppData } from "../src/domain/storage";
import { drills } from "../src/data/drills";
import { combinedCatalog, trainingPlanToday } from "../src/domain/training";
const monday = new Date(2026, 10, 2, 12);

test("position is an explicit required onboarding answer, including exploring; no answer is inferred", () => {
  const oldProfile = initialData().profile;
  assert.equal(oldProfile.position, undefined);
  assert.equal(isOnboardingStepReady({}, 2), false);
  assert.equal(isOnboardingStepReady({ position: undefined }, 2), false);
  assert.equal(profileFromDraft(oldProfile), null);
  for (const position of positions) {
    assert.equal(isOnboardingStepReady({ position }, 2), true);
    assert.equal(
      profileFromDraft({ ...oldProfile, position, ageBand: "13to17" })?.position,
      position,
    );
  }
});
test("saved positions round-trip; legacy and malformed positions stay unset without rejecting progress", () => {
  const data = {
    ...initialData(),
    benchmarks: [{ id: "old", count: 25, date: new Date(0).toISOString() }],
  };
  for (const position of positions) {
    assert.equal(
      restoreAppData(
        JSON.stringify({ ...data, profile: { ...data.profile, position } }),
        drills,
      ).profile.position,
      position,
    );
  }
  for (const position of [undefined, "invalid", null, 5, []]) {
    const restored = restoreAppData(
      JSON.stringify({ ...data, profile: { ...data.profile, position } }),
      drills,
    );
    assert.equal(restored.profile.position, undefined);
    assert.deepEqual(restored.benchmarks, data.benchmarks);
    assert.equal(restored.onboarded, false);
  }
});
test("position selects a daily support family while two focus drills and rotation remain", () => {
  const base = initialData().profile;
  const keeper = { ...base, position: "Goalkeeper" as const };
  const forward = { ...base, position: "Forward" as const };
  const keeperPlan = planForDate(drills, keeper, [], monday, false);
  const forwardPlan = planForDate(drills, forward, [], monday, false);
  assert.notDeepEqual(keeperPlan, forwardPlan);
  assert.equal(drills.find((d) => d.id === keeperPlan[2])!.skill, "Passing");
  assert.equal(drills.find((d) => d.id === forwardPlan[2])!.skill, "Dribbling");
  for (const profile of [keeper, forward]) {
    const week = [2, 4, 6].map((day) =>
      planForDate(drills, profile, [], new Date(2026, 10, day, 12), false),
    );
    assert.equal(new Set(week.map((plan) => plan.join())).size, 3);
    for (const plan of week)
      assert.ok(
        plan
          .slice(0, 2)
          .every((id) => drills.find((d) => d.id === id)!.skill === profile.goal),
      );
  }
  assert.deepEqual(
    planForDate(drills, { ...base, position: "Still exploring" }, [], monday, false),
    planForDate(drills, base, [], monday, false),
  );
});
test("all position plans honor space and equipment constraints without duplicate drills", () => {
  for (const position of positions)
    for (const goal of ["Ball control", "Passing", "Dribbling", "Weaker foot"] as const)
      for (const space of ["Small space", "Open space"]) {
        const profile = { ...initialData().profile, position, goal, space };
        for (const plan of [
          matchPlan(drills, profile),
          planForDate(drills, profile, [], monday, false),
        ]) {
          assert.equal(plan.length, 3);
          assert.equal(new Set(plan).size, 3);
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
test("position edits and replay replace a manual plan; unchanged position preserves it", () => {
  const state = {
    ...initialData(),
    onboarded: true,
    planCustomized: true,
    plan: ["weak", "sole", "inside"],
  };
  const profile = { ...state.profile, position: "Forward" as const };
  const edited = updateTrainingProfile(state, profile, drills);
  assert.deepEqual(edited.plan, matchPlan(drills, profile));
  assert.equal(edited.planCustomized, false);
  assert.deepEqual(
    completeOnboarding(state, profile, matchPlan(drills, profile), true).plan,
    edited.plan,
  );
  assert.deepEqual(
    planForDate(drills, profile, edited.plan, monday, edited.planCustomized),
    planForDate(drills, profile, [], monday, false),
  );
  const legacyEdit = updateTrainingProfile(
    initialData(),
    { ...initialData().profile, minutes: 20 },
    drills,
  );
  assert.equal(legacyEdit.profile.position, undefined);
  assert.equal(legacyEdit.profile.minutes, 20);
  // Canonical comparison must not depend on object key insertion order.
  const positionFirst = { position: "Forward" as const, ...state.profile };
  const manual = { ...edited, plan: state.plan, planCustomized: true };
  assert.equal(updateTrainingProfile(manual, positionFirst, drills).plan, manual.plan);
  assert.equal(updateTrainingProfile(manual, positionFirst, drills).planCustomized, true);
});

test("every generated position plan reserves real role work alongside every eligible focus", () => {
  const catalog = combinedCatalog(drills, initialData());
  const roleWork = {
    Goalkeeper: [
      "keeper-hold",
      "keeper-roll",
      "keeper-lateral-set-catch",
      "keeper-one-bounce-track",
      "keeper-ground-collect",
      "keeper-support-angle",
      "keeper-backpass-exit",
      "keeper-throw-reset",
    ],
    Defender: [
      "defend-jockey",
      "defend-close-set",
      "shield-turn",
      "pass-brake",
      "defend-screen-gate",
      "defend-read-intercept",
      "defend-recover-inside",
      "defend-deny-turn",
      "defend-intercept-release",
      "defend-press-or-drop",
      "pass-driven-ground",
    ],
    Midfielder: [
      "receive-across",
      "wall-open",
      "partner-first",
      "pass-angle",
      "gate-pass",
      "weak",
      "receive-moving-gate",
      "pass-support-triangle",
      "pass-wall-switch-target",
      "pass-carry-release",
      "pass-reverse-angle",
      "weak-release-support",
    ],
    Forward: [
      "finish-set-place",
      "finish-touch-wall",
      "turn",
      "inside-cut",
      "outside-cut",
      "carry-scan",
      "gates",
      "finish-first-time-ground",
      "finish-arrive-cutback",
      "finish-back-goal-turn",
      "finish-combination-run",
      "finish-diagonal-arrival",
      "dribble-two-gate-duel",
      "defend-curve-screen",
    ],
  } as const;
  for (const position of Object.keys(roleWork) as (keyof typeof roleWork)[])
    for (const goal of goals)
      for (const experience of ["New to training", "Some experience"])
        for (const space of ["Small space", "Open space"])
          for (const gear of [
            [],
            ["wall"],
            ["markers", "partner"],
            ["wall", "markers", "partner"],
          ]) {
            const profile = {
              ...initialData().profile,
              position,
              goal,
              experience,
              space,
              gear,
            };
            const eligible = catalog.filter((d) => allowed(d, profile));
            const generated = {
              ...initialData(),
              profile,
              plan: matchPlan(catalog, profile),
            };
            for (const plan of [
              generated.plan,
              ...[2, 4, 6].map((day) =>
                trainingPlanToday(generated, catalog, new Date(2026, 10, day, 12)),
              ),
            ]) {
              const label = `${position}/${goal}/${experience}/${space}/${gear.join()}`;
              assert.equal(plan.length, 3, label);
              assert.equal(new Set(plan).size, 3, label);
              assert.ok(
                plan.every((id) => eligible.some((d) => d.id === id)),
                label,
              );
              assert.ok(
                plan.some((id) => (roleWork[position] as readonly string[]).includes(id)),
                label,
              );
              const focusCount = plan.filter(
                (id) => catalog.find((d) => d.id === id)?.skill === goal,
              ).length;
              assert.ok(
                focusCount >=
                  Math.min(2, eligible.filter((d) => d.skill === goal).length),
                label,
              );
              if (position !== "Goalkeeper")
                assert.ok(
                  plan.every((id) => !id.startsWith("keeper-")),
                  label,
                );
            }
            assert.deepEqual(generated.profile, profile);
          }
});

test("each position produces distinct repeatable sessions even when all focus slots could otherwise fill the plan", () => {
  const catalog = combinedCatalog(drills, initialData());
  for (const goal of ["Ball control", "Passing", "Dribbling", "Weaker foot"] as const) {
    const plans = ["Goalkeeper", "Defender", "Midfielder", "Forward"].map((position) => {
      const profile = {
        ...initialData().profile,
        goal,
        position: position as AppData["profile"]["position"],
      };
      const sessions = [2, 4, 6].map((day) =>
        planForDate(catalog, profile, [], new Date(2026, 10, day, 12), false),
      );
      assert.equal(new Set(sessions.map((ids) => ids.join())).size, 3);
      assert.deepEqual(sessions[0], planForDate(catalog, profile, [], monday, false));
      return sessions[0].join();
    });
    assert.equal(new Set(plans).size, 4, goal);
  }
});

test("confirmed position changes replace old overrides and preserve saved practice and frozen session content", () => {
  const catalog = combinedCatalog(drills, initialData());
  const state: AppData = {
    ...initialData(),
    onboarded: true,
    profile: {
      ...initialData().profile,
      position: "Midfielder",
      goal: "Weaker foot",
      experience: "Some experience",
      gear: ["wall"],
    },
    plan: ["weak", "inside", "sole"],
    planCustomized: true,
    trainingProgram: { id: "midfielder-4-week", startedAt: "2026-11-01T12:00:00Z" },
    trainingPreferences: { pathId: "midfielder", weeklyTarget: 4, matchDays: ["Sun"] },
    history: [
      {
        id: "saved",
        date: "2026-11-01T12:00:00Z",
        seconds: 180,
        done: 1,
        skipped: 0,
        total: 1,
        completed: true,
      },
    ],
    benchmarks: [{ id: "saved", date: "2026-11-01T12:00:00Z", count: 12 }],
    practiceNotes: [
      {
        id: "note-saved",
        date: "2026-11-01T12:00:00Z",
        kind: "training",
        focus: "left foot",
        next: "repeat",
      },
    ],
  };
  state.active = makeSession(state.plan, 15, 12345, catalog);
  const incoming = { ...state.profile, position: "Forward" as const };
  const updated = updateTrainingProfile(state, incoming, catalog);
  assert.deepEqual(updated.profile, incoming);
  assert.equal(updated.planCustomized, false);
  assert.deepEqual(updated.plan, matchPlan(catalog, incoming));
  assert.deepEqual(updated.trainingProgram, { ...state.trainingProgram, paused: true });
  assert.equal(updated.trainingPreferences?.pathId, undefined);
  assert.equal(updated.trainingPreferences?.weeklyTarget, 4);
  assert.deepEqual(updated.trainingPreferences?.matchDays, ["Sun"]);
  for (const key of ["active", "history", "benchmarks", "practiceNotes"] as const)
    assert.equal(updated[key], state[key], key);
  const restored = restoreAppData(JSON.stringify(updated), drills);
  assert.deepEqual(
    JSON.parse(JSON.stringify(restored.active)),
    JSON.parse(JSON.stringify(updated.active)),
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(restored.history)),
    JSON.parse(JSON.stringify(updated.history)),
  );
  assert.equal(restored.planCustomized, false);
  assert.deepEqual(
    trainingPlanToday(restored, catalog, monday),
    planForDate(catalog, incoming, [], monday, false),
  );
  const matching = updateTrainingProfile(
    {
      ...state,
      trainingProgram: { ...state.trainingProgram!, id: "forward-4-week" },
      trainingPreferences: { ...state.trainingPreferences!, pathId: "weak-foot" },
    },
    incoming,
    catalog,
  );
  assert.equal(matching.trainingProgram?.id, "forward-4-week");
  assert.equal(matching.trainingPreferences?.pathId, "weak-foot");
});

test("replaying onboarding or editing training cannot upgrade a saved under-13 restriction", () => {
  const state = initialData();
  state.profile.ageBand = "under13";
  const incoming = {
    ...state.profile,
    ageBand: "adult" as const,
    position: "Forward" as const,
  };
  assert.equal(
    completeOnboarding(state, incoming, matchPlan(drills, incoming), true).profile
      .ageBand,
    "under13",
  );
  assert.equal(updateTrainingProfile(state, incoming, drills).profile.ageBand, "under13");
});

test("Explicit age correction changes only the selected age range and preserves training data", () => {
  const state = initialData();
  state.profile = { ...state.profile, ageBand: "under13", position: "Midfielder" };
  state.plan = ["wall", "sole"];
  state.history = [
    {
      id: "saved",
      date: "2026-11-14",
      seconds: 120,
      done: 1,
      skipped: 0,
      total: 1,
      completed: true,
    },
  ];
  assert.equal(correctSavedAgeRange(state, "under13"), state);
  assert.equal(state.profile.ageBand, "under13");
  for (const selected of ["13to17", "adult"] as const) {
    const corrected = correctSavedAgeRange(state, selected);
    assert.equal(corrected.profile.ageBand, selected);
    assert.equal(state.profile.ageBand, "under13");
    assert.deepEqual({ ...corrected.profile, ageBand: "under13" }, state.profile);
    assert.equal(corrected.plan, state.plan);
    assert.equal(corrected.history, state.history);
    assert.equal(corrected.active, state.active);
    assert.equal(corrected.assessments, state.assessments);
    assert.equal(corrected.benchmarks, state.benchmarks);
  }
  assert.equal(correctSavedAgeRange(state, "invalid" as never), state);
});
