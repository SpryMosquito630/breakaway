import { targetMetadataMatches } from "../domain/shotTarget";
import type { JointResult } from "../coachAi/service";
import { validShotPose, poseMatchesVideo } from "../domain/shotPose";
import { validShotTechnique, type ShotTechnique } from "../domain/shotTechnique";
import type { ShotSpeedMeasurement } from "../domain/shotSpeed";
import type { ReplayAnalysis } from "../domain/replay";

export type ReplayReport = {
  version: 1;
  pose: JointResult | null;
  technique: ShotTechnique | null;
  measurement: ShotSpeedMeasurement;
  kickingFoot: "left" | "right" | null;
  showPose: boolean;
  showLabels: boolean;
};
function boundedReport(value: ReplayReport) {
  try {
    return JSON.stringify(value).length <= 8 * 1024 * 1024;
  } catch {
    // Deeply nested unknown JSON must be rejected rather than break video recovery.
    return false;
  }
}
export function validReport(value: unknown, clip: ReplayAnalysis): value is ReplayReport {
  if (!value || typeof value !== "object") return false;
  const r = value as ReplayReport;
  const stamp = (v: unknown) =>
    v === null ||
    (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= clip.duration);
  return (
    r.version === 1 &&
    (r.pose === null ||
      (validShotPose(r.pose) &&
        poseMatchesVideo(r.pose, clip.width, clip.height, clip.duration))) &&
    (r.technique === null ||
      (validShotTechnique(r.technique, clip.duration) &&
        (r.technique.pose == null ||
          (validShotPose(r.technique.pose) &&
            poseMatchesVideo(
              r.technique.pose,
              clip.width,
              clip.height,
              clip.duration,
            ))))) &&
    // Compare selected-player identities only after both imported shapes validate.
    (r.pose === null ||
      r.technique === null ||
      targetMetadataMatches(r.pose, r.technique)) &&
    !!r.measurement &&
    typeof r.measurement.distance === "string" &&
    r.measurement.distance.length <= 40 &&
    stamp(r.measurement.start) &&
    stamp(r.measurement.end) &&
    [null, "left", "right"].includes(r.kickingFoot) &&
    typeof r.showPose === "boolean" &&
    typeof r.showLabels === "boolean" &&
    boundedReport(r)
  );
}
