export async function readExchangeFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.oncancel = () => resolve(null);
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      if (file.size > 128 * 1024)
        return reject(Error("Choose an exchange file under 128 KB."));
      try {
        resolve(await file.text());
      } catch {
        reject(Error("This file could not be read."));
      }
    };
    input.click();
  });
}
