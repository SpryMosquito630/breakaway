import { MAX_BYTES, MAX_REPLAYS, validSavedReplay, type SavedReplay } from "./repository";
// Portable v1: ASCII magic, big-endian manifest length, UTF-8 JSON, then ordered raw videos.
import { archiveRecord, archiveSourceMatches } from "./archiveRecord";
const MAGIC = new TextEncoder().encode("BREAKAWAY-REPLAYS\n1\n");
const MAX_MANIFEST = 16 * 1024 * 1024;
export const MAX_ARCHIVE_BYTES = MAX_BYTES + MAX_MANIFEST + 64;
export type ArchiveClip = { record: SavedReplay; video: Uint8Array };
export type ArchiveDigest = (bytes: Uint8Array) => Promise<string>;
export function checkArchive(signal?: AbortSignal) {
  if (signal?.aborted) throw new Error("Replay archive canceled.");
}
export function validateArchiveClips(clips: ArchiveClip[]) {
  if (
    !clips.length ||
    clips.length > MAX_REPLAYS ||
    new Set(clips.map((c) => c.record.id)).size !== clips.length
  )
    throw new Error("Choose 1–20 unique replays.");
  if (
    clips.some(
      (c) => !validSavedReplay(c.record) || c.video.byteLength !== c.record.bytes,
    )
  )
    throw new Error("The archive contains invalid replay metadata or video lengths.");
  if (
    clips.reduce(
      (n, c) => n + c.record.bytes + JSON.stringify(c.record).length * 2 + 4096,
      0,
    ) > MAX_BYTES
  )
    throw new Error("These replays exceed the 200 MB library limit.");
}
export async function encodeArchive(
  clips: ArchiveClip[],
  digest: ArchiveDigest,
  signal?: AbortSignal,
) {
  validateArchiveClips(clips);
  const entries = [];
  for (const { record, video } of clips) {
    checkArchive(signal);
    entries.push({ record, sha256: await digest(video) });
  }
  checkArchive(signal);
  const header = encodeArchiveHeader(entries);
  const bytes = new Uint8Array(
    header.length + clips.reduce((n, c) => n + c.video.length, 0),
  );
  bytes.set(header);
  let offset = header.length;
  for (const clip of clips) {
    bytes.set(clip.video, offset);
    offset += clip.video.length;
  }
  return bytes;
}
export type ArchiveEntry = { record: SavedReplay; sha256: string; offset: number };
export const ARCHIVE_PREFIX_BYTES = MAGIC.length + 4;
export function archiveHeaderSize(prefix: Uint8Array, total: number) {
  if (
    total > MAX_ARCHIVE_BYTES ||
    prefix.length < ARCHIVE_PREFIX_BYTES ||
    !MAGIC.every((b, i) => prefix[i] === b)
  )
    throw new Error(
      "Choose a Breakaway replay archive (.breakaway). Report JSON cannot restore videos.",
    );
  const length = new DataView(
    prefix.buffer,
    prefix.byteOffset,
    prefix.byteLength,
  ).getUint32(MAGIC.length);
  if (!length || length > MAX_MANIFEST || ARCHIVE_PREFIX_BYTES + length > total)
    throw new Error("The replay archive is truncated or damaged.");
  return ARCHIVE_PREFIX_BYTES + length;
}
export function archiveEntries(
  manifest: Uint8Array,
  total: number,
  headerSize: number,
): ArchiveEntry[] {
  let data: any;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(manifest));
  } catch {
    throw new Error("The replay archive manifest is damaged.");
  }
  if (
    data?.format !== "breakaway-replays" ||
    data.version !== 1 ||
    !Array.isArray(data.entries) ||
    !data.entries.length ||
    data.entries.length > MAX_REPLAYS
  )
    throw new Error("This replay archive version is unsupported.");
  let offset = headerSize;
  const entries: ArchiveEntry[] = data.entries.map((entry: any) => {
    if (
      !validSavedReplay(entry?.record) ||
      typeof entry?.sha256 !== "string" ||
      !/^[a-f0-9]{64}$/.test(entry?.sha256)
    )
      throw new Error("The archive contains an invalid replay report or hash.");
    if (!archiveSourceMatches(entry.record, entry.sha256))
      throw new Error("The selected-player report belongs to a different video.");
    const result = { record: archiveRecord(entry.record), sha256: entry.sha256, offset };
    offset += entry.record.bytes;
    if (offset > total) throw new Error("The replay archive video is truncated.");
    return result;
  });
  if (offset !== total) throw new Error("The archive contains unexpected trailing data.");
  if (new Set(entries.map((e) => e.record.id)).size !== entries.length)
    throw new Error("Choose 1–20 unique replays.");
  if (
    entries.reduce(
      (n, e) => n + e.record.bytes + JSON.stringify(e.record).length * 2 + 4096,
      0,
    ) > MAX_BYTES
  )
    throw new Error("These replays exceed the 200 MB library limit.");
  return entries;
}
export function encodeArchiveHeader(entries: { record: SavedReplay; sha256: string }[]) {
  const manifest = new TextEncoder().encode(
    JSON.stringify({
      format: "breakaway-replays",
      version: 1,
      entries: entries.map((entry) => ({
        ...entry,
        record: archiveRecord(entry.record),
      })),
    }),
  );
  if (manifest.length > MAX_MANIFEST)
    throw new Error("Replay reports are too large for this archive.");
  const header = new Uint8Array(ARCHIVE_PREFIX_BYTES + manifest.length);
  header.set(MAGIC);
  new DataView(header.buffer).setUint32(MAGIC.length, manifest.length);
  header.set(manifest, ARCHIVE_PREFIX_BYTES);
  archiveEntries(
    manifest,
    header.length + entries.reduce((n, e) => n + e.record.bytes, 0),
    header.length,
  );
  return header;
}
export async function decodeArchive(
  bytes: Uint8Array,
  digest: ArchiveDigest,
  signal?: AbortSignal,
): Promise<ArchiveClip[]> {
  checkArchive(signal);
  const size = archiveHeaderSize(bytes, bytes.length);
  const entries = archiveEntries(
    bytes.subarray(ARCHIVE_PREFIX_BYTES, size),
    bytes.length,
    size,
  );
  const clips: ArchiveClip[] = [];
  for (const { record, sha256, offset } of entries) {
    checkArchive(signal);
    const video = bytes.subarray(offset, offset + record.bytes);
    if ((await digest(video)) !== sha256)
      throw new Error("Video verification failed. This archive is damaged or changed.");
    clips.push({ record, video });
  }
  checkArchive(signal);
  return clips;
}
