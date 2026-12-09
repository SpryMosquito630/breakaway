import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File } from "expo-file-system";
export async function exportProgressReport(html: string) {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable on this device.");
  const result = await Print.printToFileAsync({ html });
  try {
    await Sharing.shareAsync(result.uri, {
      mimeType: "application/pdf",
      UTI: "com.adobe.pdf",
    });
    return "Share sheet closed. Save the PDF to keep your report.";
  } finally {
    try {
      new File(result.uri).delete();
    } catch {}
  }
}
