import { File, FileMode, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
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
  if (!(await Sharing.isAvailableAsync()))
    throw new Error(
      "Sharing is unavailable on this device. Your saved replay is unchanged.",
    );
  checkReplayExport(signal);
  const original = new File(uri);
  if (!original.exists || original.size !== record.bytes)
    throw new Error(
      "The saved video could not be verified. Keep the original and reopen the clip before exporting.",
    );
  const handle = original.open(FileMode.ReadOnly);
  let header: Uint8Array;
  try {
    header = await handle.readBytes(Math.min(4096, original.size));
  } finally {
    handle.close();
  }
  checkReplayExport(signal);
  const container = replayContainer(header);
  const output = new File(
    Paths.cache,
    `${Date.now()}-${replayExportName(record, kind, container.extension)}`,
  );
  try {
    if (kind === "video") {
      await original.copy(output);
      if (output.size !== record.bytes)
        throw new Error(
          "The video copy did not finish. Free some device space and retry.",
        );
    } else {
      output.create();
      output.write(replayReportArtifact(record));
    }
    checkReplayExport(signal);
    await Sharing.shareAsync(output.uri, {
      mimeType: kind === "video" ? container.mime : "application/json",
      UTI: kind === "video" ? container.uti : "public.json",
    });
    // Native share completion cannot distinguish saving, dismissal or cancellation.
    return "share-sheet-closed";
  } finally {
    try {
      if (output.exists) output.delete();
    } catch {
      /* Keep saved replay untouched if temporary cleanup fails. */
    }
  }
};
