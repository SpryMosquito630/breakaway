import { ReplayAnalysis, validAnalysis } from "../domain/replay";
import { validReport, type ReplayReport } from "./report";
export const MAX_REPLAYS = 20;
export const MAX_BYTES = 200 * 1024 * 1024;
export const MAX_CLIP_BYTES = 50 * 1024 * 1024;
export type SavedReplay = {
  version: 1 | 2;
  updatedAt?: string;
  report?: ReplayReport;
  id: string;
  createdAt: string;
  title: string;
  tags?: string[];
  /** Private, local reflection. Never sent to the analysis service. */
  takeaway?: string;
  bytes: number;
  analysis: ReplayAnalysis;
};
export type ReplayInput = {
  uri: string;
  file?: Blob;
  mimeType?: string | null;
};
export type ReplayDriver = {
  list(): Promise<unknown[]>;
  size(input: ReplayInput): Promise<number>;
  put(record: SavedReplay, input: ReplayInput): Promise<void>;
  update(record: SavedReplay): Promise<void>;
  open(id: string): Promise<string>;
  release(uri: string): void;
  remove(id: string): Promise<void>;
  clear(): Promise<void>;
  importBatch?(
    clips: { record: SavedReplay; input: ReplayInput }[],
    signal?: AbortSignal,
  ): Promise<void>;
};
export function validSavedReplay(value: unknown): value is SavedReplay {
  if (!value || typeof value !== "object") return false;
  const r = value as SavedReplay;
  return (
    (r.version === 1 || r.version === 2) &&
    (r.updatedAt === undefined ||
      (typeof r.updatedAt === "string" && Number.isFinite(Date.parse(r.updatedAt)))) &&
    validAnalysis(r.analysis) &&
    (r.report === undefined || validReport(r.report, r.analysis)) &&
    typeof r.id === "string" &&
    /^replay-[a-z0-9-]{1,80}$/.test(r.id) &&
    typeof r.title === "string" &&
    r.title.length > 0 &&
    r.title.length <= 80 &&
    (r.takeaway === undefined ||
      (typeof r.takeaway === "string" &&
        r.takeaway.trim().length > 0 &&
        r.takeaway.length <= 500)) &&
    (r.tags === undefined ||
      (Array.isArray(r.tags) &&
        r.tags.length <= 8 &&
        r.tags.every(
          (tag) => typeof tag === "string" && tag.trim().length > 0 && tag.length <= 24,
        ) &&
        new Set(r.tags.map((tag) => tag.toLocaleLowerCase())).size === r.tags.length)) &&
    typeof r.createdAt === "string" &&
    Number.isFinite(Date.parse(r.createdAt)) &&
    Number.isSafeInteger(r.bytes) &&
    r.bytes > 0 &&
    r.bytes <= MAX_CLIP_BYTES
  );
}
export function createReplayRepository(driver: ReplayDriver) {
  let tail: Promise<unknown> = Promise.resolve();
  let generation = 0;
  const leases = new Map<string, number>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((fn) => fn());
  function run<T>(fn: () => Promise<T>): Promise<T> {
    const result = tail.then(fn);
    tail = result.catch(() => {});
    return result;
  }
  const footprint = (record: SavedReplay) =>
    record.bytes + JSON.stringify(record).length * 2 + 4096;
  async function records() {
    const raw = await driver.list();
    // An unreadable optional report must not hide a playable legacy video.
    const values = raw.map((value) => {
      if (!value || typeof value !== "object" || validSavedReplay(value)) return value;
      const { report: _report, ...base } = value as SavedReplay;
      return validSavedReplay(base) ? base : value;
    });
    if (!values.every(validSavedReplay))
      throw new Error(
        "Saved replays could not be read. Use Clear saved replays below to remove damaged replay storage. Your training history and preferences will stay.",
      );
    return (values as SavedReplay[]).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    );
  }
  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    list: () => run(records),
    retain(id: string) {
      leases.set(id, (leases.get(id) ?? 0) + 1);
      return () => {
        leases.set(id, Math.max(0, (leases.get(id) ?? 1) - 1));
      };
    },
    release: driver.release,
    open: (id: string) =>
      run(async () => {
        if (!(await records()).some((r) => r.id === id))
          throw new Error("This replay is no longer saved.");
        const uri = await driver.open(id);
        return uri;
      }),
    save(id: string, input: ReplayInput, analysis: ReplayAnalysis, signal?: AbortSignal) {
      const epoch = generation;
      return run(async () => {
        const check = () => {
          if (epoch !== generation || signal?.aborted)
            throw new Error("Replay save canceled.");
        };
        check();
        const existing = await records();
        check();
        const duplicate = existing.find((r) => r.id === id);
        if (duplicate) return duplicate;
        if (!validAnalysis(analysis)) throw new Error("This analysis cannot be saved.");
        const bytes = await driver.size(input);
        check();
        if (!Number.isSafeInteger(bytes) || bytes <= 0 || bytes > MAX_CLIP_BYTES)
          throw new Error("Choose a video under 50 MB.");
        const record: SavedReplay = {
          version: 1,
          id,
          createdAt: new Date(
            Math.max(Date.now(), ...existing.map((r) => Date.parse(r.createdAt) + 1)),
          ).toISOString(),
          title: "Practice replay",
          bytes,
          analysis,
        };
        // Never delete a personal video before its replacement is durable.
        const victims: SavedReplay[] = [];
        let count = existing.length + 1;
        let total = existing.reduce((n, r) => n + footprint(r), 0) + footprint(record);
        for (const old of [...existing].reverse()) {
          if (count <= MAX_REPLAYS && total <= MAX_BYTES) break;
          if ((leases.get(old.id) ?? 0) > 0) continue;
          victims.push(old);
          count--;
          total -= footprint(old);
        }
        if (count > MAX_REPLAYS || total > MAX_BYTES)
          throw new Error(
            "Replay storage is full while other clips are open. Close a replay and retry saving.",
          );
        if (!validSavedReplay(record)) throw new Error("This replay cannot be saved.");
        try {
          await driver.put(record, input);
          check();
        } catch (error) {
          await driver.remove(id).catch(() => {});
          throw error;
        }
        try {
          for (const old of victims) await driver.remove(old.id);
        } catch {
          // Earlier victims may already be gone. Keep the durable replacement;
          // a future save can retry pruning the remaining older clips.
        }
        emit();
        return record;
      });
    },
    importBatch(
      clips: { record: SavedReplay; input: ReplayInput }[],
      signal?: AbortSignal,
    ) {
      const epoch = generation;
      return run(async () => {
        const check = () => {
          if (signal?.aborted || epoch !== generation)
            throw new Error("Replay import canceled.");
        };
        check();
        const existing = await records();
        if (
          !clips.length ||
          clips.length > MAX_REPLAYS ||
          clips.some((c) => !validSavedReplay(c.record)) ||
          new Set(clips.map((c) => c.record.id)).size !== clips.length
        )
          throw new Error("The archive contains invalid or duplicate replays.");
        if (clips.some((c) => existing.some((r) => r.id === c.record.id)))
          throw new Error(
            "A replay with this ID is already saved. Keep the existing replay or delete it before importing.",
          );
        if (
          existing.length + clips.length > MAX_REPLAYS ||
          existing.reduce((n, r) => n + footprint(r), 0) +
            clips.reduce((n, c) => n + footprint(c.record), 0) >
            MAX_BYTES
        )
          throw new Error(
            "There is not enough replay storage. Delete unneeded clips before importing.",
          );
        for (const c of clips) {
          if ((await driver.size(c.input)) !== c.record.bytes)
            throw new Error("An imported video has an incorrect size.");
          check();
        }
        if (!driver.importBatch)
          throw new Error("Replay archive import is unavailable on this platform.");
        check();
        await driver.importBatch(clips, signal);
        emit();
        return clips.map((c) => c.record);
      });
    },
    edit(id: string, metadata: { title?: string; tags?: string[]; takeaway?: string }) {
      const epoch = generation;
      return run(async () => {
        if (epoch !== generation) throw new Error("Replay edit canceled.");
        const all = await records();
        const record = all.find((r) => r.id === id);
        if (!record) throw new Error("This replay is no longer saved.");
        const next: SavedReplay = {
          ...record,
          title: metadata.title?.trim() ?? record.title,
          tags: metadata.tags?.map((tag) => tag.trim()) ?? record.tags,
          ...(metadata.takeaway !== undefined
            ? { takeaway: metadata.takeaway.trim() || undefined }
            : {}),
          updatedAt: new Date(
            Math.max(Date.now(), Date.parse(record.updatedAt ?? record.createdAt) + 1),
          ).toISOString(),
        };
        if (!validSavedReplay(next))
          throw new Error(
            "Use a title of 1–80 characters and up to 8 unique tags of 1–24 characters.",
          );
        if (
          all.reduce((n, r) => n + footprint(r), 0) -
            footprint(record) +
            footprint(next) >
          MAX_BYTES
        )
          throw new Error(
            "Replay storage is full. Shorten the title or tags, or delete an older replay.",
          );
        if (epoch !== generation) throw new Error("Replay edit canceled.");
        await driver.update(next);
        emit();
        return next;
      });
    },
    update(id: string, report: ReplayReport, signal?: AbortSignal) {
      const epoch = generation;
      return run(async () => {
        if (signal?.aborted || epoch !== generation)
          throw new Error("Replay save canceled.");
        const record = (await records()).find((r) => r.id === id);
        if (!record) throw new Error("Save this video before updating its report.");
        if (!validReport(report, record.analysis))
          throw new Error("This report cannot be saved.");
        if (JSON.stringify(record.report) === JSON.stringify(report)) return record;
        const next: SavedReplay = {
          ...record,
          version: 2,
          updatedAt: new Date(
            Math.max(
              Date.now(),
              Date.parse(record.createdAt),
              Date.parse(record.updatedAt ?? record.createdAt) + 1,
            ),
          ).toISOString(),
          report,
        };
        if (signal?.aborted || epoch !== generation)
          throw new Error("Replay save canceled.");
        const all = await records();
        if (
          all.reduce((n, r) => n + footprint(r), 0) -
            footprint(record) +
            footprint(next) >
          MAX_BYTES
        )
          throw new Error(
            "Replay storage is full. Delete an older replay, then retry saving the report.",
          );
        if (signal?.aborted || epoch !== generation)
          throw new Error("Replay save canceled.");
        await driver.update(next);
        emit();
        return next;
      });
    },
    remove: (id: string) =>
      run(async () => {
        if ((await records()).some((r) => r.id === id)) await driver.remove(id);
        emit();
      }),
    clear() {
      generation++;
      return run(async () => {
        await driver.clear();
        emit();
      });
    },
  };
}
