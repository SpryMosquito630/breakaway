import { sessionForToday } from "../src/domain/sessionTime";
import { restoreAppData } from "../src/domain/storage";
import test from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import {
  initialData,
  makeSession,
  recap,
  type AppData,
  type History,
} from "../src/domain/model";
import { finishOnboardingDraft, type FlowDraft } from "../src/domain/onboardingFlow";
import { localDateKey, planForDate } from "../src/domain/planning";
import { getDrillDuration } from "../src/domain/model";
import {
  programProgress,
  programWeekSetup,
  saveProgramCheckpoint,
} from "../src/domain/trainingProgram";
import {
  canEnrollPositionProgram,
  canAdoptLegacyPositionProgram,
  adoptLegacyPositionProgram,
  currentTrainingWeek,
  enrollPositionProgram,
  positionProgramId,
  projectTrainingDay,
  trainingPositionDetail,
  trainingPositionLabel,
  trainingProgramTitle,
} from "../src/domain/trainingWeekPlan";

const day = (offset: number) => new Date(2026, 10, 16 + offset, 12);
const setup = (): AppData => {
  const data = initialData();
  return {
    ...data,
    onboarded: true,
    profile: {
      ...data.profile,
      position: "Defender",
      gear: ["wall"],
      days: ["Mon", "Wed", "Fri", "Sun"],
    },
    onboardingAnswers: { positionDetail: "RB" },
  };
};
const saved = (date = day(0), ids = ["inside", "weak"]): History => ({
  id: date.toISOString(),
  date: date.toISOString(),
  seconds: 90,
  done: ids.length,
  skipped: 0,
  total: ids.length,
  completed: true,
  drills: ids.map((id) => ({
    id,
    version: 1,
    difficulty: 1,
    status: "done",
    seconds: 45,
  })),
});
const draft = (): FlowDraft => ({
  ageBand: "adult",
  position: "Defender",
  goal: "Passing",
  experience: "New to training",
  days: ["Mon", "Wed", "Fri"],
  minutes: 15,
  gear: [],
  space: "Small space",
  answers: { positionDetail: "RB" },
});

test("position programs require a known position and role labels reject stale details", () => {
  const expected = {
    Goalkeeper: "goalkeeper-4-week",
    Defender: "defender-4-week",
    Midfielder: "midfielder-4-week",
    Forward: "forward-4-week",
  };
  for (const [position, id] of Object.entries(expected))
    assert.equal(
      positionProgramId({ ...setup().profile, position } as AppData["profile"]),
      id,
    );
  assert.equal(positionProgramId(initialData()), undefined);
  const unknown = { ...initialData(), achievementPositionDetail: "not-a-role" };
  assert.equal(trainingPositionDetail(unknown), undefined);
  assert.equal(trainingPositionLabel(unknown), "Player");
  assert.equal(
    trainingPositionDetail({ ...unknown, achievementPositionDetail: "__proto__" }),
    undefined,
  );
  const data = setup();
  assert.equal(trainingPositionDetail(data), "RB");
  assert.equal(trainingPositionLabel(data), "Right back");
  assert.equal(trainingProgramTitle(data), "Right back · 4-week program");
  const changed = { ...data, profile: { ...data.profile, position: "Forward" as const } };
  assert.equal(trainingPositionDetail(changed), undefined);
  assert.equal(trainingPositionLabel(changed), "Forward");
  assert.equal(
    trainingPositionDetail({ ...changed, achievementPositionDetail: "ST" }),
    "ST",
  );
  assert.equal(
    trainingProgramTitle({
      ...data,
      trainingProgram: { id: "weak-foot-4-week", startedAt: day(0).toISOString() },
    }),
    "Weaker foot · 4-week program",
  );
});

test("explicit enrollment preserves legacy practice and rejects existing choices and active programs", () => {
  const data = { ...setup(), history: [saved()] };
  const enrolled = enrollPositionProgram(data, day(1));
  assert.deepEqual(enrolled.trainingProgram, {
    id: "defender-4-week",
    startedAt: day(1).toISOString(),
  });
  assert.equal(enrolled.history, data.history);
  assert.equal(enrolled.plan, data.plan);
  assert.equal(enrolled.profile, data.profile);
  assert.equal(data.trainingProgram, undefined);
  for (const blocked of [
    { ...data, active: makeSession(["inside"], 15) },
    { ...data, planCustomized: true },
    { ...data, planCustomized: undefined, plan: ["inside"] },
    { ...data, customDrills: [{ ...drills[0], id: "custom-one" }] },
    {
      ...data,
      trainingPreferences: { pathId: "defender", weeklyTarget: 3, matchDays: [] },
    },
    enrolled,
    { ...enrolled, trainingProgram: { ...enrolled.trainingProgram!, paused: true } },
  ]) {
    assert.equal(canEnrollPositionProgram(blocked), false);
    assert.equal(enrollPositionProgram(blocked, day(2)), blocked);
  }
});

test("only a pristine first onboarding automatically starts its position program", () => {
  const enrolled = finishOnboardingDraft(initialData(), draft(), drills, false, day(0))!;
  assert.deepEqual(enrolled.trainingProgram, {
    id: "defender-4-week",
    startedAt: day(0).toISOString(),
  });
  assert.equal(
    finishOnboardingDraft(
      initialData(),
      { ...draft(), position: "Still exploring" },
      drills,
      false,
      day(0),
    )!.trainingProgram,
    undefined,
  );
  assert.equal(
    finishOnboardingDraft(initialData(), draft(), drills, true, day(0))!.trainingProgram,
    undefined,
  );
  assert.equal(finishOnboardingDraft(initialData(), {}, drills, false, day(0)), null);
  for (const data of [
    { ...initialData(), onboarded: true },
    { ...initialData(), history: [saved()] },
    { ...initialData(), plan: ["inside"], planCustomized: false },
    { ...initialData(), planCustomized: true },
    {
      ...initialData(),
      benchmarks: [{ id: "inside", date: day(0).toISOString(), count: 10 }],
    },
    { ...initialData(), active: makeSession(["inside"], 15) },
    {
      ...initialData(),
      trainingPreferences: { pathId: "defender", weeklyTarget: 3, matchDays: [] },
    },
  ])
    assert.equal(
      finishOnboardingDraft(data, draft(), drills, false, day(0))!.trainingProgram,
      undefined,
    );
  const paused = {
    ...enrolled,
    trainingProgram: { ...enrolled.trainingProgram!, paused: true },
  };
  assert.deepEqual(
    finishOnboardingDraft(paused, draft(), drills, false, day(2))!.trainingProgram,
    paused.trainingProgram,
  );
});

test("current week is exactly Monday through Sunday across month and DST boundaries", () => {
  for (const now of [
    new Date(2026, 10, 1, 12),
    new Date(2026, 2, 8, 12),
    new Date(2027, 0, 1, 12),
  ]) {
    const week = currentTrainingWeek(now);
    assert.equal(week.length, 7);
    assert.deepEqual(
      week.map((date) => date.getDay()),
      [1, 2, 3, 4, 5, 6, 0],
    );
    assert.ok(week.every((date) => date.getHours() === 12));
    assert.equal(new Set(week.map(localDateKey)).size, 7);
    assert.ok(week.some((date) => localDateKey(date) === localDateKey(now)));
  }
});

test("past dates contain only saved results, including repeats, without a generated plan", () => {
  const data = {
    ...setup(),
    history: [
      saved(day(0), ["inside", "inside"]),
      saved(day(0), ["weak"]),
      saved(day(2)),
    ],
  };
  const previous = JSON.stringify(data);
  const past = projectTrainingDay(data, drills, day(0), day(1));
  assert.equal(past.kind, "past");
  assert.deepEqual(past.ids, ["inside", "inside", "weak"]);
  assert.equal(past.history.length, 2);
  assert.equal(past.duration, 0);
  assert.equal(past.warmup, false);
  assert.deepEqual(projectTrainingDay(data, drills, day(-7), day(1)).ids, []);
  assert.equal(JSON.stringify(data), previous);
});

test("active timing and IDs belong only to today, while future previews use their own date", () => {
  const data = setup();
  data.active = makeSession(["weak"], 30, day(0).getTime());
  const today = projectTrainingDay(data, drills, day(0), day(0));
  assert.deepEqual(today.ids, ["weak"]);
  assert.equal(today.duration, data.active.duration);
  assert.notEqual(today.ids, data.active.ids);
  assert.deepEqual(projectTrainingDay(data, drills, day(1), day(1)).ids, ["weak"]);
  const next = projectTrainingDay(data, drills, day(2), day(0));
  assert.equal(next.kind, "upcoming");
  assert.deepEqual(next.ids, planForDate(drills, data.profile, data.plan, day(2), false));
  assert.equal(next.duration, getDrillDuration(15, next.ids.length));
  assert.deepEqual(projectTrainingDay(data, drills, day(1), day(0)).ids, []);
});

test("future previews keep earned program stage frozen even across a calendar gate", () => {
  let data = saveProgramCheckpoint(enrollPositionProgram(setup(), day(0)), 20, day(0));
  data.history = [0, 2].map((offset) => ({
    ...saved(day(offset)),
    program: {
      id: data.trainingProgram!.id,
      startedAt: data.trainingProgram!.startedAt,
      week: 0,
    },
  }));
  const before = JSON.stringify(data);
  const preview = projectTrainingDay(data, drills, day(7), day(6));
  assert.deepEqual(
    preview.ids,
    programWeekSetup(data, drills, 0, day(7)).map((slot) => slot.id),
  );
  assert.notDeepEqual(
    preview.ids,
    programWeekSetup(data, drills, 1, day(7)).map((slot) => slot.id),
  );
  assert.equal(JSON.stringify(data), before);
  assert.deepEqual(
    projectTrainingDay(data, drills, day(7), day(7)).ids,
    programWeekSetup(data, drills, 1, day(7)).map((slot) => slot.id),
  );
});

test("readiness, time overrides, match days and schedule overrides apply to the selected date", () => {
  const data = enrollPositionProgram(setup(), day(0));
  data.todaySession = { date: localDateKey(day(0)), minutes: 10 };
  data.dailyReadiness = { date: localDateKey(day(0)), energy: "Low", gear: [] };
  data.trainingPreferences = {
    weeklyTarget: 3,
    matchDays: ["Wed"],
    scheduleOverrides: [
      { date: localDateKey(day(1)), kind: "train" },
      { date: localDateKey(day(4)), kind: "rest" },
    ],
  };
  const today = projectTrainingDay(data, drills, day(0), day(0));
  assert.equal(today.duration, getDrillDuration(10, today.ids.length));
  const moved = projectTrainingDay(data, drills, day(1), day(0));
  assert.ok(moved.ids.length);
  assert.equal(moved.duration, getDrillDuration(15, moved.ids.length));
  for (const offset of [2, 4]) {
    const result = projectTrainingDay(data, drills, day(offset), day(0));
    assert.equal(result.planned, false);
    assert.deepEqual(result.ids, []);
    assert.equal(result.duration, 0);
  }
  const matchToday = projectTrainingDay(data, drills, day(2), day(2));
  assert.equal(matchToday.planned, false);
  assert.deepEqual(matchToday.ids, []);
  assert.equal(matchToday.duration, 0);
  const restToday = projectTrainingDay(data, drills, day(4), day(4));
  assert.equal(restToday.planned, false);
  assert.deepEqual(restToday.ids, []);
  assert.equal(restToday.duration, 0);
});

test("ordinary legacy adoption preserves the exact frozen session and never grants retroactive program credit", () => {
  const active = {
    ...makeSession(["inside", "weak"], 15, day(-1).getTime(), drills),
    warmed: true,
    phase: "timer" as const,
    elapsed: 15,
    blockElapsed: 15,
    remaining: 375,
  };
  const data = { ...setup(), active, history: [saved(day(-2))] };
  const snapshot = JSON.stringify(data);
  const adopted = adoptLegacyPositionProgram(data, day(0));
  assert.equal(canAdoptLegacyPositionProgram(data), true);
  assert.equal(adopted.active, active);
  assert.equal(adopted.active?.snapshots, active.snapshots);
  assert.equal(adopted.active?.program, undefined);
  assert.equal(adopted.history, data.history);
  assert.equal(adopted.profile, data.profile);
  assert.equal(adopted.plan, data.plan);
  assert.equal(adopted.positionProgramSetupHandled, true);
  assert.deepEqual(adopted.trainingProgram, {
    id: "defender-4-week",
    startedAt: day(0).toISOString(),
  });
  assert.equal(adopted.trainingProgram?.baseline, undefined);
  assert.equal(JSON.stringify(data), snapshot);
  assert.equal(adoptLegacyPositionProgram(adopted, day(8)), adopted);
  assert.equal(sessionForToday(adopted, drills, day(0)), active);
  const completedOld = recap(
    {
      ...active,
      ids: ["inside"],
      index: 0,
      done: 0,
      remaining: 0,
      blockElapsed: 30,
      elapsed: 30,
    },
    day(2).getTime(),
  );
  assert.equal(completedOld.completed, true);
  const after = { ...adopted, active: null, history: [...adopted.history, completedOld] };
  assert.deepEqual(programProgress(after, day(2))?.counts, [0, 0, 0, 0]);
  assert.equal(sessionForToday(after, drills, day(2)).program?.id, "defender-4-week");
  assert.equal(
    restoreAppData(JSON.stringify(adopted), drills, day(0).getTime())
      .positionProgramSetupHandled,
    true,
  );
});

test("legacy adoption rejects explicit choices, opted-out or unready profiles and tagged sessions", () => {
  const data = setup();
  const existing = enrollPositionProgram(data, day(0));
  for (const blocked of [
    { ...data, onboarded: false },
    { ...data, positionProgramSetupHandled: true },
    { ...data, planCustomized: true },
    { ...data, planCustomized: undefined, plan: ["inside"] },
    { ...data, customDrills: [{ ...drills[0], id: "custom-one" }] },
    {
      ...data,
      trainingPreferences: { pathId: "defender", weeklyTarget: 3, matchDays: [] },
    },
    existing,
    { ...existing, trainingProgram: { ...existing.trainingProgram!, paused: true } },
    {
      ...data,
      active: {
        ...makeSession(["inside"], 15),
        program: {
          id: "defender-4-week" as const,
          startedAt: day(-2).toISOString(),
          week: 0,
        },
      },
    },
  ])
    assert.equal(adoptLegacyPositionProgram(blocked, day(2)), blocked);
  const optedOut = {
    ...existing,
    trainingProgram: undefined,
    positionProgramSetupHandled: true,
  };
  assert.equal(adoptLegacyPositionProgram(optedOut, day(3)), optedOut);
});

test("today preserves actual saved drills when later history changes the generated plan", () => {
  const data = { ...enrollPositionProgram(setup(), day(0)), history: [saved()] };
  const projected = projectTrainingDay(data, drills, day(0), day(0));
  assert.deepEqual(projected.ids, ["inside", "weak"]);
  assert.equal(projected.duration, 0);
  assert.equal(projected.warmup, false);
  assert.deepEqual(
    projectTrainingDay(
      { ...data, active: makeSession(["sole"], 10) },
      drills,
      day(0),
      day(0),
    ).ids,
    ["sole"],
  );
});

test("today rest hides generated work while preserving a frozen paused session for resume", () => {
  const data = setup();
  assert.deepEqual(projectTrainingDay(data, drills, day(1), day(1)).ids, []);
  const active = {
    ...makeSession(["v-pull"], 15, day(0).getTime()),
    remaining: 246,
    duration: 260,
    elapsed: 15,
    blockElapsed: 15,
    phase: "timer" as const,
    warmed: true,
  };
  const paused = { ...data, active };
  const before = JSON.stringify(paused);
  assert.deepEqual(projectTrainingDay(paused, drills, day(1), day(1)).ids, ["v-pull"]);
  assert.equal(sessionForToday(paused, drills, day(1)), active);
  assert.equal(JSON.stringify(paused), before);
});
