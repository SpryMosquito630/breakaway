/** Generate the same real package as the app, using filesystem reads for local QA. */
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { transpileModule, ScriptTarget, ModuleKind } from "typescript";
import { unzipSync } from "fflate";
import { createProgramPackage } from "../../src/offline/packageBuilder";
const require = createRequire(import.meta.url);
for (const ext of [".webp", ".jpg", ".png", ".mp4"])
  require.extensions[ext] = (module, filename) => {
    module.exports = filename;
  };
async function main() {
  const { packageContent } = await import("../../src/offline/packageContent");
  const id = process.argv[2] ?? "midfielder-4-week";
  const output = resolve(process.argv[3] ?? "output/playwright/offline-package");
  mkdirSync(output, { recursive: true });
  const result = await createProgramPackage(packageContent(id), {
    readAsset: async (asset) => new Uint8Array(readFileSync(resolve(asset.file))),
    sha256: async (bytes) => createHash("sha256").update(bytes).digest("hex"),
  });
  writeFileSync(resolve(output, result.name), result.bytes);
  const downloadRuntime = transpileModule(
    readFileSync(resolve("src/offline/packageDownload.ts"), "utf8").replace(
      "export function",
      "function",
    ),
    { compilerOptions: { target: ScriptTarget.ES2022, module: ModuleKind.None } },
  ).outputText;
  writeFileSync(
    resolve(output, "download.html"),
    `<!doctype html><button id="download">Download program ZIP</button><script>${downloadRuntime}
document.getElementById("download").onclick=()=>downloadPackage(${JSON.stringify(result.name)}, Uint8Array.from(atob("${Buffer.from(result.bytes).toString("base64")}"),c=>c.charCodeAt(0)));</script>`,
  );

  for (const [file, bytes] of Object.entries(unzipSync(result.bytes))) {
    const target = resolve(output, "extracted", file);
    mkdirSync(resolve(target, ".."), { recursive: true });
    writeFileSync(target, bytes);
  }
  process.stdout.write(
    JSON.stringify({
      bytes: result.bytes.length,
      files: result.manifest.files.length + 1,
      path: resolve(output, "extracted/index.html"),
    }) + "\n",
  );
}
void main();
