/** Deterministic timeout clock; retain old callbacks to exercise cancellation races. */
export function practiceCountdownClock() {
  let now = 0;
  let nextId = 0;
  const tasks = new Map<number, { at: number; callback: () => void }>();
  const callbacks: (() => void)[] = [];
  return {
    schedule(callback: () => void, milliseconds: number) {
      const id = ++nextId;
      tasks.set(id, { at: now + milliseconds, callback });
      callbacks.push(callback);
      return id;
    },
    clear(handle: unknown) {
      tasks.delete(handle as number);
    },
    advance(milliseconds: number) {
      const end = now + milliseconds;
      while (true) {
        const next = [...tasks.entries()]
          .filter(([, task]) => task.at <= end)
          .sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!next) break;
        now = next[1].at;
        tasks.delete(next[0]);
        next[1].callback();
      }
      now = end;
    },
    get now() {
      return now;
    },
    get pending() {
      return tasks.size;
    },
    callbacks,
  };
}
