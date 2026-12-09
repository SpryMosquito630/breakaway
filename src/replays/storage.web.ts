import {
  createReplayRepository,
  ReplayDriver,
  MAX_REPLAYS,
  MAX_BYTES,
} from "./repository";
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("breakaway-replays", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("clips", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new Error("Browser storage is unavailable. Allow site storage and try again."),
      );
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("clips", mode);
    let request: IDBRequest<T>;
    try {
      request = operation(tx.objectStore("clips"));
    } catch {
      db.close();
      reject(
        new Error(
          "Could not save replay storage. Free device space or allow site storage, then try again.",
        ),
      );
      return;
    }
    tx.oncomplete = () => {
      db.close();
      resolve(request.result);
    };
    tx.onabort = tx.onerror = () => {
      db.close();
      reject(
        new Error(
          "Could not save replay storage. Free device space or allow site storage, then try again.",
        ),
      );
    };
  });
}
const driver: ReplayDriver = {
  async importBatch(clips, signal) {
    const rows = await Promise.all(
      clips.map(async ({ record, input }) => ({
        id: record.id,
        record,
        video: input.file ?? (await (await fetch(input.uri)).blob()),
      })),
    );
    if (signal?.aborted) throw new Error("Replay import canceled.");
    const db = await database();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("clips", "readwrite");
      const abort = () => {
        try {
          tx.abort();
        } catch {}
      };
      signal?.addEventListener("abort", abort, { once: true });
      const done = () => {
        signal?.removeEventListener("abort", abort);
        db.close();
      };
      tx.oncomplete = () => {
        done();
        resolve();
      };
      tx.onabort = tx.onerror = () => {
        done();
        reject(
          new Error(
            "Replay import failed or was canceled. Existing replays are unchanged.",
          ),
        );
      };
      const store = tx.objectStore("clips");
      const current = store.getAll();
      current.onsuccess = () => {
        try {
          // Recheck inside the write transaction: another browser tab may have saved
          // clips after the repository preview/capacity check.
          const footprint = (record: (typeof rows)[number]["record"]) =>
            record.bytes + JSON.stringify(record).length * 2 + 4096;
          if (
            signal?.aborted ||
            current.result.length + rows.length > MAX_REPLAYS ||
            current.result.reduce((n: number, row: any) => n + footprint(row.record), 0) +
              rows.reduce((n, row) => n + footprint(row.record), 0) >
              MAX_BYTES
          ) {
            abort();
            return;
          }
          for (const row of rows) store.add(row);
        } catch {
          // Synchronous DataError/QuotaExceededError must abort earlier queued adds too.
          abort();
        }
      };
    });
  },
  async list() {
    return (await transaction<any[]>("readonly", (store) => store.getAll())).map(
      (row) => row.record,
    );
  },
  async size(input) {
    return (input.file ?? (await (await fetch(input.uri)).blob())).size;
  },
  async put(record, input) {
    const video = input.file ?? (await (await fetch(input.uri)).blob());
    await transaction("readwrite", (store) =>
      store.put({ id: record.id, record, video }),
    );
  },
  async update(record) {
    const row = await transaction<any>("readonly", (store) => store.get(record.id));
    if (!row?.video) throw new Error("The saved video is missing.");
    await transaction("readwrite", (store) => store.put({ ...row, record }));
  },
  async open(id) {
    const row = await transaction<any>("readonly", (store) => store.get(id));
    if (!(row?.video instanceof Blob))
      throw new Error(
        "The saved video is missing. Delete this entry and import the original again.",
      );
    return URL.createObjectURL(row.video);
  },
  release(uri) {
    if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
  },
  async remove(id) {
    await transaction("readwrite", (store) => store.delete(id));
  },
  async clear() {
    await transaction("readwrite", (store) => store.clear());
  },
};
export const replays = createReplayRepository(driver);
