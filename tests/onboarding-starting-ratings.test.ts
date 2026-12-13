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
  startingStatsForOnboarding,
  isStartingStats,
} from "../src/domain/playerCardRatings";
import { skillProfile } from "../src/domain/skillProfile";
import { restoreAppData } from "../src/domain/storage";
import { trainingBackup, readTrainingBackup } from "../src/domain/trainingBackup";
import { buildTrainingPayload, parseTrainingPayload } from "../src/connected/sync";
import { playerProgressPublication } from "../src/social/playerProgressPublication";
import { initialAwardLedger } from "../src/social/awardLedger";
import { initialStreakLedger } from "../src/social/trainingStreak";
import { initialAchievementTrackLedger } from "../src/social/achievementTrackLedger";
import { parseSharedPlayerCard } from "../src/social/playerProgressResponse";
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
  playerCardRatings(
    skillProfile(false, data.assessments),
    data.profile.startingOverall,
    data.profile.startingStats,
  );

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
      card(saved).skills.every(
        (skill) =>
          skill.rating === saved.profile.startingStats?.[skill.id] && skill.starting,
      ),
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
  assert.equal(
    card(saved).overall,
    Math.round((180 - data.profile.startingStats!.passing) / 6),
  );
  assert.equal(card(saved).skills.find((skill) => skill.id === "passing")?.rating, 0);
  assert.deepEqual(saved.assessments, data.assessments);
  const { startingOverall: _omitted, ...changedProfile } = saved.profile;
  const updated = updateTrainingProfile(
    saved,
    { ...changedProfile, experience: "New to training" },
    drills,
  );
  assert.equal(updated.profile.startingOverall, 30);
  assert.equal(card(updated).overall, card(saved).overall);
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
    summary.playerCard.skills.every(
      (skill) =>
        skill.rating === data.profile.startingStats?.[skill.id] && skill.starting,
    ),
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

test("role and selected needs redistribute exact OVR and survive frozen replay, restore and publication", () => {
  for (const { level, rating } of experienceStartingRatings) {
    for (const position of [
      "Goalkeeper",
      "Defender",
      "Midfielder",
      "Forward",
      "Still exploring",
    ] as const) {
      for (const need of [
        "ball-close",
        "first-touch",
        "passing",
        "beating-defender",
        "finishing",
        "weaker-foot",
        "defending",
        "quickness",
        "stamina",
        "not-sure",
      ] as const) {
        const stats = startingStatsForOnboarding(rating, position, {
          helpAreas: [need],
          priority: need,
        });
        assert.ok(isStartingStats(stats, rating));
        assert.equal(
          Object.values(stats).reduce((sum, n) => sum + n, 0),
          rating * 6,
        );
        const neutral = startingStatsForOnboarding(rating, position);
        const id = {
          "ball-close": "dribbling",
          "first-touch": "dribbling",
          passing: "passing",
          "beating-defender": "dribbling",
          finishing: "shooting",
          "weaker-foot": "shooting",
          defending: "defending",
          quickness: "pace",
          stamina: "physical",
          "not-sure": null,
        }[need];
        if (id)
          assert.ok(stats[id as keyof typeof stats] < neutral[id as keyof typeof stats]);
        else assert.deepEqual(stats, neutral);
      }
    }
    const defender = startingStatsForOnboarding(rating, "Defender");
    assert.ok(defender.defending > rating && defender.physical > rating);
    const striker = startingStatsForOnboarding(rating, "Forward");
    assert.ok(striker.shooting > rating && striker.dribbling > rating);
    const midfield = startingStatsForOnboarding(rating, "Midfielder");
    assert.ok(
      midfield.passing > rating && midfield.pace > rating && midfield.dribbling > rating,
    );
    const saved = finishOnboardingDraft(initialData(), draft(level), drills)!;
    const replayed = finishOnboardingDraft(
      saved,
      { ...draft("Advanced"), position: "Forward" },
      drills,
      true,
    )!;
    assert.deepEqual(replayed.profile.startingStats, saved.profile.startingStats);
    for (const restored of [
      restoreAppData(JSON.stringify(saved), drills),
      readTrainingBackup(trainingBackup(saved), drills),
      parseTrainingPayload(buildTrainingPayload(saved), drills),
    ]) {
      assert.deepEqual(restored.profile.startingStats, saved.profile.startingStats);
    }
    const summary = playerProgressPublication(
      saved,
      drills,
      {
        awards: initialAwardLedger(),
        streak: initialStreakLedger(),
        tracks: initialAchievementTrackLedger(),
      },
      [],
    );
    assert.deepEqual(parseSharedPlayerCard(summary.playerCard), summary.playerCard);
  }
});

test("saved setup backfills once, invalid vectors are discarded, and explicit saved levels recover baselines", () => {
  const source = {
    ...initialData(),
    onboarded: true,
    onboardingAnswers: {
      playingLevel: "Developing",
      helpAreas: ["passing"],
      priority: "passing",
    },
    profile: { ...initialData().profile, position: "Midfielder", startingOverall: 30 },
  };
  const restored = restoreAppData(JSON.stringify(source), drills);
  assert.ok(isStartingStats(restored.profile.startingStats, 30));
  assert.ok(restored.profile.startingStats!.passing < 30);
  const changed = {
    ...restored,
    profile: { ...restored.profile, position: "Forward" },
    onboardingAnswers: { helpAreas: ["finishing"], priority: "finishing" },
  };
  assert.deepEqual(
    restoreAppData(JSON.stringify(changed), drills).profile.startingStats,
    restored.profile.startingStats,
  );
  const { startingOverall: _, ...legacyProfile } = source.profile;
  const legacy = restoreAppData(
    JSON.stringify({ ...source, profile: legacyProfile }),
    drills,
  );
  assert.equal(legacy.profile.startingOverall, 30);
  assert.deepEqual(legacy.profile.startingStats, restored.profile.startingStats);
  for (const stats of [
    { pace: 30 },
    { pace: 30, shooting: 30, passing: 30, dribbling: 30, defending: 30, physical: 31 },
  ]) {
    assert.ok(!isStartingStats(stats));
    assert.throws(() =>
      parseSharedPlayerCard({
        ...playerProgressPublication(
          restored,
          drills,
          {
            awards: initialAwardLedger(),
            streak: initialStreakLedger(),
            tracks: initialAchievementTrackLedger(),
          },
          [],
        ).playerCard,
        startingStats: stats,
      }),
    );
  }
});

test("weaker-foot priority stays below its role values when all improvement areas were selected", () => {
  const helpAreas = [
    "ball-close",
    "first-touch",
    "passing",
    "beating-defender",
    "finishing",
    "weaker-foot",
    "defending",
    "quickness",
    "stamina",
  ] as const;
  const neutral = startingStatsForOnboarding(30, "Midfielder");
  const stats = startingStatsForOnboarding(30, "Midfielder", {
    helpAreas: [...helpAreas],
    priority: "weaker-foot",
  });
  assert.ok(stats.passing < neutral.passing && stats.shooting < neutral.shooting);
  assert.ok(isStartingStats(stats, 30));
});

test("saved detailed onboarding position leads broad profile fallback during first migration", () => {
  const source = {
    ...initialData(),
    onboarded: true,
    profile: { ...initialData().profile, startingOverall: 30, position: "Forward" },
    onboardingAnswers: {
      positionDetail: "CB",
      helpAreas: ["passing"],
      priority: "passing",
    },
  };
  const restored = restoreAppData(JSON.stringify(source), drills);
  assert.deepEqual(
    restored.profile.startingStats,
    startingStatsForOnboarding(30, "Defender", {
      helpAreas: ["passing"],
      priority: "passing",
    }),
  );
  const { position: _, ...withoutRole } = source.profile;
  assert.deepEqual(
    restoreAppData(JSON.stringify({ ...source, profile: withoutRole }), drills).profile
      .startingStats,
    restored.profile.startingStats,
  );
});

test("malformed inherited property names cannot break saved setup backfill", () => {
  for (const position of ["toString", "__proto__", "constructor"]) {
    const source = {
      ...initialData(),
      onboarded: true,
      profile: { ...initialData().profile, startingOverall: 30, position },
      onboardingAnswers: { helpAreas: ["passing"], priority: "passing" },
    };
    const restored = restoreAppData(JSON.stringify(source), drills);
    assert.equal(restored.profile.position, undefined);
    assert.deepEqual(
      restored.profile.startingStats,
      startingStatsForOnboarding(30, undefined, {
        helpAreas: ["passing"],
        priority: "passing",
      }),
    );
  }
});
