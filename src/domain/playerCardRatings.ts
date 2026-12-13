import { profileSkills, type skillProfile } from "./skillProfile";
import type { Profile } from "./model";
import {
  sanitizeTrainingNeeds,
  type HelpArea,
  type TrainingNeedAnswers,
} from "./trainingNeeds";

export type StartingStats = Record<(typeof profileSkills)[number]["id"], number>;

/** Frozen game values only; never evidence of measured ability. */
export function isStartingStats(
  value: unknown,
  overall?: number,
): value is StartingStats {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const stats = value as Record<string, unknown>;
  if (
    Object.keys(stats).length !== 6 ||
    !profileSkills.every(
      ({ id }) =>
        Number.isInteger(stats[id]) &&
        (stats[id] as number) >= 1 &&
        (stats[id] as number) <= 100,
    )
  )
    return false;
  const mean = profileSkills.reduce((sum, { id }) => sum + (stats[id] as number), 0) / 6;
  return (
    isStartingOverall(mean) &&
    (overall === undefined || overall === mean) &&
    profileSkills.every(({ id }) => Math.abs((stats[id] as number) - mean) <= 18)
  );
}

const roleOffsets: Record<NonNullable<Profile["position"]>, readonly number[]> = {
  Goalkeeper: [-3, -6, 1, -4, 6, 6],
  Defender: [-2, -6, -1, -3, 6, 6],
  Midfielder: [3, -4, 5, 4, -4, -4],
  Forward: [0, 6, -2, 6, -6, -4],
  "Still exploring": [0, 0, 0, 0, 0, 0],
};
const detailedRoles: Record<string, NonNullable<Profile["position"]>> = {
  ST: "Forward",
  LW: "Forward",
  RW: "Forward",
  AM: "Midfielder",
  LM: "Midfielder",
  CM: "Midfielder",
  RM: "Midfielder",
  DM: "Midfielder",
  LB: "Defender",
  RB: "Defender",
  CB: "Defender",
  GK: "Goalkeeper",
  Exploring: "Still exploring",
};
type StartingAnswers = TrainingNeedAnswers & { positionDetail?: string };
const needSkills: Partial<Record<HelpArea, (keyof StartingStats)[]>> = {
  "ball-close": ["dribbling"],
  "first-touch": ["dribbling"],
  "beating-defender": ["dribbling"],
  passing: ["passing"],
  finishing: ["shooting"],
  "weaker-foot": ["passing", "shooting"],
  defending: ["defending"],
  quickness: ["pace"],
  stamina: ["physical"],
};

/** Only selected skill needs affect the card; unsure and lifestyle answers are neutral. */
export function startingStatsForOnboarding(
  overall: StartingOverall,
  position?: Profile["position"],
  answers: StartingAnswers = {},
): StartingStats {
  const needs = sanitizeTrainingNeeds(answers as Record<string, unknown>);
  const role =
    answers.positionDetail && Object.hasOwn(detailedRoles, answers.positionDetail)
      ? detailedRoles[answers.positionDetail]
      : position;
  const offsets = [
    ...(role && Object.hasOwn(roleOffsets, role)
      ? roleOffsets[role]
      : roleOffsets["Still exploring"]),
  ];
  const penalties: Partial<StartingStats> = {};
  for (const need of needs.helpAreas ?? []) {
    const targets = needSkills[need] ?? [];
    const primary = need === needs.priority || needs.helpAreas?.length === 1;
    // A two-stat weak-foot priority must remain visible even when every area was selected.
    const penalty = targets.length === 2 ? (primary ? 9 : 3) : primary ? 12 : 6;
    for (const id of targets) penalties[id] = Math.max(penalties[id] ?? 0, penalty);
  }
  const values = profileSkills.map(
    ({ id }, index) => overall + offsets[index] - (penalties[id] ?? 0),
  );
  // Spread the penalty budget evenly, retaining whole values and the chosen exact mean.
  const meanOffset = (overall * 6 - values.reduce((sum, n) => sum + n, 0)) / 6;
  const balanced = values.map((n) =>
    Math.max(overall - 18, Math.min(overall + 18, Math.floor(n + meanOffset))),
  );
  let remaining = overall * 6 - balanced.reduce((sum, n) => sum + n, 0);
  for (let i = 0; remaining > 0; i = (i + 1) % 6) {
    if (balanced[i] < overall + 18) {
      balanced[i]++;
      remaining--;
    }
  }
  return Object.fromEntries(
    profileSkills.map(({ id }, index) => [id, balanced[index]]),
  ) as StartingStats;
}

/** Replays keep the first frozen distribution; legacy players without evidence stay uniform. */
export function onboardingStartingStats(
  data: {
    onboarded: boolean;
    profile: Pick<Profile, "startingOverall" | "startingStats">;
  },
  overall: StartingOverall | undefined,
  position?: Profile["position"],
  answers?: StartingAnswers,
): StartingStats | undefined {
  return (
    data.profile.startingStats ??
    (!data.onboarded && overall !== undefined
      ? startingStatsForOnboarding(overall, position, answers)
      : undefined)
  );
}

export const startingPlayerCardRating = 50;

export const experienceStartingRatings = [
  { level: "Beginner", rating: 20, trainingExperience: "New to training" },
  { level: "Developing", rating: 30, trainingExperience: "Some experience" },
  { level: "Intermediate", rating: 40, trainingExperience: "Some experience" },
  { level: "Advanced", rating: 50, trainingExperience: "Some experience" },
] as const;
export type StartingOverall = (typeof experienceStartingRatings)[number]["rating"];
export function isStartingOverall(value: unknown): value is StartingOverall {
  return experienceStartingRatings.some((choice) => choice.rating === value);
}
export function startingOverallForExperience(
  experience?: string,
): StartingOverall | undefined {
  const choice = experienceStartingRatings.find((item) => item.level === experience);
  if (choice) return choice.rating;
  // Earlier setup saves used four year ranges. Keep them readable without rewriting players.
  const legacyYears = ["Less than 1 year", "1–2 years", "2–5 years", "5+ years"];
  const index = legacyYears.indexOf(experience ?? "");
  return experienceStartingRatings[index]?.rating;
}

/** A first setup can choose a baseline; existing players retain their saved starting value. */
export function onboardingStartingOverall(
  data: { onboarded: boolean; profile: { startingOverall?: StartingOverall } },
  experience?: string,
): StartingOverall | undefined {
  return (
    data.profile.startingOverall ??
    (data.onboarded ? undefined : startingOverallForExperience(experience))
  );
}

/** Card presentation only. Starting values never become saved test results. */
export function playerCardRatings(
  profile: ReturnType<typeof skillProfile>,
  startingRating: number = startingPlayerCardRating,
  startingStats?: StartingStats,
) {
  const baseline = isStartingOverall(startingRating)
    ? startingRating
    : startingPlayerCardRating;
  const frozen = isStartingStats(startingStats, baseline) ? startingStats : undefined;
  const skills = profile.skills.map((skill) => ({
    ...skill,
    rating: skill.rating ?? frozen?.[skill.id] ?? baseline,
    starting: skill.rating === null,
  }));
  return {
    skills,
    overall: Math.round(
      skills.reduce((sum, skill) => sum + skill.rating, 0) / skills.length,
    ),
    ...(frozen ? { startingStats: frozen } : {}),
    tested: profile.coverage,
    starting: skills.some((skill) => skill.starting),
  };
}
