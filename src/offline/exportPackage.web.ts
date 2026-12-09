import { Asset } from "expo-asset";
import { packageContent } from "./packageContent";
import { packageAssets } from "./packageAssets";
import { checkCancelled, createProgramPackage } from "./packageBuilder";
import { downloadPackage } from "./packageDownload";
import { readBoundedResponse } from "./packageRead";
import type { ExportPackageOptions } from "./exportPackage";
export async function exportProgramPackage(
  id: string,
  options: ExportPackageOptions = {},
) {
  const result = await createProgramPackage(packageContent(id), {
    ...options,
    sha256: async (bytes) =>
      Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", Uint8Array.from(bytes))),
      )
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
    readAsset: async (asset, signal) => {
      checkCancelled(signal);
      const bundled = packageAssets[asset.file];
      if (bundled === undefined)
        throw Error("A bundled asset is unavailable. Reload the app, then retry.");
      const url =
        typeof bundled === "number"
          ? Asset.fromModule(bundled).uri
          : typeof bundled === "string"
            ? bundled
            : bundled.uri;
      const resolved = new URL(url, window.location.href);
      // Only the app's own bundled files. Never follow provider URLs or redirects.
      if (resolved.origin !== window.location.origin)
        throw Error("A bundled asset is outside this app. Reload the app, then retry.");
      const response = await fetch(resolved.href, {
        signal,
        redirect: "error",
        credentials: "same-origin",
      });
      return readBoundedResponse(response, asset.bytes, signal);
    },
  });
  checkCancelled(options.signal);
  options.onProgress?.({
    phase: "handoff",
    completed: result.bytes.length,
    total: result.bytes.length,
  });
  downloadPackage(result.name, result.bytes);
  return "ZIP download requested. Your browser manages the downloaded copy.";
}
