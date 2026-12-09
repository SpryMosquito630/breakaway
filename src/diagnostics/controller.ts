import {
  countDiagnostic,
  diagnosticsExport,
  initialDiagnostics,
  restoreDiagnostics,
  type DiagnosticEvent,
  type Diagnostics,
} from "./domain";

type Store = {
  load(): Promise<void>;
  get(): Diagnostics;
  getSnapshot(): { error: string | null; resetting: boolean };
  update(change: (data: Diagnostics) => Diagnostics): Promise<boolean>;
};

/** The same controller backs device storage and deterministic persistence-failure tests. */
export function createDiagnosticsController(store: Store, clock = Date.now) {
  return {
    async record(event: DiagnosticEvent) {
      const occurredAt = clock();
      try {
        await store.load();
        if (store.getSnapshot().error || store.getSnapshot().resetting) return false;
        if (!store.get().enabled) return true;
        return await store.update((data) => countDiagnostic(data, event, occurredAt));
      } catch {
        return false;
      }
    },
    setEnabled(enabled: boolean) {
      return store.update((data) =>
        enabled
          ? { ...restoreDiagnostics(data, clock()), enabled: true }
          : initialDiagnostics(),
      );
    },
    clear() {
      return store.update((data) => ({ ...initialDiagnostics(), enabled: data.enabled }));
    },
    async read() {
      await store.load();
      const snapshot = store.getSnapshot();
      if (snapshot.error || snapshot.resetting)
        throw new Error("Local counts are not saved yet. Retry before exporting.");
      return restoreDiagnostics(store.get(), clock());
    },
    async export() {
      return diagnosticsExport(await this.read(), clock());
    },
  };
}
