import type { SavedReplay } from "./repository";
import {
  checkReplayExport,
  type ReplayExportKind,
  type ReplayExportResult,
} from "./exportArtifact";
type Repository = {
  retain(id: string): () => void;
  list(): Promise<SavedReplay[]>;
  open(id: string): Promise<string>;
  release(uri: string): void;
};
export type ReplayExportAdapter = (
  record: SavedReplay,
  uri: string,
  kind: ReplayExportKind,
  signal: AbortSignal,
) => Promise<ReplayExportResult>;
/** Protect the original from retention while a download/share owns its bytes. */
export async function exportSavedReplay(
  repository: Repository,
  id: string,
  kind: ReplayExportKind,
  adapter: ReplayExportAdapter,
  signal: AbortSignal,
) {
  checkReplayExport(signal);
  const releaseLease = repository.retain(id);
  let uri: string | undefined;
  try {
    const record = (await repository.list()).find((row) => row.id === id);
    checkReplayExport(signal);
    if (!record) throw new Error("This replay is no longer saved.");
    uri = await repository.open(id);
    checkReplayExport(signal);
    return await adapter(record, uri, kind, signal);
  } finally {
    try {
      if (uri) repository.release(uri);
    } finally {
      releaseLease();
    }
  }
}
