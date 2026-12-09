import { Directory, File, FileMode, Paths } from "expo-file-system";
import * as Crypto from "expo-crypto";
import * as Sharing from "expo-sharing";
import {
  MAX_ARCHIVE_BYTES,
  checkArchive,
  type ArchiveClip,
  ARCHIVE_PREFIX_BYTES,
  archiveHeaderSize,
  archiveEntries,
  encodeArchiveHeader,
} from "./archive";
import type { ReplayInput, SavedReplay } from "./repository";
import type { ArchiveSource, PreparedArchive } from "./archiveService";
export async function archiveDigest(bytes: Uint8Array) {
  const hash = await Crypto.digest(
    Crypto.CryptoDigestAlgorithm.SHA256,
    new Uint8Array(bytes).buffer,
  );
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
}
export async function readArchiveVideo(uri: string, signal?: AbortSignal) {
  checkArchive(signal);
  const bytes = await new File(uri).bytes();
  checkArchive(signal);
  return bytes;
}
export async function shareArchive(bytes: Uint8Array, signal?: AbortSignal) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing is unavailable on this device.");
  const output = new File(Paths.cache, `breakaway-replays-${Date.now()}.breakaway`);
  try {
    checkArchive(signal);
    output.create();
    output.write(bytes);
    checkArchive(signal);
    await Sharing.shareAsync(output.uri, {
      mimeType: "application/octet-stream",
      UTI: "public.data",
    });
    return "Share sheet closed. Check the destination you chose.";
  } finally {
    try {
      if (output.exists) output.delete();
    } catch {}
  }
}
export async function pickArchive(signal?: AbortSignal): Promise<ArchiveSource | null> {
  checkArchive(signal);
  const chosen = await File.pickFileAsync({
    mimeTypes: ["application/octet-stream", "*/*"],
  });
  if (chosen.canceled) return null;
  checkArchive(signal);
  if (chosen.result.size > MAX_ARCHIVE_BYTES)
    throw new Error("This archive exceeds the 216 MB file limit.");
  return { uri: chosen.result.uri };
}
export async function withArchiveInputs<T>(
  clips: ArchiveClip[],
  action: (inputs: { record: ArchiveClip["record"]; input: ReplayInput }[]) => Promise<T>,
): Promise<T> {
  const temp = new Directory(
    Paths.cache,
    `breakaway-archive-input-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  try {
    temp.create();
    const inputs = clips.map(({ record, video }) => {
      const file = new File(temp, `${record.id}.video`);
      file.create();
      file.write(video);
      return { record, input: { uri: file.uri } };
    });
    return await action(inputs);
  } finally {
    try {
      if (temp.exists) temp.delete();
    } catch {}
  }
}

const TRANSFER_BYTES = 1024 * 1024;
async function copyRange(
  source: File,
  destination: File,
  offset: number,
  length: number,
  signal?: AbortSignal,
) {
  const input = source.open(FileMode.ReadOnly);
  const output = destination.open(FileMode.WriteOnly);
  try {
    input.offset = offset;
    let remaining = length;
    while (remaining > 0) {
      checkArchive(signal);
      const bytes = await input.readBytes(Math.min(TRANSFER_BYTES, remaining));
      if (!bytes.length) throw new Error("The replay archive video is truncated.");
      await output.writeBytes(bytes);
      remaining -= bytes.length;
    }
    checkArchive(signal);
  } finally {
    input.close();
    output.close();
  }
}
export async function prepareArchiveFile(
  source: { uri: string },
  signal?: AbortSignal,
): Promise<PreparedArchive> {
  const file = new File(source.uri);
  const temp = new Directory(
    Paths.cache,
    `breakaway-preview-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );
  const dispose = () => {
    try {
      if (temp.exists) temp.delete();
    } catch {}
  };
  const handle = file.open(FileMode.ReadOnly);
  try {
    checkArchive(signal);
    const prefix = await handle.readBytes(ARCHIVE_PREFIX_BYTES);
    const size = archiveHeaderSize(prefix, file.size);
    const manifest = await handle.readBytes(size - ARCHIVE_PREFIX_BYTES);
    const entries = archiveEntries(manifest, file.size, size);
    temp.create();
    const inputs: { record: SavedReplay; input: ReplayInput }[] = [];
    for (const { record, sha256, offset } of entries) {
      checkArchive(signal);
      const video = new File(temp, record.id);
      video.create();
      await copyRange(file, video, offset, record.bytes, signal);
      if (video.size !== record.bytes || (await video.digest("SHA-256")) !== sha256)
        throw new Error("Video verification failed. This archive is damaged or changed.");
      checkArchive(signal);
      inputs.push({ record, input: { uri: video.uri } });
    }
    return {
      records: entries.map((e) => e.record),
      useInputs: (action) => action(inputs),
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  } finally {
    handle.close();
  }
}
export async function shareArchiveFiles(
  files: { record: SavedReplay; uri: string }[],
  signal?: AbortSignal,
) {
  if (!(await Sharing.isAvailableAsync()))
    throw new Error("Sharing is unavailable on this device.");
  const entries = [];
  for (const { record, uri } of files) {
    checkArchive(signal);
    const file = new File(uri);
    if (file.size !== record.bytes)
      throw new Error(
        "A saved video has an incorrect size. Reopen it before backing up.",
      );
    entries.push({ record, sha256: await file.digest("SHA-256") });
  }
  const header = encodeArchiveHeader(entries);
  const output = new File(Paths.cache, `breakaway-replays-${Date.now()}.breakaway`);
  try {
    output.create();
    const handle = output.open(FileMode.WriteOnly);
    try {
      await handle.writeBytes(header);
      for (const { record, uri } of files) {
        const input = new File(uri).open(FileMode.ReadOnly);
        try {
          let remaining = record.bytes;
          while (remaining > 0) {
            checkArchive(signal);
            const chunk = await input.readBytes(Math.min(TRANSFER_BYTES, remaining));
            if (!chunk.length)
              throw new Error("A saved video could not be read completely.");
            await handle.writeBytes(chunk);
            remaining -= chunk.length;
          }
        } finally {
          input.close();
        }
      }
    } finally {
      handle.close();
    }
    checkArchive(signal);
    await Sharing.shareAsync(output.uri, {
      mimeType: "application/octet-stream",
      UTI: "public.data",
    });
    return "Share sheet closed. Check the destination you chose.";
  } finally {
    try {
      if (output.exists) output.delete();
    } catch {}
  }
}
