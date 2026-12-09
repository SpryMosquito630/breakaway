import { MAX_TRAINING_BACKUP_CHARS } from "../domain/trainingBackup";
export function readTrainingFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > MAX_TRAINING_BACKUP_CHARS)
        return reject(Error("Choose a backup under 5 MB."));
      try {
        resolve(await file.text());
      } catch {
        reject(Error("This file could not be read."));
      }
    };
    input.click();
  });
}
