import {
  checkArchive,
  decodeArchive,
  encodeArchive,
  validateArchiveClips,
  type ArchiveClip,
} from "./archive";
import type { createReplayRepository, ReplayInput, SavedReplay } from "./repository";
export type ArchiveSource = Uint8Array | { uri: string };
export type ArchiveInputs = { record: SavedReplay; input: ReplayInput }[];
export type PreparedArchive = {
  records: SavedReplay[];
  useInputs: <T>(action: (inputs: ArchiveInputs) => Promise<T>) => Promise<T>;
  dispose: () => void;
};
export type ArchiveAdapter = {
  digest: (bytes: Uint8Array) => Promise<string>;
  read: (uri: string, signal?: AbortSignal) => Promise<Uint8Array>;
  share: (bytes: Uint8Array, signal?: AbortSignal) => Promise<string>;
  inputs: <T>(
    clips: ArchiveClip[],
    action: (inputs: ArchiveInputs) => Promise<T>,
  ) => Promise<T>;
  files?: (
    files: { record: SavedReplay; uri: string }[],
    signal?: AbortSignal,
  ) => Promise<string>;
  prepare?: (source: { uri: string }, signal?: AbortSignal) => Promise<PreparedArchive>;
};
type Repository = ReturnType<typeof createReplayRepository>;
export async function exportReplayArchive(
  repository: Repository,
  ids: string[],
  adapter: ArchiveAdapter,
  signal?: AbortSignal,
) {
  if (!ids.length || new Set(ids).size !== ids.length)
    throw new Error("Select at least one replay.");
  const release = ids.map((id) => repository.retain(id)),
    urls: string[] = [];
  try {
    const records = await repository.list(),
      files: { record: SavedReplay; uri: string }[] = [];
    for (const id of ids) {
      checkArchive(signal);
      const record = records.find((r) => r.id === id);
      if (!record)
        throw new Error("A selected replay is no longer saved. Refresh and retry.");
      const uri = await repository.open(id);
      urls.push(uri);
      files.push({ record, uri });
    }
    if (adapter.files) return await adapter.files(files, signal);
    const clips: ArchiveClip[] = [];
    for (const { record, uri } of files) {
      checkArchive(signal);
      clips.push({ record, video: await adapter.read(uri, signal) });
    }
    return await adapter.share(
      await encodeArchive(clips, adapter.digest, signal),
      signal,
    );
  } finally {
    urls.forEach((uri) => repository.release(uri));
    release.forEach((fn) => fn());
  }
}
export async function previewReplayArchive(
  source: ArchiveSource,
  adapter: ArchiveAdapter,
  signal?: AbortSignal,
): Promise<PreparedArchive> {
  if (!(source instanceof Uint8Array)) {
    if (!adapter.prepare) throw new Error("Archive file reading is unavailable.");
    return adapter.prepare(source, signal);
  }
  const clips = await decodeArchive(source, adapter.digest, signal);
  return {
    records: clips.map((c) => c.record),
    useInputs: async (action) => {
      validateArchiveClips(clips);
      return adapter.inputs(clips, action);
    },
    dispose() {},
  };
}
export async function importPreparedReplayArchive(
  repository: Repository,
  preview: PreparedArchive,
  signal?: AbortSignal,
) {
  checkArchive(signal);
  return preview.useInputs((inputs) => repository.importBatch(inputs, signal));
}
// Byte-based entry point remains useful for portable archives and non-UI callers.
export async function importReplayArchive(
  repository: Repository,
  clips: ArchiveClip[],
  adapter: ArchiveAdapter,
  signal?: AbortSignal,
) {
  validateArchiveClips(clips);
  checkArchive(signal);
  return adapter.inputs(clips, (inputs) => repository.importBatch(inputs, signal));
}
