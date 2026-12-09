import { Zip, ZipPassThrough, strToU8 } from "fflate";
import type {
  PackageAsset,
  PackageContent,
  PackageManifest,
  PackageProgress,
} from "./packageTypes";
import { standalonePlayer } from "./standalonePlayer";
export const MAX_PACKAGE_MEDIA_BYTES = 32 * 1024 * 1024;
export const MAX_PACKAGE_BYTES = 40 * 1024 * 1024;
export function checkCancelled(signal?: AbortSignal) {
  if (signal?.aborted) {
    const error = Error("Package cancelled.");
    error.name = "AbortError";
    throw error;
  }
}
export type PackageBuildOptions = {
  readAsset: (asset: PackageAsset, signal?: AbortSignal) => Promise<Uint8Array>;
  sha256: (bytes: Uint8Array) => Promise<string>;
  signal?: AbortSignal;
  onProgress?: (progress: PackageProgress) => void;
  now?: Date;
};
const yieldFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
export async function createProgramPackage(
  content: PackageContent,
  options: PackageBuildOptions,
) {
  const { signal, onProgress, sha256 } = options;
  checkCancelled(signal);
  const expected = content.assets.reduce((total, asset) => total + asset.bytes, 0);
  if (
    expected > MAX_PACKAGE_MEDIA_BYTES ||
    content.assets.some((asset) => !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0)
  )
    throw Error("This package exceeds the 32 MB media limit.");
  const paths = content.assets.map((asset) => asset.file);
  if (
    new Set(paths).size !== paths.length ||
    paths.some((path) => !/^assets\/[a-zA-Z0-9_./-]+$/.test(path) || path.includes(".."))
  )
    throw Error("Invalid package asset paths.");
  const manifest: PackageManifest = {
    schemaVersion: 1,
    programId: content.program.id,
    programName: content.program.name,
    createdAt: (options.now ?? new Date()).toISOString(),
    missingVideoIds: content.drills
      .filter((drill) => !drill.video)
      .map((drill) => drill.id),
    files: [],
  };
  const chunks: Uint8Array[] = [];
  let zipBytes = 0;
  let zipError: Error | undefined;
  const zip = new Zip((error, chunk) => {
    if (error) {
      zipError = error;
      return;
    }
    zipBytes += chunk.length;
    if (zipBytes > MAX_PACKAGE_BYTES) {
      zipError = Error("Package exceeds the 40 MB export limit.");
      return;
    }
    chunks.push(chunk);
  });
  const append = async (file: string, bytes: Uint8Array) => {
    checkCancelled(signal);
    manifest.files.push({ file, bytes: bytes.length, sha256: await sha256(bytes) });
    checkCancelled(signal);
    const entry = new ZipPassThrough(file);
    zip.add(entry);
    entry.push(bytes, true);
    if (zipError) throw zipError;
    await yieldFrame();
  };
  try {
    let completed = 0;
    onProgress?.({ phase: "media", completed, total: expected });
    for (const asset of content.assets) {
      checkCancelled(signal);
      const bytes = await options.readAsset(asset, signal);
      checkCancelled(signal);
      if (bytes.length !== asset.bytes || (await sha256(bytes)) !== asset.sha256)
        throw Error(
          `A bundled file failed verification (${asset.file.split("/").pop()}). Retry after updating the app.`,
        );
      await append(asset.file, bytes);
      completed += bytes.length;
      onProgress?.({ phase: "media", completed, total: expected });
    }
    onProgress?.({ phase: "archive", completed: expected, total: expected });
    await append("program.json", strToU8(JSON.stringify(content, null, 2)));
    await append("index.html", strToU8(standalonePlayer(content)));
    await append(
      "ATTRIBUTION.txt",
      strToU8(
        content.drills
          .map((drill) =>
            [
              drill.name,
              `Photo: ${JSON.stringify(drill.photo.attribution)}`,
              ...(drill.video
                ? [`Video: ${JSON.stringify(drill.video.attribution)}`]
                : ["Video: not included; written guide and photo available."]),
            ].join("\n"),
          )
          .join("\n\n"),
      ),
    );
    await append(
      "README.txt",
      strToU8(
        `Breakaway ${content.program.name}\nExtract the whole ZIP, then open index.html in a browser. Keep the assets folder beside it. No server or internet connection is needed after extraction.\nUse local video controls; some phone file viewers do not execute HTML. If needed open the extracted folder on a desktop browser.\nThis package contains the authored program, guides and available examples, not your personal schedule or saved history. Program routines are illustrative, not coach-vetted. Follow equipment and space requirements.\nMedia source/license URLs are attribution text only and are never requested by the player. Missing video IDs: ${manifest.missingVideoIds.join(", ")}.\nmanifest.json lists SHA-256 checksums for every other file.\n`,
      ),
    );
    checkCancelled(signal);
    const entry = new ZipPassThrough("manifest.json");
    zip.add(entry);
    entry.push(strToU8(JSON.stringify(manifest, null, 2)), true);
    zip.end();
    if (zipError) throw zipError;
    checkCancelled(signal);
    const bytes = new Uint8Array(zipBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return { name: `breakaway-${content.program.id}.zip`, bytes, manifest };
  } catch (error) {
    zip.terminate();
    throw error;
  }
}
