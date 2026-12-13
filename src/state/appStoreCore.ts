import {
  isStartingStats,
  normalizePlayerCardStartingStats,
} from "../domain/playerCardRatings";
import { drills } from "../data/drills";
import { initialData, type AppData, type Active } from "../domain/model";
import { restoreAppData } from "../domain/storage";
import {
  readTrainingBackup,
  trainingBackup,
  trainingBackupSummary,
} from "../domain/trainingBackup";

export const APP_STORAGE_KEY = "player-accelerator-v1";
export const APP_RECOVERY_BACKUP_KEY = `${APP_STORAGE_KEY}-recovery-backup`;
export const APP_RECOVERY_ARCHIVE_PREFIX = `${APP_RECOVERY_BACKUP_KEY}-archive-`;
type Storage = {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
  getAllKeys?(): Promise<readonly string[]>;
};
type Snapshot = {
  data: AppData;
  loading: boolean;
  recovery: boolean;
  error: string | null;
};

/** All writes pass through the same read/recovery fence, including lifecycle checkpoints. */
export function createAppStoreCore(
  storage: Storage,
  options: {
    onPersistedTransition?: (before: AppData, after: AppData) => unknown;
    onCommittedRestore?: (data: AppData) => unknown;
    onAgeTransition?: (before: AppData, after: AppData) => void;
  } = {},
) {
  let snapshot: Snapshot = {
    data: initialData(),
    loading: true,
    recovery: false,
    error: null,
  };
  let latestData: AppData = snapshot.data;
  let persistedData = latestData;
  let readable = false;
  let loading: Promise<void> | null = null;
  let resetting: Promise<void> | null = null;
  let tail: Promise<unknown> = Promise.resolve();
  const listeners = new Set<() => void>();
  function publish(next: Snapshot) {
    if (!snapshot.loading && snapshot.data.profile.ageBand !== next.data.profile.ageBand)
      options.onAgeTransition?.(snapshot.data, next.data);
    snapshot = next;
    listeners.forEach((listener) => listener());
  }
  function queue<T>(work: () => Promise<T>): Promise<T> {
    const next = tail.then(work);
    tail = next.catch(() => {});
    return next;
  }
  async function preserveRaw(raw: string): Promise<void> {
    const existing = await storage.getItem(APP_RECOVERY_BACKUP_KEY);
    if (existing === raw) return;
    let key = APP_RECOVERY_BACKUP_KEY;
    if (existing !== null) {
      // Keep the original recovery copy. A distinct later save gets its own slot.
      // The checksum names a slot; exact equality handles collisions and retries.
      let checksum = 2166136261;
      for (let index = 0; index < raw.length; index++)
        checksum = Math.imul(checksum ^ raw.charCodeAt(index), 16777619) >>> 0;
      const base = `${APP_RECOVERY_ARCHIVE_PREFIX}${checksum.toString(16)}-${raw.length}`;
      let collision = 0;
      key = base;
      for (;;) {
        const archived = await storage.getItem(key);
        if (archived === raw) return;
        if (archived === null) break;
        key = `${base}-${++collision}`;
      }
    }
    await storage.setItem(key, raw);
    if ((await storage.getItem(key)) !== raw)
      throw new Error(
        "The recovery backup could not be verified. Your active save was not replaced.",
      );
  }
  function persist(data: AppData) {
    if (!readable || snapshot.loading || snapshot.recovery) return Promise.resolve();
    return queue(async () => {
      // This save was admitted before a reload/reset fence. Finish it in order;
      // a later read must never discard an already accepted edit.
      try {
        const before = persistedData;
        const normalizedBefore = normalizePlayerCardStartingStats(before);
        if (
          before.onboarded &&
          normalizedBefore !== before &&
          normalizedBefore.profile.startingOverall === data.profile.startingOverall &&
          JSON.stringify(normalizedBefore.profile.startingStats) ===
            JSON.stringify(data.profile.startingStats)
        ) {
          const original = await storage.getItem(APP_STORAGE_KEY);
          if (original !== null) await preserveRaw(original);
        }
        await storage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
        persistedData = data;
        try {
          await options.onPersistedTransition?.(before, data);
        } catch {
          /* Diagnostics cannot interrupt training. */
        }
        if (snapshot.error !== null) publish({ ...snapshot, error: null });
      } catch {
        publish({
          ...snapshot,
          error:
            "Changes could not be saved on this device. Keep the app open and try again.",
        });
      }
    });
  }
  function load(): Promise<void> {
    if (resetting) return resetting;
    if (loading) return loading;
    readable = false;
    publish({ ...snapshot, loading: true });
    loading = queue(async () => {
      let raw: string | null = null;
      let backedUp = false;
      let backupFailed = false;
      let startingMigrationFailed = false;
      try {
        raw = await storage.getItem(APP_STORAGE_KEY);
        const data = raw === null ? initialData() : restoreAppData(raw, drills);
        // Preserve the exact original before permitting an edit to a repaired/migrated save.
        if (raw !== null && JSON.stringify(JSON.parse(raw)) !== JSON.stringify(data)) {
          try {
            await preserveRaw(raw);
            backedUp = true;
          } catch {
            backupFailed = true;
            throw new Error("Backup failed");
          }
        }
        if (raw !== null && data.profile.startingStats) {
          const original = JSON.parse(raw);
          if (
            original.profile?.startingOverall !== data.profile.startingOverall ||
            !isStartingStats(
              original.profile?.startingStats,
              data.profile.startingOverall,
            )
          ) {
            // Commit only the new game starting fields; every original training/evidence field stays exact.
            startingMigrationFailed = true;
            await storage.setItem(
              APP_STORAGE_KEY,
              JSON.stringify({
                ...original,
                profile: {
                  ...original.profile,
                  startingOverall: data.profile.startingOverall,
                  startingStats: data.profile.startingStats,
                },
              }),
            );
            startingMigrationFailed = false;
          }
        }
        readable = true;
        latestData = data;
        persistedData = data;
        publish({ data, loading: false, recovery: false, error: null });
      } catch {
        if (raw !== null && !backedUp && !backupFailed) {
          try {
            await preserveRaw(raw);
          } catch {
            backupFailed = true;
          }
        }
        publish({
          ...snapshot,
          loading: false,
          recovery: true,
          error: backupFailed
            ? "Saved data could not be backed up. Your original save is unchanged. Free device storage and retry."
            : startingMigrationFailed
              ? "Starting ratings could not be saved. Your original save is backed up. Free device storage and retry."
              : "Saved data could not be read. Your original save is unchanged. Retry to read it again.",
        });
      }
    }).finally(() => {
      loading = null;
    });
    return loading;
  }
  return {
    getSnapshot: () => snapshot,
    getData: (): AppData => latestData,
    getPersistedData: (): AppData => persistedData,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    update(change: (data: AppData) => AppData) {
      if (!readable || snapshot.loading || snapshot.recovery) return;
      const data = change(latestData);
      latestData = data;
      publish({ ...snapshot, data });
      void persist(data);
    },
    /** Export the untouched source, not a parsed/repaired/re-serialized profile. */
    restoreTrainingBackup(raw: string): Promise<void> {
      if (!readable || snapshot.loading || snapshot.recovery || resetting)
        return Promise.reject(new Error("Wait for saved training to finish loading."));
      if (snapshot.error)
        return Promise.reject(
          new Error("Save your current changes before restoring a backup."),
        );
      if (latestData.active)
        return Promise.reject(
          new Error("Finish your current session before restoring a backup."),
        );
      let imported: AppData;
      try {
        imported = readTrainingBackup(raw, drills, latestData);
      } catch (error) {
        return Promise.reject(error);
      }
      readable = false;
      resetting = queue(async () => {
        // Accepted writes ahead of this action may have failed since admission.
        if (snapshot.error)
          throw new Error("Save your current changes before restoring a backup.");
        const original = await storage.getItem(APP_STORAGE_KEY);
        if (original !== null) await preserveRaw(original);
        await storage.setItem(APP_STORAGE_KEY, JSON.stringify(imported));
        latestData = imported;
        persistedData = imported;
        try {
          await options.onCommittedRestore?.(imported);
        } catch {
          /* Feature persistence cannot discard a committed training restore. */
        }
        publish({ data: imported, loading: false, recovery: false, error: null });
      }).finally(() => {
        readable = true;
        resetting = null;
      });
      return resetting;
    },
    async listTrainingRecoveryCopies() {
      if (!readable || snapshot.loading || snapshot.recovery || resetting)
        throw new Error("Wait for saved training to finish loading.");
      return queue(async () => {
        const keys = [
          APP_RECOVERY_BACKUP_KEY,
          ...((await storage.getAllKeys?.()) ?? [])
            .filter((key) => key.startsWith(APP_RECOVERY_ARCHIVE_PREFIX))
            .sort(),
        ];
        const copies = [];
        for (const key of keys) {
          try {
            const raw = await storage.getItem(key);
            if (raw === null) continue;
            const data = restoreAppData(raw, drills);
            if (!data.onboarded) continue;
            copies.push({ key, goal: data.profile.goal, ...trainingBackupSummary(data) });
          } catch {
            // Unreadable originals stay preserved for raw recovery, never overwritten.
          }
        }
        return copies;
      });
    },
    async readTrainingRecoveryCopy(key: string): Promise<string> {
      if (key !== APP_RECOVERY_BACKUP_KEY && !key.startsWith(APP_RECOVERY_ARCHIVE_PREFIX))
        throw new Error("Choose a saved recovery copy.");
      if (!readable || snapshot.loading || snapshot.recovery || resetting)
        throw new Error("Wait for saved training to finish loading.");
      return queue(async () => {
        const raw = await storage.getItem(key);
        if (raw === null) throw new Error("This saved copy is no longer available.");
        return trainingBackup(restoreAppData(raw, drills));
      });
    },
    exportRecoveryRaw(): Promise<string> {
      if (snapshot.loading || resetting)
        return Promise.reject(
          new Error("Wait for the current recovery action to finish."),
        );
      return queue(async () => {
        let raw: string | null = null;
        try {
          raw = await storage.getItem(APP_STORAGE_KEY);
        } catch {
          /* Try the preserved original. */
        }
        if (raw !== null) return raw;
        const backup = await storage.getItem(APP_RECOVERY_BACKUP_KEY);
        if (backup !== null) return backup;
        throw new Error(
          "No saved data could be read for export. Your stored data has not been changed.",
        );
      });
    },
    /** Explicit recovery action. Never use normal reset, which removes backups. */
    startFreshPreservingBackup(): Promise<void> {
      if (resetting) return resetting;
      if (snapshot.loading || !snapshot.recovery)
        return Promise.reject(
          new Error("Start fresh is only available after a saved-data recovery error."),
        );
      readable = false;
      let completed = false;
      resetting = queue(async () => {
        // A failed read must never be treated as a missing save.
        const raw = await storage.getItem(APP_STORAGE_KEY);
        if (raw !== null) await preserveRaw(raw);
        const data = initialData();
        await storage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
        latestData = data;
        persistedData = data;
        completed = true;
        readable = true;
        publish({ data, loading: false, recovery: false, error: null });
      }).finally(() => {
        readable = completed;
        resetting = null;
      });
      return resetting;
    },
    // Only an explicit confirmed reset removes the preserved recovery copy.
    reset(): Promise<void> {
      if (resetting) return resetting;
      if (!readable || snapshot.loading || snapshot.recovery)
        return Promise.reject(
          new Error("Saved training must finish loading before it can be reset."),
        );
      readable = false;
      resetting = queue(async () => {
        // A separate confirmed Reset all data also clears archived raw copies.
        const keys = (await storage.getAllKeys?.()) ?? [];
        for (const key of keys)
          if (key.startsWith(APP_RECOVERY_ARCHIVE_PREFIX)) await storage.removeItem(key);
        await storage.removeItem(APP_RECOVERY_BACKUP_KEY);
        const data = initialData();
        await storage.setItem(APP_STORAGE_KEY, JSON.stringify(data));
        latestData = data;
        persistedData = data;
        publish({ data, loading: false, recovery: false, error: null });
      }).finally(() => {
        readable = true;
        resetting = null;
      });
      return resetting;
    },
    checkpointActive(active: Active) {
      if (!readable || snapshot.loading || snapshot.recovery) return;
      const current = latestData.active;
      if (
        !current ||
        current.id !== active.id ||
        current.index !== active.index ||
        current.ids[current.index] !== active.ids[active.index] ||
        !current.running
      )
        return;
      const data = { ...latestData, active };
      // Timer checkpoints stay current without rerendering the entire app each tick.
      latestData = data;
      void persist(data);
    },
    retry() {
      if (resetting) return resetting;
      return snapshot.recovery || !readable ? load() : persist(latestData);
    },
    // Allows callers/tests to await the current persistence queue without adding writes.
    settled: () => tail,
  };
}
