import { allowed, type AppData, type Drill } from "../domain/model";
import { profileForToday } from "../domain/training";
import { validShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
import { directCoachingText } from "../domain/coachingFeedback";
import { techniqueLabels } from "./evidence";
// Editorial links to existing general ball work, not model prescriptions or a ranking.
export const TECHNIQUE_PRACTICE_CANDIDATES = {
  body_control: ["foundation-stop", "sole"],
  striking_action: ["push", "wall", "partner"],
  follow_through: ["push", "partner"],
} as const;
export function techniquePracticeOptions(
  review: ShotTechnique | null,
  duration: number,
  data: AppData,
  catalog: Drill[],
  now = new Date(),
) {
  if (
    !review ||
    !validShotTechnique(review, duration) ||
    review.score === null ||
    review.confidence === "low"
  )
    return [];
  const profile = profileForToday(data, now);
  return review.categories.flatMap((category) => {
    if (category.score === null || category.timestampSeconds === null) return [];
    const reason = directCoachingText(category.reason);
    if (!reason) return [];
    const drills = TECHNIQUE_PRACTICE_CANDIDATES[category.id].flatMap((id) => {
      const drill = catalog.find((row) => row.id === id);
      return drill && allowed(drill, profile) ? [drill] : [];
    });
    return [
      {
        id: category.id,
        label: techniqueLabels[category.id],
        reason,
        time: category.timestampSeconds,
        drills,
      },
    ];
  });
}
