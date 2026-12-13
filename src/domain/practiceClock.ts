import { type Active, pause, tick } from "./model";

/** Background time is wall-clock reconciliation, never a background JS interval. */
export function restorePracticeClock(active: Active, now = Date.now()): Active {
  if (!active.backgroundClock) return { ...active, running: false };
  const next = tick(active, Math.max(active.last, now));
  if (
    active.setClock &&
    (next.setClock?.index !== active.setClock.index ||
      next.setClock?.phase !== active.setClock.phase)
  )
    return { ...next, running: false };
  return next.remaining <= 0 ? { ...next, finishSent: true } : next;
}
export function practiceLifecycle(
  active: Active,
  foreground: boolean,
  now = Date.now(),
): Active {
  if (active.backgroundClock) return restorePracticeClock(active, now);
  return foreground
    ? { ...active, running: false }
    : pause(active, Math.max(active.last, now));
}
export function practiceDeadline(active: Active | null): number | null {
  return active?.backgroundClock &&
    active.running &&
    active.phase === "timer" &&
    active.remaining > 0
    ? Math.round(active.last + (active.setClock?.remaining ?? active.remaining) * 1000)
    : null;
}
