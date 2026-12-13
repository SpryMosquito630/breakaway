import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import { initialData, allowed, makeSession, type AppData } from "../src/domain/model";
import {
  answerOptions,
  trainingSetupForLocation,
  allergyOptions,
  aspirations,
  snapshotStyles,
  weekActivities,
  finishOnboardingDraft,
  patchFlowDraft,
  isFlowStepReady,
  sanitizeOnboardingAnswers,
  type FlowDraft,
  type OnboardingAnswers,
} from "../src/domain/onboardingFlow";
import { restoreAppData } from "../src/domain/storage";
import { buildTrainingPayload, parseTrainingPayload } from "../src/connected/sync";
import { trainingContext } from "../src/coachAi/guide";
import { measurementDefaultsForEntry } from "../src/domain/measurementWheel";

test("reference measurement defaults stay in the draft and Skip clears both while keeping other answers", () => {
  const before: FlowDraft = { answers: { name: "Player" } };
  const entered = patchFlowDraft(before, {
    answers: measurementDefaultsForEntry(before.answers ?? {}),
  });
  assert.deepEqual(entered.answers, { name: "Player", heightCm: 175, weightKg: 70 });
  assert.deepEqual(before.answers, { name: "Player" });
  const edited = patchFlowDraft(entered, {
    answers: { heightCm: 182.9, weightKg: 81.6 },
  });
  const reopened = patchFlowDraft(edited, {
    answers: measurementDefaultsForEntry(edited.answers ?? {}),
  });
  assert.equal(reopened.answers?.heightCm, 182.9);
  assert.equal(reopened.answers?.weightKg, 81.6);
  const skipped = patchFlowDraft(reopened, {
    answers: { heightCm: undefined, weightKg: undefined },
  });
  assert.equal(skipped.answers?.heightCm, undefined);
  assert.equal(skipped.answers?.weightKg, undefined);
  assert.equal(skipped.answers?.name, "Player");
});

const draft = (): FlowDraft => ({
  ageBand: "13to17",
  position: "Midfielder",
  goal: "Passing",
  experience: "Some experience",
  days: ["Tue", "Sat"],
  minutes: 20,
  gear: ["wall"],
  space: "Small space",
});
const privateAnswers = (): OnboardingAnswers => ({
  ...Object.fromEntries(
    Object.entries(answerOptions).map(([key, values]) => [key, values[0]]),
  ),
  name: "Private Nickname",
  clubName: "Private Club",
  positionDetail: "CM",
  heightCm: 173.5,
  weightKg: 62.1,
  aspirations: aspirations.slice(0, 2),
  allergies: allergyOptions.slice(0, 2),
  snapshotStyle: snapshotStyles[0],
  week: { Tue: { activity: weekActivities[1], time: "18:00" } },
});

test("fresh flow has no core answers and requires every training constraint", () => {
  for (const step of [
    "identity",
    "position",
    "focus",
    "experience",
    "days",
    "duration",
    "space",
    "trainingLocation",
    "equipment",
    "plan",
  ] as const)
    assert.equal(isFlowStepReady({}, step), false, step);
  assert.equal(finishOnboardingDraft(initialData(), {}, drills), null);
  for (const key of Object.keys(draft()) as (keyof FlowDraft)[])
    assert.equal(
      finishOnboardingDraft(initialData(), { ...draft(), [key]: undefined }, drills),
      null,
      key,
    );
  const completed = finishOnboardingDraft(initialData(), draft(), drills)!;
  assert.deepEqual(completed.profile, draft());
  assert.ok(completed.plan.length > 0);
  assert.ok(
    completed.plan.every((id) =>
      allowed(
        drills.find((drill) => drill.id === id)!,
        completed.profile,
      ),
    ),
  );
});

test("optional answers round-trip locally and malformed fields do not discard valid siblings", () => {
  const answers = privateAnswers();
  assert.deepEqual(sanitizeOnboardingAnswers(answers), answers);
  const completed = finishOnboardingDraft(
    initialData(),
    { ...draft(), answers },
    drills,
  )!;
  assert.deepEqual(
    restoreAppData(JSON.stringify(completed), drills).onboardingAnswers,
    answers,
  );
  const clean = sanitizeOnboardingAnswers({
    ...answers,
    name: " \u0000 Alex\n ",
    heightCm: Number.NaN,
    weightKg: Number.POSITIVE_INFINITY,
    diet: "unknown dietary option",
    positionDetail: "not a pitch position",
    aspirations: [aspirations[0], aspirations[0], "unknown aspiration", null],
    arbitrarySecret: "must not survive",
  })!;
  assert.equal(clean.name, "Alex");
  assert.equal(clean.clubName, answers.clubName);
  assert.equal(clean.frequency, answers.frequency);
  for (const key of ["heightCm", "weightKg", "diet", "positionDetail", "arbitrarySecret"])
    assert.equal(key in clean, false, key);
  assert.deepEqual(clean.aspirations, [aspirations[0]]);
  for (const raw of [null, [], "invalid", 42])
    assert.equal(sanitizeOnboardingAnswers(raw), undefined);
});

test("completed replay replaces the plan for a changed position while preserving progress and child restriction", () => {
  const current: AppData = {
    ...initialData(),
    onboarded: true,
    profile: { ...draft(), ageBand: "under13" } as AppData["profile"],
    plan: ["weak", "sole", "inside"],
    planCustomized: true,
    history: [
      {
        id: "retained",
        date: "2026-11-01T12:00:00Z",
        seconds: 180,
        done: 1,
        skipped: 0,
        total: 1,
        completed: true,
      },
    ],
    assessments: [
      {
        id: "passing-result",
        date: "2026-11-01T12:00:00Z",
        skill: "passing",
        protocolVersion: 1,
        value: 12,
      },
    ],
    benchmarks: [{ id: "benchmark", date: "2026-11-01T12:00:00Z", count: 10 }],
    favorites: ["sole"],
    active: makeSession(["sole"], 20, 12345, drills),
  };
  const completed = finishOnboardingDraft(
    current,
    { ...draft(), ageBand: "adult", position: "Forward", answers: privateAnswers() },
    drills,
    true,
  )!;
  assert.equal(completed.profile.ageBand, "under13");
  assert.equal(completed.profile.position, "Forward");
  assert.equal(completed.planCustomized, false);
  assert.notDeepEqual(completed.plan, current.plan);
  for (const key of [
    "history",
    "assessments",
    "benchmarks",
    "favorites",
    "active",
  ] as const)
    assert.deepEqual(completed[key], current[key], key);
  assert.deepEqual(completed.onboardingAnswers, privateAnswers());
});

test("weekly commitments and card styles validate independently without creating training defaults", () => {
  for (const playstyle of answerOptions.playstyle)
    assert.deepEqual(sanitizeOnboardingAnswers({ playstyle }), { playstyle });
  for (const snapshotStyle of snapshotStyles)
    assert.deepEqual(sanitizeOnboardingAnswers({ snapshotStyle }), { snapshotStyle });
  const clean = sanitizeOnboardingAnswers({
    name: "Keep this note",
    snapshotStyle: "unknown style",
    allergies: [allergyOptions[0], allergyOptions[0], "unknown ingredient", null],
    week: {
      Tue: { activity: weekActivities[1], time: "18:00", secret: "discard" },
      Wed: { activity: weekActivities[2], time: "24:61" },
      Thu: { activity: "unknown activity", time: "10:00" },
      Fri: null,
      NotADay: { activity: weekActivities[0], time: "09:00" },
    },
  })!;
  assert.equal(clean.name, "Keep this note");
  assert.equal("snapshotStyle" in clean, false);
  assert.deepEqual(clean.allergies, [allergyOptions[0]]);
  assert.deepEqual(clean.week, {
    Tue: { activity: weekActivities[1], time: "18:00" },
    Wed: { activity: weekActivities[2] },
  });
  const { years: _experience, playingLevel: _level, ...optionalNotes } = privateAnswers();
  const now = new Date(2026, 10, 16, 12);
  const withoutNotes = finishOnboardingDraft(initialData(), draft(), drills, false, now)!;
  const withNotes = finishOnboardingDraft(
    initialData(),
    { ...draft(), answers: optionalNotes },
    drills,
    false,
    now,
  )!;
  assert.deepEqual(withNotes.profile, withoutNotes.profile);
  assert.deepEqual(withNotes.plan, withoutNotes.plan);
  const { onboardingAnswers: savedNotes, ...trainingWithNotes } = withNotes;
  const { onboardingAnswers: omittedNotes, ...trainingWithoutNotes } = withoutNotes;
  assert.ok(savedNotes);
  assert.equal(omittedNotes, undefined);
  assert.deepEqual(trainingWithNotes, trainingWithoutNotes);
  assert.equal(
    sanitizeOnboardingAnswers({ overall: 99, pace: 99, passing: 99 }),
    undefined,
  );
});

test("private onboarding answers cannot enter training cloud backup, restore or AI context", () => {
  const completed = finishOnboardingDraft(
    initialData(),
    { ...draft(), answers: privateAnswers() },
    drills,
  )!;
  const payload = buildTrainingPayload(completed);
  assert.equal("onboardingAnswers" in payload, false);
  assert.equal("ageBand" in (payload.profile as object), false);
  const restored = parseTrainingPayload(
    {
      ...payload,
      onboardingAnswers: privateAnswers(),
      profile: {
        ...(payload.profile as object),
        name: "Private Nickname",
        heightCm: 173.5,
        diet: answerOptions.diet[0],
      },
    },
    drills,
  );
  assert.equal("onboardingAnswers" in restored, false);
  for (const key of ["name", "heightCm", "diet"])
    assert.equal(key in restored.profile, false, key);
  for (const publicData of [payload, trainingContext(completed, drills)]) {
    const serialized = JSON.stringify(publicData);
    for (const secret of [
      "Private Nickname",
      "Private Club",
      "heightCm",
      "weightKg",
      "onboardingAnswers",
      "snapshotStyle",
      "allergies",
    ])
      assert.equal(serialized.includes(secret), false, secret);
  }
});

test("short replay retains legacy private notes while saving only the newly chosen setup", () => {
  const current = {
    ...finishOnboardingDraft(
      initialData(),
      { ...draft(), answers: privateAnswers() },
      drills,
    )!,
    onboarded: true,
  };
  const priorNotes = { ...current.onboardingAnswers };
  const completed = finishOnboardingDraft(
    current,
    {
      ...draft(),
      answers: { name: "New nickname", positionDetail: "CM", playstyle: "Pedri" },
    },
    drills,
    true,
  )!;
  assert.equal(completed.onboardingAnswers?.name, "New nickname");
  assert.equal(completed.onboardingAnswers?.playstyle, "Pedri");
  assert.equal(completed.onboardingAnswers?.diet, priorNotes.diet);
  assert.equal(completed.onboardingAnswers?.clubName, priorNotes.clubName);
  assert.equal(completed.onboardingAnswers?.heightCm, priorNotes.heightCm);
  assert.equal(completed.onboardingAnswers?.weightKg, priorNotes.weightKg);
  assert.deepEqual(
    current.onboardingAnswers,
    priorNotes,
    "replay draft cannot mutate the current saved notes",
  );
  assert.deepEqual(completed.history, current.history);
});

test("dedicated optional name survives age selection and saves as a local card nickname", () => {
  assert.equal(isFlowStepReady({}, "name"), true);
  const named = patchFlowDraft({}, { answers: { name: "  Alex  " } });
  assert.equal(isFlowStepReady(named, "identity"), false);
  const aged = patchFlowDraft(named, { ageBand: "13to17" });
  assert.equal(aged.answers?.name, "  Alex  ");
  assert.equal(isFlowStepReady(aged, "identity"), true);
  const completed = finishOnboardingDraft(
    initialData(),
    { ...draft(), ...aged },
    drills,
  )!;
  assert.equal(completed.onboardingAnswers?.name, "Alex");
  assert.equal(completed.profile.ageBand, "13to17");
  const blank = finishOnboardingDraft(
    initialData(),
    { ...draft(), answers: { name: "   " } },
    drills,
  )!;
  assert.equal(blank.onboardingAnswers?.name, undefined);
  assert.equal(blank.profile.ageBand, "13to17");
});

test("location choices map room honestly, persist the exact choice, and add no equipment", () => {
  for (const [label, expectedSpace] of [
    ["Backyard / small space", "Small space"],
    ["Park or field", "Open space"],
    ["I have access to a full pitch", "Open space"],
    ["Indoor / garage", "Small space"],
  ]) {
    const setup = trainingSetupForLocation(label)!;
    assert.equal(setup.space, expectedSpace);
    assert.equal(setup.gear, undefined);
    const located = patchFlowDraft(draft(), setup);
    assert.equal(isFlowStepReady(located, "trainingLocation"), true);
    assert.equal(isFlowStepReady(located, "equipment"), false);
    const selected = patchFlowDraft(located, { gear: [] });
    assert.equal(isFlowStepReady(selected, "equipment"), true);
    const completed = finishOnboardingDraft(initialData(), selected, drills)!;
    const restored = restoreAppData(JSON.stringify(completed), drills);
    assert.equal(restored.onboardingAnswers?.trainingLocation, label);
    assert.equal(restored.profile.space, expectedSpace);
    assert.deepEqual(restored.profile.gear, []);
    assert.ok(restored.plan.length > 0);
    for (const id of restored.plan) {
      const drill = drills.find((item) => item.id === id)!;
      assert.equal(allowed(drill, restored.profile), true);
      assert.deepEqual(drill.gear, [], "location never grants wall, markers or partner");
    }
  }
});

test("replay location retains known equipment, while invalid location metadata is discarded", () => {
  const knownGear = ["wall", "markers"];
  const setup = trainingSetupForLocation("Park or field", knownGear)!;
  assert.deepEqual(setup.gear, knownGear);
  assert.notEqual(setup.gear, knownGear);
  assert.equal(trainingSetupForLocation("a guessed location", knownGear), null);
  assert.deepEqual(
    sanitizeOnboardingAnswers({ trainingLocation: "guess", name: "Alex" }),
    { name: "Alex" },
  );
  const legacy = finishOnboardingDraft(initialData(), draft(), drills)!;
  const restored = restoreAppData(JSON.stringify(legacy), drills);
  assert.equal(restored.onboardingAnswers?.trainingLocation, undefined);
  assert.deepEqual(restored.profile.gear, ["wall"]);
  assert.equal(
    isFlowStepReady({ ...draft(), answers: restored.onboardingAnswers }, "equipment"),
    false,
    "do not guess a location from legacy broad space",
  );
});
