import {
  MAX_ARCHIVE_BYTES,
  checkArchive,
  type ArchiveClip,
  encodeArchiveHeader,
} from "./archive";
import type { ReplayInput, SavedReplay } from "./repository";
export async function archiveDigest(bytes: Uint8Array) {
  const result = await crypto.subtle.digest("SHA-256", new Uint8Array(bytes).buffer);
  return Array.from(new Uint8Array(result), (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
}
export async function readArchiveVideo(uri: string, signal?: AbortSignal) {
  const response = await fetch(uri, { signal });
  if (!response.ok)
    throw new Error("Could not read the saved video. Reopen it and retry.");
  return new Uint8Array(await response.arrayBuffer());
}
export async function shareArchive(bytes: Uint8Array, signal?: AbortSignal) {
  checkArchive(signal);
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(bytes).buffer], { type: "application/octet-stream" }),
  );
  const link = document.createElement("a");
  try {
    link.href = url;
    link.download = `breakaway-replays-${new Date().toISOString().slice(0, 10)}.breakaway`;
    document.body.appendChild(link);
    checkArchive(signal);
    link.click();
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    return "Download requested. Check your browser downloads.";
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}
export function pickArchive(signal?: AbortSignal): Promise<Uint8Array | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".breakaway,application/octet-stream";
    const cleanup = () => {
      input.remove();
      signal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      resolve(null);
    };
    input.oncancel = () => {
      cleanup();
      resolve(null);
    };
    input.onchange = async () => {
      try {
        const file = input.files?.[0];
        if (!file) {
          resolve(null);
          return;
        }
        if (file.size > MAX_ARCHIVE_BYTES)
          throw new Error("This archive exceeds the 216 MB file limit.");
        checkArchive(signal);
        const bytes = new Uint8Array(await file.arrayBuffer());
        checkArchive(signal);
        resolve(bytes);
      } catch (error) {
        reject(error);
      } finally {
        cleanup();
      }
    };
    signal?.addEventListener("abort", abort, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}
export async function withArchiveInputs<T>(
  clips: ArchiveClip[],
  action: (inputs: { record: ArchiveClip["record"]; input: ReplayInput }[]) => Promise<T>,
): Promise<T> {
  return action(
    clips.map(({ record, video }) => ({
      record,
      input: {
        uri: "",
        file: new Blob([new Uint8Array(video).buffer], {
          type: "application/octet-stream",
        }),
      },
    })),
  );
}

export const prepareArchiveFile = undefined;
export async function shareArchiveFiles(
  files: { record: SavedReplay; uri: string }[],
  signal?: AbortSignal,
) {
  const videos: Blob[] = [],
    entries = [];
  for (const { record, uri } of files) {
    checkArchive(signal);
    const response = await fetch(uri, { signal });
    if (!response.ok) throw new Error("A saved video could not be read.");
    const video = await response.blob();
    if (video.size !== record.bytes)
      throw new Error("A saved video has an incorrect size.");
    entries.push({
      record,
      sha256: await archiveDigest(new Uint8Array(await video.arrayBuffer())),
    });
    videos.push(video);
  }
  const header = encodeArchiveHeader(entries);
  const url = URL.createObjectURL(
    new Blob([new Uint8Array(header).buffer, ...videos], {
      type: "application/octet-stream",
    }),
  );
  const link = document.createElement("a");
  try {
    checkArchive(signal);
    link.href = url;
    link.download = `breakaway-replays-${new Date().toISOString().slice(0, 10)}.breakaway`;
    document.body.appendChild(link);
    link.click();
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    return "Download requested. Check your browser downloads.";
  } finally {
    link.remove();
    URL.revokeObjectURL(url);
  }
}
