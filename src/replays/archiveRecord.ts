import type { SavedReplay } from "./repository";
import type { JointResult } from "../coachAi/service";
import type { TargetResultMetadata } from "../domain/shotTarget";
function pick<T extends object, K extends keyof T>(
  value: T,
  keys: readonly K[],
): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) if (value[key] !== undefined) result[key] = value[key];
  return result;
}
function targetMetadata(value: TargetResultMetadata): TargetResultMetadata {
  return {
    ...(value.targetSelection
      ? {
          targetSelection: {
            ...pick(value.targetSelection, [
              "version",
              "sourceSha256",
              "timestampSeconds",
            ]),
            point: pick(value.targetSelection.point, ["x", "y"]),
          },
        }
      : {}),
    ...(value.targetAssociation
      ? {
          targetAssociation: {
            ...pick(value.targetAssociation, [
              "version",
              "method",
              "selectionHash",
              "limitations",
            ]),
            frames: value.targetAssociation.frames.map((frame) => ({
              ...pick(frame, ["timestampSeconds", "status", "confidence"]),
              ...(frame.box
                ? { box: pick(frame.box, ["x", "y", "width", "height"]) }
                : {}),
            })),
          },
        }
      : {}),
  };
}
function pose(value: JointResult): JointResult {
  return {
    ...targetMetadata(value),
    ...pick(value, [
      "durationSeconds",
      "width",
      "height",
      "sampleFps",
      "fullBodyVisible",
      "visibleFrameFraction",
      "limitations",
    ]),
    frames: value.frames.map((frame) => ({
      timestampSeconds: frame.timestampSeconds,
      joints: frame.joints.map((joint) =>
        joint ? pick(joint, ["x", "y", "visibility"]) : null,
      ),
    })),
  };
}
/** Preserve every schema field while excluding unrelated or injected storage fields. */
export function archiveRecord(record: SavedReplay): SavedReplay {
  const result = {
    ...pick(record, [
      "version",
      "updatedAt",
      "id",
      "createdAt",
      "title",
      "tags",
      "bytes",
    ]),
    analysis: {
      ...pick(record.analysis, [
        "version",
        "width",
        "height",
        "fps",
        "sampleFps",
        "duration",
        "detector",
        "model",
        "acceptedFrames",
        "totalFrames",
      ]),
      frames: record.analysis.frames.map((frame) =>
        pick(frame, ["time", "x", "y", "trackId", "confidence", "radius"]),
      ),
    },
  } as SavedReplay;
  const report = record.report;
  if (report) {
    const technique = report.technique;
    result.report = {
      ...pick(report, ["version", "kickingFoot", "showPose", "showLabels"]),
      measurement: pick(report.measurement, ["distance", "start", "end"]),
      pose: report.pose ? pose(report.pose) : null,
      technique: technique
        ? {
            ...pick(technique, [
              "source",
              "subjective",
              "label",
              "score",
              "confidence",
              "shotStyle",
              "summary",
              "limitations",
              "durationSeconds",
              "sampledFrames",
            ]),
            ...targetMetadata(technique),
            ...(technique.target
              ? { target: pick(technique.target, ["sourceSha256", "selectionHash"]) }
              : {}),
            ...pick(technique, ["targetConfirmed"]),
            ...(technique.bodyRegions
              ? {
                  bodyRegions: technique.bodyRegions.map((region) =>
                    pick(region, ["region", "observation", "timestampSeconds"]),
                  ),
                }
              : {}),
            categories: technique.categories.map((category) =>
              pick(category, ["id", "score", "reason", "timestampSeconds"]),
            ),
            improvement: technique.improvement
              ? pick(technique.improvement, ["text", "timestampSeconds"])
              : null,
            ...(technique.pose === undefined
              ? {}
              : { pose: technique.pose ? pose(technique.pose) : null }),
          }
        : null,
    };
  }
  return result;
}

export function archiveSourceMatches(record: SavedReplay, sha256: string) {
  const report = record.report;
  const hashes = [
    report?.pose?.targetSelection?.sourceSha256,
    report?.technique?.targetSelection?.sourceSha256,
    report?.technique?.target?.sourceSha256,
    report?.technique?.pose?.targetSelection?.sourceSha256,
  ];
  return hashes.every((value) => value === undefined || value === sha256);
}
