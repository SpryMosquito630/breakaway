import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as Crypto from "expo-crypto";
import { packageContent } from "./packageContent";
import { packageAssets } from "./packageAssets";
import {
  checkCancelled,
  createProgramPackage,
  MAX_PACKAGE_BYTES,
} from "./packageBuilder";
import type { PackageProgress } from "./packageTypes";
export type ExportPackageOptions = {
  signal?: AbortSignal;
  onProgress?: (progress: PackageProgress) => void;
};
export async function exportProgramPackage(
  id: string,
  options: ExportPackageOptions = {},
) {
  if (!(await Sharing.isAvailableAsync()))
    throw Error("File sharing is unavailable on this device.");
  const content = packageContent(id);
  // Archive construction is memory-bounded separately. Leave space for one temporary ZIP.
  if (Paths.availableDiskSpace < MAX_PACKAGE_BYTES + 8 * 1024 * 1024)
    throw Error(
      "There is not enough free storage for the temporary ZIP. Free some device storage, then try again.",
    );
  const result = await createProgramPackage(content, {
    ...options,
    sha256: async (bytes) =>
      Array.from(
        new Uint8Array(
          await Crypto.digest(
            Crypto.CryptoDigestAlgorithm.SHA256,
            Uint8Array.from(bytes),
          ),
        ),
      )
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(""),
    readAsset: async (asset, signal) => {
      checkCancelled(signal);
      const bundled = packageAssets[asset.file];
      if (bundled === undefined)
        throw Error("A bundled asset is unavailable. Update the app, then retry.");
      const local =
        typeof bundled === "number"
          ? Asset.fromModule(bundled)
          : Asset.fromURI(typeof bundled === "string" ? bundled : bundled.uri);
      await local.downloadAsync();
      checkCancelled(signal);
      const file = new File(local.localUri ?? local.uri);
      if (!file.exists || file.size !== asset.bytes)
        throw Error("A bundled file has the wrong size. Update the app, then retry.");
      return file.bytes();
    },
  });
  checkCancelled(options.signal);
  const file = new File(Paths.cache, `breakaway-package-${Date.now()}.zip`);
  try {
    file.create();
    file.write(result.bytes);
    if (file.size !== result.bytes.length)
      throw Error(
        "The ZIP could not be saved completely. Free device storage, then retry.",
      );
    checkCancelled(options.signal);
    options.onProgress?.({
      phase: "handoff",
      completed: result.bytes.length,
      total: result.bytes.length,
    });
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/zip",
      UTI: "public.zip-archive",
      dialogTitle: `Save ${content.program.name} offline package`,
    });
    return "Share sheet closed. Save the ZIP in Files to keep your copy.";
  } finally {
    try {
      if (file.exists) file.delete();
    } catch {}
  }
}
