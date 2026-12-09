import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
export async function exportExchangeFile(content: string, kind: "progress" | "session") {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable on this device.");
  const file = new File(Paths.cache, `breakaway-${kind}-${Date.now()}.json`);
  try {
    file.create();
    file.write(content);
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
    });
    return "Share sheet closed. Save or send the file to share it.";
  } finally {
    try {
      file.delete();
    } catch {}
  }
}
