import type { ReplayExportAdapter } from "./export";
import {
  checkReplayExport,
  replayContainer,
  replayExportName,
  replayReportArtifact,
} from "./exportArtifact";
export const exportReplayFile: ReplayExportAdapter = async (
  record,
  uri,
  kind,
  signal,
) => {
  const response = await fetch(uri, { signal });
  if (!response.ok)
    throw new Error("Could not read this saved video. Reopen it and retry exporting.");
  const video = await response.blob();
  if (video.size !== record.bytes)
    throw new Error(
      "The saved video size does not match its record. Keep the original and retry with a fresh clip.",
    );
  const container = replayContainer(
    new Uint8Array(await video.slice(0, 4096).arrayBuffer()),
  );
  checkReplayExport(signal);
  const blob =
    kind === "video"
      ? video
      : new Blob([replayReportArtifact(record)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  try {
    checkReplayExport(signal);
    link.href = url;
    link.download = replayExportName(record, kind, container.extension);
    document.body.appendChild(link);
    link.click();
    // Keep URL/lease ownership through browser consumption of the download request.
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    return "download-requested";
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
};
