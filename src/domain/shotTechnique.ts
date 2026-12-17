import {
  validTargetMetadata,
  validBodyRegionFeedback,
  targetMetadataMatches,
  type TargetResultMetadata,
  type BodyRegionObservation,
} from "./shotTarget";
import type { JointResult } from "../coachAi/service";
import { directCoachingText } from "./coachingFeedback";

export const TECHNIQUE_CATEGORIES = [
  "body_control",
  "striking_action",
  "follow_through",
] as const;
export type ShotTechnique = TargetResultMetadata & {
  target?: { sourceSha256: string; selectionHash: string };
  targetConfirmed?: boolean;
  bodyRegions?: BodyRegionObservation[];
  source: "gemini" | "openai";
  subjective: true;
  label: "AI coaching estimate";
  score: number | null;
  confidence: "low" | "medium" | "high";
  shotStyle: string;
  summary: string;
  limitations: string;
  categories: {
    id: (typeof TECHNIQUE_CATEGORIES)[number];
    score: number | null;
    reason: string;
    timestampSeconds: number | null;
  }[];
  /** Explicit provider-identified positives; absent on historical reports. */
  strengths?: {
    categoryId: (typeof TECHNIQUE_CATEGORIES)[number];
    text: string;
    timestampSeconds: number;
  }[];
  improvement: { text: string; timestampSeconds: number } | null;
  durationSeconds: number;
  sampledFrames: number;
  pose?: JointResult | null;
};
const text = (v: unknown, max: number) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
const score = (v: unknown) =>
  v === null || (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100);
/** Server derives the total; reject invented, inconsistent or out-of-clip evidence. */
export function validShotTechnique(
  value: unknown,
  duration: number,
): value is ShotTechnique {
  if (!value || typeof value !== "object") return false;
  const v = value as ShotTechnique;
  const stamp = (t: unknown) =>
    typeof t === "number" && Number.isFinite(t) && t >= 0 && t <= duration;
  if (
    !validTargetMetadata(v, duration) ||
    !validBodyRegionFeedback(v, duration) ||
    !["gemini", "openai"].includes(v.source) ||
    v.subjective !== true ||
    v.label !== "AI coaching estimate" ||
    !score(v.score) ||
    !["low", "medium", "high"].includes(v.confidence) ||
    !text(v.shotStyle, 160) ||
    !text(v.summary, 1200) ||
    !text(v.limitations, 1200) ||
    !Number.isFinite(v.durationSeconds) ||
    Math.abs(v.durationSeconds - duration) > 0.6 ||
    !Number.isInteger(v.sampledFrames) ||
    v.sampledFrames < 1 ||
    v.sampledFrames > 100 ||
    !Array.isArray(v.categories) ||
    v.categories.length !== 3
  )
    return false;
  if (
    !TECHNIQUE_CATEGORIES.every(
      (id) => v.categories.filter((c) => c?.id === id).length === 1,
    )
  )
    return false;
  if (
    !v.categories.every(
      (c) =>
        score(c.score) &&
        text(c.reason, 1000) &&
        (c.timestampSeconds === null || stamp(c.timestampSeconds)) &&
        (c.score === null || c.timestampSeconds !== null),
    )
  )
    return false;
  if (
    v.strengths !== undefined &&
    (!Array.isArray(v.strengths) ||
      v.strengths.length > 3 ||
      !v.strengths.every(
        (strength) =>
          strength &&
          text(strength.text, 1000) &&
          stamp(strength.timestampSeconds) &&
          v.categories.some(
            (category) =>
              category.id === strength.categoryId &&
              category.score !== null &&
              category.timestampSeconds === strength.timestampSeconds,
          ),
      ))
  )
    return false;
  if (
    v.improvement !== null &&
    (!v.improvement ||
      !text(v.improvement.text, 1000) ||
      !stamp(v.improvement.timestampSeconds))
  )
    return false;
  // New feedback contracts must include a usable cue tied to a scored area.
  if (
    v.strengths !== undefined &&
    v.score !== null &&
    (!v.improvement ||
      !directCoachingText(v.improvement.text) ||
      !v.categories.some(
        (category) =>
          category.score !== null &&
          category.timestampSeconds === v.improvement!.timestampSeconds,
      ))
  )
    return false;
  if (
    v.targetSelection &&
    (!v.targetAssociation?.frames.every((f) => f.status === "tracked") ||
      v.categories.some(
        (c) =>
          c.timestampSeconds !== null &&
          !v.targetAssociation?.frames.some(
            (f) => Math.abs(f.timestampSeconds - c.timestampSeconds!) <= 0.00011,
          ),
      ) ||
      (v.improvement !== null &&
        !v.targetAssociation?.frames.some(
          (f) =>
            Math.abs(f.timestampSeconds - v.improvement!.timestampSeconds) <= 0.00011,
        )))
  )
    return false;
  if (
    v.pose != null &&
    (!validTargetMetadata(v.pose, duration) || !targetMetadataMatches(v, v.pose))
  )
    return false;
  if (
    v.targetConfirmed === false &&
    (v.score !== null ||
      v.improvement !== null ||
      v.categories.some((c) => c.score !== null))
  )
    return false;
  if (v.score === null)
    return (
      v.confidence === "low" &&
      v.improvement === null &&
      !v.strengths?.length &&
      v.categories.every((c) => c.score === null)
    );
  const scored = v.categories.filter((category) => category.score !== null);
  // Only evidence-backed categories contribute. A visible zero is still evidence.
  return (
    scored.length > 0 &&
    v.score ===
      Math.round(
        scored.reduce((total, category) => total + category.score!, 0) / scored.length,
      )
  );
}

export const SHOT_TECHNIQUE_UNGRADED_MESSAGE =
  "This review has no technique score. Analyze again to estimate the technique visible in your clip.";

export const SHOT_TECHNIQUE_UNGRADABLE_MESSAGE =
  "This clip could not be graded. Record one clear shot with your whole body, the ball and the follow-through visible, then try again.";

/** Nullable historical/provider abstentions remain readable, but are never graded success. */
export function gradedShotTechnique(
  value: unknown,
  duration: number,
): value is ShotTechnique & { score: number } {
  return validShotTechnique(value, duration) && value.score !== null;
}
