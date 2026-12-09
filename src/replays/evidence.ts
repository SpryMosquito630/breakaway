import { validShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
export const techniqueLabels = {
  body_control: "Body control",
  striking_action: "Striking action",
  follow_through: "Follow-through",
};
export type TechniqueMoment = { id: string; title: string; text: string; time: number };
/** Only provider-linked observations from a validated report become seek targets. */
export function techniqueMoments(
  review: ShotTechnique | null,
  duration: number,
): TechniqueMoment[] {
  if (!review || !validShotTechnique(review, duration)) return [];
  const moments: TechniqueMoment[] = review.categories.flatMap((category) =>
    category.timestampSeconds === null
      ? []
      : [
          {
            id: category.id,
            title: techniqueLabels[category.id],
            text: category.reason,
            time: category.timestampSeconds,
          },
        ],
  );
  if (review.improvement)
    moments.push({
      id: "improvement",
      title: "Next shot",
      text: review.improvement.text,
      time: review.improvement.timestampSeconds,
    });
  return moments.sort((a, b) => a.time - b.time);
}
