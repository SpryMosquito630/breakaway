import type { skillProfile } from "./skillProfile";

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
) {
  const baseline = isStartingOverall(startingRating)
    ? startingRating
    : startingPlayerCardRating;
  const skills = profile.skills.map((skill) => ({
    ...skill,
    rating: skill.rating ?? baseline,
    starting: skill.rating === null,
  }));
  return {
    skills,
    overall: Math.round(
      skills.reduce((sum, skill) => sum + skill.rating, 0) / skills.length,
    ),
    tested: profile.coverage,
    starting: skills.some((skill) => skill.starting),
  };
}
