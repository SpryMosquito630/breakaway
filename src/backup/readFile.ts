import { File } from "expo-file-system";
import { MAX_TRAINING_BACKUP_CHARS } from "../domain/trainingBackup";
export async function readTrainingFile(): Promise<string | null> {
  const chosen = await File.pickFileAsync({ mimeTypes: ["application/json"] });
  if (chosen.canceled) return null;
  const file = chosen.result;
  if (
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > MAX_TRAINING_BACKUP_CHARS
  )
    throw Error("Choose a backup under 5 MB.");
  const raw = await file.text();
  if (raw.length > MAX_TRAINING_BACKUP_CHARS) throw Error("Choose a backup under 5 MB.");
  return raw;
}
