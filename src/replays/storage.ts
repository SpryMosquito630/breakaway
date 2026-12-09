// Metro resolves storage.web.ts for browser builds; native keeps media in Documents.
import { Directory, File, Paths } from "expo-file-system";
import { createReplayRepository, validSavedReplay, ReplayDriver } from "./repository";
const root = () => new Directory(Paths.document, "breakaway-replays");
// A batch becomes visible only after all videos/reports are copied and its commit marker is published.
const committedBatches = () =>
  root().exists
    ? root()
        .list()
        .filter(
          (p): p is Directory =>
            p instanceof Directory &&
            p.name.startsWith("batch-") &&
            new File(p, "committed").exists,
        )
    : [];
const folder = (id: string) => {
  const direct = new Directory(root(), id);
  if (direct.exists) return direct;
  for (const batch of committedBatches()) {
    const child = new Directory(batch, id);
    if (child.exists) return child;
  }
  return direct;
};
const driver: ReplayDriver = {
  async importBatch(clips, signal) {
    root().create({ intermediates: true, idempotent: true });
    // Stage beside the library so interrupted imports are never visible to list/open.
    const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const staging = new Directory(root(), `pending-${token}`);
    const destination = new Directory(root(), `batch-${token}`);
    const check = () => {
      if (signal?.aborted) throw new Error("Replay import canceled.");
    };
    try {
      staging.create();
      for (const { record, input } of clips) {
        check();
        const dir = new Directory(staging, record.id);
        dir.create();
        await new File(input.uri).copy(new File(dir, "video.mp4"));
        if (new File(dir, "video.mp4").size !== record.bytes)
          throw new Error("An imported video copy did not finish.");
        new File(dir, "replay.json").write(JSON.stringify(record));
      }
      check();
      // Same-volume directory move publishes every replay together. No existing clip is replaced.
      await staging.move(destination);
      check();
      // Publish only after an awaited move (which may fall back to copying on a device).
      // A failed/killed move therefore never makes a partial batch visible.
      const marker = new File(destination, "commit.pending");
      marker.write(token);
      marker.rename("committed");
    } catch (error) {
      try {
        if (staging.exists) staging.delete();
        if (destination.exists) destination.delete();
      } catch {}
      throw error;
    }
  },
  async list() {
    const dir = root();
    if (!dir.exists) return [];
    const result: unknown[] = [];
    const children = dir.list().flatMap((child) => {
      if (!(child instanceof Directory)) return [child];
      if (
        child.name.startsWith("pending-") ||
        (child.name.startsWith("batch-") && !new File(child, "committed").exists)
      ) {
        // Interrupted unpublished batches contain no existing library clips.
        try {
          child.delete();
        } catch {}
        return [];
      }
      return child.name.startsWith("batch-") ? child.list() : [child];
    });
    for (const child of children) {
      if (!(child instanceof Directory)) continue;
      const meta = new File(child, "replay.json");
      // A killed process may leave a partial copy; it was never committed.
      if (!meta.exists) {
        await child.delete();
        continue;
      }
      try {
        let record: unknown = JSON.parse(await meta.text());
        const updates = child
          .list()
          .filter(
            (file): file is File =>
              file instanceof File && /^report-[0-9]+-[a-z0-9]+\.json$/.test(file.name),
          )
          .sort((a, b) => b.name.localeCompare(a.name));
        for (const update of updates) {
          try {
            const candidate = JSON.parse(await update.text());
            if (validSavedReplay(candidate)) {
              record = candidate;
              break;
            }
          } catch {}
        }
        result.push(record);
      } catch {
        result.push(null);
      }
    }
    return result;
  },
  async size(input) {
    return new File(input.uri).size;
  },
  async put(record, input) {
    root().create({ intermediates: true, idempotent: true });
    const dir = folder(record.id);
    dir.create();
    try {
      await new File(input.uri).copy(new File(dir, "video.mp4"));
      if (new File(dir, "video.mp4").size !== record.bytes)
        throw new Error("The video copy did not finish.");
      await new File(dir, "replay.json").write(JSON.stringify(record));
    } catch (error) {
      if (dir.exists) await dir.delete();
      throw error;
    }
  },
  async update(record) {
    const dir = folder(record.id);
    const pending = new File(dir, "report.pending.json");
    const committed = new File(
      dir,
      `report-${Date.parse(record.updatedAt ?? record.createdAt)}-${Math.random().toString(36).slice(2)}.json`,
    );
    try {
      pending.write(JSON.stringify(record));
      // Rename into a new path is the commit; the previous report stays readable on failure.
      await pending.move(committed);
    } catch {
      if (pending.exists) pending.delete();
      throw new Error("Could not save this report. Free device space and retry.");
    }
    for (const file of dir.list()) {
      if (
        file instanceof File &&
        file.name.startsWith("report-") &&
        file.uri !== committed.uri
      ) {
        try {
          file.delete();
        } catch {
          /* Keep the committed report even if cleanup fails. */
        }
      }
    }
  },
  async open(id) {
    const file = new File(folder(id), "video.mp4");
    if (!file.exists)
      throw new Error(
        "The saved video is missing. Delete this entry and import the original again.",
      );
    return file.uri;
  },
  release() {},
  async remove(id) {
    const dir = folder(id);
    if (dir.exists) await dir.delete();
  },
  async clear() {
    const dir = root();
    if (dir.exists) await dir.delete();
  },
};
export const replays = createReplayRepository(driver);
