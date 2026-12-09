import { validSavedReplay, type SavedReplay } from "./repository";
import type { JointResult } from "../coachAi/service";
export type ReplayExportKind = "video" | "report";
export type ReplayExportResult = "download-requested" | "share-sheet-closed";
/** Container labels follow actual signature bytes; unknown data stays .bin. */
export function replayContainer(header: Uint8Array) {
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...header.slice(start, end));
  if (header.length >= 12 && ascii(4, 8) === "ftyp")
    return ascii(8, 12) === "qt  "
      ? { extension: "mov", mime: "video/quicktime", uti: "com.apple.quicktime-movie" }
      : { extension: "mp4", mime: "video/mp4", uti: "public.mpeg-4" };
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    const text = ascii(0, header.length);
    if (text.includes("webm"))
      return { extension: "webm", mime: "video/webm", uti: "public.movie" };
    if (text.includes("matroska"))
      return { extension: "mkv", mime: "video/x-matroska", uti: "public.movie" };
  }
  return { extension: "bin", mime: "application/octet-stream", uti: "public.data" };
}
export const replayExportName = (
  record: SavedReplay,
  kind: ReplayExportKind,
  extension = "bin",
) =>
  `breakaway-${record.id}-${kind === "video" ? `original.${extension}` : "report.json"}`;
function pose(value: JointResult | null | undefined) {
  if (!value) return null;
  return {
    durationSeconds: value.durationSeconds,
    width: value.width,
    height: value.height,
    sampleFps: value.sampleFps,
    fullBodyVisible: value.fullBodyVisible,
    visibleFrameFraction: value.visibleFrameFraction,
    limitations: value.limitations,
    frames: value.frames.map((frame) => ({
      timestampSeconds: frame.timestampSeconds,
      joints: frame.joints.map((joint) =>
        joint ? { x: joint.x, y: joint.y, visibility: joint.visibility } : null,
      ),
    })),
  };
}
/** Explicitly copy known report fields: unrelated storage fields are never exported. */
export function replayReportArtifact(
  record: SavedReplay,
  exportedAt = new Date().toISOString(),
) {
  if (!validSavedReplay(record))
    throw new Error(
      "This replay report could not be validated. Reopen the clip before exporting.",
    );
  const technique = record.report?.technique;
  const report = record.report;
  const {
    width,
    height,
    duration,
    fps,
    sampleFps,
    detector,
    model,
    acceptedFrames,
    totalFrames,
  } = record.analysis;
  return (
    JSON.stringify(
      {
        format: "breakaway-replay-report",
        version: 1,
        exportedAt,
        scope: "report-provenance-only",
        notice:
          "Video bytes are not included. This JSON is a portable record of observations and manual marks, not an importable replay archive or a full app backup. The local replay ID is not a content hash and cannot verify another clip.",
        video: {
          savedReplayId: record.id,
          bytes: record.bytes,
          contentHash: null,
          width,
          height,
          durationSeconds: duration,
        },
        replay: {
          id: record.id,
          title: record.title,
          tags: record.tags ?? [],
          createdAt: record.createdAt,
          updatedAt: record.updatedAt ?? null,
          analysis: {
            width,
            height,
            duration,
            fps: typeof fps === "number" && Number.isFinite(fps) ? fps : undefined,
            sampleFps:
              typeof sampleFps === "number" && Number.isFinite(sampleFps)
                ? sampleFps
                : undefined,
            detector: typeof detector === "string" ? detector : undefined,
            model: typeof model === "string" ? model : undefined,
            acceptedFrames:
              typeof acceptedFrames === "number" && Number.isFinite(acceptedFrames)
                ? acceptedFrames
                : undefined,
            totalFrames:
              typeof totalFrames === "number" && Number.isFinite(totalFrames)
                ? totalFrames
                : undefined,
            frames: record.analysis.frames.map((frame) => ({
              time: frame.time,
              x: frame.x,
              y: frame.y,
              trackId: frame.trackId,
              confidence: frame.confidence,
              radius: frame.radius,
            })),
          },
          report: report
            ? {
                version: report.version,
                pose: pose(report.pose),
                technique: technique
                  ? {
                      source: technique.source,
                      subjective: technique.subjective,
                      label: technique.label,
                      score: technique.score,
                      confidence: technique.confidence,
                      shotStyle: technique.shotStyle,
                      summary: technique.summary,
                      limitations: technique.limitations,
                      categories: technique.categories.map((category) => ({
                        id: category.id,
                        score: category.score,
                        reason: category.reason,
                        timestampSeconds: category.timestampSeconds,
                      })),
                      improvement: technique.improvement
                        ? {
                            text: technique.improvement.text,
                            timestampSeconds: technique.improvement.timestampSeconds,
                          }
                        : null,
                      durationSeconds: technique.durationSeconds,
                      sampledFrames: technique.sampledFrames,
                      pose: pose(technique.pose),
                    }
                  : null,
                measurement: {
                  distance: report.measurement.distance,
                  start: report.measurement.start,
                  end: report.measurement.end,
                },
                kickingFoot: report.kickingFoot,
                showPose: report.showPose,
                showLabels: report.showLabels,
              }
            : null,
        },
      },
      null,
      2,
    ) + "\n"
  );
}
export function checkReplayExport(signal: AbortSignal) {
  if (signal.aborted) {
    const error = new Error("Replay export canceled.");
    error.name = "AbortError";
    throw error;
  }
}
