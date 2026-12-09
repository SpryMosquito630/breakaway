import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
export async function exportDiagnosticFile(content: string) {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable on this device.");
  const file = new File(Paths.cache, `breakaway-diagnostics-${Date.now()}.json`);
  try {
    file.create();
    file.write(content);
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
    });
    return "Share sheet closed. Save the file to keep your counts.";
  } finally {
    try {
      file.delete();
    } catch {}
  }
}
