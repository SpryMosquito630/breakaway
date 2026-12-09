import { File } from "expo-file-system";
export async function readExchangeFile(): Promise<string | null> {
  const chosen = await File.pickFileAsync({ mimeTypes: ["application/json"] });
  if (chosen.canceled) return null;
  const file = chosen.result;
  if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > 128 * 1024)
    throw Error("Choose an exchange file under 128 KB.");
  return file.text();
}
