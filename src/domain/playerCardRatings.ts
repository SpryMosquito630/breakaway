import type { skillProfile } from "./skillProfile";

export const startingPlayerCardRating = 50;

/** Card presentation only. Starting values never become saved test results. */
export function playerCardRatings(profile: ReturnType<typeof skillProfile>) {
  const skills = profile.skills.map((skill) => ({
    ...skill,
    rating: skill.rating ?? startingPlayerCardRating,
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
