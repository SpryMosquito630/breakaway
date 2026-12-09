/** One decoder at a time, with bounded static images and no late cache resurrection. */
export function createReplayThumbnailCache<T>(
  create: (id: string, signal: AbortSignal) => Promise<T | null>,
  dispose: (value: T) => void,
  limit = 20,
) {
  const cache = new Map<string, T>();
  const pending = new Set<{ id: string; abort: AbortController }>();
  let tail: Promise<unknown> = Promise.resolve();
  let generation = 0;
  return {
    async get(id: string, signal: AbortSignal): Promise<T | null> {
      if (signal.aborted) return null;
      if (cache.has(id)) return cache.get(id)!;
      const epoch = generation;
      const abort = new AbortController();
      const stop = () => abort.abort();
      signal.addEventListener("abort", stop, { once: true });
      const task = { id, abort };
      pending.add(task);
      const result = tail.then(async () => {
        if (abort.signal.aborted || epoch !== generation) return null;
        if (cache.has(id)) return cache.get(id)!;
        try {
          const value = await create(id, abort.signal);
          if (!value) return null;
          if (abort.signal.aborted || epoch !== generation) {
            dispose(value);
            return null;
          }
          cache.set(id, value);
          while (cache.size > limit) {
            const oldest = cache.keys().next().value!;
            dispose(cache.get(oldest)!);
            cache.delete(oldest);
          }
          return value;
        } catch {
          // A thumbnail is optional; the saved report and original video stay usable.
          return null;
        }
      });
      tail = result;
      try {
        return await result;
      } finally {
        signal.removeEventListener("abort", stop);
        pending.delete(task);
      }
    },
    prune(ids: readonly string[]) {
      const keep = new Set(ids);
      for (const task of pending) if (!keep.has(task.id)) task.abort.abort();
      for (const [id, value] of cache) {
        if (!keep.has(id)) {
          cache.delete(id);
          dispose(value);
        }
      }
    },
    clear() {
      generation++;
      for (const task of pending) task.abort.abort();
      for (const value of cache.values()) dispose(value);
      cache.clear();
    },
  };
}

export function thumbnailAbortError() {
  return new Error("Thumbnail canceled.");
}
