import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import { initialData, updateTrainingProfile } from "../src/domain/model";
import {
  finishOnboardingDraft,
  sanitizeOnboardingAnswers,
  flowSteps,
  type FlowDraft,
} from "../src/domain/onboardingFlow";
import {
  experienceStartingRatings,
  onboardingStartingOverall,
  startingOverallForExperience,
  playerCardRatings,
} from "../src/domain/playerCardRatings";
import { skillProfile } from "../src/domain/skillProfile";
import { restoreAppData } from "../src/domain/storage";
import { trainingBackup, readTrainingBackup } from "../src/domain/trainingBackup";
import { buildTrainingPayload, parseTrainingPayload } from "../src/connected/sync";
import { playerProgressPublication } from "../src/social/playerProgressPublication";
import { initialAwardLedger } from "../src/social/awardLedger";
import { initialStreakLedger } from "../src/social/trainingStreak";
import { initialAchievementTrackLedger } from "../src/social/achievementTrackLedger";
import { playerCardStatus } from "../src/i18n/playerCard";

const draft = (
  playingLevel: (typeof experienceStartingRatings)[number]["level"],
): FlowDraft => ({
  ageBand: "adult",
  position: "Midfielder",
  goal: "Passing",
  experience: playingLevel === "Beginner" ? "New to training" : "Some experience",
  days: ["Tue", "Sat"],
  minutes: 20,
  gear: ["wall"],
  space: "Small space",
  answers: { playingLevel },
});
const card = (data: ReturnType<typeof initialData>) =>
  playerCardRatings(skillProfile(false, data.assessments), data.profile.startingOverall);

test("all four experience choices persist 20/30/40/50 starting OVR without a rating test", () => {
  assert.deepEqual(
    experienceStartingRatings.map((choice) => choice.rating),
    [20, 30, 40, 50],
  );
  assert.deepEqual(
    experienceStartingRatings.map((choice) => choice.level),
    ["Beginner", "Developing", "Intermediate", "Advanced"],
  );
  assert.ok(!flowSteps.includes("assessment"));
  for (const { level, rating } of experienceStartingRatings) {
    const data = initialData();
    const input = draft(level);
    assert.equal(onboardingStartingOverall(data, level), rating);
    assert.equal(data.profile.startingOverall, undefined);
    const saved = finishOnboardingDraft(data, input, drills)!;
    assert.equal(saved.profile.startingOverall, rating);
    assert.equal(card(saved).overall, rating);
    assert.ok(
      card(saved).skills.every((skill) => skill.rating === rating && skill.starting),
    );
    assert.equal(card(saved).tested, 0);
    assert.equal(saved.assessments?.length ?? 0, 0);
    assert.equal(saved.benchmarks.length, 0);
    assert.equal(saved.history.length, 0);
    assert.equal(saved.profile.experience, input.experience);
    assert.ok(saved.plan.length > 0);
  }
});

test("replay and preference changes preserve the initial baseline and actual earned assessment scores", () => {
  const data = finishOnboardingDraft(initialData(), draft("Developing"), drills)!;
  data.assessments = [
    {
      id: "passing-zero",
      skill: "passing",
      protocolVersion: 1,
      value: 0,
      date: "2026-12-11T12:00:00Z",
    },
  ];
  const saved = finishOnboardingDraft(data, draft("Advanced"), drills, true)!;
  assert.equal(saved.profile.startingOverall, 30);
  assert.equal(card(saved).overall, 25);
  assert.equal(card(saved).skills.find((skill) => skill.id === "passing")?.rating, 0);
  assert.deepEqual(saved.assessments, data.assessments);
  const { startingOverall: _omitted, ...changedProfile } = saved.profile;
  const updated = updateTrainingProfile(
    saved,
    { ...changedProfile, experience: "New to training" },
    drills,
  );
  assert.equal(updated.profile.startingOverall, 30);
  assert.equal(card(updated).overall, 25);
});

test("legacy players keep their existing 50 baseline even after choosing different experience", () => {
  const legacy = {
    ...initialData(),
    onboarded: true,
    onboardingAnswers: { years: "Less than 1 year" },
  };
  const replayed = finishOnboardingDraft(legacy, draft("Beginner"), drills, true)!;
  assert.equal(replayed.profile.startingOverall, undefined);
  assert.equal(card(replayed).overall, 50);
});

test("the baseline survives local restore, portable training backup and connected payload projection", () => {
  for (const { level, rating } of experienceStartingRatings) {
    const data = finishOnboardingDraft(initialData(), draft(level), drills)!;
    for (const restored of [
      restoreAppData(JSON.stringify(data), drills),
      readTrainingBackup(trainingBackup(data), drills),
      parseTrainingPayload(buildTrainingPayload(data), drills),
    ]) {
      assert.equal(restored.profile.startingOverall, rating);
      assert.equal(card(restored).overall, rating);
    }
  }
  for (const value of [0, 99, "20", null]) {
    const data = initialData();
    const restored = restoreAppData(
      JSON.stringify({ ...data, profile: { ...data.profile, startingOverall: value } }),
      drills,
    );
    assert.equal(restored.profile.startingOverall, undefined);
    assert.equal(card(restored).overall, 50);
  }
});

test("shared card publication uses the same experience baseline without inventing tested coverage", () => {
  const data = finishOnboardingDraft(initialData(), draft("Intermediate"), drills)!;
  const summary = playerProgressPublication(
    data,
    drills,
    {
      awards: initialAwardLedger(),
      streak: initialStreakLedger(),
      tracks: initialAchievementTrackLedger(),
    },
    [],
    new Date("2026-12-12T12:00:00Z"),
  );
  assert.equal(summary.playerCard.overall, 40);
  assert.equal(summary.playerCard.tested, 0);
  assert.ok(
    summary.playerCard.skills.every((skill) => skill.rating === 40 && skill.starting),
  );
  assert.match(playerCardStatus(1, "en", 40), /start at 40/);
  assert.match(playerCardStatus(1, "es", 20), /empiezan en 20/);
  assert.doesNotMatch(playerCardStatus(1, "en"), /50/);
});

test("new level answers round-trip while old year answers remain readable and never override a new choice", () => {
  for (const { level, rating } of experienceStartingRatings) {
    assert.deepEqual(sanitizeOnboardingAnswers({ playingLevel: level }), {
      playingLevel: level,
    });
    const saved = finishOnboardingDraft(
      initialData(),
      {
        ...draft(level),
        answers: { years: "5+ years", playingLevel: level },
      },
      drills,
    )!;
    assert.equal(saved.profile.startingOverall, rating);
    assert.equal(
      restoreAppData(JSON.stringify(saved), drills).onboardingAnswers?.playingLevel,
      level,
    );
  }
  for (const [years, rating] of [
    ["Less than 1 year", 20],
    ["1–2 years", 30],
    ["2–5 years", 40],
    ["5+ years", 50],
  ] as const) {
    assert.equal(startingOverallForExperience(years), rating);
    assert.deepEqual(sanitizeOnboardingAnswers({ years }), { years });
  }
  assert.equal(sanitizeOnboardingAnswers({ playingLevel: "Pro" }), undefined);
});
